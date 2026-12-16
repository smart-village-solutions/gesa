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
import InformationSourceField from "./InformationSourceField.jsx";

/** Drop blank lines from the multi-line Informationsquelle before saving. */
function cleanInformationSource(value) {
    return (value || "")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join("\n");
}
import {useEffect, useState} from "react";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import {lifePhasesOptions} from "../utils.jsx";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HelpOutline from "@mui/icons-material/HelpOutline";
import {useFormik} from "formik";
import DSHints from "./DSHints.jsx";
import SuccessSnackbar from "./SuccessSnackbar.jsx";


export default function OfferForm({
                                      offerToEdit = null,
                                      headline = "",
                                      submitButtonText = "",
                                      submitSuccessMessage = "",
                                      submitErrorMessage = "",
                                      isExtern = false,
                                      reviewToken = null,
                                      extraButtons = null
                                  }) {
    const [openSnackbar, setOpenSnackbar] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState("");
    const [showHints, setShowHints] = useState(false)

    const [selectedCategories, setSelectedCategories] = useState(offerToEdit? offerToEdit.selected_categories : [])
    const [lifePhase, setLifePhase] = useState(offerToEdit? offerToEdit.life_phase : [])

    const [categories, setCategories] = useState(null)
    const [offerNames, setOfferNames] = useState(null)
    const [openDialog, setOpenDialog] = useState(false)

    const [cityOptions, setCityOptions] = useState([])
    const [city, setCity] = useState(offerToEdit? offerToEdit.city : null)

    useEffect(() => {
        Api.getCategoryTree().then((categories) => setCategories(categories))
        Api.getOffers().then((offers) => setOfferNames(offers.map((offer) => offer.name)))
        Api.getAllCities().then((cities) => setCityOptions(cities.map((city) => city.city)))
    }, [])

    const formik = useFormik({
        initialValues: {
            name: offerToEdit && offerToEdit.name ? offerToEdit.name : '',
            subtitle: offerToEdit && offerToEdit.subtitle ? offerToEdit.subtitle : '',
            description: offerToEdit && offerToEdit.description ? offerToEdit.description : '',
            street: offerToEdit && offerToEdit.street ? offerToEdit.street : '',
            zip_code: offerToEdit && offerToEdit.zip_code ? offerToEdit.zip_code : '',
            district: offerToEdit && offerToEdit.district ? offerToEdit.district : '',
            contact_person: offerToEdit && offerToEdit.contact_person ? offerToEdit.contact_person : '',
            email: offerToEdit && offerToEdit.email ? offerToEdit.email : '',
            telephone: offerToEdit && offerToEdit.telephone ? offerToEdit.telephone : '',
            telephone_mobile: offerToEdit && offerToEdit.telephone_mobile ? offerToEdit.telephone_mobile : '',
            website: offerToEdit && offerToEdit.website ? offerToEdit.website : '',
            latitude: offerToEdit && offerToEdit.latitude ? offerToEdit.latitude : '',
            longitude: offerToEdit && offerToEdit.longitude ? offerToEdit.longitude : '',
            barrier_free: offerToEdit && offerToEdit.barrier_free ? offerToEdit.barrier_free : '',
            opening_hours: offerToEdit && offerToEdit.opening_hours ? offerToEdit.opening_hours : '',
            cost: offerToEdit && offerToEdit.cost ? offerToEdit.cost : '',
            provider: offerToEdit && offerToEdit.provider ? offerToEdit.provider : '',
            information_source: offerToEdit && offerToEdit.information_source && offerToEdit.information_source ? offerToEdit.information_source : '',
            internal_email: offerToEdit && offerToEdit.internal_email && (offerToEdit.internal_email && !isExtern) ? offerToEdit.internal_email : '',
            external_name: offerToEdit && offerToEdit.external_name && offerToEdit.external_name ? offerToEdit.external_name : '',
            external_email: offerToEdit && offerToEdit.external_email && offerToEdit.external_email ? offerToEdit.external_email : '',
        },
        validate: (values) => {
            const errors = {};
            if (!values.name) {
                errors.name = "Der Name darf nicht leer sein!";
            }
            if(offerNames.includes(values.name) && offerToEdit === null) {
                // TODO: This should probably also take existing edits / unconfirmed new offers into account
                errors.name = "Der Name muss einzigartig sein!";
            }
            if(values.latitude !== '' && (!values.latitude.includes(".") || values.latitude.length < 9)) {
                errors.latitude = "Der Breitengrad muss einen Punkt und mindestens 6 Dezimalstellen haben!";
            }
            if(values.longitude !== '' && (!values.longitude.includes(".") || values.longitude.length < 9)) {
                errors.longitude = "Der Längengrad muss einen Punkt und mindestens 6 Dezimalstellen haben!";
            }
            if(values.email !== '' && !values.email.includes("@")) {
                errors.email = "Der E-Mail muss ein @ enthalten!";
            }
            if(values.internal_email !== '' && !values.internal_email.includes("@")) {
                errors.internal_email = "Der E-Mail muss ein @ enthalten!";
            }
            return errors;
        },
        onSubmit: (values, { resetForm }) => {
            Api.createEdit(
                offerToEdit ? offerToEdit.id : null,
                values.name,
                values.subtitle,
                values.description,
                values.street,
                values.zip_code,
                city,
                values.district,
                values.contact_person,
                values.email,
                values.telephone,
                values.telephone_mobile,
                values.website,
                values.barrier_free,
                values.cost,
                values.opening_hours,
                values.provider,
                lifePhase,
                cleanInformationSource(values.information_source),
                values.internal_email,
                values.longitude,
                values.latitude,
                selectedCategories,
                values.external_name,
                values.external_email,
                reviewToken).then((result) => {
                    result = JSON.parse(result)
                    setOpenSnackbar(true)
                    if(typeof result === "boolean" && result === true) {
                        setOpenSnackbar(true)
                        setSnackbarMessage(submitSuccessMessage)
                    }
                    else {
                        setOpenSnackbar(true)
                        setSnackbarMessage(submitErrorMessage)
                    }
                    if(result) {
                        resetForm();
                    }
            }).catch(() => {
                // createEdit now rejects on a non-2xx response; without this the
                // form would fail silently and the entry would be lost.
                setOpenSnackbar(true)
                setSnackbarMessage(submitErrorMessage)
            });
        },
    });

    return (
        <div style={{textAlign: "left"}}>
            <div className={"text-2xl"}>
                {headline}
            </div>
            <div className={"mt-4"}>
                <div onClick={() => setShowHints(!showHints)}>
                    Hinweise zur Formatierung der Felder
                    {showHints ? <ExpandLess/> : <ExpandMore/>}
                </div>
                {showHints &&
                    <div className={"ml-4"}>
                        <li>Alle Personennamen sind in dem Format "Vorname Nachname" einzutragen</li>
                        <li>Alle weiteren Informationen zu einer Adresse werden zur Straße eingetragen</li>
                        <li>Buchstaben in Hausnummern sollten groß geschrieben werden</li>
                        <li>Telefonnummern werden automatisch formatiert nach der Eintragung</li>
                        <li>Die interne Email wird nicht nach außen angezeigt</li>
                        <li>Wenn kein Wert vorhanden ist, wird das Feld leer gelassen, kein Minus oder ähnliche
                            Symbole
                        </li>
                    </div>
                }
            </div>
            <DSHints />
            <form onSubmit={formik.handleSubmit}>
                <div className={"text-lg mt-6"}>Basisinformationen</div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="name-input"
                        className={"bg-white"}
                        label="Angebotsname"
                        variant="outlined"
                        required
                        name="name"
                        value={formik.values.name}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.name && Boolean(formik.errors.name)}
                        helperText={formik.touched.name && formik.errors.name}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="subtitle-input"
                        className={"bg-white"}
                        label="Subtitel"
                        variant="outlined"
                        name="subtitle"
                        value={formik.values.subtitle}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.subtitle && Boolean(formik.errors.subtitle)}
                        helperText={formik.touched.subtitle && formik.errors.subtitle}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="short-description-input"
                        className={"bg-white"}
                        label="Kurzbeschreibung"
                        variant="outlined"
                        name="description"
                        value={formik.values.description}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.description && Boolean(formik.errors.description)}
                        helperText={formik.touched.description && formik.errors.description}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="street-input"
                        className={"bg-white"}
                        label="Straße"
                        variant="outlined"
                        name="street"
                        value={formik.values.street}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.street && Boolean(formik.errors.street)}
                        helperText={formik.touched.street && formik.errors.street}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="plz-input"
                        className={"bg-white"}
                        label="PLZ"
                        variant="outlined"
                        type={"number"}
                        name="zip_code"
                        value={formik.values.zip_code}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.zip_code && Boolean(formik.errors.zip_code)}
                        helperText={formik.touched.zip_code && formik.errors.zip_code}
                    />
                </div>
                <div className={"mt-3"}>
                    <Autocomplete
                        disablePortal
                        freeSolo
                        className={"bg-white"}
                        id="life-phase-input"
                        options={cityOptions}
                        fullWidth
                        value={city}
                        onChange={(event, value) => setCity(value)}
                        // freeSolo only fires onChange on Enter or when a suggestion is
                        // picked, so a typed city would otherwise be lost on Tab/click.
                        onInputChange={(event, value) => setCity(value || null)}
                        renderInput={(params) => <TextField {...params} label="Stadt"/>}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="district-input"
                        className={"bg-white"}
                        label="Ortsteil"
                        variant="outlined"
                        name="district"
                        value={formik.values.district}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.district && Boolean(formik.errors.district)}
                        helperText={formik.touched.district && formik.errors.district}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="contact-person-input"
                        className={"bg-white"}
                        label="Kontaktperson (Vorname Nachname)"
                        variant="outlined"
                        name="contact_person"
                        value={formik.values.contact_person}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.contact_person && Boolean(formik.errors.contact_person)}
                        helperText={formik.touched.contact_person && formik.errors.contact_person}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="email-input"
                        className={"bg-white"}
                        label="Email"
                        variant="outlined"
                        name="email"
                        value={formik.values.email}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.email && Boolean(formik.errors.email)}
                        helperText={formik.touched.email && formik.errors.email}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="telephone-input"
                        className={"bg-white"}
                        label="Telefonnummer"
                        variant="outlined"
                        name="telephone"
                        value={formik.values.telephone}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.telephone && Boolean(formik.errors.telephone)}
                        helperText={formik.touched.telephone && formik.errors.telephone}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="telephone-mobile-input"
                        className={"bg-white"}
                        label="Mobile Telefonnummer"
                        variant="outlined"
                        name="telephone_mobile"
                        value={formik.values.telephone_mobile}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.telephone_mobile && Boolean(formik.errors.telephone_mobile)}
                        helperText={formik.touched.telephone_mobile && formik.errors.telephone_mobile}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="website-input"
                        className={"bg-white"}
                        label="Webseite"
                        variant="outlined"
                        name="website"
                        value={formik.values.website}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.website && Boolean(formik.errors.website)}
                        helperText={formik.touched.website && formik.errors.website}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="barrier-input"
                        className={"bg-white"}
                        label="Barrierefreiheit"
                        variant="outlined"
                        name="barrier_free"
                        value={formik.values.barrier_free}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.barrier_free && Boolean(formik.errors.barrier_free)}
                        helperText={formik.touched.barrier_free && formik.errors.barrier_free}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="cost-input"
                        className={"bg-white"}
                        label="Kosten"
                        variant="outlined"
                        name="cost"
                        value={formik.values.cost}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.cost && Boolean(formik.errors.cost)}
                        helperText={formik.touched.cost && formik.errors.cost}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="opening-hours-input"
                        className={"bg-white"}
                        label="Öffnungszeiten"
                        variant="outlined"
                        name="opening_hours"
                        value={formik.values.opening_hours}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.opening_hours && Boolean(formik.errors.opening_hours)}
                        helperText={formik.touched.opening_hours && formik.errors.opening_hours}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="anbieter-input"
                        className={"bg-white"}
                        label="Anbieter / Träger"
                        variant="outlined"
                        name="provider"
                        value={formik.values.provider}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.provider && Boolean(formik.errors.provider)}
                        helperText={formik.touched.provider && formik.errors.provider}
                    />
                </div>
                <div className={"mt-3"}>
                    <Autocomplete
                        disablePortal
                        multiple
                        className={"bg-white"}
                        id="life-phase-input"
                        options={lifePhasesOptions}
                        fullWidth
                        value={lifePhase}
                        onChange={(event, value) => setLifePhase(value)}
                        renderInput={(params) => <TextField {...params} label="Lebensphase"/>}
                    />
                </div>
                <div className={"text-lg mt-6"}>
                    Interne Informationen
                </div>
                <div className={"mt-3"}>
                    <Tooltip
                        title={"Wo diese Informationen gefunden wurden, damit sie später aktualisiert " +
                            "werden können. Mehrere Quellen sind möglich, etwa wenn der Name auf der " +
                            "Startseite steht, die E-Mail aber auf einer Unterseite. Alle hier " +
                            "hinterlegten Adressen werden von der automatischen Datenprüfung abgerufen."}
                        placement={"left"}>
                        <div>
                            <InformationSourceField
                                value={formik.values.information_source}
                                // The status chips are an admin diagnostic and the
                                // endpoint behind them needs a token, so external
                                // submitters never trigger that request.
                                offerId={offerToEdit && !isExtern ? offerToEdit.id : null}
                                onChange={(next) =>
                                    formik.setFieldValue("information_source", next)}
                            />
                        </div>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    <Tooltip
                        title={"Die interne E-Mail wird nicht veröffentlicht und dient zur Kontaktaufnahme zum Angebot"}
                        placement={"left"}>
                        <TextField
                            fullWidth
                            className={"bg-white"}
                            id="internal-email-input"
                            label="Interne Email"
                            variant="outlined"
                            name="internal_email"
                            value={formik.values.internal_email}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.internal_email && Boolean(formik.errors.internal_email)}
                            helperText={formik.touched.internal_email && formik.errors.internal_email}
                        />
                    </Tooltip>
                </div>
                <div className={"text-lg mt-6"}>
                    Geografische Informationen
                    <Tooltip
                        title={"Diese Koordinaten können Sie z.B. auf Google Maps einsehen und kopieren. " +
                            "Dafür lokalisieren Sie den Ort und wählen diesen mit einem Rechtsklick aus. " +
                            "Daraufhin können Sie die Koordinaten im Pop-up-Fenster kopieren."}
                        placement={"left"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        id="latitude-input"
                        className={"bg-white"}
                        label="Breitengrad (meist um 52, mindestens 6 Dezimalstellen Genauigkeit)"
                        variant="outlined"
                        name="latitude"
                        value={formik.values.latitude}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.latitude && Boolean(formik.errors.latitude)}
                        helperText={formik.touched.latitude && formik.errors.latitude}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        className={"bg-white"}
                        id="longitude-input"
                        label="Längengrad (meist um 12-13, mindestens 6 Dezimalstellen Genauigkeit)"
                        variant="outlined"
                        name="longitude"
                        value={formik.values.longitude}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={formik.touched.longitude && Boolean(formik.errors.longitude)}
                        helperText={formik.touched.longitude && formik.errors.longitude}
                    />
                </div>
                {isExtern &&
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
                }
                <div className={"text-lg mt-6 mb-2"}>
                    Zugewiesene Kategorien
                    {selectedCategories && selectedCategories.length === 0 &&
                        <i className={"text-red-600 ml-2"}>
                            (Es muss mindestens eine Kategorie ausgewählt werden)
                        </i>
                    }
                </div>
                <div>
                    {categories && categories.map((category) =>
                        <HierarchicalCheckbox
                            level={0}
                            key={category.id}
                            categoryJSON={category}
                            parentChecked={false}
                            selectedCategories={selectedCategories}
                            setSelectedCategories={setSelectedCategories}
                            onlyLeafNodesSelectable
                        />
                    )}
                </div>
                {isExtern &&
                    <div>
                        <div className={"text-lg mt-6 mb-2"}>
                            Wichtiger Hinweis
                        </div>
                        <b>
                            Wenn Sie ihr Angebot einreichen, erhalten Sie von uns aus Datenschutzgründen eine Bestätigungsemail.
                            Bitte klicken Sie den enthaltenen Link, um Ihre E-Mail zu bestätigen. Nur dann dürfen wir
                            Ihre Anfrage bearbeiten.
                        </b>
                    </div>
                }
                <div className={"mt-6 mb-6 flex gap-3"}>
                    <Button type="submit" disabled={!formik.isValid || selectedCategories.length === 0}
                            variant="outlined">
                        {submitButtonText}
                    </Button>
                    {extraButtons}
                    {offerToEdit && !isExtern &&
                        <Button variant="outlined" color={"error"}
                                onClick={() => setOpenDialog(true)}>
                            Angebot Löschen
                        </Button>
                    }
                </div>
                <SuccessSnackbar openSnackbar={openSnackbar}
                                 setOpenSnackbar={setOpenSnackbar}
                                 message={snackbarMessage}/>
                <Dialog
                    open={openDialog}
                    onClose={() => setOpenDialog(false)}
                    aria-labelledby="delete-offer"
                    aria-describedby="deletes-the-edited-offer"
                >
                    <DialogTitle>
                        {"Möchten Sie das Angebot wirklich löschen?"}
                    </DialogTitle>
                    <DialogContent>
                        <DialogContentText>
                            Das Löschen eines Angebots entfernt dieses von der Webseite.
                            Diese Aktion kann nicht mehr rückgängig gemacht werden.
                        </DialogContentText>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setOpenDialog(false)} autoFocus>Nein</Button>
                        <Button
                            onClick={() => Api.deleteOffer(offerToEdit.id).then(() => window.location.href = "/admin")}>
                            Ja
                        </Button>
                    </DialogActions>
                </Dialog>
            </form>
        </div>
    )
}