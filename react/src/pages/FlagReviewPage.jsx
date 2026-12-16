import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Api from "../Api.js";
import {
    Alert,
    Button,
    Checkbox,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
} from "@mui/material";
import { Check, ExternalLink, X } from "react-feather";
import { ACCEPT_EFFECT, fieldLabel, verdictMeta } from "../flagLabels.js";

export default function FlagReviewPage() {
    const [params] = useSearchParams();
    const runFilter = params.get("run");

    const [data, setData] = useState(null);
    const [statusFilter, setStatusFilter] = useState("open");
    const [selected, setSelected] = useState(new Set());
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);

    const reload = () => {
        setSelected(new Set());
        Api.getFlags({ statusFilter, runId: runFilter ? Number(runFilter) : null, pageSize: 300 })
            .then(setData)
            .catch(() => setData({ flags: [], total: 0, field_labels: {} }));
    };

    useEffect(reload, [statusFilter, runFilter]);

    if (data === null) {
        return <div className="flex justify-center p-8"><CircularProgress /></div>;
    }

    const labels = data.field_labels || {};
    const byOffer = {};
    data.flags.forEach((flag) => {
        if (!byOffer[flag.offer_id]) byOffer[flag.offer_id] = [];
        byOffer[flag.offer_id].push(flag);
    });

    const toggle = (id) => {
        const next = new Set(selected);
        next.has(id) ? next.delete(id) : next.add(id);
        setSelected(next);
    };

    // Only open findings can be decided - the per-flag checkbox is disabled for
    // the rest, and selecting them through the group checkbox only produced an
    // action that silently did nothing.
    const toggleOffer = (flags) => {
        const open = flags.filter((f) => f.status === "open");
        if (!open.length) return;
        const next = new Set(selected);
        const allSelected = open.every((f) => next.has(f.id));
        open.forEach((f) => (allSelected ? next.delete(f.id) : next.add(f.id)));
        setSelected(next);
    };

    const decide = (accept) => {
        const ids = [...selected];
        if (!ids.length) return;
        setBusy(true);
        setError(null);
        const call = accept ? Api.acceptFlags(ids) : Api.rejectFlags(ids);
        call
            .then((res) => {
                setMessage(accept
                    ? `${res.edits_created} Änderungsvorschläge, ${res.source_changes} Quellenänderungen, ${res.deletion_requests} Löschanträge vorgemerkt. ${res.note || ""}`
                    : `${res.rejected ?? ids.length} Meldungen verworfen.`);
                reload();
            })
            .catch((err) => setError(err?.detail || "Aktion fehlgeschlagen."))
            .finally(() => setBusy(false));
    };

    return (
        <div style={{ textAlign: "left" }}>
            <div className="flex justify-between items-center">
                <div className="text-2xl">
                    Meldungen der Datenprüfung
                    {runFilter && <span className="text-base text-slate-600">. Lauf #{runFilter}</span>}
                </div>
                <FormControl size="small" style={{ minWidth: 200 }}>
                    <InputLabel>Status</InputLabel>
                    <Select value={statusFilter} label="Status"
                            onChange={(e) => setStatusFilter(e.target.value)}>
                        <MenuItem value="open">Offen</MenuItem>
                        <MenuItem value="accepted">Übernommen</MenuItem>
                        <MenuItem value="rejected">Verworfen</MenuItem>
                        <MenuItem value="acknowledged">Zur Kenntnis genommen</MenuItem>
                        <MenuItem value="resolved">Von selbst erledigt</MenuItem>
                        <MenuItem value="superseded">Überholt</MenuItem>
                        <MenuItem value="all">Alle</MenuItem>
                    </Select>
                </FormControl>
            </div>

            <div className="mt-2 mb-4">
                Jede Meldung nennt den gespeicherten Wert, den auf der Quelle gefundenen Wert und das
                wörtliche Zitat als Beleg. <b>„Übernehmen“ ändert nichts direkt.</b> Es entsteht
                immer nur ein Vorschlag, der unter „Änderungen Prüfen“ freigegeben werden muss.
                Das gilt für Feldwerte, Quellenadressen und Löschungen gleichermaßen.
            </div>

            {message && <Alert severity="success" className="mb-3" onClose={() => setMessage(null)}>{message}</Alert>}
            {error && <Alert severity="error" className="mb-3" onClose={() => setError(null)}>{error}</Alert>}

            {selected.size > 0 && (
                <div className="sticky top-0 z-10 flex gap-2 items-center p-3 mb-3 bg-white border shadow">
                    <b>{selected.size} ausgewählt</b>
                    <Button variant="contained" color="success" startIcon={<Check size={16} />}
                            disabled={busy} onClick={() => decide(true)}>
                        Übernehmen
                    </Button>
                    <Button variant="outlined" color="error" startIcon={<X size={16} />}
                            disabled={busy} onClick={() => decide(false)}>
                        Verwerfen
                    </Button>
                    <Button size="small" onClick={() => setSelected(new Set())}>Auswahl aufheben</Button>
                </div>
            )}

            {data.flags.length === 0 ? (
                <div className="p-6 bg-slate-50 text-center">
                    Keine Meldungen in dieser Ansicht.
                </div>
            ) : (
                Object.entries(byOffer).map(([offerId, flags]) => (
                    <div key={offerId} className="mb-5 border">
                        <div className="flex justify-between items-center p-3 bg-slate-100">
                            <div className="flex items-center gap-2">
                                <Checkbox size="small"
                                          disabled={!flags.some((f) => f.status === "open")}
                                          checked={flags.some((f) => selected.has(f.id))
                                              && flags.filter((f) => f.status === "open")
                                                  .every((f) => selected.has(f.id))}
                                          indeterminate={flags.some((f) => selected.has(f.id))
                                              && !flags.filter((f) => f.status === "open")
                                                  .every((f) => selected.has(f.id))}
                                          onChange={() => toggleOffer(flags)} />
                                <div>
                                    <b>{flags[0].offer_name || `Angebot #${offerId}`}</b>
                                    {flags[0].offer_city && (
                                        <span className="text-slate-600"> · {flags[0].offer_city}</span>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <Button size="small"
                                        href={"/admin/review-offers?offer=" + offerId}
                                        target="_blank">
                                    In der Prüfansicht öffnen
                                </Button>
                                <Button size="small" href={"/admin/edit-offer/" + offerId} target="_blank">
                                    Bearbeiten
                                </Button>
                            </div>
                        </div>

                        {flags.map((flag) => {
                            const meta = verdictMeta(flag);
                            return (
                                <div key={flag.id} className="flex gap-2 p-3 border-t">
                                    <Checkbox size="small" checked={selected.has(flag.id)}
                                              disabled={flag.status !== "open"}
                                              onChange={() => toggle(flag.id)} />
                                    <div className="flex-1">
                                        <div className="flex gap-2 items-center flex-wrap">
                                            <Chip size="small" label={meta.label} color={meta.color} />
                                            <b>{fieldLabel(flag, labels)}</b>
                                            {flag.confidence && (
                                                <span className="text-xs text-slate-500">
                                                    Konfidenz {Number(flag.confidence).toFixed(2)}
                                                </span>
                                            )}
                                            {flag.status !== "open" && (
                                                <Chip size="small" variant="outlined" label={flag.status} />
                                            )}
                                        </div>

                                        {(flag.db_value || flag.found_value) && (
                                            <div className="grid grid-cols-2 gap-3 mt-2">
                                                <div className="p-2 bg-red-50">
                                                    <div className="text-xs text-slate-600">Gespeichert</div>
                                                    <div className="break-words">{flag.db_value || "-"}</div>
                                                </div>
                                                <div className="p-2 bg-green-50">
                                                    <div className="text-xs text-slate-600">Auf der Quelle gefunden</div>
                                                    <div className="break-words">{flag.found_value || "-"}</div>
                                                </div>
                                            </div>
                                        )}

                                        {flag.evidence_quote && (
                                            <div className="mt-2 pl-3 border-l-4 border-slate-300 text-sm italic">
                                                „{flag.evidence_quote}“
                                            </div>
                                        )}

                                        {flag.reasoning && (
                                            <div className="mt-1 text-sm text-slate-600">{flag.reasoning}</div>
                                        )}

                                        <div className="mt-2 flex gap-3 items-center text-xs">
                                            {flag.evidence_url && (
                                                <a className="text-blue-700 flex items-center gap-1"
                                                   href={flag.evidence_url} target="_blank" rel="noreferrer">
                                                    <ExternalLink size={12} /> Quelle im Original öffnen
                                                </a>
                                            )}
                                            <span className="text-slate-500">
                                                Bei Übernahme: {ACCEPT_EFFECT[flag.verdict] || "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ))
            )}

        </div>
    );
}
