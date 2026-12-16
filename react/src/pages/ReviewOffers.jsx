import {useEffect, useMemo, useRef, useState} from "react";
import Api from "../Api.js";
import {useSearchParams} from "react-router-dom";
import {Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Columns, Edit2,
    ExternalLink, Eye, EyeOff, Filter, RotateCcw, Search, X, Zap} from "react-feather";
import NewOfferTableRow from "../components/NewOfferTableRow.jsx";
import {ACCEPT_EFFECT, fieldLabel, verdictMeta} from "../flagLabels.js";
import {Badge, Button, Checkbox, Chip, CircularProgress, Divider, IconButton, InputAdornment,
    ListItemText, Menu, MenuItem, Slider, TextField, Tooltip} from "@mui/material";

const NULL_FILTER_FIELDS = [
    {key: "name", label: "Name"},
    {key: "subtitle", label: "Subtitel"},
    {key: "description", label: "Kurzbeschreibung"},
    {key: "street", label: "Straße"},
    {key: "zip_code", label: "PLZ"},
    {key: "city", label: "Stadt"},
    {key: "district", label: "Ortsteil"},
    {key: "contact_person", label: "Kontaktperson"},
    {key: "email", label: "Email"},
    {key: "telephone", label: "Telefonnummer"},
    {key: "telephone_mobile", label: "Mobile Telefonnummer"},
    {key: "website", label: "Website"},
    {key: "barrier_free", label: "Barrierefreiheit"},
    {key: "cost", label: "Kosten"},
    {key: "opening_hours", label: "Öffnungszeiten"},
    {key: "provider", label: "Anbieter / Träger"},
    {key: "life_phase", label: "Lebensphasen"},
    {key: "information_source", label: "Informationsquelle"},
    {key: "internal_email", label: "Interne Email"},
    {key: "latitude", label: "Breitengrad"},
    {key: "longitude", label: "Längengrad"},
];

// Columns the search box looks at. Free text only, no categories: those are
// fetched per offer and are not in the list the page holds.
const SEARCH_FIELDS = [
    "name", "subtitle", "description", "street", "zip_code", "city", "district",
    "contact_person", "email", "telephone", "telephone_mobile", "website",
    "provider", "opening_hours", "cost", "information_source", "internal_email",
];

/** Lower-cased haystack of an offer, plus its id so "1234" finds one directly. */
function searchHaystack(offer) {
    const parts = SEARCH_FIELDS.map((field) => offer[field]).filter(Boolean);
    parts.push(String(offer.id));
    return parts.join(" ").toLowerCase();
}

// Columns the inline editor writes, and therefore the findings that can be
// taken over right here. Mirrors REVIEW_EDIT_FIELDS on the server; a finding
// about anything else (a dead source, an offer that may be gone) is shown in
// the panel above the table instead, because accepting it does something other
// than filling in a field.
const EDITABLE_FIELDS = new Set([
    "name", "subtitle", "description", "street", "zip_code", "city", "district",
    "contact_person", "email", "telephone", "telephone_mobile", "website",
    "barrier_free", "cost", "opening_hours", "provider", "information_source",
    "internal_email",
]);

// The two columns that hold source URLs. A source finding is shown at whichever
// of them literally contains its URL.
const SOURCE_COLUMNS = ["website", "information_source"];

const URL_RE = /https?:\/\/[^\s,;]+/gi;

/** Every checkable URL of an offer, website first, then the information sources. */
function collectSources(offer) {
    if (!offer) return [];
    const found = [];
    const add = (value, kind) => {
        String(value || "").split("\n").forEach((line) => {
            (line.match(URL_RE) || []).forEach((url) => {
                const clean = url.replace(/[).,;]+$/, "");
                const key = clean.replace(/\/$/, "").toLowerCase();
                if (!found.some((f) => f.key === key)) found.push({ url: clean, kind, key });
            });
        });
    };
    add(offer.website, "website");
    add(offer.information_source, "source");
    return found;
}

// The two below are a JavaScript twin of checker/sources.py. A source finding
// is shown at the field that actually holds the URL, and taking it over edits
// that field, so the browser has to recognise a URL inside a line exactly the
// way the checker does - including the legacy "PDF, www.aok.de/x" shapes, which
// a plain http(s) match would walk straight past.
const BARE_DOMAIN_RE = /(?:^|[\s,;])((?:www\.\S+)|(?:[a-z0-9][a-z0-9-]*\.(?:de|com|org|net|eu|info)(?:\/\S*)?))/i;

function urlsInLine(line) {
    const found = [];
    const pattern = /https?:\/\/\S+/gi;
    let match;
    while ((match = pattern.exec(line)) !== null) {
        const raw = match[0].replace(/[).,;]+$/, "");
        found.push({raw, url: raw});
    }
    if (!found.length) {
        const bare = BARE_DOMAIN_RE.exec(line);
        if (bare) {
            const raw = bare[1].replace(/[).,;]+$/, "");
            found.push({raw, url: "https://" + raw});
        }
    }
    return found;
}

const urlKey = (url) => String(url || "").replace(/\/+$/, "").toLowerCase();

/** Does this field value contain that URL? */
function fieldHasUrl(value, url) {
    const target = urlKey(url);
    if (!target) return false;
    return String(value || "").split("\n").some(
        (line) => urlsInLine(line).some((entry) => urlKey(entry.url) === target)
    );
}

/** The field value with one URL swapped out, or its line dropped for null.
 *  Lines that are not the target keep every character they have, and so does
 *  the note around the URL on the target line. */
function replaceUrlInField(value, oldUrl, newUrl) {
    if (!value) return "";
    const target = urlKey(oldUrl);
    const kept = [];
    String(value).split("\n").forEach((line) => {
        const hit = urlsInLine(line).find((entry) => urlKey(entry.url) === target);
        if (!hit) { kept.push(line); return }
        if (newUrl) kept.push(line.replace(hit.raw, newUrl));
    });
    return kept.join("\n").trim();
}

