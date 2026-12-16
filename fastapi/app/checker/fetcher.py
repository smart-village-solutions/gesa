"""Stage 0 - fetch a source URL, extract its main text, hash it.

Costs nothing and does most of the triage: dead links, off-domain redirects and
unchanged pages are all decided here, so the LLM only ever sees pages that
actually changed.
"""

import hashlib
import re
import threading
import time
import urllib.robotparser
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import urlparse, urlunparse

import httpx

from checker.settings import (
    FETCH_MAX_BYTES,
    FETCH_TIMEOUT,
    PER_DOMAIN_DELAY,
    RESPECT_ROBOTS,
    USER_AGENT,
)

try:
    import trafilatura
except ImportError:  # extraction falls back to the regex stripper below
    trafilatura = None


@dataclass
class FetchResult:
    url: str
    ok: bool = False
    http_status: Optional[int] = None
    error: Optional[str] = None
    final_url: Optional[str] = None
    text: str = ""
    content_hash: Optional[str] = None
    chars: int = 0
    fetched_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def redirected_off_domain(self) -> bool:
        """A redirect to a different host is a strong staleness signal."""
        if not self.final_url or not self.ok:
            return False
        start = _registrable(urlparse(self.url).netloc)
        end = _registrable(urlparse(self.final_url).netloc)
        return bool(start and end and start != end)

    @property
    def redirected_path(self) -> bool:
        """Same host, but the specific page we stored no longer exists.

        Trivial start paths ("/", "/index.php") are excluded: a site moving its
        own front page around is not evidence that the offer data is stale, and
        flagging it would bury the real findings.
        """
        if not self.final_url or not self.ok or self.redirected_off_domain:
            return False
        start_path = urlparse(self.url).path.rstrip("/").lower()
        if start_path in ("", "/index.php", "/index.html", "/index.htm"):
            return False
        return _normalise(self.final_url) != _normalise(self.url)


def _registrable(netloc: str) -> str:
    host = (netloc or "").lower().split(":")[0]
    if host.startswith("www."):
        host = host[4:]
    return host


def _normalise(url: str) -> str:
    parsed = urlparse(url)
    path = parsed.path.rstrip("/") or "/"
    return urlunparse(("", _registrable(parsed.netloc), path, "", parsed.query, "")).lower()


def same_location(a: str, b: str) -> bool:
    """True when two URLs address the same page.

    Ignores the scheme, "www." and a trailing slash, exactly like the comparison
    behind the source_moved flag - so nothing else can call a plain http -> https
    upgrade a redirect while the checker calls it unchanged.
    """
    if not a or not b:
        return False
    return _normalise(a) == _normalise(b)


# ── Politeness ────────────────────────────────────────────────────────────────
_domain_lock = threading.Lock()
_last_hit: dict = {}
_robots_cache: dict = {}


def _wait_for_domain(host: str) -> None:
    """Keep at least PER_DOMAIN_DELAY between two hits on the same host.

    The catalogue points at the same municipal servers dozens of times
    (havelland.de alone covers ~50 offers), so this matters.

    The slot is claimed under the lock and waited out *outside* it. Sleeping
    while holding a process-wide lock would make a wait on one host block every
    other thread, which collapses worker_concurrency back to one fetcher.
    """
    with _domain_lock:
        now = time.monotonic()
        # Reserve this host's next slot: whoever comes after us waits for ours,
        # not for the hit that happened before it.
        slot = max(now, _last_hit.get(host, 0.0) + PER_DOMAIN_DELAY)
        _last_hit[host] = slot
    wait = slot - time.monotonic()
    if wait > 0:
        time.sleep(wait)


def _robots_allows(url: str) -> bool:
    if not RESPECT_ROBOTS:
        return True
    parsed = urlparse(url)
    root = f"{parsed.scheme}://{parsed.netloc}"
    parser = _robots_cache.get(root)
    if parser is None:
        parser = urllib.robotparser.RobotFileParser()
        parser.set_url(root + "/robots.txt")
        try:
            with httpx.Client(timeout=10, headers={"User-Agent": USER_AGENT}) as client:
                response = client.get(root + "/robots.txt", follow_redirects=True)
            if response.status_code == 200:
                parser.parse(response.text.splitlines())
            else:
                parser.allow_all = True
        except Exception:
            # If robots.txt is unreachable we do not treat the site as forbidden;
            # we are fetching pages the operator already gave us as their source.
            parser.allow_all = True
        _robots_cache[root] = parser
    try:
        return parser.can_fetch(USER_AGENT, url)
    except Exception:
        return True


