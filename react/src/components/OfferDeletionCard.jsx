import {useState} from "react";
import {Alert, Button, IconButton, Snackbar} from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore.js";
import ExpandLess from "@mui/icons-material/ExpandLess.js";
import Api from "../Api.js";
import SuccessSnackbar from "./SuccessSnackbar.jsx";
import {getFullOfferAddress} from "../utils.jsx";
import NewOfferTableRow from "./NewOfferTableRow.jsx";
import DeletionDialog from "./DeletionDialog.jsx";

export default function OfferDeletionCard({deletionRequest}) {
    const [open, setOpen] = useState(false)
    const [deleted, setDeleted] = useState(false)
    const [openSnackbar, setOpenSnackbar] = useState(false)
    const [snackbarMessage, setSnackbarMessage] = useState("")
    const [openDialog, setOpenDialog] = useState(false)

    if(deleted) {
        return <div>
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    }

    function onDelete(reason, sendEmail) {
        Api.concludeDeletionRequest(deletionRequest.id, deletionRequest.offer_id, false, reason, sendEmail)
            .then((value) => {
                if (value) {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Vorschlag erfolgreich abgelehnt!")
                    setDeleted(true)
                } else {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Fehler: Es ist ein Problem aufgetreten")
                }
            })
    }

    return (
        <div key={deletionRequest.id} className={"w-full"}>
            <hr className={"mt-4"}/>
            <div className={"flex items-center mt-4"}>
                <div className={"flex"}>
                    {}
                    {"Löschanfrage"}
                    {" von "}
                    <div style={{color: "red"}}>&nbsp;EXTERN&nbsp;</div>
                    am&nbsp;
                    {new Date(deletionRequest.created).toLocaleString("de-DE")}
                </div>
                <div className={"ml-2 mr-1"}>
                    {deletionRequest.email_confirmed ?
                        <div className={"border bg-green-200 rounded-3xl p-1 pr-2 pl-2 text-sm"}>
                            Bestätigte E-Mail
                        </div>
                        :
                        <div className={"border bg-red-200 rounded-3xl p-1 pr-2 pl-2 text-sm"}>
                            Unbestätige E-Mail
                        </div>
                    }
                </div>
                <IconButton aria-label="delete" size="small" onClick={() => setOpen(!open)}>
                    {open ? <ExpandMore/> : <ExpandLess/>}
                </IconButton>
            </div>
            {open &&
                <div className={"w-full bg-slate-50 mt-3 p-3"}>
                    {deletionRequest && <>
                        <div className={"text-lg mt-1"}>Betroffenes Angebot</div>
                        {deletionRequest.name && <p className={"mt-2"}><b>{deletionRequest.name}</b></p>}
                        {getFullOfferAddress(deletionRequest)}
                        {deletionRequest.website && <p>{deletionRequest.website}</p>}
                        <div>
                            <a className={"link-blue"} href={deletionRequest.offer_url}>Alle Informationen</a>
                        </div>
                    </>}
                    <div className={"text-lg mt-6"}>Weitere Informationen</div>
                    <table className={"w-full mt-2"}>
                        <tr>
                            <th>Feld</th>
                            <th>Wert</th>
                        </tr>
                        <NewOfferTableRow label={"Antragsteller Name"} editValue={deletionRequest.external_name}/>
                        <NewOfferTableRow label={"Antragsteller E-Mail"} editValue={deletionRequest.external_email}/>
                        <NewOfferTableRow label={"Grund"} editValue={deletionRequest.reason}/>
                    </table>

                    <div className={"mt-5 flex w-full"}>
                        <Button variant="outlined"
                                color={"success"}
                                className={"w-1/2"}
                                onClick={() => Api.concludeDeletionRequest(deletionRequest.id, deletionRequest.offer_id, true, "", true)
                                    .then((value) => {
                                        if (value) {
                                            setOpenSnackbar(true)
                                            setSnackbarMessage("Angebot erfolgreich gelöscht!")
                                            setDeleted(true)
                                        } else {
                                            setOpenSnackbar(true)
                                            setSnackbarMessage("Fehler: Es ist ein Fehler aufgetreten")
                                        }
                                    })
                                }
                        >
                            Annehmen
                        </Button>
                        <div className={"m-1"}/>
                        <Button variant="outlined"
                                color={"error"}
                                className={"w-1/2"}
                                onClick={() => setOpenDialog(true)}
                        >
                            Ablehnen
                        </Button>
                    </div>
                    <DeletionDialog openDialog={openDialog}
                                    setOpenDialog={setOpenDialog}
                                    onAccept={onDelete}
                                    dialogTitle={"Löschanfrage ablehnen?"}
                                    dialogText={"Möchten Sie die Löschanfrage wirklich ablehnen?"}
                    />
                    <SuccessSnackbar openSnackbar={openSnackbar}
                                     setOpenSnackbar={setOpenSnackbar}
                                     message={snackbarMessage}/>
                </div>
            }
        </div>
    )
}