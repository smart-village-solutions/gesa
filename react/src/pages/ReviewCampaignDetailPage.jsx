import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
    LinearProgress,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TablePagination,
    TextField,
} from "@mui/material";
import { ArrowLeft, Eye, Send, ArrowRight, ChevronRight } from "react-feather";

function FunnelStage({ value, label, sub, highlight }) {
    return (
        <div className={`text-center px-5 py-4 rounded ${highlight ? "bg-blue-50 border border-blue-200" : "bg-slate-50"}`}
             style={{ minWidth: 110 }}>
            <div className="text-3xl font-bold">{value}</div>
            <div className="text-sm text-gray-600 mt-1 font-medium">{label}</div>
            {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
        </div>
    );
}

function FunnelArrow({ dropped, droppedLabel }) {
    return (
        <div className="flex flex-col items-center justify-center px-1" style={{ minWidth: 56 }}>
            <ChevronRight size={22} className="text-gray-400" />
            {dropped > 0 && (
                <div className="text-xs text-gray-400 mt-1 text-center leading-tight">
                    <span className="font-semibold">{dropped}</span><br />{droppedLabel}
                </div>
            )}
        </div>
    );
}

function OutcomeBox({ value, label, color }) {
    const colors = {
        green: "bg-green-50 border border-green-200 text-green-700",
        blue: "bg-blue-50 border border-blue-200 text-blue-700",
        gray: "bg-slate-50 border border-slate-200 text-gray-500",
    };
    return (
        <div className={`text-center px-4 py-3 rounded ${colors[color]}`} style={{ minWidth: 130 }}>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-xs mt-1 font-medium">{label}</div>
        </div>
    );
}

export default function ReviewCampaignDetailPage() {
    const { campaignId } = useParams();
    const navigate = useNavigate();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(0); // MUI TablePagination is 0-indexed
    const [pageSize, setPageSize] = useState(50);

    // preview
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewHtml, setPreviewHtml] = useState(null);

    // test email
    const [testEmail, setTestEmail] = useState("");
    const [testSending, setTestSending] = useState(false);
    const [testResult, setTestResult] = useState(null);

    // launch
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [launching, setLaunching] = useState(false);
    const [launchError, setLaunchError] = useState(null);

    // recipients pagination (draft view, client-side)
    const [recipPage, setRecipPage] = useState(0);
    const [recipPageSize, setRecipPageSize] = useState(50);

    // auto-refresh ref for sending state
    const pollRef = useRef(null);

    const load = (p = page) => {
        setLoading(true);
        Api.getReviewCampaignDetails(campaignId, p + 1, pageSize)
            .then((res) => { setData(res); setLoading(false); })
            .catch(() => setLoading(false));
    };

    useEffect(() => { load(); }, [campaignId, page, pageSize]);

    // Auto-refresh while campaign is sending
    useEffect(() => {
        if (data?.campaign?.status === "sending") {
            pollRef.current = setInterval(() => {
                Api.getReviewCampaignDetails(campaignId, page + 1, pageSize)
                    .then((res) => setData(res));
            }, 5000);
        }
        return () => { if (pollRef.current) clearInterval(pollRef.current); };
    }, [data?.campaign?.status, campaignId, page, pageSize]);

    const handleSendTest = () => {
        if (!testEmail.trim()) return;
        setTestSending(true);
        setTestResult(null);
        Api.sendTestEmail(campaignId, testEmail.trim())
            .then(() => { setTestSending(false); setTestResult("ok"); })
            .catch(() => { setTestSending(false); setTestResult("error"); });
    };

    const handleLaunch = () => {
        setLaunching(true);
        setLaunchError(null);
        Api.launchReviewCampaign(campaignId)
            .then(() => { setConfirmOpen(false); setLaunching(false); load(); })
            .catch(() => {
                setLaunching(false);
                setLaunchError("Fehler beim Starten der Kampagne. Bitte versuchen Sie es erneut.");
            });
    };

    if (loading && !data) return <div className="flex justify-center p-12"><CircularProgress /></div>;
    if (!data) return <div className="p-4">Kampagne nicht gefunden.</div>;

    const { campaign, recipient_count, recipients, unreachable, stats, emails, total_emails } = data;
    const isSent = campaign.status === "sent";
    const isSending = campaign.status === "sending";
    const isDraft = campaign.status === "draft";

    // Stats from backend
    const totalQueued = stats?.total || 0;
    const sentCount = stats?.sent_count || 0;
    const openedCount = stats?.opened_count || 0;
    const clickedCount = stats?.clicked_count || 0;
    const confirmedCount = stats?.confirmed_count || 0;
    const editSubmittedCount = stats?.edit_submitted_count || 0;
    const noReactionCount = Math.max(0, sentCount - openedCount);
    const openedNoClick = Math.max(0, openedCount - clickedCount);
    const clickedNoOutcome = Math.max(0, clickedCount - confirmedCount - editSubmittedCount);
    const pct = (n) => sentCount > 0 ? Math.round((n / sentCount) * 100) + "%" : "\u2014";
    const sendProgress = totalQueued > 0 ? Math.round((sentCount / totalQueued) * 100) : 0;

    const statusChip = isSent
        ? <Chip label="Versendet" color="success" />
        : isSending
            ? <Chip label="Wird gesendet…" color="warning" />
            : <Chip label="Entwurf" color="default" />;

    return (
        <div style={{ textAlign: "left" }}>
            {/* Header */}
            <div className="flex items-center gap-3 mb-1">
                <button onClick={() => navigate("/admin/review-campaign")}
                    className="text-gray-500 hover:text-gray-800 flex items-center gap-1 text-sm">
                    <ArrowLeft size={16} /> Alle Kampagnen
                </button>
            </div>
            <div className="flex justify-between items-start mb-6">
                <div>
                    <div className="text-2xl">{campaign.name}</div>
                    <div className="text-gray-500 text-sm mt-1">Erstellt am {campaign.created_at}</div>
                </div>
                {statusChip}
            </div>

            {/* === SENDING PROGRESS === */}
            {isSending && (
                <div className="mb-8 p-5 bg-white border border-slate-200 rounded">
                    <div className="font-semibold mb-2">E-Mails werden gesendet&hellip;</div>
                    <div className="flex items-center gap-3 mb-2">
                        <LinearProgress variant="determinate" value={sendProgress}
                            sx={{ flexGrow: 1, height: 10, borderRadius: 5 }} />
                        <span className="text-sm font-medium whitespace-nowrap">
                            {sentCount} / {totalQueued}
                        </span>
                    </div>
                    <div className="text-xs text-gray-500">
                        Die Seite aktualisiert sich automatisch alle 5 Sekunden.
                    </div>
                </div>
            )}

            {/* === SENT / SENDING ANALYTICS === */}
            {(isSent || isSending) && sentCount > 0 && (
                <>
                    {/* Funnel */}
                    <div className="mb-8 p-5 bg-white border border-slate-200 rounded">
                        {/* Main pipeline */}
                        <div className="flex items-center flex-wrap gap-y-4 mb-5">
                            <FunnelStage value={sentCount} label="Versendet" />
                            <FunnelArrow dropped={noReactionCount} droppedLabel="keine Reaktion" />
                            <FunnelStage value={openedCount} label="Geöffnet" sub={pct(openedCount) + " Öffnungsrate"} highlight />
                            <FunnelArrow dropped={openedNoClick} droppedLabel="kein Klick" />
                            <FunnelStage value={clickedCount} label="Link geklickt" sub={pct(clickedCount) + " Klickrate"} highlight />
                            <div className="flex items-center px-2 text-gray-300">
                                <ArrowRight size={18} />
                            </div>
                            {/* Outcomes */}
                            <div className="flex flex-col gap-2">
                                <OutcomeBox value={editSubmittedCount} label="Änderungen eingereicht" color="blue" />
                                <OutcomeBox value={confirmedCount} label="Keine Änderung" color="green" />
                                {clickedNoOutcome > 0 && (
                                    <OutcomeBox value={clickedNoOutcome} label="Keine weitere Reaktion" color="gray" />
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Email list with pagination */}
                    <div className="font-semibold mb-2">Versendete E-Mails</div>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell><b>Angebot</b></TableCell>
                                <TableCell><b>E-Mail</b></TableCell>
                                <TableCell><b>Versendet am</b></TableCell>
                                <TableCell><b>Ge&ouml;ffnet am</b></TableCell>
                                <TableCell><b>Geklickt am</b></TableCell>
                                <TableCell><b>&Auml;nderungen am</b></TableCell>
                                <TableCell><b>Keine &Auml;nderung am</b></TableCell>
                                <TableCell><b>Status</b></TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {emails.map((e) => (
                                <TableRow key={e.id}>
                                    <TableCell>{e.offer_name ?? "\u2013"}</TableCell>
                                    <TableCell>{e.recipient_email}</TableCell>
                                    <TableCell>{e.sent_at ?? <Chip label="Wartend" size="small" variant="outlined" />}</TableCell>
                                    <TableCell>{e.opened_at ?? "\u2013"}</TableCell>
                                    <TableCell>{e.clicked_at ?? "\u2013"}</TableCell>
                                    <TableCell>{e.edit_submitted_at ?? "\u2013"}</TableCell>
                                    <TableCell>{e.confirmed_at ?? "\u2013"}</TableCell>
                                    <TableCell>
                                        {!e.sent_at
                                            ? <Chip label="Wartend" size="small" />
                                            : e.edit_submitted_at
                                                ? <Chip label="Änderungen eingereicht" color="primary" size="small" />
                                                : e.confirmed_at
                                                    ? <Chip label="Keine Änderung" color="success" size="small" />
                                                    : e.clicked_at
                                                        ? <Chip label="Geklickt" size="small" variant="outlined" color="primary" />
                                                        : e.opened_at
                                                            ? <Chip label="Geöffnet" size="small" variant="outlined" />
                                                            : <Chip label="Keine Reaktion" size="small" />
                                        }
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    <TablePagination
                        component="div"
                        count={total_emails || 0}
                        page={page}
                        onPageChange={(_, newPage) => setPage(newPage)}
                        rowsPerPage={pageSize}
                        onRowsPerPageChange={(e) => { setPageSize(parseInt(e.target.value, 10)); setPage(0); }}
                        rowsPerPageOptions={[25, 50, 100]}
                        labelRowsPerPage="Zeilen pro Seite:"
                    />
                </>
            )}

            {/* === DRAFT VIEW === */}
            {isDraft && (
                <div className="p-4 bg-slate-50 rounded">
                    <div className="font-semibold mb-1">Vor dem Versand</div>
                    <div className="text-sm text-gray-600 mb-4">
                        Diese Kampagne w&uuml;rde eine E-Mail an <b>{recipient_count} Angebote</b> versenden.
                    </div>

                    {/* Preview */}
                    <div className="mb-5">
                        <div className="font-medium text-sm mb-2">E-Mail Vorschau</div>
                        <Button variant="outlined" size="small" startIcon={<Eye size={14} />}
                            onClick={() => {
                                setPreviewOpen(true);
                                if (!previewHtml) {
                                    Api.getReviewCampaignPreview(campaignId).then(setPreviewHtml);
                                }
                            }}>
                            Vorschau anzeigen
                        </Button>
                    </div>

                    {/* Test email */}
                    <div className="mb-5">
                        <div className="font-medium text-sm mb-2">Test-E-Mail senden</div>
                        <div className="flex gap-2 items-center">
                            <TextField
                                size="small"
                                label="E-Mail-Adresse"
                                value={testEmail}
                                onChange={(e) => { setTestEmail(e.target.value); setTestResult(null); }}
                                placeholder="ihre@email.de"
                                style={{ width: 280 }}
                            />
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={testSending ? <CircularProgress size={14} /> : <Send size={14} />}
                                onClick={handleSendTest}
                                disabled={testSending || !testEmail.trim()}
                            >
                                Test senden
                            </Button>
                        </div>
                        {testResult === "ok" && (
                            <Alert severity="success" className="mt-2" style={{ maxWidth: 420 }}>
                                Test-E-Mail wurde an {testEmail} gesendet.
                            </Alert>
                        )}
                        {testResult === "error" && (
                            <Alert severity="error" className="mt-2" style={{ maxWidth: 420 }}>
                                Fehler beim Versenden der Test-E-Mail.
                            </Alert>
                        )}
                    </div>

                    {/* Launch */}
                    <Button variant="contained" color="primary" startIcon={<Send size={16} />}
                        onClick={() => setConfirmOpen(true)}>
                        Kampagne starten
                    </Button>

                    {/* Unreachable offers warning */}
                    {unreachable && unreachable.length > 0 && (
                        <div className="mt-6">
                            <Alert severity="warning">
                                <b>{unreachable.length} Angebote</b> haben weder eine interne noch eine öffentliche
                                E-Mail-Adresse und werden nicht kontaktiert.
                            </Alert>
                            <details className="mt-2 text-sm">
                                <summary className="cursor-pointer text-gray-600 hover:text-gray-800">
                                    Nicht erreichbare Angebote anzeigen
                                </summary>
                                <ul className="mt-1 ml-4 list-disc text-gray-600">
                                    {unreachable.map(o => <li key={o.id}>{o.name}</li>)}
                                </ul>
                            </details>
                        </div>
                    )}

                    {/* Recipients table */}
                    {recipients && recipients.length > 0 && (
                        <div className="mt-6">
                            <div className="font-semibold mb-2">Empfänger ({recipient_count})</div>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell><b>Angebot</b></TableCell>
                                        <TableCell><b>Interne E-Mail</b></TableCell>
                                        <TableCell><b>Öffentliche E-Mail</b></TableCell>
                                        <TableCell><b>Wird gesendet an</b></TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {recipients
                                        .slice(recipPage * recipPageSize, recipPage * recipPageSize + recipPageSize)
                                        .map((r) => (
                                        <TableRow key={r.id}>
                                            <TableCell>{r.name}</TableCell>
                                            <TableCell>{r.internal_email || "–"}</TableCell>
                                            <TableCell>{r.email || "–"}</TableCell>
                                            <TableCell>
                                                <span className="font-medium">{r.resolved_email}</span>
                                                {r.internal_email && r.internal_email === r.resolved_email
                                                    ? <Chip label="Intern" size="small" className="ml-2" />
                                                    : <Chip label="Fallback" size="small" color="warning" className="ml-2" />
                                                }
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <TablePagination
                                component="div"
                                count={recipients.length}
                                page={recipPage}
                                onPageChange={(_, newPage) => setRecipPage(newPage)}
                                rowsPerPage={recipPageSize}
                                onRowsPerPageChange={(e) => { setRecipPageSize(parseInt(e.target.value, 10)); setRecipPage(0); }}
                                rowsPerPageOptions={[25, 50, 100]}
                                labelRowsPerPage="Zeilen pro Seite:"
                            />
                        </div>
                    )}
                </div>
            )}

            {/* Preview dialog */}
            <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle>E-Mail Vorschau</DialogTitle>
                <DialogContent style={{ padding: 0 }}>
                    {previewHtml
                        ? <iframe
                            srcDoc={previewHtml}
                            title="E-Mail Vorschau"
                            style={{ width: "100%", height: "70vh", border: "none" }}
                          />
                        : <div className="flex justify-center p-8"><CircularProgress /></div>
                    }
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPreviewOpen(false)}>Schlie&szlig;en</Button>
                </DialogActions>
            </Dialog>

            {/* Launch confirmation dialog */}
            <Dialog open={confirmOpen} onClose={() => !launching && setConfirmOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Kampagne wirklich starten?</DialogTitle>
                <DialogContent>
                    <Alert severity="warning" className="mb-3">
                        Diese Aktion kann nicht r&uuml;ckg&auml;ngig gemacht werden.
                    </Alert>
                    <p>
                        Es werden jetzt <b>{recipient_count} E-Mails</b> in die Warteschlange gestellt und nach
                        und nach versendet. Stellen Sie sicher, dass Sie die Vorschau gepr&uuml;ft und eine
                        Test-E-Mail gesendet haben.
                    </p>
                    {launchError && <Alert severity="error" className="mt-3">{launchError}</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmOpen(false)} disabled={launching}>Abbrechen</Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleLaunch}
                        disabled={launching}
                        startIcon={launching ? <CircularProgress size={16} /> : <Send size={16} />}
                    >
                        {launching ? "Wird gestartet\u2026" : `${recipient_count} E-Mails jetzt senden`}
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}