# ── Extraction ────────────────────────────────────────────────────────────────
_TAG_RE = re.compile(r"<(script|style|noscript)[^>]*>.*?</\1>", re.I | re.S)
_ANY_TAG_RE = re.compile(r"<[^>]+>")
_WS_RE = re.compile(r"[ \t\r\f\v]+")
_BLANK_RE = re.compile(r"\n{3,}")


def extract_text(html: str, url: str = "") -> str:
    """Main article text, with boilerplate removed where possible."""
    if trafilatura is not None:
        try:
            extracted = trafilatura.extract(
                html,
                url=url or None,
                include_comments=False,
                include_tables=True,
                favor_recall=True,
            )
            if extracted and len(extracted) > 120:
                return _tidy(extracted)
        except Exception:
            pass
    stripped = _TAG_RE.sub(" ", html)
    stripped = _ANY_TAG_RE.sub("\n", stripped)
    return _tidy(_unescape(stripped))


def _decode(body: bytes, charset: str) -> str:
    """Decode a page body, tolerating charset labels Python does not know.

    Some sites declare encodings that raise LookupError (misspelled labels,
    vendor names). Falling back keeps a live page readable instead of
    recording it as a fetch failure.
    """
    for candidate in (charset, "utf-8", "cp1252", "latin-1"):
        if not candidate:
            continue
        try:
            return body.decode(candidate, errors="replace")
        except (LookupError, UnicodeDecodeError):
            continue
    return body.decode("utf-8", errors="replace")


def _unescape(text: str) -> str:
    import html as html_module
    return html_module.unescape(text)


def _tidy(text: str) -> str:
    text = _WS_RE.sub(" ", text)
    text = "\n".join(line.strip() for line in text.splitlines())
    return _BLANK_RE.sub("\n\n", text).strip()


def content_hash(text: str) -> str:
    """Hash of whitespace-normalised text, so trivial reflow is not a change."""
    normalised = re.sub(r"\s+", " ", text).strip().lower()
    return hashlib.sha256(normalised.encode("utf-8", "ignore")).hexdigest()


# ── Fetch ─────────────────────────────────────────────────────────────────────
def fetch(url: str) -> FetchResult:
    result = FetchResult(url=url)
    if not url or not url.lower().startswith(("http://", "https://")):
        result.error = "invalid_url"
        return result

    host = urlparse(url).netloc
    if not _robots_allows(url):
        result.error = "robots_disallowed"
        return result

    _wait_for_domain(host)

    try:
        with httpx.Client(
            timeout=FETCH_TIMEOUT,
            follow_redirects=True,
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "text/html,application/xhtml+xml,application/pdf;q=0.8,*/*;q=0.5",
                "Accept-Language": "de-DE,de;q=0.9",
            },
        ) as client:
            with client.stream("GET", url) as response:
                result.http_status = response.status_code
                result.final_url = str(response.url)
                content_type = response.headers.get("content-type", "")
                charset = response.charset_encoding or "utf-8"
                # Cap the read so one oversized page cannot stall the run.
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) >= FETCH_MAX_BYTES:
                        break

        if result.http_status >= 400:
            result.error = f"http_{result.http_status}"
            return result

        if "pdf" in content_type.lower():
            # PDFs are stored as sources but not parsed; liveness still counts.
            result.ok = True
            result.text = ""
            result.chars = 0
            result.content_hash = hashlib.sha256(bytes(body)).hexdigest()
            return result

        html = _decode(bytes(body), charset)
        text = extract_text(html, url)
        result.ok = True
        result.text = text
        result.chars = len(text)
        result.content_hash = content_hash(text)
        return result

    except httpx.TooManyRedirects:
        result.error = "too_many_redirects"
    except httpx.ConnectTimeout:
        result.error = "connect_timeout"
    except httpx.ReadTimeout:
        result.error = "read_timeout"
    except httpx.ConnectError:
        result.error = "connect_error"
    except httpx.HTTPError as exc:
        result.error = type(exc).__name__
    except Exception as exc:
        result.error = f"{type(exc).__name__}"
    return result
