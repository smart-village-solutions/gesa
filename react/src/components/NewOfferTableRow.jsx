import {Button, Chip, TextField, Tooltip} from "@mui/material";
import {Check, ExternalLink, X, Zap} from "react-feather";

// `match` is optional and only used on the review page: "found" means the value
// was located on the offer's source page, "missing" means it was not. Callers
// that omit it get the plain, uncoloured row as before.
const MATCH_CLASSES = {
    found: "bg-green-100",
    missing: "bg-yellow-100",
};

/** One finding of the automated check, shown under the value it is about.
 *  Only the review page passes these; every other caller renders as before. */
function Suggestion({entry, busy, onAccept, onReject}) {
    const accepted = entry.accepted
    return (
        <div className={"mt-1 p-2 text-sm bg-indigo-50 border-l-4 "
            + (accepted ? "border-green-500" : "border-indigo-400")}>
            <div className={"flex items-center gap-2 flex-wrap"}>
                <span className={"flex items-center gap-1 text-indigo-800"}>
                    <Zap size={13}/> <b>{entry.label}</b>
                </span>
                {entry.flag.confidence != null &&
                    <span className={"text-xs text-slate-500"}>
                        Konfidenz {Number(entry.flag.confidence).toFixed(2)}
                    </span>
                }
                {accepted
                    ? <Chip size={"small"} color={"success"} variant={"outlined"}
                            label={"in die Bearbeitung übernommen"}/>
                    : <span className={"flex gap-1"}>
                        <Button size={"small"} variant={"contained"} color={"success"}
                                disabled={busy} onClick={() => onAccept && onAccept(entry)}
                                startIcon={<Check size={13}/>}>
                            {entry.acceptLabel}
                        </Button>
                        <Tooltip title={"Meldung verwerfen, gespeicherter Wert bleibt"}>
                            <span>
                                <Button size={"small"} color={"error"} disabled={busy}
                                        onClick={() => onReject && onReject(entry)}
                                        startIcon={<X size={13}/>}>
                                    Verwerfen
                                </Button>
                            </span>
                        </Tooltip>
                    </span>
                }
            </div>
            {entry.flag.db_value && entry.kind !== "value" &&
                <div className={"mt-1 text-xs text-slate-600 break-words"}>
                    Betrifft: {entry.flag.db_value}
                </div>
            }
            <div className={"mt-1 break-words"}>
                <span className={"text-xs text-slate-600"}>{entry.valueLabel}: </span>
                {/* An empty proposal is a real outcome: the field holds nothing
                    but this one dead address. Saying so beats an empty line. */}
                <b className={"whitespace-pre-wrap"}>
                    {entry.value ? entry.value : "(leer)"}
                </b>
            </div>
            {entry.flag.evidence_quote &&
                <div className={"mt-1 pl-2 border-l-2 border-slate-300 italic text-slate-700"}>
                    „{entry.flag.evidence_quote}“
                </div>
            }
            {entry.flag.reasoning &&
                <div className={"mt-1 text-xs text-slate-600"}>{entry.flag.reasoning}</div>
            }
            <div className={"mt-1 flex gap-3 items-center flex-wrap text-xs"}>
                {entry.flag.evidence_url &&
                    <a className={"inline-flex items-center gap-1 text-blue-700"}
                       href={entry.flag.evidence_url} target={"_blank"} rel={"noreferrer"}>
                        <ExternalLink size={11}/> Beleg öffnen
                    </a>
                }
                {entry.note && <span className={"text-slate-500"}>{entry.note}</span>}
            </div>
        </div>
    )
}

export default function NewOfferTableRow({label, editValue, bold = false, link = false, match = null,
                                          editable = false, onChange = null, multiline = false,
                                          suggestions = [], suggestionBusy = false,
                                          onAcceptSuggestion = null, onRejectSuggestion = null}) {
    // In edit mode an empty field must still be shown, otherwise a value that is
    // currently missing could never be filled in. A finding does the same: it is
    // about a field that is empty just as often as about one that is filled, and
    // hiding the row would hide the suggestion with it.
    if (editValue === null && !editable && suggestions.length === 0) {
        return <></>
    }
    editValue = Array.isArray(editValue) ? editValue.join(", ") : editValue

    const rowClass = MATCH_CLASSES[match] || ""
    const title = match === "found"
        ? "Dieser Wert steht so auf der Quellseite"
        : match === "missing"
            ? "Dieser Wert wurde auf der Quellseite nicht gefunden"
            : undefined

    const suggestionNode = suggestions.map((entry, position) => (
        <Suggestion key={`${entry.flag.id}-${position}`} entry={entry} busy={suggestionBusy}
                    onAccept={onAcceptSuggestion} onReject={onRejectSuggestion}/>
    ))

    if (editable) {
        return (
            <tr className={rowClass} title={title}>
                <td className={"align-top pr-2 py-1"}>{label}</td>
                <td className={"py-1"}>
                    <TextField
                        fullWidth
                        size={"small"}
                        variant={"outlined"}
                        className={"bg-white"}
                        multiline={multiline}
                        minRows={multiline ? 2 : 1}
                        value={editValue === null || editValue === undefined ? "" : editValue}
                        onChange={(e) => onChange && onChange(e.target.value)}
                    />
                    {suggestionNode}
                </td>
            </tr>
        )
    }

    return (
        <tr className={rowClass} title={title}>
            <td className={"align-top pr-2"}>{bold ? <b>{label}</b> : label}</td>
            <td>
                {bold ? <b>{editValue}</b> : (link ? <a href={editValue}>{editValue}</a> : editValue)}
                {suggestionNode}
            </td>
        </tr>
    )
}
