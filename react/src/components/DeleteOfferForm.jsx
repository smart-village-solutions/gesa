import {
    Alert,
    Autocomplete,
    Button,
    Dialog, DialogActions,
    DialogContent, DialogContentText,
    DialogTitle,
    Snackbar,
    TextField,
    Tooltip
} from "@mui/material";
import Api from "../Api.js";
import {useEffect, useState} from "react";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import {getFullOfferAddress, lifePhasesOptions} from "../utils.jsx";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HelpOutline from "@mui/icons-material/HelpOutline";
import {useFormik} from "formik";
import DSHints from "./DSHints.jsx";
import SuccessSnackbar from "./SuccessSnackbar.jsx";


export default function DeleteOfferForm({ offerId = null }) {
    const [openSnackbar, setOpenSnackbar] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState("");
    const [offerInfo, setOfferInfo] = useState(null)

    useEffect(() => {
        Api.getSelectedOfferInfosById(offerId).then((info) => setOfferInfo(info))
    }, [])

    const formik = useFormik({
        initialValues: {
            reason: '',
            external_name: '',
            external_email: '',
        },
        validate: (values) => {
            const errors = {};
            if (!values.reason) {
                errors.reason = "Der Grund für die Löschung darf nicht leer sein!";
            }
            if (!values.external_name) {
                errors.external_name = "Sie müssen Ihren Namen zur Erstellung einer Löschanfrage angeben!";
            }
            if (!values.external_email) {
                errors.external_email = "Sie müssen Ihre E-Mail zur Erstellung einer Löschanfrage angeben!";
            }
            if(values.external_email !== '' && !values.external_email.includes("@")) {
                errors.external_email = "Der E-Mail muss ein @ enthalten!";
            }
            return errors;
        },
        onSubmit: (values, {resetForm}) => {
            Api.createDeletionRequest(
                offerId,
                values.reason,
                values.external_name,
                values.external_email).then((result) => {
                result = JSON.parse(result)
                setOpenSnackbar(true)
                if (typeof result === "boolean" && result === true) {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Ihre Löschanfrage wurde erfolgreich eingegeicht!")
                } else {
                    setOpenSnackbar(true)
                    setSnackbarMessage("Es gab einen Fehler bei der Verarbeitung ihrer Anfrage!")
                }
                if (result) {
                    resetForm();
                }
            });
        },
    });

    return (
        <div style={{textAlign: "left"}}>
            <DSHints/>
            <form onSubmit={formik.handleSubmit}>
                {offerInfo &&<>
                    <div className={"text-lg mt-6"}>Zu löschendes Angebot</div>
                    {offerInfo.name && <p className={"mt-2"}><b>{offerInfo.name}</b></p>}
                    {getFullOfferAddress(offerInfo)}
                    {offerInfo.website && <p>{offerInfo.website}</p>}
                </>}
                <div className={"text-lg mt-6"}>Grund für die Löschanfrage & Weitere Details</div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        multiline
                        id="reason-input"
                        className={"bg-white"}
                        label="Grund für die Löschung"
                        variant="outlined"
                        required
                        name="reason"
                        value={formik.values.reason}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.reason && Boolean(formik.errors.reason)}
                        helperText={formik.touched.reason && formik.errors.reason}
                    />
                </div>
                <div>
                    <div className={"text-lg mt-6"}>
                        Informationen über Sie
                        <Tooltip
                            title={"Falls es Rückfragen zum Angebot gibt, würden wir Sie gerne kontaktieren."}
                            placement={"left"}>
                            <HelpOutline className={"ml-1"}/>
                        </Tooltip>
                    </div>
                    <div className={"mt-3"}>
                        <TextField
                            required
                            fullWidth
                            className={"bg-white"}
                            id="external-name-input"
                            label="Ihr Vor- und Nachname"
                            variant="outlined"
                            name="external_name"
                            value={formik.values.external_name}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.external_name && Boolean(formik.errors.external_name)}
                            helperText={formik.touched.external_name && formik.errors.external_name}
                        />
                    </div>
                    <div className={"mt-3"}>
                        <TextField
                            required
                            fullWidth
                            className={"bg-white"}
                            id="external-email-input"
                            label="Ihre Email"
                            variant="outlined"
                            name="external_email"
                            value={formik.values.external_email}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.external_email && Boolean(formik.errors.external_email)}
                            helperText={formik.touched.external_email && formik.errors.external_email}
                        />
                    </div>
                </div>
                <div>
                    <div className={"text-lg mt-6 mb-2"}>
                        Wichtiger Hinweis
                    </div>
                    <b>
                        Wenn Sie Ihr Angebot einreichen, erhalten Sie von uns aus Datenschutzgründen eine
                        Bestätigungsemail.
                        Bitte klicken Sie den enthaltenen Link, um Ihre E-Mail zu bestätigen. Nur dann dürfen wir
                        Ihre Anfrage bearbeiten.
                    </b>
                </div>
                <div className={"mt-6 mb-6 flex"}>
                    <Button type="submit" disabled={!formik.isValid}
                            variant="outlined">
                        Löschungsantrag einreichen
                    </Button>
                </div>
                <SuccessSnackbar openSnackbar={openSnackbar}
                                 setOpenSnackbar={setOpenSnackbar}
                                 message={snackbarMessage}/>
            </form>
        </div>
    )
}