/** Short, readable tab label for a source URL. */
function sourceLabel(source) {
    try {
        const parsed = new URL(source.url);
        const path = parsed.pathname.replace(/\/$/, "");
        const tail = path ? path.split("/").filter(Boolean).slice(-1)[0] : "";
        return tail ? `${parsed.hostname.replace(/^www\./, "")}/${tail}` : parsed.hostname.replace(/^www\./, "");
    } catch {
        return source.url.slice(0, 30);
    }
}

export default function ReviewOffers() {
    const [offers, setOffers] = useState(null);
    const [index, setIndex] = useState(0);
    const [showInformationSource, setShowInformationSource] = useState(true);
    const [nullFilterFields, setNullFilterFields] = useState([]);
    const [filterAnchor, setFilterAnchor] = useState(null);
    const [search, setSearch] = useState("");
    // Width of the left (record) column in percent. Remembered per browser so the
    // chosen split survives reloads.
    const [splitPercent, setSplitPercent] = useState(() => {
        const stored = Number(localStorage.getItem("reviewOffersSplit"));
        return stored >= 20 && stored <= 80 ? stored : 50;
    });

    // Result of matching the stored values against the fetched source page.
    // Drives the green / yellow row colouring in the record table.
    const [sourceText, setSourceText] = useState(null);
    const [loadingText, setLoadingText] = useState(false);
    const [showText, setShowText] = useState(false);
    const [activeSource, setActiveSource] = useState(0);
    const [searchParams] = useSearchParams();
    const [jumped, setJumped] = useState(false);
    const [categories, setCategories] = useState([]);
    const [draft, setDraft] = useState(null);      // null = not editing
    const [saving, setSaving] = useState(false);
    const [savedMessage, setSavedMessage] = useState(null);
    // The same box carries confirmations and failures now that findings can be
    // decided here, and a failure in a green box reads as a success.
    const [messageIsError, setMessageIsError] = useState(false);

    // Findings of the automated check. The counts drive the filter and the
    // badge for the whole catalogue; the findings themselves are fetched for
    // the selected offer only.
    const [flagCounts, setFlagCounts] = useState({});
    const [flaggedOnly, setFlaggedOnly] = useState(false);
    // Which offers the "only findings" filter shows. Taken when the filter is
    // switched on and then left alone: deciding a finding lowers its offer's
    // count to zero, and without the snapshot the offer would vanish from under
    // the reviewer mid-edit and shift every following position by one.
    const [flaggedSnapshot, setFlaggedSnapshot] = useState(null);
    const [offerFlags, setOfferFlags] = useState([]);
    // Taken into the draft but not submitted yet. They are closed by the server
    // when the edit is created, never before: until then nothing was proposed.
    const [acceptedFlagIds, setAcceptedFlagIds] = useState([]);
    const [flagBusy, setFlagBusy] = useState(false);
    // Same guard as the source text below: one token per request, so an answer
    // arriving after the reviewer paged on is dropped instead of showing the
    // previous offer's findings next to this offer's values.
    const flagRequest = useRef(0);

    const updateSplit = (value) => {
        setSplitPercent(value);
        try {
            localStorage.setItem("reviewOffersSplit", String(value));
        } catch {
            /* private mode, the split just will not be remembered */
        }
    };

    const showMessage = (text, isError = false) => {
        setSavedMessage(text);
        setMessageIsError(isError);
    };

    const loadFlagCounts = () =>
        Api.getFlagSummary("open")
            .then((data) => setFlagCounts(data.counts || {}))
            .catch(() => setFlagCounts({}));

    useEffect(() => { loadFlagCounts() }, [])

    useEffect(() => {
        Api.getOffers(false).then((offers) => {
            let sortedOffers = offers.sort((a, b) => new Date(a.last_check) - new Date(b.last_check))
            setOffers(sortedOffers)
        })
    }, [])

    // Every search word has to appear somewhere in the offer, so "havelland
    // beratung" narrows instead of widening. Combined with the empty-field
    // filter by AND, like the filter entries are among themselves.
    const searchTerms = useMemo(
        () => search.trim().toLowerCase().split(/\s+/).filter(Boolean),
        [search]
    )

    const filteredOffers = useMemo(() => {
        if (offers == null) return []
        const flagged = flaggedOnly ? flaggedSnapshot : null
        if (nullFilterFields.length === 0 && searchTerms.length === 0 && !flagged) return offers
        return offers.filter((offer) => {
            if (flagged && !flagged.has(String(offer.id))) return false
            const emptyOk = nullFilterFields.every((field) => {
                const value = offer[field]
                return value == null || value === ""
            })
            if (!emptyOk) return false
            if (searchTerms.length === 0) return true
            const haystack = searchHaystack(offer)
            return searchTerms.every((term) => haystack.includes(term))
        })
    }, [offers, nullFilterFields, searchTerms, flaggedOnly, flaggedSnapshot])

    const safeIndex = Math.min(index, Math.max(0, filteredOffers.length - 1))
    const selectedOffer = filteredOffers[safeIndex];
    // Only http(s) sources can be previewed; anything else ("PDF", a bare name)
    // leaves the record column at full width instead of an empty half.
    // information_source holds one URL per line now, and the offer may also have
    // a website, so this is a list, not a single string. Feeding the raw field
    // to an iframe would produce a URL with a newline in it.
    const sourceList = collectSources(selectedOffer);
    const activeIndex = Math.min(activeSource, Math.max(0, sourceList.length - 1));
    const sourceUrl = sourceList.length ? sourceList[activeIndex].url : null;
    const selectedOfferId = selectedOffer ? selectedOffer.id : null;

    const loadOfferFlags = (offerId) => {
        const token = ++flagRequest.current;
        const current = () => flagRequest.current === token;
        return Api.getFlags({statusFilter: "open", offerId, pageSize: 100})
            .then((data) => { if (current()) setOfferFlags(data.flags || []) })
            .catch(() => { if (current()) setOfferFlags([]) });
    };

    useEffect(() => {
        setActiveSource(0);
        setDraft(null);
        showMessage(null);
        setAcceptedFlagIds([]);
        setOfferFlags([]);
        if (selectedOfferId == null) {
            flagRequest.current += 1;
            setCategories([]);
            return
        }
        Api.getOfferCategories(selectedOfferId).then(setCategories).catch(() => setCategories([]))
        loadOfferFlags(selectedOfferId)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedOfferId])

    // Deep link from the Meldungen page: ?offer=<id> opens that offer directly
    // instead of making you page through 1359 entries to find it. Runs once, so
    // paging away afterwards is not undone.
    useEffect(() => {
        if (jumped || offers == null) return;
        const wanted = searchParams.get("offer");
        if (!wanted) { setJumped(true); return; }
        const position = filteredOffers.findIndex((o) => String(o.id) === wanted);
        if (position >= 0) setIndex(position);
        setJumped(true);
    }, [offers, filteredOffers, searchParams, jumped])

    // Fetched once per offer. Deliberately NOT keyed on the selected source:
    // the endpoint reads every source of the offer and matches against all of
    // them together, so the result does not depend on which chip is active.
    // Keying it on the URL made every chip click re-fetch each third-party page
    // again for an identical answer.
    const hasSources = sourceList.length > 0;
    // One token per request, so an answer that arrives after the reviewer has
    // moved on is dropped instead of describing the wrong offer.
    const sourceRequest = useRef(0);
    const loadSourceText = (refresh = false) => {
        const offerId = selectedOfferId;
        const token = ++sourceRequest.current;
        const current = () => sourceRequest.current === token;
        setLoadingText(true);
        setSourceText(null);
        return Api.getOfferSourceText(offerId, refresh)
            .then((data) => { if (current()) setSourceText(data) })
            .catch(() => { if (current()) setSourceText({sources: [], fields: [], readable_sources: 0}) })
            .finally(() => { if (current()) setLoadingText(false) });
    };
    useEffect(() => {
        // Clearing matters: matchByField below is derived from sourceText and is
        // passed to every row unconditionally, so a leftover result would paint
        // the next offer's values green on the strength of the previous offer's
        // page. Bumping the token also discards an answer still in flight, which
        // would otherwise do exactly that and leave the spinner running.
        if (selectedOfferId == null || !hasSources) {
            sourceRequest.current += 1;
            setSourceText(null);
            setLoadingText(false);
            return;
        }
        loadSourceText();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedOfferId, hasSources])

    // field -> "found" | "missing"; fields the matcher cannot judge are absent
    // and stay uncoloured.
    const matchByField = {};
    if (sourceText && sourceText.fields) {
        sourceText.fields.forEach((f) => {
            if (f.method === "skipped") return;
            matchByField[f.field] = f.found ? "found" : "missing";
        });
    }

    const flaggedOfferCount = Object.keys(flagCounts).length;

    if (offers == null) {
        return <div></div>
    }

    const editing = draft !== null;
    const isAccepted = (flag) => acceptedFlagIds.includes(flag.id);
    // Draft value if the reviewer already touched the field, stored value
    // otherwise. Source findings are applied on top of this, so two findings
    // about the same column compose instead of overwriting each other.
    const currentValue = (field) =>
        editing && Object.prototype.hasOwnProperty.call(draft, field)
            ? draft[field] : (selectedOffer ? selectedOffer[field] : null);

    // Every open finding of this offer, placed at the field it is about.
    // A field finding carries the new value directly. A source finding is about
    // a URL, and a URL lives in website or information_source - so it belongs at
    // that field too, and taking it over removes or replaces the URL there.
    // Only a finding about the offer as a whole ("gibt es nicht mehr") has no
    // field, and only that one is left in the panel above.
    const suggestionsByField = {};
    const otherFlags = [];
    const addSuggestion = (field, entry) => {
        if (!suggestionsByField[field]) suggestionsByField[field] = [];
        suggestionsByField[field].push(entry);
    };
    if (selectedOffer) {
        offerFlags.forEach((flag) => {
            if (EDITABLE_FIELDS.has(flag.field)) {
                addSuggestion(flag.field, {
                    flag,
                    kind: "value",
                    field: flag.field,
                    label: "Vorschlag der Datenprüfung",
                    valueLabel: "Auf der Quelle gefunden",
                    value: flag.found_value || "",
                    acceptLabel: "Übernehmen",
                });
                return;
            }
            if (flag.field !== "_source") { otherFlags.push(flag); return }

            // The URL can sit in either column, or in both - an offer whose
            // website and information_source name the same page has a single
            // source row. Dropping it from one column only would leave the copy
            // behind and the finding would come back on the next run.
            const columns = SOURCE_COLUMNS.filter(
                (column) => fieldHasUrl(selectedOffer[column], flag.db_value));
            if (!columns.length) {
                // Somebody edited the URL out of the offer between the run and
                // now. There is nothing left to change, so it stays in the panel.
                otherFlags.push(flag);
                return;
            }
            const meta = verdictMeta(flag);
            const moved = flag.verdict === "source_moved" && flag.found_value;
            // A blocked source answered 403 or 429. That says something about the
            // crawler, not about the offer, so nothing is proposed for the field:
            // accepting only records that a human looked at it.
            const acknowledge = flag.verdict === "source_blocked";
            columns.forEach((column) => {
                addSuggestion(column, {
                    flag,
                    kind: acknowledge ? "acknowledge" : "source",
                    field: column,
                    columns,
                    replacement: moved ? flag.found_value : null,
                    label: meta.label,
                    valueLabel: acknowledge
                        ? "Betroffene Adresse"
                        : (moved ? "Feld nach dem Ersetzen der Adresse"
                                 : "Feld ohne diese Adresse"),
                    value: acknowledge
                        ? flag.db_value
                        : replaceUrlInField(currentValue(column), flag.db_value,
                                            moved ? flag.found_value : null),
                    acceptLabel: acknowledge ? "Als geprüft markieren" : "Übernehmen",
                    note: acknowledge ? ACCEPT_EFFECT[flag.verdict] : null,
                });
            });
        });
    }
    // A value the reviewer typed back to the stored one is no change, and the
    // server rejects an edit that proposes nothing. Keeping the button in step
    // with that spares them the error message.
    const sameAsStored = (field, value) =>
        String(value == null ? "" : value).trim()
        === String(selectedOffer[field] == null ? "" : selectedOffer[field]).trim();
    const draftChanged = editing
        && Object.keys(draft).some((field) => !sameAsStored(field, draft[field]));

    // Writes one finding into the draft. Source findings are recomputed against
    // the draft being built rather than against the value shown, so accepting
    // two dead links in the same column keeps both removals.
    const applyToDraft = (next, entry) => {
        const valueOf = (field) => Object.prototype.hasOwnProperty.call(next, field)
            ? next[field] : selectedOffer[field];
        if (entry.kind === "value") {
            next[entry.field] = entry.value;
            return next;
        }
        entry.columns.forEach((column) => {
            next[column] = replaceUrlInField(valueOf(column), entry.flag.db_value,
                                             entry.replacement);
        });
        return next;
    };

    // Taking a suggestion over only fills the editor. Nothing is written and the
    // finding stays open until the edit is actually submitted below.
    const acceptSuggestion = (entry) => {
        if (entry.kind === "acknowledge") { acceptFlagOnServer(entry.flag); return }
        setDraft((current) => applyToDraft({ ...(current || {}) }, entry));
        setAcceptedFlagIds((ids) =>
            ids.includes(entry.flag.id) ? ids : [...ids, entry.flag.id]);
        showMessage(null);
    };

    // Rejecting is immediate: it decides nothing about the offer, it only says
    // the finding was wrong, so there is no edit to wait for.
    const rejectFlag = (flag) => {
        setFlagBusy(true);
        Api.rejectFlags([flag.id])
            .then(() => {
                setOfferFlags((list) => list.filter((f) => f.id !== flag.id));
                setAcceptedFlagIds((ids) => ids.filter((id) => id !== flag.id));
                loadFlagCounts();
            })
            .catch(() => showMessage("Die Meldung konnte nicht verworfen werden.", true))
            .finally(() => setFlagBusy(false));
    };

    // The findings that are not a field change: an offer that may be gone, a
    // source blocked for the crawler, a URL that is no longer in the offer at
    // all. They keep the promotion of the Meldungen page - a deletion request,
    // an acknowledgement - which still needs approval where it proposes
    // anything.
    const acceptFlagOnServer = (flag) => {
        setFlagBusy(true);
        Api.acceptFlags([flag.id])
            .then((res) => {
                showMessage(res.note
                    || "Vorschlag liegt unter „Änderungen Prüfen“ zur Freigabe.");
                loadOfferFlags(selectedOffer.id);
                loadFlagCounts();
            })
            .catch(() => showMessage("Die Meldung konnte nicht übernommen werden.", true))
            .finally(() => setFlagBusy(false));
    };

    const cancelDraft = () => {
        setDraft(null);
        setAcceptedFlagIds([]);
    };

    // An inline edit takes the same route as every other change: it becomes an
    // app_edit and is approved under "Änderungen Prüfen". On approval that marks
    // the offer as "Mensch geprüft + geändert", the strongest tier. Only the
    // fields that really differ are sent - a column left out keeps its value -
    // and the findings taken over are closed by the same request, so a
    // suggestion accepted here does not sit under "Meldungen" a second time.
    const submitDraft = () => {
        if (!draft) return;
        const fields = {};
        Object.keys(draft).forEach((field) => {
            if (EDITABLE_FIELDS.has(field)) fields[field] = draft[field];
        });
        setSaving(true);
        Api.createReviewEdit(selectedOffer.id, fields, acceptedFlagIds)
            .then((res) => {
                const closed = res.flags_accepted
                    ? ` ${res.flags_accepted} Meldung(en) wurden damit erledigt.` : "";
                showMessage("Änderung eingereicht. Sie liegt unter „Änderungen Prüfen“ "
                    + "zur Freigabe." + closed);
                setDraft(null);
                setAcceptedFlagIds([]);
                if (res.flags_accepted) {
                    loadOfferFlags(selectedOffer.id);
                    loadFlagCounts();
                }
            })
            .catch((err) => showMessage(
                err?.detail || "Die Änderung konnte nicht eingereicht werden.", true))
            .finally(() => setSaving(false));
    };

    const fieldValue = currentValue;
    const setField = (field) => (value) => setDraft({ ...draft, [field]: value });

    // Typing restarts at the first hit, otherwise a search from position 900
    // lands past the end of a short result list. Also settles the ?offer= deep
    // link, so a jump arriving late cannot overrule the search.
    const updateSearch = (value) => {
        setSearch(value);
        setIndex(0);
        setJumped(true);
    };

    // Every row gets the same props, so the findings for its field land right
    // under the value instead of on a separate page.
    const suggestionProps = (field) => ({
        suggestions: (suggestionsByField[field] || []).map(
            (entry) => ({ ...entry, accepted: isAccepted(entry.flag) })),
        suggestionBusy: flagBusy || saving,
        onAcceptSuggestion: acceptSuggestion,
        onRejectSuggestion: (entry) => rejectFlag(entry.flag),
    });

    // The snapshot is taken here, not derived from flagCounts, so deciding a
    // finding does not pull its offer out of the list being worked through.
    const toggleFlaggedOnly = () => {
        if (flaggedOnly) {
            setFlaggedOnly(false);
            setFlaggedSnapshot(null);
            return;
        }
        setFlaggedSnapshot(new Set(Object.keys(flagCounts)));
        setFlaggedOnly(true);
        setIndex(0);
        setJumped(true);
    };

    const toggleFilterField = (key) => {
        setNullFilterFields((current) =>
            current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
        )
    }

    return(
        <div style={{textAlign: "left"}}>
            {/* Everything in one compact toolbar: the taller the source preview,
                the less scrolling per offer, and this page is worked through
                offer by offer. */}
            <div className={"grid items-center gap-2"}
                 style={{gridTemplateColumns: "1fr auto 1fr"}}>
                <div className={"flex items-center gap-2 min-w-0"}>
                <div className={"text-lg whitespace-nowrap"}>
                    Angebote Überprüfen
                </div>
                <Tooltip title={"Nach leeren Feldern filtern (UND)"}>
                    <IconButton size={"small"} onClick={(e) => setFilterAnchor(e.currentTarget)}>
                        <Badge badgeContent={nullFilterFields.length} color={"primary"}>
                            <Filter size={16}/>
                        </Badge>
                    </IconButton>
                </Tooltip>
                <Menu
                    anchorEl={filterAnchor}
                    open={Boolean(filterAnchor)}
                    onClose={() => setFilterAnchor(null)}
                    PaperProps={{style: {maxHeight: 400}}}
                >
                    <MenuItem disabled dense>
                        Nur Angebote mit leeren Feldern (UND)
                    </MenuItem>
                    {nullFilterFields.length > 0 && (
                        <MenuItem dense onClick={() => setNullFilterFields([])}>
                            <ListItemText primary={"Filter zurücksetzen"}/>
                        </MenuItem>
                    )}
                    <Divider/>
                    {NULL_FILTER_FIELDS.map((field) => (
                        <MenuItem key={field.key} dense onClick={() => toggleFilterField(field.key)}>
                            <Checkbox size={"small"} checked={nullFilterFields.includes(field.key)} onChange={() => {}}/>
                            <ListItemText primary={field.label}/>
                        </MenuItem>
                    ))}
                </Menu>
                <Tooltip title={flaggedOfferCount
                    ? (flaggedOnly
                        ? "Filter aufheben, wieder alle Angebote zeigen"
                        : `Nur Angebote mit offenen Vorschlägen der Datenprüfung (${flaggedOfferCount})`)
                    : "Zurzeit gibt es keine offenen Meldungen der Datenprüfung"}>
                    <span>
                        <IconButton size={"small"} disabled={flaggedOfferCount === 0}
                                    color={flaggedOnly ? "primary" : "default"}
                                    onClick={() => toggleFlaggedOnly()}>
                            <Badge badgeContent={flaggedOfferCount} color={"secondary"} max={999}>
                                <Zap size={16}/>
                            </Badge>
                        </IconButton>
                    </span>
                </Tooltip>
                <TextField
                    value={search}
                    onChange={(e) => updateSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Escape") updateSearch("") }}
                    size={"small"}
                    placeholder={"Suchen (Name, Ort, Träger, Telefon …)"}
                    className={"min-w-0"}
                    style={{flex: "1 1 auto", maxWidth: 320}}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position={"start"}>
                                <Search size={15}/>
                            </InputAdornment>
                        ),
                        endAdornment: search ? (
                            <InputAdornment position={"end"}>
                                <IconButton size={"small"} onClick={() => updateSearch("")}>
                                    <X size={14}/>
                                </IconButton>
                            </InputAdornment>
                        ) : null,
                    }}
                />
                </div>

                <div className={"flex items-center justify-center"}>
                    {filteredOffers.length > 0 &&
                        <div className={"flex items-center"}>
                            <IconButton size={"small"} onClick={() => setIndex(Math.max(0, safeIndex - 25))}>
                                <ChevronsLeft size={18}/>
                            </IconButton>
                            <IconButton size={"small"} onClick={() => setIndex(Math.max(0, safeIndex - 1))}>
                                <ChevronLeft size={18}/>
                            </IconButton>
                            <div className={"mx-1 select-none text-sm whitespace-nowrap"}>
                                {safeIndex + 1} / {filteredOffers.length}
                            </div>
                            <IconButton size={"small"}
                                        onClick={() => setIndex(Math.min(filteredOffers.length - 1, safeIndex + 1))}>
                                <ChevronRight size={18}/>
                            </IconButton>
                            <IconButton size={"small"}
                                        onClick={() => setIndex(Math.min(filteredOffers.length - 1, safeIndex + 25))}>
                                <ChevronsRight size={18}/>
                            </IconButton>
                        </div>
                    }
                </div>

                <div className={"flex items-center justify-end gap-2"}>
                    {filteredOffers.length > 0 && sourceUrl &&
                        <div className={"hidden xl:flex items-center gap-2"}>
                                <Tooltip title={"Aufteilung zwischen Angebotsdaten und Webseite"}>
                                    <div className={"flex items-center text-slate-500"}><Columns size={16}/></div>
                                </Tooltip>
                                <Slider
                                    value={splitPercent}
                                    onChange={(e, value) => updateSplit(value)}
                                    min={20}
                                    max={80}
                                    step={1}
                                    size={"small"}
                                    style={{width: 150}}
                                />
                                <div className={"text-xs text-slate-500 select-none whitespace-nowrap"}>
                                    {splitPercent}:{100 - splitPercent}
                                </div>
                            <Tooltip title={"Aufteilung zurücksetzen"}>
                                <IconButton size={"small"} onClick={() => updateSplit(50)}>
                                    <RotateCcw size={14}/>
                                </IconButton>
                            </Tooltip>
                        </div>
                    }
                </div>
            </div>

            {filteredOffers.length === 0 ? (
                <div className={"mt-6 text-center text-slate-500"}>
                    Keine Angebote entsprechen der Suche bzw. dem Filter.
                </div>
            ) : (
            <>
            <div className={"flex flex-col xl:flex-row gap-3 mt-2 items-start"}
                 style={{"--left-w": splitPercent + "%", "--right-w": (100 - splitPercent) + "%"}}>
            {/* Left: the stored record */}
            <div className={"w-full min-w-0 " + (sourceUrl ? "split-left" : "")}>
            <div className={"flex items-center gap-3 flex-wrap"}>
                <b>Angebotsinformationen {selectedOffer.last_check
                    ? "(letzte Prüfung am " + new Date(selectedOffer.last_check).toLocaleString("de-DE") + ")"
                    : "(noch nie geprüft)"}</b>
                {sourceUrl && ((loadingText || !sourceText) ? (
                    <span className={"flex items-center gap-1 text-xs text-slate-500"}>
                        <CircularProgress size={12}/> Quelle wird abgeglichen …
                    </span>
                ) : sourceText && sourceText.readable_sources > 0 ? (
                    <span className={"flex items-center gap-2 text-xs text-slate-600"}>
                        <span className={"px-2 py-0.5 bg-green-100"}>auf der Quelle gefunden</span>
                        <span className={"px-2 py-0.5 bg-yellow-100"}>nicht gefunden</span>
                    </span>
                ) : sourceText ? (
                    <span className={"text-xs text-amber-700"}>
                        Quelle nicht abrufbar, kein Abgleich möglich
                    </span>
                ) : null)}
            </div>
            {(categories.length > 0 || savedMessage) &&
                <div className={"flex items-center gap-2 flex-wrap mt-1"}>
                    {categories.map((category) => (
                        <Chip key={category.id} size={"small"} variant={"outlined"}
                              label={category.name}/>
                    ))}
                    {categories.length > 0 &&
                        <Button size={"small"} startIcon={<ExternalLink size={13}/>}
                                href={categories[0].offer_path} target={"_blank"}>
                            Öffentliche Seite
                        </Button>
                    }
                </div>
            }
            {savedMessage &&
                <div className={"mt-2 p-2 text-sm border " + (messageIsError
                    ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200")}>
                    {savedMessage}{" "}
                    {!messageIsError &&
                        <a className={"text-blue-700"} href={"/admin/edit-overview"} target={"_blank"}
                           rel={"noreferrer"}>Öffnen</a>
                    }
                </div>
            }
            {/* Findings that are not about a field: an offer that may be gone, or
                a source whose URL is no longer in the offer at all. Everything
                else is shown at its own field below. */}
                {otherFlags.map((flag) => {
                    const meta = verdictMeta(flag);
                    return (
                        <div key={flag.id} className={"mt-2 p-2 bg-white border border-slate-300 text-sm"}>
                            <div className={"flex items-center gap-2 flex-wrap"}>
                                <Chip size={"small"} label={meta.label} color={meta.color}/>
                                <b>{fieldLabel(flag)}</b>
                                <Button size={"small"} variant={"contained"} color={"success"}
                                        startIcon={<Check size={13}/>} disabled={flagBusy || saving}
                                        onClick={() => acceptFlagOnServer(flag)}>
                                    Übernehmen
                                </Button>
                                <Button size={"small"} color={"error"} startIcon={<X size={13}/>}
                                        disabled={flagBusy || saving} onClick={() => rejectFlag(flag)}>
                                    Verwerfen
                                </Button>
                            </div>
                            {(flag.db_value || flag.found_value) &&
                                <div className={"mt-1 break-words"}>
                                    <span className={"text-xs text-slate-600"}>Gespeichert: </span>
                                    {flag.db_value || "-"}
                                    {flag.found_value &&
                                        <>
                                            <span className={"text-xs text-slate-600"}> · Neu: </span>
                                            <b>{flag.found_value}</b>
                                        </>
                                    }
                                </div>
                            }
                            {flag.evidence_quote &&
                                <div className={"mt-1 pl-2 border-l-2 border-slate-300 italic text-slate-700"}>
                                    „{flag.evidence_quote}“
                                </div>
                            }
                            {flag.reasoning &&
                                <div className={"mt-1 text-xs text-slate-600"}>{flag.reasoning}</div>
                            }
                            <div className={"mt-1 flex gap-3 items-center text-xs flex-wrap"}>
                                {flag.evidence_url &&
                                    <a className={"text-blue-700 flex items-center gap-1"}
                                       href={flag.evidence_url} target={"_blank"} rel={"noreferrer"}>
                                        <ExternalLink size={11}/> Beleg öffnen
                                    </a>
                                }
                                <span className={"text-slate-500"}>
                                    Bei Übernahme: {ACCEPT_EFFECT[flag.verdict] || "-"}
                                </span>
                            </div>
                        </div>
                    );
                })}
            <div className={"w-full mt-2 p-4 bg-slate-50"}>
                <table className={"w-full"} style={{tableLayout: "fixed", wordBreak: "break-word"}}>
                    <tr>
                        <th className={"w-2/5 text-left"}>Feld</th>
                        <th className={"text-left"}>Wert</th>
                    </tr>
                    <NewOfferTableRow label={"Name"} editValue={fieldValue("name")}
                                      match={matchByField.name} editable={editing}
                                      onChange={setField("name")}
                                      {...suggestionProps("name")}/>
                    <NewOfferTableRow label={"Subtitel"} editValue={fieldValue("subtitle")}
                                      match={matchByField.subtitle} editable={editing}
                                      onChange={setField("subtitle")}
                                      {...suggestionProps("subtitle")}/>
                    <NewOfferTableRow label={"Kurzbeschreibung"} editValue={fieldValue("description")}
                                      match={matchByField.description} editable={editing} multiline
                                      onChange={setField("description")}
                                      {...suggestionProps("description")}/>
                    <NewOfferTableRow label={"Straße"} editValue={fieldValue("street")}
                                      match={matchByField.street} editable={editing}
                                      onChange={setField("street")}
                                      {...suggestionProps("street")}/>
                    <NewOfferTableRow label={"PLZ"} editValue={fieldValue("zip_code")}
                                      match={matchByField.zip_code} editable={editing}
                                      onChange={setField("zip_code")}
                                      {...suggestionProps("zip_code")}/>
                    <NewOfferTableRow label={"Stadt"} editValue={fieldValue("city")}
                                      match={matchByField.city} editable={editing}
                                      onChange={setField("city")}
                                      {...suggestionProps("city")}/>
                    <NewOfferTableRow label={"Ortsteil"} editValue={fieldValue("district")}
                                      match={matchByField.district} editable={editing}
                                      onChange={setField("district")}
                                      {...suggestionProps("district")}/>
                    <NewOfferTableRow label={"Kontaktperson"} editValue={fieldValue("contact_person")}
                                      match={matchByField.contact_person} editable={editing}
                                      onChange={setField("contact_person")}
                                      {...suggestionProps("contact_person")}/>
                    <NewOfferTableRow label={"Email"} editValue={fieldValue("email")}
                                      match={matchByField.email} editable={editing}
                                      onChange={setField("email")}
                                      {...suggestionProps("email")}/>
                    <NewOfferTableRow label={"Telefonnummer"} editValue={fieldValue("telephone")}
                                      match={matchByField.telephone} editable={editing}
                                      onChange={setField("telephone")}
                                      {...suggestionProps("telephone")}/>
                    <NewOfferTableRow label={"Mobile Telefonnummer"} editValue={fieldValue("telephone_mobile")}
                                      match={matchByField.telephone_mobile} editable={editing}
                                      onChange={setField("telephone_mobile")}
                                      {...suggestionProps("telephone_mobile")}/>
                    <NewOfferTableRow label={"Website"} link={!editing} editValue={fieldValue("website")}
                                      match={matchByField.website} editable={editing}
                                      onChange={setField("website")}
                                      {...suggestionProps("website")}/>
                    <NewOfferTableRow label={"Barrierefreiheit"} editValue={fieldValue("barrier_free")}
                                      match={matchByField.barrier_free} editable={editing}
                                      onChange={setField("barrier_free")}
                                      {...suggestionProps("barrier_free")}/>
                    <NewOfferTableRow label={"Kosten"} editValue={fieldValue("cost")}
                                      match={matchByField.cost} editable={editing}
                                      onChange={setField("cost")}
                                      {...suggestionProps("cost")}/>
                    <NewOfferTableRow label={"Öffnungszeiten"} editValue={fieldValue("opening_hours")}
                                      match={matchByField.opening_hours} editable={editing}
                                      onChange={setField("opening_hours")}
                                      {...suggestionProps("opening_hours")}/>
                    <NewOfferTableRow label={"Anbieter / Träger"} editValue={fieldValue("provider")}
                                      match={matchByField.provider} editable={editing}
                                      onChange={setField("provider")}
                                      {...suggestionProps("provider")}/>
                    <NewOfferTableRow label={"Lebensphasen"} editValue={selectedOffer.life_phase}/>
                    <NewOfferTableRow label={"Informationsquelle"} link={!editing}
                                      editValue={fieldValue("information_source")}
                                      editable={editing} multiline
                                      onChange={setField("information_source")}
                                      {...suggestionProps("information_source")}/>
                    <NewOfferTableRow label={"Interne Email"} editValue={fieldValue("internal_email")}
                                      match={matchByField.internal_email} editable={editing}
                                      onChange={setField("internal_email")}
                                      {...suggestionProps("internal_email")}/>
                    <NewOfferTableRow label={"Breitengrad"} editValue={selectedOffer.latitude}/>
                    <NewOfferTableRow label={"Längengrad"} editValue={selectedOffer.longitude}/>
                </table>
            </div>
            <div className={"flex justify-between mt-3 gap-2 flex-wrap"}>
                {editing ? (
                    <div className={"flex gap-2 items-center flex-wrap"}>
                        <Button variant={"contained"} size={"small"}
                                disabled={saving || !draftChanged} onClick={submitDraft}>
                            Änderung einreichen
                        </Button>
                        <Button size={"small"} disabled={saving} onClick={cancelDraft}>
                            Abbrechen
                        </Button>
                        {acceptedFlagIds.length > 0 &&
                            <span className={"text-xs text-slate-600"}>
                                {acceptedFlagIds.length} Vorschlag/Vorschläge übernommen. Sie werden
                                mit dem Einreichen erledigt.
                            </span>
                        }
                    </div>
                ) : (
                    <div className={"flex gap-2"}>
                        <Button variant={"outlined"} size={"small"}
                                onClick={() => { setDraft({}); showMessage(null); }}>
                            Hier bearbeiten <Edit2 className={"ml-2"} size={"16"}/>
                        </Button>
                        <Button size={"small"}
                                onClick={() => window.open("/admin/edit-offer/" + selectedOffer.id, "_blank")}>
                            Vollständiges Formular
                        </Button>
                    </div>
                )}
                <Button
                    variant={"outlined"}
                    size={"small"}
                    color={"success"}
                    disabled={editing}
                    onClick={() => {
                        Api.checkedOffer(selectedOffer.id)
                        setIndex(Math.min(filteredOffers.length - 1, safeIndex + 1))
                    }}
                >
                    Das Angebot ist aktuell <Check/>
                </Button>
            </div>
            </div>

            {/* Right: the source page, side by side and sticky so it stays put
                while the field list on the left is scrolled. */}
            {sourceUrl &&
                <div className={"w-full min-w-0 split-right xl:sticky"} style={{top: "0.75rem"}}>
                    <div className={"flex items-center gap-2 flex-wrap"}>
                        <b>Informationsquelle</b>
                        <Tooltip title={showInformationSource ? "Vorschau ausblenden" : "Vorschau einblenden"}>
                            <IconButton size={"small"}
                                        onClick={() => setShowInformationSource(!showInformationSource)}>
                                {showInformationSource ? <Eye size={18}/> : <EyeOff size={18}/>}
                            </IconButton>
                        </Tooltip>
                        <Button size={"small"} onClick={() => window.open(sourceUrl, "_blank")}>
                            In neuem Tab öffnen <ExternalLink className={"ml-1"} size={14}/>
                        </Button>
                        <Button size={"small"} onClick={() => setShowText(!showText)}>
                            {showText ? "Seitentext ausblenden" : "Seitentext anzeigen"}
                        </Button>
                        <Button size={"small"} disabled={loadingText}
                                onClick={() => loadSourceText(true)}>
                            Quelle neu abrufen
                        </Button>
                    </div>
                    {sourceList.length > 1 &&
                        <div className={"flex gap-1 flex-wrap mt-1"}>
                            {sourceList.map((source, index) => (
                                <Chip key={source.key}
                                      size={"small"}
                                      label={sourceLabel(source)}
                                      title={source.url}
                                      variant={index === activeIndex ? "filled" : "outlined"}
                                      color={index === activeIndex ? "primary" : "default"}
                                      onClick={() => setActiveSource(index)}/>
                            ))}
                        </div>
                    }
                    <div className={"text-xs text-slate-500 break-all leading-tight"}>
                        {sourceUrl}
                    </div>

                    {!showText && showInformationSource &&
                        <>
                            {/* key forces a clean reload when switching offers, so the
                                iframe does not build up its own back-history */}
                            <iframe key={sourceUrl}
                                    src={sourceUrl}
                                    title={"Informationsquelle"}
                                    className={"w-full mt-2 border border-slate-300"}
                                    style={{height: "calc(100vh - 118px)"}}
                            />
                            <div className={"text-xs text-slate-500"}>
                                Leer? Dann verbietet die Seite das Einbetten, bitte
                                „In neuem Tab öffnen“ nutzen.
                            </div>
                        </>
                    }

                    {showText &&
                        <SourceTextPanel data={sourceText} loading={loadingText}/>
                    }
                </div>
            }
            </div>
            </>
            )}
        </div>
    )
}

