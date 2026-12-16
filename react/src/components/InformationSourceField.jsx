import { useEffect, useState } from "react";
import { Button, Chip, IconButton, TextField, Tooltip } from "@mui/material";
import { Plus, Trash2 } from "react-feather";
import Api from "../Api.js";

const STATE_CHIPS = {
    ok: { label: "erreichbar", color: "success" },
    redirected: { label: "umgeleitet", color: "info" },
    error: { label: "nicht erreichbar", color: "error" },
    unchecked: { label: "noch nicht geprüft", color: "default" },
};

const sameUrl = (a, b) =>
    (a || "").trim().replace(/\/$/, "").toLowerCase() ===
    (b || "").trim().replace(/\/$/, "").toLowerCase();

/**
 * The offer's information sources, one per line.
 *
 * Stored in the single information_source column separated by newlines, so the
 * whole edit/approval flow keeps working unchanged, this component only
 * splits the value for editing and joins it again on every change.
 *
 * Several sources are the normal case: the name may be on the main page while
 * the email sits on a sub-page.
 */
export default function InformationSourceField({ value, onChange, offerId, disabled = false }) {
    const [status, setStatus] = useState([]);

    useEffect(() => {
        if (!offerId) return;
        Api.getOfferSourceStatus(offerId).then(setStatus).catch(() => setStatus([]));
    }, [offerId]);

    // An empty value still shows one empty row, so there is always somewhere to type.
    const lines = (value || "").split("\n");
    const rows = lines.length ? lines : [""];

    const update = (nextRows) => {
        // Join verbatim. Stripping trailing newlines here would silently undo
        // "Weitere Quelle hinzufügen", because the newly added empty row is
        // exactly a trailing newline, the value would come back unchanged and
        // no row would appear. Blank lines are ignored when the sources are
        // derived, and the value is trimmed once on submit.
        onChange(nextRows.join("\n"));
    };

    const statusFor = (url) => {
        if (!url || !url.trim()) return null;
        const match = status.find((s) => sameUrl(s.url, url));
        return match ? STATE_CHIPS[match.state] : null;
    };

    return (
        <div>
            {rows.map((line, index) => {
                const chip = statusFor(line);
                const match = status.find((s) => sameUrl(s.url, line));
                return (
                    <div key={index} className={"flex items-center gap-2 mb-2"}>
                        <TextField
                            fullWidth
                            className={"bg-white"}
                            size={"small"}
                            label={index === 0 ? "Informationsquelle" : `Weitere Quelle ${index + 1}`}
                            variant="outlined"
                            disabled={disabled}
                            value={line}
                            onChange={(e) => {
                                const next = [...rows];
                                next[index] = e.target.value;
                                update(next);
                            }}
                        />
                        {chip && (
                            <Tooltip title={match && match.last_fetch_error
                                ? match.last_fetch_error
                                : match && match.last_final_url && match.state === "redirected"
                                    ? "Leitet weiter auf " + match.last_final_url
                                    : match && match.last_fetched_at
                                        ? "Zuletzt geprüft: " +
                                          new Date(match.last_fetched_at).toLocaleString("de-DE")
                                        : ""}>
                                <Chip size={"small"} variant={"outlined"}
                                      color={chip.color} label={chip.label}/>
                            </Tooltip>
                        )}
                        {rows.length > 1 && !disabled && (
                            <IconButton size={"small"} title={"Quelle entfernen"}
                                        onClick={() => update(rows.filter((_, i) => i !== index))}>
                                <Trash2 size={16}/>
                            </IconButton>
                        )}
                    </div>
                );
            })}
            {!disabled && (
                <Button size={"small"} startIcon={<Plus size={16}/>}
                        onClick={() => update([...rows, ""])}>
                    Weitere Quelle hinzufügen
                </Button>
            )}
        </div>
    );
}
