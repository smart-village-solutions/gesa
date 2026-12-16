import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Api from "../Api.js";
import {
    Alert,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    FormControlLabel,
    InputLabel,
    LinearProgress,
    MenuItem,
    Select,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
} from "@mui/material";
import { Activity, Play, Settings } from "react-feather";

export const RUN_STATUS_LABELS = {
    draft: { label: "Entwurf", color: "default" },
    running: { label: "Läuft", color: "primary" },
    paused_budget: { label: "Pausiert (Budget)", color: "warning" },
    paused_no_credit: { label: "Pausiert (kein Guthaben)", color: "warning" },
    cancelling: { label: "Wird abgebrochen", color: "warning" },
    cancelled: { label: "Abgebrochen", color: "default" },
    done: { label: "Abgeschlossen", color: "success" },
    failed: { label: "Fehlgeschlagen", color: "error" },
};

const SCOPES = [
    { value: "all", label: "Alle Angebote mit Quelle" },
    { value: "never_checked", label: "Nie geprüfte Angebote" },
    { value: "stale", label: "Länger nicht geprüft" },
    { value: "dead_sources", label: "Angebote mit auffälligen Quellen" },
];

const PROVIDER_SORTS = [
    { value: "throughput", label: "Schnellster Anbieter (Durchsatz)" },
    { value: "price", label: "Günstigster Anbieter (Preis)" },
    { value: "latency", label: "Kürzeste Antwortzeit (Latenz)" },
    { value: "", label: "Keine Vorgabe (OpenRouter verteilt selbst)" },
];

const MODE_LABELS = {
    link_only: "Nur Linkprüfung (kostenlos)",
    full: "Vollständig (mit Sprachmodell)",
};

const SCOPE_LABELS = Object.fromEntries(SCOPES.map((s) => [s.value, s.label]));

/** Empty number inputs must be sent as null. "" fails validation server-side. */
function payloadFrom(form, name) {
    const num = (value) => (value === "" || value === null ? null : Number(value));
    return {
        ...form,
        name,
        max_cost_usd: num(form.max_cost_usd),
        limit: num(form.limit),
        stale_days: num(form.stale_days),
    };
}

export function money(value) {
    if (value === null || value === undefined) return "-";
    return Number(value).toFixed(2) + " $";
}

