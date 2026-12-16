"""Find stored field values inside fetched page text.

Deterministic, free, and independent of any model - it answers only
"does this exact value appear on the page?" and returns the character spans so
the UI can highlight them.

The matching has to survive the ways the same fact is written differently in
German municipal pages: "03321 / 40 30 50" vs "+49 3321 403050",
"Bahnhofstraße 12" vs "Bahnhofstr. 12", "Müller" vs "Mueller". Everything is
compared on a folded form of the text, with an index map back to the original
so highlight positions stay accurate.
"""

import re

UMLAUTS = {"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"}

# Fields where a literal match is meaningful. description/subtitle are left out
# on purpose: a page paraphrases them rather than repeating them, so "not found"
# would say nothing and would only add noise.
MATCHABLE_FIELDS = (
    "name", "street", "zip_code", "city", "district", "contact_person",
    "email", "telephone", "telephone_mobile", "website", "provider",
    "opening_hours", "cost", "barrier_free",
)

# Values shorter than this match by accident too often to be useful.
MIN_VALUE_LENGTH = 3


def fold(text: str):
    """Lowercase, transliterate umlauts and collapse whitespace.

    Returns (folded_text, index_map) where index_map[i] is the index in the
    original text that produced folded character i.
    """
    out, index_map = [], []
    previous_was_space = False
    for i, char in enumerate(text):
        if char.isspace():
            if previous_was_space:
                continue
            out.append(" ")
            index_map.append(i)
            previous_was_space = True
            continue
        previous_was_space = False
        lowered = char.lower()
        replacement = UMLAUTS.get(lowered)
        if replacement:
            for piece in replacement:
                out.append(piece)
                index_map.append(i)
        else:
            out.append(lowered)
            index_map.append(i)
    return "".join(out), index_map


def fold_needle(value: str) -> str:
    folded, _ = fold(value.strip())
    return folded


def _digits_with_map(text: str):
    out, index_map = [], []
    for i, char in enumerate(text):
        if char.isdigit():
            out.append(char)
            index_map.append(i)
    return "".join(out), index_map


def national_number(value: str) -> str:
    """Reduce a phone number to its national significant digits."""
    digits = re.sub(r"\D", "", value or "")
    if digits.startswith("0049"):
        digits = digits[4:]
    elif digits.startswith("49") and len(digits) > 9:
        digits = digits[2:]
    return digits.lstrip("0")


def _street_variants(value: str):
    folded = fold_needle(value)
    variants = {folded}
    # "strasse" is the folded form of both "straße" and "strasse"
    if "strasse" in folded:
        variants.add(folded.replace("strasse", "str."))
        variants.add(folded.replace("strasse", "str"))
    if "str." in folded:
        variants.add(folded.replace("str.", "strasse"))
    elif re.search(r"\bstr\b", folded):
        variants.add(re.sub(r"\bstr\b", "strasse", folded))
    return variants


def _website_variants(value: str):
    folded = fold_needle(value)
    stripped = re.sub(r"^https?://", "", folded).rstrip("/")
    variants = {folded, stripped}
    if stripped.startswith("www."):
        variants.add(stripped[4:])
    else:
        variants.add("www." + stripped)
    return {v for v in variants if len(v) >= MIN_VALUE_LENGTH}


def _find_all(haystack: str, needle: str, limit: int = 20):
    spans, start = [], 0
    while len(spans) < limit:
        found = haystack.find(needle, start)
        if found == -1:
            break
        spans.append((found, found + len(needle)))
        start = found + max(len(needle), 1)
    return spans


def _map_spans(spans, index_map, text_length):
    """Translate folded spans back to original character offsets."""
    mapped = []
    for start, end in spans:
        if start >= len(index_map):
            continue
        original_start = index_map[start]
        original_end = index_map[min(end, len(index_map)) - 1] + 1
        mapped.append((original_start, min(original_end, text_length)))
    return mapped


