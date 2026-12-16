"""Stage 1 - anchored verification of one offer against its own sources.

The model is only ever asked to compare the stored record against text we
fetched from the offer's own source URLs. It cannot search, so it cannot
wander off to a similarly-named organisation in a different town, and every
finding carries a quote the reviewer can check in seconds.

The single most important rule is encoded in both the prompt and the filter
below: NOT_MENTIONED NEVER BECOMES A FLAG. A page that does not list opening
hours is not evidence that the stored hours are wrong. Without that rule the
flag list grows to a size nobody reviews, and the whole thing is worthless.
"""

import re

from checker.matcher import national_number
from checker.openrouter import LLMError, complete, record_usage
from checker.settings import as_float, get_settings

# Offer columns the checker looks at, with the German label used in the prompt.
CHECKED_FIELDS = {
    "name": "Name des Angebots",
    "subtitle": "Untertitel",
    "description": "Beschreibung",
    "street": "Straße und Hausnummer",
    "zip_code": "Postleitzahl",
    "city": "Ort",
    "district": "Ortsteil",
    "contact_person": "Ansprechpartner:in",
    "email": "E-Mail-Adresse",
    "telephone": "Telefonnummer",
    "telephone_mobile": "Mobilnummer",
    "website": "Webseite",
    "barrier_free": "Barrierefreiheit",
    "opening_hours": "Öffnungszeiten",
    "cost": "Kosten",
    "provider": "Träger / Anbieter",
}

# Findings that are not about an offer column at all. The leading underscore
# guarantees they can never collide with a real column name, which is what lets
# accept_flags tell "this maps to app_edit" from "this is about the link" - but
# they still need a human-readable name, because they do reach the UI.
PSEUDO_FIELDS = {
    "_source": "Quelle",
    "_offer": "Angebot",
}

# Per-source and total caps on page text. Municipal sites occasionally serve
# enormous pages; without a cap one offer could blow the whole run's budget.
MAX_CHARS_PER_SOURCE = 24000
MAX_CHARS_TOTAL = 60000

RESULT_SCHEMA = {
    "name": "offer_verification",
    "schema": {
        "type": "object",
        "properties": {
            "offer_still_exists": {
                "type": "string",
                "enum": ["yes", "no", "unclear"],
                "description": "Does the page indicate this offer/organisation still exists?",
            },
            "fields": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "field": {"type": "string", "enum": list(CHECKED_FIELDS.keys())},
                        "verdict": {
                            "type": "string",
                            "enum": ["confirmed", "contradicted", "not_mentioned"],
                        },
                        "found_value": {
                            "type": "string",
                            "description": "The value on the page. Empty string if not_mentioned.",
                        },
                        "evidence_quote": {
                            "type": "string",
                            "description": "Verbatim quote from the page. Empty if not_mentioned.",
                        },
                        "confidence": {"type": "number"},
                        "reasoning": {"type": "string"},
                    },
                    "required": [
                        "field",
                        "verdict",
                        "found_value",
                        "evidence_quote",
                        "confidence",
                        "reasoning",
                    ],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["offer_still_exists", "fields"],
        "additionalProperties": False,
    },
}


