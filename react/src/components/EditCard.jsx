import {useState} from "react";
import {Alert, Button, Chip, IconButton, Snackbar} from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore.js";
import ExpandLess from "@mui/icons-material/ExpandLess.js";
import Api from "../Api.js";
import SuccessSnackbar from "./SuccessSnackbar.jsx";
import NewOfferTableRow from "./NewOfferTableRow.jsx";
import DeletionDialog from "./DeletionDialog.jsx";

export default function EditCard({edit}) {
    const [open, setOpen] = useState(false)
    const [deleted, setDeleted] = useState(false)
    const [openSnackbar, setOpenSnackbar] = useState(false)
    const [snackbarMessage, setSnackbarMessage] = useState("")
    const [openDialog, setOpenDialog] = useState(false)
    // TODO: Maybe add a link to the offer?

    if (deleted) {
        return <div>
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    }

    function EditOfferTableRow({label, editValue, offerValue, bold=false}) {
        // A NULL column in an edit is not a proposed change, it is a column the
        // edit does not touch: approve_edit keeps the stored value for every one
        // of them. Edits that carry only the changed fields (the data check and
        // the inline editor on "Angebote Überprüfen" both create those) would
        // otherwise show every untouched field as a green "-", reading as if
        // approval were about to empty the whole record.
        // An empty string is a different matter - that really does clear the
        // column - so it stays visible.
        if (editValue === null || editValue === undefined) {
            return <></>
        }

        offerValue = Array.isArray(offerValue) ? offerValue.join(", ") : offerValue
        editValue = Array.isArray(editValue) ? editValue.join(", ") : editValue
        offerValue = offerValue === null || offerValue === "" ? "-" : offerValue
        editValue = editValue === null || editValue === "" ? "-" : editValue

        return (
            <tr>
                <td>{bold ? <b>{label}</b> : label}</td>
                <td>{offerValue}</td>
                <td className={editValue !== offerValue ? "text-green-500" : ""}>
                    {bold ? <b>{editValue}</b> : editValue}
                </td>
            </tr>
        )
    }

    function onDelete(reason, sendEmail) {
        Api.deleteEdit(edit.id, reason, sendEmail)
            .then((value) => {
                if (value) {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Änderung erfolgreich gelöscht!")
                    setDeleted(true)
                } else {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Fehler: Es ist ein Problem aufgetreten")
                }
            })

    }

    return (
        <div key={edit.id} className={"w-full"}>
            <hr className={"mt-4"}/>
            <div className={"flex items-center mt-4"}>
                <div className={"flex"}>
                    {}
                    {edit.offer_id ? "Angebots-Anpassung" : "Neues Angebot"}
                    {" von "}
                    {edit.editor_name ? edit.editor_name : <div style={{color: "red"}}>&nbsp;EXTERN&nbsp;</div>}
                    {" am "}
                    {new Date(edit.created).toLocaleString("de-DE")}
                </div>
                <div className={"ml-2 mr-1"}>
                    {edit.email_confirmed ?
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
                    {edit.offer_id ?
                        <table className={"w-full"}>
                            <tr>
                                <th>Feld</th>
                                <th>Aktuell</th>
                                <th>Neu</th>
                            </tr>
                            <EditOfferTableRow label={"Name"} editValue={edit.name} offerValue={edit.offer.name}/>
                            <EditOfferTableRow label={"Subtitel"} editValue={edit.subtitle}
                                               offerValue={edit.offer.subtitle}/>
                            <EditOfferTableRow label={"Kurzbeschreibung"} editValue={edit.description}
                                               offerValue={edit.offer.description}/>
                            <EditOfferTableRow label={"Straße"} editValue={edit.street} offerValue={edit.offer.street}/>
                            <EditOfferTableRow label={"PLZ"} editValue={edit.zip_code}
                                               offerValue={edit.offer.zip_code}/>
                            <EditOfferTableRow label={"Stadt"} editValue={edit.city} offerValue={edit.offer.city}/>
                            <EditOfferTableRow label={"Ortsteil"} editValue={edit.district}
                                               offerValue={edit.offer.district}/>
                            <EditOfferTableRow label={"Kontaktperson"} editValue={edit.contact_person}
                                               offerValue={edit.offer.contact_person}/>
                            <EditOfferTableRow label={"Email"} editValue={edit.email} offerValue={edit.offer.email}/>
                            <EditOfferTableRow label={"Telefonnummer"} editValue={edit.telephone}
                                               offerValue={edit.offer.telephone}/>
                            <EditOfferTableRow label={"Mobile Telefonnummer"} editValue={edit.telephone_mobile}
                                               offerValue={edit.offer.telephone_mobile}/>
                            <EditOfferTableRow label={"Website"} editValue={edit.website}
                                               offerValue={edit.offer.website}/>
                            <EditOfferTableRow label={"Barrierefreiheit"} editValue={edit.barrier_free}
                                               offerValue={edit.offer.barrier_free}/>
                            <EditOfferTableRow label={"Kosten"} editValue={edit.cost} offerValue={edit.offer.cost}/>
                            <EditOfferTableRow label={"Öffnungszeiten"} editValue={edit.opening_hours}
                                               offerValue={edit.offer.opening_hours}/>
                            <EditOfferTableRow label={"Anbieter / Träger"} editValue={edit.provider}
                                               offerValue={edit.offer.provider}/>
                            <EditOfferTableRow label={"Lebensphasen"} editValue={edit.life_phase}
                                               offerValue={edit.offer.life_phase}/>
                            <EditOfferTableRow label={"Informationsquelle"} editValue={edit.information_source}
                                               offerValue={edit.offer.information_source}/>
                            <EditOfferTableRow label={"Interne Email"} editValue={edit.internal_email}
                                               offerValue={edit.offer.internal_email}/>
                            <EditOfferTableRow label={"Breitengrad"} editValue={edit.latitude}
                                               offerValue={edit.offer.latitude}/>
                            <EditOfferTableRow label={"Längengrad"} editValue={edit.longitude}
                                               offerValue={edit.offer.longitude}/>
                            <EditOfferTableRow label={"Kategorien"} editValue={edit.associated_categories}
                                               offerValue={edit.offer.associated_categories}/>
                            <EditOfferTableRow label={"Antragsteller Name"} editValue={edit.external_name}
                                               offerValue={edit.offer.external_name}  bold/>
                            <EditOfferTableRow label={"Antragsteller Email"} editValue={edit.external_email}
                                               offerValue={edit.offer.external_email}  bold/>
                        </table>
                        :
                        <table className={"w-full"}>
                            <tr>
                                <th>Feld</th>
                                <th>Wert</th>
                            </tr>
                            <NewOfferTableRow label={"Name"} editValue={edit.name}/>
                            <NewOfferTableRow label={"Subtitel"} editValue={edit.subtitle}/>
                            <NewOfferTableRow label={"Kurzbeschreibung"} editValue={edit.description}/>
                            <NewOfferTableRow label={"Straße"} editValue={edit.street}/>
                            <NewOfferTableRow label={"PLZ"} editValue={edit.zip_code}/>
                            <NewOfferTableRow label={"Stadt"} editValue={edit.city}/>
                            <NewOfferTableRow label={"Ortsteil"} editValue={edit.district}/>
                            <NewOfferTableRow label={"Kontaktperson"} editValue={edit.contact_person}/>
                            <NewOfferTableRow label={"Email"} editValue={edit.email}/>
                            <NewOfferTableRow label={"Telefonnummer"} editValue={edit.telephone}/>
                            <NewOfferTableRow label={"Mobile Telefonnummer"} editValue={edit.telephone_mobile}/>
                            <NewOfferTableRow label={"Website"} editValue={edit.website}/>
                            <NewOfferTableRow label={"Barrierefreiheit"} editValue={edit.barrier_free}/>
                            <NewOfferTableRow label={"Kosten"} editValue={edit.cost}/>
                            <NewOfferTableRow label={"Öffnungszeiten"} editValue={edit.opening_hours}/>
                            <NewOfferTableRow label={"Anbieter / Träger"} editValue={edit.provider}/>
                            <NewOfferTableRow label={"Lebensphasen"} editValue={edit.life_phase}/>
                            <NewOfferTableRow label={"Informationsquelle"} editValue={edit.information_source}/>
                            <NewOfferTableRow label={"Interne Email"} editValue={edit.internal_email}/>
                            <NewOfferTableRow label={"Breitengrad"} editValue={edit.latitude}/>
                            <NewOfferTableRow label={"Längengrad"} editValue={edit.longitude}/>
                            <NewOfferTableRow label={"Kategorien"} editValue={edit.associated_categories}/>
                            <NewOfferTableRow label={"Antragsteller Name"} editValue={edit.external_name} bold/>
                            <NewOfferTableRow label={"Antragsteller Email"} editValue={edit.external_email} bold/>
                        </table>
                    }
                    <div className={"mt-5 flex w-full"}>
                        <Button variant="outlined"
                                color={"success"}
                                className={"w-1/2"}
                                onClick={() => Api.approveEdit(edit.id)
                                    .then((value) => {
                                        if (value) {
                                            setOpenSnackbar(true)
                                            setSnackbarMessage("Änderung erfolgreich eingefügt!")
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
                                    dialogTitle={edit.offer_id ? "Änderungsvorschlag ablehnen?" : "Angebotvorschlag ablehnen?"}
                                    dialogText={edit.offer_id ? "Möchten Sie den Änderungsvorschlag wirklich ablehnen?" :
                                                                "Möchten Sie den Angebotsvorschlag wirklich ablehnen?"}
                    />
                    <SuccessSnackbar openSnackbar={openSnackbar}
                                     setOpenSnackbar={setOpenSnackbar}
                                     message={snackbarMessage}/>
                </div>
            }
        </div>
    )
}