def _match_phone(value: str, text: str):
    """Match on digits only, so formatting differences do not matter."""
    wanted = national_number(value)
    if len(wanted) < 6:
        return []
    digits, digit_map = _digits_with_map(text)
    spans = []
    for start, end in _find_all(digits, wanted):
        original_start = digit_map[start]
        original_end = digit_map[end - 1] + 1
        # Reject matches that span far more punctuation than a phone number
        # would contain - that means we bridged two unrelated numbers.
        if original_end - original_start > len(wanted) * 3:
            continue
        # The national prefix "0" was stripped for comparison; include it in the
        # highlight so the whole number is marked rather than all but its first
        # character.
        if original_start > 0 and text[original_start - 1] == "0":
            original_start -= 1
        spans.append((original_start, original_end))
    return spans


def match_field(field: str, value: str, text: str, folded_text: str, index_map: list):
    """Locate one field value in one page text.

    Returns (found: bool, spans: list[(start, end)], method: str).
    """
    value = (value or "").strip()
    if len(value) < MIN_VALUE_LENGTH or not text:
        return False, [], "skipped"

    if field in ("telephone", "telephone_mobile"):
        spans = _match_phone(value, text)
        return bool(spans), spans, "digits"

    if field == "website":
        for variant in sorted(_website_variants(value), key=len, reverse=True):
            spans = _find_all(folded_text, variant)
            if spans:
                return True, _map_spans(spans, index_map, len(text)), "normalised"
        return False, [], "normalised"

    if field == "street":
        for variant in sorted(_street_variants(value), key=len, reverse=True):
            spans = _find_all(folded_text, variant)
            if spans:
                return True, _map_spans(spans, index_map, len(text)), "normalised"
        return False, [], "normalised"

    needle = fold_needle(value)
    if len(needle) < MIN_VALUE_LENGTH:
        return False, [], "skipped"
    spans = _find_all(folded_text, needle)
    if spans:
        return True, _map_spans(spans, index_map, len(text)), "normalised"
    return False, [], "normalised"


def match_offer(offer: dict, texts: list, field_labels: dict):
    """Match every matchable offer field against several page texts.

    ``texts`` is a list of strings, one per source. Returns
    (field_results, spans_per_text).
    """
    folded = [fold(text) for text in texts]
    spans_per_text = [[] for _ in texts]
    results = []

    for field in MATCHABLE_FIELDS:
        value = offer.get(field)
        if isinstance(value, list):
            value = ", ".join(str(v) for v in value)
        value = (value or "").strip() if value is not None else ""
        if not value:
            continue  # nothing stored, nothing to look for

        found_anywhere = False
        method = None
        for index, text in enumerate(texts):
            folded_text, index_map = folded[index]
            found, spans, source_method = match_field(
                field, value, text, folded_text, index_map
            )
            # Report the method of the source that actually matched. match_field
            # returns "skipped" for a source with no usable text (a PDF, a failed
            # fetch); letting a later one of those overwrite a real match would
            # make ReviewOffers drop the whole result and lose the highlighting.
            if found and not found_anywhere:
                method = source_method
            elif method in (None, "skipped"):
                method = source_method
            if found:
                found_anywhere = True
                for start, end in spans:
                    spans_per_text[index].append(
                        {"start": start, "end": end, "field": field}
                    )

        results.append({
            "field": field,
            "label": field_labels.get(field, field),
            "value": value,
            "found": found_anywhere,
            "method": method or "skipped",
        })

    # Overlapping highlights (e.g. street inside a full address line) would
    # confuse the renderer - keep the earliest, longest span at each position.
    for index, spans in enumerate(spans_per_text):
        spans_per_text[index] = _merge_spans(spans)

    return results, spans_per_text


def _merge_spans(spans: list):
    if not spans:
        return []
    ordered = sorted(spans, key=lambda s: (s["start"], -(s["end"] - s["start"])))
    merged = [ordered[0]]
    for span in ordered[1:]:
        last = merged[-1]
        if span["start"] < last["end"]:
            if span["end"] > last["end"]:
                last["end"] = span["end"]
                last["field"] = last["field"] + ", " + span["field"]
        else:
            merged.append(span)
    return merged
