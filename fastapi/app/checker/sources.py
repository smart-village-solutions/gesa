"""Derive an offer's checkable sources from its own fields.

app_offer_source is not edited directly. It is rebuilt from:

  app_offer.website             -> one source of kind "website"
  app_offer.information_source  -> one source per line, kind "source"

Per-URL history (content hash, HTTP status, failure count) is kept for URLs
that survive a rebuild, so editing one source does not reset the others.
"""

import re

# A URL runs to the next whitespace, not to the next comma: commas are legal and
# load-bearing inside query strings and text fragments that really occur in the
# data ("index.php?object=tx,3847.1.1", "#:~:text=a,b"). Several URLs in one line
# are separated by ", " in practice, and the trailing ").,;" strip below removes
# the separator again - so splitting on whitespace handles both without
# truncating a working link.
URL_IN_TEXT = re.compile(r"https?://\S+", re.I)
BARE_DOMAIN = re.compile(
    r"(?:^|[\s,;])((?:www\.\S+)|(?:[a-z0-9][a-z0-9-]*\.(?:de|com|org|net|eu|info)(?:/\S*)?))",
    re.I,
)


def _urls_in_line(line: str) -> list:
    """(raw text as it appears in the line, normalised URL) for one line.

    The raw form is kept because it is not always the URL: a legacy value stores
    "www.aok.de/kindertheater", which normalises to "https://www.aok.de/…".
    replace_url_in_field needs the raw text to splice a replacement in without
    disturbing the rest of the line.
    """
    found = []
    for match in URL_IN_TEXT.finditer(line):
        raw = match.group(0).rstrip(").,;")
        found.append((raw, raw))
    if not found:
        bare = BARE_DOMAIN.search(line)
        if bare:
            raw = bare.group(1).rstrip(").,;")
            found.append((raw, "https://" + raw))
    return found


def extract_urls(value: str) -> list:
    """URLs contained in one field value, in order, without duplicates.

    Handles the three shapes that occur in the data: a plain URL, several URLs
    on separate lines, and legacy free text with a URL embedded in it
    ("PDF, https://…" or a bare "www.aok.de/kindertheater").
    """
    if not value:
        return []
    found = []
    for line in str(value).splitlines():
        line = line.strip()
        if not line:
            continue
        for _raw, url in _urls_in_line(line):
            if url not in found:
                found.append(url)
    return found


def desired_sources(offer: dict) -> list:
    """The (url, kind) pairs an offer should currently have, in display order."""
    wanted = []
    seen = set()

    def add(url, kind):
        key = url.rstrip("/").lower()
        if key in seen:
            return
        seen.add(key)
        wanted.append((url, kind))

    for url in extract_urls(offer.get("website")):
        add(url, "website")
    for url in extract_urls(offer.get("information_source")):
        add(url, "source")
    return wanted


def sync_offer_sources(offer_id: int, execute_query) -> dict:
    """Rebuild one offer's sources from its fields.

    Returns {"added": n, "removed": n, "kept": n}. Safe to call on every save;
    when nothing changed it is a no-op apart from position/kind fixes.
    """
    offer_rows = execute_query(
        "SELECT id, website, information_source FROM app_offer WHERE id = :id;",
        {"id": offer_id}, has_results=True,
    )
    if not offer_rows:
        return {"added": 0, "removed": 0, "kept": 0}
    offer = offer_rows[0]

    wanted = desired_sources(offer)
    wanted_keys = {url.rstrip("/").lower() for url, _kind in wanted}

    existing = execute_query(
        "SELECT id, url, kind FROM app_offer_source WHERE offer_id = :id ORDER BY id;",
        {"id": offer_id}, has_results=True,
    ) or []

    # Two rows can hold the same URL (an offer whose website and information_source
    # said the same thing in different spellings, or a backfill that ran twice).
    # Keep the oldest - it carries the check history - and treat the rest as gone,
    # otherwise the extra rows are fetched and flagged separately for ever.
    existing_by_key = {}
    duplicates = []
    for row in existing:
        if not row["url"]:
            continue
        key = row["url"].rstrip("/").lower()
        if key in existing_by_key:
            duplicates.append(row)
        else:
            existing_by_key[key] = row

    removed = 0
    for row in duplicates:
        execute_query(
            "DELETE FROM app_offer_source WHERE id = :id;",
            {"id": row["id"]}, has_results=False,
        )
        removed += 1
    for key, row in existing_by_key.items():
        if key not in wanted_keys:
            execute_query(
                "DELETE FROM app_offer_source WHERE id = :id;",
                {"id": row["id"]}, has_results=False,
            )
            removed += 1
    # Rows without a URL can never be checked and are not represented in the
    # offer's fields any more.
    execute_query(
        "DELETE FROM app_offer_source WHERE offer_id = :id AND url IS NULL;",
        {"id": offer_id}, has_results=False,
    )

    added = kept = 0
    for position, (url, kind) in enumerate(wanted):
        row = existing_by_key.get(url.rstrip("/").lower())
        if row:
            # Keep the check history; only the classification may have moved.
            execute_query(
                """UPDATE app_offer_source SET kind = :kind, position = :position, url = :url
                   WHERE id = :id;""",
                {"kind": kind, "position": position, "url": url, "id": row["id"]},
                has_results=False,
            )
            kept += 1
        else:
            execute_query(
                """INSERT INTO app_offer_source (offer_id, url, kind, position, created_at)
                   VALUES (:offer_id, :url, :kind, :position, NOW());""",
                {"offer_id": offer_id, "url": url, "kind": kind, "position": position},
                has_results=False,
            )
            added += 1

    return {"added": added, "removed": removed, "kept": kept}


def replace_url_in_field(value: str, old_url: str, new_url) -> str:
    """Swap or drop one URL inside a multi-line field value.

    ``new_url`` of None removes the line. Lines that are not the target are left
    byte-for-byte alone, so free-text notes around a URL survive - and so does
    the note on the target line, because only the URL's own characters are
    replaced. ``old_url`` is the normalised form held in app_offer_source and is
    frequently not what the line literally says ("PDF, www.aok.de/x"), so the
    raw span is looked up rather than string-matched.
    """
    if not value:
        return value or ""
    target = (old_url or "").rstrip("/").lower()
    kept_lines = []
    for line in str(value).splitlines():
        raw = next((raw for raw, url in _urls_in_line(line)
                    if url.rstrip("/").lower() == target), None)
        if raw is None:
            kept_lines.append(line)
            continue
        if new_url:
            kept_lines.append(line.replace(raw, new_url, 1))
        # new_url None -> drop the line entirely
    return "\n".join(kept_lines).strip()
