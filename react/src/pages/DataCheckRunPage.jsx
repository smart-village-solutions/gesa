import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Api from "../Api.js";
import {
    Alert,
    Button,
    Chip,
    CircularProgress,
    LinearProgress,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
} from "@mui/material";
import { Flag, Play, Square } from "react-feather";
import { RUN_STATUS_LABELS, money } from "./DataCheckPage.jsx";

const SKIP_LABELS = {
    unchanged: "Quelle unverändert, nicht erneut geprüft",
    no_sources: "Keine prüfbare Quelle hinterlegt",
    no_readable_text: "Quelle lieferte keinen lesbaren Text",
    offer_deleted: "Angebot existiert nicht mehr",
};

const ITEM_STATUS = {
    pending: "offen",
    processing: "in Arbeit",
    done: "geprüft",
    skipped: "übersprungen",
    failed: "Fehler",
};

export default function DataCheckRunPage() {
    const { runId } = useParams();
    const [data, setData] = useState(null);
    const [page, setPage] = useState(1);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const navigate = useNavigate();

    // A failed refresh must keep the last good data. The poll below is keyed on
    // the run status, so dropping the data on a single network blip would tear
    // the interval down for good and leave the page on a spinner until the
    // browser is reloaded by hand.
    const reload = () => {
        Api.getCheckRun(runId, page)
            .then((fresh) => { setData(fresh); setLoadFailed(false); })
            .catch(() => setLoadFailed(true));
    };

    useEffect(reload, [runId, page]);

    useEffect(() => {
        const status = data?.run?.status;
        if (status !== "running" && status !== "cancelling") return;
        const timer = setInterval(reload, 4000);
        return () => clearInterval(timer);
    }, [data?.run?.status, page]);

    if (data === null) {
        // Only the very first load can land here, and then there is nothing to
        // keep showing - offer a retry instead of an endless spinner.
        if (loadFailed) {
            return (
                <Alert severity="error" className="m-4"
                       action={<Button size="small" onClick={reload}>Erneut versuchen</Button>}>
                    Der Lauf konnte nicht geladen werden.
                </Alert>
            );
        }
        return <div className="flex justify-center p-8"><CircularProgress /></div>;
    }

    const run = data.run;
    const meta = RUN_STATUS_LABELS[run.status] || { label: run.status, color: "default" };
    const percent = run.total_items ? Math.round((run.processed_items / run.total_items) * 100) : 0;
    const isActive = run.status === "running" || run.status === "cancelling";
    const canStart = ["draft", "paused_budget", "paused_no_credit", "failed"].includes(run.status);

    const act = (promise) => {
        setBusy(true);
        setError(null);
        promise
            .then(reload)
            .catch((err) => setError(err?.body?.detail || err?.detail || "Aktion fehlgeschlagen."))
            .finally(() => setBusy(false));
    };

    return (
        <div style={{ textAlign: "left" }}>
            <Button size="small" onClick={() => navigate("/admin/datenpruefung")}>
                ← Zurück zur Übersicht
            </Button>

            <div className="flex justify-between items-center mt-2">
                <div>
                    <div className="text-2xl">{run.name}</div>
                    <div className="text-sm text-slate-600">
                        {run.mode === "link_only" ? "Nur Linkprüfung (kostenlos)" : "Vollständige Prüfung"}
                        {" · "}{run.scope_description}
                        {run.model && run.mode !== "link_only" ? ` · ${run.model}` : ""}
                    </div>
                </div>
                <div className="flex gap-2 items-center">
                    <Chip label={meta.label} color={meta.color} />
                    {canStart && (
                        <Button variant="contained" startIcon={<Play size={16} />} disabled={busy}
                                onClick={() => act(Api.startCheckRun(runId))}>
                            {run.status === "draft" ? "Starten" : "Fortsetzen"}
                        </Button>
                    )}
                    {isActive && (
                        <Button variant="outlined" color="warning" startIcon={<Square size={16} />}
                                disabled={busy} onClick={() => act(Api.cancelCheckRun(runId))}>
                            Stoppen
                        </Button>
                    )}
                </div>
            </div>

            {error && <Alert severity="error" className="mt-3">{error}</Alert>}

            {loadFailed && (
                <Alert severity="warning" className="mt-3">
                    Die Anzeige konnte gerade nicht aktualisiert werden. Die Werte unten stammen
                    vom letzten erfolgreichen Abruf.
                </Alert>
            )}

            {run.last_error && !isActive && (
                <Alert severity={run.status === "done" ? "info" : "warning"} className="mt-3">
                    {run.last_error}
                    {run.status === "paused_no_credit" &&
                        " Die offenen Angebote bleiben in der Warteschlange. Nach dem Aufladen einfach fortsetzen."}
                    {run.status === "paused_budget" &&
                        " Budget erhöhen oder Lauf fortsetzen, um weiterzumachen."}
                </Alert>
            )}

            <div className="grid grid-cols-5 gap-3 my-4">
                <Stat label="Angebote" value={`${run.processed_items} / ${run.total_items}`} />
                <Stat label="Meldungen" value={run.flagged_items} />
                <Stat label="Fehler" value={run.failed_items} />
                <Stat label="Ausgegeben" value={money(run.spent_usd)} />
                <Stat label="Budget" value={run.max_cost_usd ? money(run.max_cost_usd) : "-"} />
            </div>

            <LinearProgress variant="determinate" value={percent} className="mb-4" />

            {run.status === "draft" && run.mode !== "link_only" && (
                <Alert severity="info" className="mb-4">
                    Geschätzte Kosten: <b>{money(run.est_cost_usd)}</b>. Vor dem Start wird geprüft,
                    ob das OpenRouter-Guthaben dafür ausreicht.
                </Alert>
            )}

            <div className="flex gap-2 mb-4">
                <Button variant="outlined" startIcon={<Flag size={16} />}
                        onClick={() => navigate("/admin/meldungen?run=" + runId)}>
                    Meldungen dieses Laufs prüfen ({run.flagged_items})
                </Button>
            </div>

            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell><b>Angebot</b></TableCell>
                        <TableCell><b>Ort</b></TableCell>
                        <TableCell><b>Status</b></TableCell>
                        <TableCell><b>Quellen</b></TableCell>
                        <TableCell><b>Meldungen</b></TableCell>
                        <TableCell><b>Kosten</b></TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {data.items.map((item) => (
                        <TableRow key={item.id} hover>
                            <TableCell>{item.offer_name || `#${item.offer_id}`}</TableCell>
                            <TableCell>{item.offer_city}</TableCell>
                            <TableCell>
                                {ITEM_STATUS[item.status] || item.status}
                                {item.skip_reason && (
                                    <div className="text-xs text-slate-500">
                                        {SKIP_LABELS[item.skip_reason] || item.skip_reason}
                                    </div>
                                )}
                                {item.error && (
                                    <div className="text-xs text-red-600">{item.error}</div>
                                )}
                            </TableCell>
                            <TableCell>{item.http_summary || "-"}</TableCell>
                            <TableCell>{item.flags_count || 0}</TableCell>
                            <TableCell>
                                {Number(item.cost_usd) ? money(item.cost_usd) : "-"}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>

            <div className="flex gap-2 mt-3">
                <Button size="small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Zurück</Button>
                <span className="self-center text-sm">Seite {page}</span>
                <Button size="small" disabled={data.items.length < data.page_size}
                        onClick={() => setPage(page + 1)}>Weiter</Button>
            </div>

        </div>
    );
}

function Stat({ label, value }) {
    return (
        <div className="p-3 bg-slate-50 border">
            <div className="text-xs text-slate-600">{label}</div>
            <div className="text-xl mt-1">{value}</div>
        </div>
    );
}