SYSTEM_PROMPT = """Du prüfst Einträge im GESA, dem Gesundheits- und Sozialatlas des \
Landkreises Havelland. Das ist ein öffentliches Verzeichnis für Gesundheits- und \
Sozialangebote. Falsche Angaben - etwa eine falsche Telefonnummer bei einer \
Beratungsstelle - schaden echten Menschen.

Du bekommst einen gespeicherten Datensatz und den Text der Webseiten, die als \
Quelle dieses Datensatzes hinterlegt sind. Vergleiche beides Feld für Feld.

Für jedes Feld gibst du genau eines dieser Urteile ab:

- "confirmed": Die Webseite enthält diese Information und sie stimmt mit dem \
gespeicherten Wert überein.
- "contradicted": Die Webseite enthält diese Information und sie widerspricht dem \
gespeicherten Wert eindeutig.
- "not_mentioned": Die Webseite enthält diese Information nicht.

ENTSCHEIDENDE REGELN:

1. "not_mentioned" ist KEIN Problem und KEIN Fehler. Wenn eine Seite die \
Öffnungszeiten nicht nennt, heißt das NICHT, dass die gespeicherten Öffnungszeiten \
falsch sind. Im Zweifel immer "not_mentioned", niemals "contradicted".

2. "contradicted" darfst du nur vergeben, wenn du ein wörtliches Zitat von der Seite \
angeben kannst, das den gespeicherten Wert eindeutig widerlegt. Ohne Zitat kein \
"contradicted".

3. Reine Format- oder Schreibweisenunterschiede sind NIEMALS ein Widerspruch:
   - "03321 / 40 30 50" und "+49 3321 403050" sind dieselbe Nummer.
   - "Bahnhofstr. 12" und "Bahnhofstraße 12" sind dieselbe Adresse.
   - "Mo-Fr 8-16 Uhr" und "Montag bis Freitag von 8:00 bis 16:00" sind dasselbe.
   - Groß-/Kleinschreibung, Umlaut-Umschrift (ue/ü), Leerzeichen: kein Widerspruch.
   - Eine ausführlichere oder kürzere Beschreibung desselben Inhalts: kein Widerspruch.

4. Bei "description" und "subtitle" gilt "contradicted" nur, wenn die Seite dem \
Inhalt inhaltlich widerspricht - nicht, wenn sie es nur anders formuliert.

5. Prüfe, ob die Seite darauf hinweist, dass das Angebot nicht mehr existiert \
(geschlossen, eingestellt, Träger gewechselt). Setze dann "offer_still_exists" auf \
"no" und zitiere die Stelle im Feld "reasoning" des betroffenen Feldes.

6. "confidence" ist eine Zahl zwischen 0 und 1. Vergib nur dann über 0.8, wenn das \
Zitat die Sache eindeutig belegt.

Antworte ausschließlich im vorgegebenen JSON-Format. Zitate wörtlich und unverändert \
aus dem Seitentext."""


def _clean(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def build_messages(offer: dict, fetched_sources: list) -> list:
    """fetched_sources: list of (source_row, FetchResult) with text available."""
    record_lines = []
    for field, label in CHECKED_FIELDS.items():
        value = _clean(offer.get(field))
        record_lines.append(f"- {label} [{field}]: {value if value else '(nicht gesetzt)'}")
    record = "\n".join(record_lines)

    budget = MAX_CHARS_TOTAL
    blocks = []
    for source, result in fetched_sources:
        if not result.text:
            continue
        allowance = min(MAX_CHARS_PER_SOURCE, budget)
        if allowance <= 0:
            break
        text = result.text[:allowance]
        truncated = len(result.text) > allowance
        budget -= len(text)
        header = f"--- QUELLE: {result.final_url or source['url']} ---"
        if truncated:
            text += "\n[... Seitentext hier gekürzt ...]"
        blocks.append(f"{header}\n{text}")

    sources_text = "\n\n".join(blocks) if blocks else "(kein Seitentext verfügbar)"

    user_content = (
        f"GESPEICHERTER DATENSATZ (Angebot #{offer['id']}):\n{record}\n\n"
        f"SEITENTEXT DER HINTERLEGTEN QUELLEN:\n\n{sources_text}"
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_content},
    ]


def _values_equivalent(field: str, stored: str, found: str) -> bool:
    """Deterministic backstop for the format differences rule.

    The prompt already forbids flagging these, but a cheap model will still do
    it sometimes - and since the point of OpenRouter here is to let you run a
    cheap model, the guard belongs in code as well as in the prompt.
    """
    a, b = _clean(stored), _clean(found)
    if not a or not b:
        return False
    if a.casefold() == b.casefold():
        return True

    if field in ("telephone", "telephone_mobile"):
        # Shared with the matcher on purpose. Doing it by hand here got the
        # order wrong: stripping the leading zeros first turns "0491 234567"
        # into "491234567", which then looks like a country code and loses its
        # area code, so an identical "+49 491 234567" was reported as a
        # contradiction.
        digits_a = national_number(a)
        digits_b = national_number(b)
        return bool(digits_a) and digits_a == digits_b

    if field in ("email", "website"):
        norm = lambda v: v.casefold().rstrip("/").replace("https://", "").replace(
            "http://", "").replace("www.", "")  # noqa: E731
        return norm(a) == norm(b)

    def normalise(value: str) -> str:
        value = value.casefold()
        replacements = {
            "straße": "str", "strasse": "str", "str.": "str",
            "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss",
            "montag": "mo", "dienstag": "di", "mittwoch": "mi",
            "donnerstag": "do", "freitag": "fr", "samstag": "sa", "sonntag": "so",
            " bis ": "-", " und ": " ", " uhr": "",
        }
        for old, new in replacements.items():
            value = value.replace(old, new)
        return re.sub(r"[^a-z0-9]", "", value)

    return normalise(a) == normalise(b)