export default function DataCheckPage() {
    const [runs, setRuns] = useState(null);
    const [info, setInfo] = useState(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    const [form, setForm] = useState({
        name: "",
        mode: "full",
        scope: "all",
        stale_days: 180,
        only_changed: true,
        max_cost_usd: "",
        limit: "",
    });
    const [estimate, setEstimate] = useState(null);
    const [estimating, setEstimating] = useState(false);
    const [estimateError, setEstimateError] = useState(null);
    const [creating, setCreating] = useState(false);

    const reload = () => {
        Api.getCheckRuns().then(setRuns).catch(() => setRuns([]));
        Api.getDataCheckSettings().then(setInfo).catch(() => setInfo(null));
    };

    useEffect(reload, []);

    // Refresh while a run is active so progress and spend stay live.
    useEffect(() => {
        if (!runs || !runs.some((r) => r.status === "running" || r.status === "cancelling")) return;
        const timer = setInterval(reload, 5000);
        return () => clearInterval(timer);
    }, [runs]);

    useEffect(() => {
        if (!dialogOpen) return;
        setEstimating(true);
        const timer = setTimeout(() => {
            // Empty number fields must go out as null, not "", the API cannot
            // parse an empty string as a number and the whole request fails.
            Api.estimateDataCheck(payloadFrom(form, "Vorschau"))
                .then((result) => { setEstimate(result); setEstimateError(null); })
                .catch((err) => {
                    setEstimate(null);
                    setEstimateError(err?.detail || err?.body?.detail || null);
                })
                .finally(() => setEstimating(false));
        }, 300);
        return () => clearTimeout(timer);
    }, [dialogOpen, form.mode, form.scope, form.stale_days, form.only_changed, form.limit]);

    const handleCreate = () => {
        if (!form.name.trim()) return;
        setCreating(true);
        setError(null);
        Api.createCheckRun(payloadFrom(form, form.name.trim()))
            .then((res) => {
                setDialogOpen(false);
                navigate("/admin/datenpruefung/" + res.run_id);
            })
            .catch((err) => setError(err?.body?.detail || "Lauf konnte nicht erstellt werden."))
            .finally(() => setCreating(false));
    };

    const credits = info?.credits;
    const noKey = info && !credits;

    return (
        <div style={{ textAlign: "left" }}>
            <div className="flex justify-between items-center">
                <div className="text-2xl">Automatische Datenprüfung</div>
                <div className="flex gap-2">
                    <Button variant="outlined" startIcon={<Settings size={16} />}
                            onClick={() => setSettingsOpen(true)}>
                        Einstellungen
                    </Button>
                    <Button variant="contained" startIcon={<Activity size={16} />}
                            onClick={() => { setForm({ ...form, name: "" }); setDialogOpen(true); }}>
                        Neue Prüfung
                    </Button>
                </div>
            </div>

            <div className="mt-2 mb-4">
                Prüft die hinterlegten Quellen aller Angebote: erst kostenlos auf Erreichbarkeit und
                Änderungen, danach, wenn gewünscht, inhaltlich durch ein Sprachmodell.
                <b> Es werden dabei niemals Angebote verändert.</b> Alle Funde landen als Meldungen
                zur manuellen Prüfung.
            </div>

            {noKey && (
                <Alert severity="warning" className="mb-4">
                    Kein OpenRouter-Guthaben abrufbar{info?.credits_error ? ` (${info.credits_error})` : ""}.
                    Reine Linkprüfungen funktionieren trotzdem, sie kosten nichts.
                </Alert>
            )}

            {info && (
                <div className="grid grid-cols-4 gap-3 mb-6">
                    <StatCard label="Guthaben OpenRouter"
                              value={credits ? (credits.limit_remaining === null
                                  ? "unbegrenzt" : money(credits.limit_remaining)) : "-"} />
                    <StatCard label="Ausgaben diesen Monat" value={money(info.month_spend_usd)} />
                    <StatCard label="Monatsbudget"
                              value={info.monthly_budget_usd ? money(info.monthly_budget_usd) : "kein Limit"}
                              warn={info.monthly_budget_remaining_usd === 0} />
                    <StatCard label="Modell" value={info.settings?.model || "-"} small />
                </div>
            )}

            {runs === null ? (
                <div className="flex justify-center p-8"><CircularProgress /></div>
            ) : runs.length === 0 ? (
                <div className="p-4 bg-slate-50 text-center">Noch keine Prüfläufe vorhanden.</div>
            ) : (
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell><b>Name</b></TableCell>
                            <TableCell><b>Art</b></TableCell>
                            <TableCell><b>Status</b></TableCell>
                            <TableCell><b>Fortschritt</b></TableCell>
                            <TableCell><b>Meldungen</b></TableCell>
                            <TableCell><b>Kosten</b></TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {runs.map((run) => {
                            const meta = RUN_STATUS_LABELS[run.status] || { label: run.status, color: "default" };
                            const percent = run.total_items
                                ? Math.round((run.processed_items / run.total_items) * 100) : 0;
                            return (
                                <TableRow key={run.id} hover style={{ cursor: "pointer" }}
                                          onClick={() => navigate("/admin/datenpruefung/" + run.id)}>
                                    <TableCell>{run.name}</TableCell>
                                    <TableCell>
                                        {run.mode === "link_only" ? "nur Links (kostenlos)" : "vollständig"}
                                    </TableCell>
                                    <TableCell><Chip size="small" label={meta.label} color={meta.color} /></TableCell>
                                    <TableCell style={{ minWidth: 160 }}>
                                        <LinearProgress variant="determinate" value={percent} />
                                        <span className="text-xs">
                                            {run.processed_items} / {run.total_items}
                                        </span>
                                    </TableCell>
                                    <TableCell>{run.flagged_items}</TableCell>
                                    <TableCell>
                                        {money(run.spent_usd)}
                                        {run.max_cost_usd ? (
                                            <span className="text-xs text-slate-500">
                                                {" "}/ {money(run.max_cost_usd)}
                                            </span>
                                        ) : null}
                                    </TableCell>
                                    <TableCell>
                                        {run.status === "draft" && (
                                            <Button size="small" startIcon={<Play size={14} />}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate("/admin/datenpruefung/" + run.id);
                                                    }}>
                                                Öffnen
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            )}

            {/* ── New run ─────────────────────────────────────────────────── */}
            <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Neue Prüfung anlegen</DialogTitle>
                <DialogContent>
                    {error && <Alert severity="error" className="mb-3">{error}</Alert>}
                    <TextField autoFocus fullWidth margin="dense" label="Name der Prüfung"
                               value={form.name}
                               onChange={(e) => setForm({ ...form, name: e.target.value })} />

                    <FormControl fullWidth margin="dense">
                        <InputLabel>Art der Prüfung</InputLabel>
                        <Select value={form.mode} label="Art der Prüfung"
                                renderValue={(value) => MODE_LABELS[value] || value}
                                onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                            <MenuItem value="link_only">
                                Nur Linkprüfung, kostenlos, findet tote und umgeleitete Quellen
                            </MenuItem>
                            <MenuItem value="full">
                                Vollständig, zusätzlich inhaltlicher Abgleich per Sprachmodell
                            </MenuItem>
                        </Select>
                    </FormControl>

                    <FormControl fullWidth margin="dense">
                        <InputLabel>Umfang</InputLabel>
                        <Select value={form.scope} label="Umfang"
                                renderValue={(value) => SCOPE_LABELS[value] || value}
                                onChange={(e) => setForm({ ...form, scope: e.target.value })}>
                            {SCOPES.map((scope) => (
                                <MenuItem key={scope.value} value={scope.value}>{scope.label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    {form.scope === "stale" && (
                        <TextField fullWidth margin="dense" type="number"
                                   label="Nicht geprüft seit (Tagen)" value={form.stale_days}
                                   onChange={(e) => setForm({ ...form, stale_days: Number(e.target.value) })} />
                    )}

                    <TextField fullWidth margin="dense" type="number"
                               label="Maximale Anzahl Angebote"
                               helperText="Älteste zuerst (nie geprüfte zuerst). Leer = alle Angebote im Umfang."
                               value={form.limit}
                               onChange={(e) => setForm({ ...form, limit: e.target.value })} />

                    {form.mode === "full" && (
                        <>
                            <FormControlLabel
                                control={<Switch checked={form.only_changed}
                                                 onChange={(e) => setForm({ ...form, only_changed: e.target.checked })} />}
                                label="Nur Angebote prüfen, deren Quellen sich geändert haben (spart Kosten)"
                            />
                            <TextField fullWidth margin="dense" type="number"
                                       label="Kostenobergrenze für diesen Lauf ($)"
                                       helperText="Der Lauf pausiert automatisch, sobald diese Grenze erreicht ist. Leer = Standardwert."
                                       value={form.max_cost_usd}
                                       onChange={(e) => setForm({ ...form, max_cost_usd: e.target.value })} />
                        </>
                    )}

                    <div className="mt-3 p-3 bg-slate-50">
                        {estimating ? (
                            <span className="text-sm">Schätzung wird berechnet …</span>
                        ) : estimate ? (
                            <>
                                <div className="text-sm">
                                    <b>{estimate.offer_count}</b> Angebote im Umfang.
                                    {" "}Geschätzte Kosten: <b>{money(estimate.estimated_cost_usd)}</b>
                                </div>
                                {/* The estimate uses the configured Preisfelder, which only
                                    describe one provider. What OpenRouter actually charged in
                                    the past is the more reliable number, so both are shown. */}
                                {estimate.measured_cost_usd != null && (
                                    <div className="text-sm mt-1">
                                        Nach bisherigen Läufen zu erwarten:{" "}
                                        <b>{money(estimate.measured_cost_usd)}</b>
                                        <span className="text-xs text-slate-600">
                                            {" "}({money(estimate.measured_per_offer_usd)} pro Angebot,
                                            gemessen an {estimate.measured_sample_size} Aufrufen)
                                        </span>
                                    </div>
                                )}
                                {estimate.note && (
                                    <div className="text-xs text-slate-600 mt-1">{estimate.note}</div>
                                )}
                            </>
                        ) : (
                            <span className="text-sm text-amber-700">
                                {estimateError
                                    ? "Schätzung nicht möglich: " + estimateError
                                    : "Keine Schätzung verfügbar."}
                            </span>
                        )}
                    </div>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDialogOpen(false)}>Abbrechen</Button>
                    <Button variant="contained" disabled={creating || !form.name.trim()}
                            onClick={handleCreate}>
                        Anlegen
                    </Button>
                </DialogActions>
            </Dialog>

            <SettingsDialog open={settingsOpen} info={info}
                            onClose={() => { setSettingsOpen(false); reload(); }} />
        </div>
    );
}

function StatCard({ label, value, warn, small }) {
    return (
        <div className={"p-3 border " + (warn ? "bg-amber-50 border-amber-300" : "bg-slate-50")}>
            <div className="text-xs text-slate-600">{label}</div>
            <div className={small ? "text-sm mt-1 break-all" : "text-xl mt-1"}>{value}</div>
        </div>
    );
}

const SETTING_LABELS = {
    model: "Modell für die inhaltliche Prüfung",
    price_input_per_mtok: "Preis Eingabe ($ / Mio. Token), nur für die Schätzung",
    price_output_per_mtok: "Preis Ausgabe ($ / Mio. Token), nur für die Schätzung",
    monthly_budget_usd: "Monatsbudget ($)",
    default_run_budget_usd: "Standard-Budget pro Lauf ($)",
    min_confidence: "Mindest-Konfidenz für eine Meldung (0 bis 1)",
    max_output_tokens: "Maximale Ausgabe-Token pro Angebot (inkl. Denk-Token bei Reasoning-Modellen)",
    reasoning_effort: "Denk-Aufwand: leer = Modellvorgabe, sonst low / medium / high",
    est_input_tokens_per_offer: "Geschätzte Eingabe-Token pro Angebot",
    est_output_tokens_per_offer: "Geschätzte Ausgabe-Token pro Angebot",
    worker_concurrency: "Gleichzeitig geprüfte Angebote (1 bis 5 sinnvoll)",
};

function SettingsDialog({ open, info, onClose }) {
    const [values, setValues] = useState({});
    const [saving, setSaving] = useState(false);

    // Seeded when the dialog opens, never afterwards. While a run is active the
    // page reloads the settings every 5 seconds and hands down a fresh object
    // each time; keying this on `info` made every poll overwrite whatever the
    // admin was typing.
    const latestInfo = useRef(info);
    latestInfo.current = info;
    useEffect(() => {
        if (open) setValues({ ...(latestInfo.current?.settings || {}) });
    }, [open]);

    const save = () => {
        setSaving(true);
        Api.updateDataCheckSettings(values).then(onClose).finally(() => setSaving(false));
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Einstellungen der Datenprüfung</DialogTitle>
            <DialogContent>
                <Alert severity="info" className="mb-3">
                    Das Modell lässt sich hier jederzeit wechseln, jeder Name, den OpenRouter kennt,
                    funktioniert. Die Preisfelder dienen nur der Vorab-Schätzung; abgerechnet wird
                    immer der tatsächlich von OpenRouter gemeldete Betrag.
                </Alert>
                <FormControl fullWidth margin="dense">
                    <InputLabel>Anbieterauswahl bei OpenRouter</InputLabel>
                    <Select value={values.provider_sort ?? "throughput"}
                            label="Anbieterauswahl bei OpenRouter"
                            onChange={(e) => setValues({ ...values, provider_sort: e.target.value })}>
                        {PROVIDER_SORTS.map((option) => (
                            <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
                {Object.keys(SETTING_LABELS).map((key) => (
                    <TextField key={key} fullWidth margin="dense" label={SETTING_LABELS[key]}
                               value={values[key] ?? ""}
                               onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
                ))}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Abbrechen</Button>
                <Button variant="contained" disabled={saving} onClick={save}>Speichern</Button>
            </DialogActions>
        </Dialog>
    );
}
