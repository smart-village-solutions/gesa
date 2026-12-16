import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Api from "../Api.js";
import {
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
} from "@mui/material";
import { Mail } from "react-feather";

export default function ReviewCampaignPage() {
    const [campaigns, setCampaigns] = useState(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [campaignName, setCampaignName] = useState("");
    const [creating, setCreating] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        Api.getReviewCampaigns().then(setCampaigns).catch(() => setCampaigns([]));
    }, []);

    const handleCreate = () => {
        if (!campaignName.trim()) return;
        setCreating(true);
        Api.createReviewCampaign(campaignName.trim()).then((res) => {
            setCreating(false);
            setDialogOpen(false);
            setCampaignName("");
            navigate("/admin/review-campaign/" + res.campaign_id);
        }).catch(() => setCreating(false));
    };

    return (
        <div style={{ textAlign: "left" }}>
            <div className="flex justify-between items-center">
                <div className="text-2xl">E-Mail Überprüfungskampagnen</div>
                <Button
                    variant="contained"
                    startIcon={<Mail size={16} />}
                    onClick={() => setDialogOpen(true)}
                >
                    Neue Kampagne erstellen
                </Button>
            </div>
            <div className="mt-2 mb-4">
                Erstellen Sie eine Kampagne, konfigurieren Sie sie und versenden Sie Überprüfungs-E-Mails an alle
                Angebote mit einer internen E-Mail-Adresse.
            </div>

            {campaigns === null ? (
                <div className="flex justify-center p-8"><CircularProgress /></div>
            ) : campaigns.length === 0 ? (
                <div className="p-4 bg-slate-50 text-center">Noch keine Kampagnen vorhanden.</div>
            ) : (
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell><b>Name</b></TableCell>
                            <TableCell><b>Erstellt am</b></TableCell>
                            <TableCell><b>Status</b></TableCell>
                            <TableCell><b>Versendet</b></TableCell>
                            <TableCell><b>Geöffnet</b></TableCell>
                            <TableCell><b>Öffnungsrate</b></TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {campaigns.map((c) => {
                            const openRate = c.total_sent > 0
                                ? Math.round(((c.opened_count ?? 0) / c.total_sent) * 100)
                                : 0;
                            return (
                                <TableRow key={c.id} hover style={{ cursor: "pointer" }}
                                    onClick={() => navigate("/admin/review-campaign/" + c.id)}>
                                    <TableCell>{c.name}</TableCell>
                                    <TableCell>{c.created_at}</TableCell>
                                    <TableCell>
                                        {c.status === "sent"
                                            ? <Chip label="Versendet" color="success" size="small" />
                                            : c.status === "sending"
                                                ? <Chip label="Wird gesendet…" color="warning" size="small" />
                                                : <Chip label="Entwurf" size="small" />
                                        }
                                    </TableCell>
                                    <TableCell>{c.status !== "draft" ? c.total_sent : "–"}</TableCell>
                                    <TableCell>{c.status !== "draft" ? (c.opened_count ?? 0) : "–"}</TableCell>
                                    <TableCell>{c.status !== "draft" ? openRate + "%" : "–"}</TableCell>
                                    <TableCell>
                                        <Button size="small" variant="outlined"
                                            onClick={(e) => { e.stopPropagation(); navigate("/admin/review-campaign/" + c.id); }}>
                                            Öffnen
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            )}

            <Dialog open={dialogOpen} onClose={() => { setDialogOpen(false); setCampaignName(""); }} fullWidth maxWidth="sm">
                <DialogTitle>Neue Kampagne erstellen</DialogTitle>
                <DialogContent>
                    <div className="mb-3 mt-1">
                        Geben Sie einen Namen für diese Kampagne ein. E-Mails werden noch <b>nicht</b> versendet —
                        das geschieht erst nach der Überprüfung auf der nächsten Seite.
                    </div>
                    <TextField
                        label="Kampagnenname"
                        fullWidth
                        value={campaignName}
                        onChange={(e) => setCampaignName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                        placeholder="z.B. Q1 2026 Überprüfung"
                        disabled={creating}
                        autoFocus
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => { setDialogOpen(false); setCampaignName(""); }}>Abbrechen</Button>
                    <Button variant="contained" onClick={handleCreate} disabled={creating || !campaignName.trim()}>
                        {creating ? <CircularProgress size={20} /> : "Erstellen"}
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}