def _source_identity(entry):
    """(source_id, url) for one (source_row, FetchResult) pair."""
    if not entry:
        return None, None
    source, result = entry
    return source["id"], (result.final_url or source["url"])


def _locate_quote(quote: str, fetched_sources: list):
    """Which of the fetched sources contains this quote?

    The model is given every source in one prompt and is not asked which page a
    quote came from, so we find it ourselves. Matching is done on a whitespace-
    collapsed, casefolded form, because the model reflows quotes it copies.
    Returns (None, None) when the quote cannot be located, and the caller then
    falls back to the first source.
    """
    if not quote or not fetched_sources:
        return None, None

    needle = _collapse(quote)
    if len(needle) < 12:
        # Too short to attribute reliably: it would match several pages.
        return None, None

    for entry in fetched_sources:
        _source, result = entry
        if needle in _collapse(result.text or ""):
            return _source_identity(entry)
    return None, None


def _collapse(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().casefold()


def verify_offer(offer: dict, fetched_sources: list, model: str, run_id=None):
    """Run Stage 1 for one offer.

    Returns (flags, llm_response). Raises NoCreditError / LLMError upward so the
    worker can decide whether to pause the run or mark the item failed.
    """
    settings = get_settings()
    min_confidence = as_float(settings.get("min_confidence"), 0.75)
    max_output = int(as_float(settings.get("max_output_tokens"), 32000))
    reasoning_effort = (settings.get("reasoning_effort") or "").strip() or None
    provider_sort = (settings.get("provider_sort") or "").strip() or None

    messages = build_messages(offer, fetched_sources)
    try:
        response = complete(model=model, messages=messages, json_schema=RESULT_SCHEMA,
                            max_tokens=max_output, reasoning_effort=reasoning_effort,
                            provider_sort=provider_sort)
    except LLMError as exc:
        # A truncated or empty answer was still billed. Charge it before giving
        # up, otherwise a misconfigured max_output_tokens would fail every offer
        # in the run while spent_usd stays at zero and no budget cap ever trips.
        if getattr(exc, "response", None) is not None:
            record_usage(exc.response, stage="verify", run_id=run_id, offer_id=offer["id"])
        raise
    record_usage(response, stage="verify", run_id=run_id, offer_id=offer["id"])

    parsed = response.json()
    fallback_id, fallback_url = _source_identity(
        fetched_sources[0] if fetched_sources else None
    )

    flags = []
    for entry in parsed.get("fields", []):
        if entry.get("verdict") != "contradicted":
            continue  # confirmed and not_mentioned never produce a flag

        field = entry.get("field")
        if field not in CHECKED_FIELDS:
            continue

        confidence = float(entry.get("confidence") or 0)
        if confidence < min_confidence:
            continue

        quote = _clean(entry.get("evidence_quote"))
        if not quote:
            continue  # rule 2: no quote, no flag

        stored = _clean(offer.get(field))
        found = _clean(entry.get("found_value"))
        if not found:
            # "Contradicted" without a replacement value has nothing to propose.
            # Accepting such a flag would write "" into app_edit, and approve_edit
            # takes any non-None value, so it would blank the field on the offer.
            continue
        if _values_equivalent(field, stored, found):
            continue

        # Attribute the finding to the source the quote actually came from.
        # With several sources per offer the first one is frequently not the
        # one that contradicts the record, and a reviewer who follows the link
        # would look at a page that says nothing about it.
        quote_source_id, quote_source_url = _locate_quote(quote, fetched_sources)

        flags.append({
            "field": field,
            "verdict": "contradicted",
            "db_value": stored,
            "found_value": found,
            "evidence_quote": quote[:2000],
            "evidence_url": quote_source_url or fallback_url,
            "source_id": quote_source_id if quote_source_id is not None else fallback_id,
            "confidence": round(confidence, 3),
            "reasoning": _clean(entry.get("reasoning"))[:2000],
            "stage": "verify",
        })

    if parsed.get("offer_still_exists") == "no":
        flags.append({
            "field": "_offer",
            "verdict": "offer_gone",
            "db_value": _clean(offer.get("name")),
            "found_value": "",
            "evidence_quote": "",
            "evidence_url": fallback_url,
            "source_id": fallback_id,
            "confidence": 0.9,
            "reasoning": "Die Quelle deutet darauf hin, dass das Angebot nicht mehr besteht.",
            "stage": "verify",
        })

    return flags, response