/** Highlight every matched span inside one source's text. */
function highlighted(text, spans) {
    if (!spans || spans.length === 0) return text;
    const parts = [];
    let cursor = 0;
    spans.forEach((span, i) => {
        if (span.start > cursor) parts.push(text.slice(cursor, span.start));
        parts.push(
            <mark key={i} title={span.field} className={"bg-yellow-200"}>
                {text.slice(span.start, span.end)}
            </mark>
        );
        cursor = span.end;
    });
    parts.push(text.slice(cursor));
    return parts;
}

/**
 * Extracted source text with every stored value highlighted, plus a
 * found/not-found summary per field.
 *
 * This exists because the live preview is a cross-origin iframe: the browser
 * forbids reading or styling its contents, so values cannot be highlighted
 * there. Matching the text we fetch ourselves answers the same question and
 * keeps working for the sites that refuse to be embedded at all.
 */
function SourceTextPanel({data, loading}) {
    if (loading) {
        return (
            <div className={"flex items-center gap-2 mt-3 text-slate-500"}>
                <CircularProgress size={18}/> Quelle wird geladen und abgeglichen …
            </div>
        );
    }
    if (!data) return null;

    const found = data.fields.filter((f) => f.found);
    const missing = data.fields.filter((f) => !f.found && f.method !== "skipped");
    const skipped = data.fields.filter((f) => !f.found && f.method === "skipped");

    return (
        <div className={"mt-2"}>
            {data.readable_sources === 0 ? (
                <div className={"p-3 bg-amber-50 border border-amber-300 text-sm"}>
                    Kein Text abrufbar, die Quelle antwortet nicht oder blockiert den
                    automatischen Abruf.
                    {data.sources.map((source) => (
                        <div key={source.id} className={"text-xs mt-1 break-all"}>
                            {source.url} {source.error || ("HTTP " + source.http_status)}
                        </div>
                    ))}
                </div>
            ) : (
                <>
                    <div className={"flex flex-wrap gap-1 mb-2"}>
                        {found.map((f) => (
                            <Chip key={f.field} size={"small"} color={"success"} variant={"outlined"}
                                  label={"✓ " + f.label}/>
                        ))}
                        {missing.map((f) => (
                            <Tooltip key={f.field} title={"Gespeichert: " + f.value}>
                                <Chip size={"small"} color={"warning"} variant={"outlined"}
                                      label={"✗ " + f.label}/>
                            </Tooltip>
                        ))}
                        {skipped.map((f) => (
                            <Chip key={f.field} size={"small"} variant={"outlined"}
                                  label={"? " + f.label}/>
                        ))}
                    </div>
                    <div className={"text-xs text-slate-500 mb-2"}>
                        ✗ heißt nur „steht nicht wörtlich auf der Seite“, nicht automatisch
                        „falsch“. Viele Seiten nennen z.B. keine Öffnungszeiten.
                    </div>
                    <div className={"overflow-auto border border-slate-300 bg-white p-3 text-sm"}
                         style={{height: "calc(100vh - 210px)", whiteSpace: "pre-wrap"}}>
                        {data.sources.map((source) => (
                            <div key={source.id} className={"mb-4"}>
                                <div className={"text-xs text-slate-500 break-all mb-1"}>
                                    {source.final_url || source.url}
                                    {!source.ok && ", nicht abrufbar (" +
                                        (source.error || source.http_status) + ")"}
                                </div>
                                {source.ok && highlighted(source.text, source.spans)}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
