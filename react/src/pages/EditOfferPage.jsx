import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {Breadcrumbs, Button, Alert} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import Searchbar from "../components/Searchbar.jsx";
import OfferForm from "../components/OfferForm.jsx";
import {isDarkMode} from "../utils.jsx";
import {useEffect, useState} from "react";
import Api from "../Api.js";
import {useParams, useSearchParams} from "react-router-dom";

export default  function EditOfferPage() {
    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/angebot-bearbeiten"}>Angebot Bearbeiten</a>,
    ]

    let {offerId} = useParams();
    const [searchParams] = useSearchParams();
    const reviewToken = searchParams.get("token");

    const [offer, setOffer] = useState(null);
    const [confirmState, setConfirmState] = useState("idle"); // idle | loading | done | error

    useEffect(() => {
        Api.getOfferById(offerId).then((offer) => {
            setOffer(offer)
        })
    }, [offerId])

    function handleConfirmNoChanges() {
        setConfirmState("loading")
        Api.confirmNoChanges(reviewToken)
            .then(() => setConfirmState("done"))
            .catch(() => setConfirmState("error"))
    }

    if(offer == null) {
        return <div></div>
    }

    return (
        <div className={"flex"}>
            <div className={"sm:basis-1/4 sm:mt-2"}>
            </div>
            <div className={"sm:basis-2/3 mr-5 ml-5"}>
                <div className={"mt-2"}>
                    <Searchbar/>
                </div>
                <hr className={"mt-4"}/>
                <div className={"mt-3"}>
                    <Breadcrumbs sx={isDarkMode ? {color: "white"} : {}} separator="›" aria-label="breadcrumb">
                        {breadcrumbs}
                    </Breadcrumbs>
                </div>
                <div className={"text-3xl mt-3"}>
                    <div className={"font-bold"}>
                        Angebot bearbeiten
                    </div>
                </div>
                <div className={"mt-4"}>
                    Vielen Dank für Ihr Interesse an der Aktualisierung eines Angebots im Gesundheits- und Sozialatlas
                    Landkreis Havelland &bdquo;GESA&ldquo;. Bitte überprüfen Sie die unten stehenden Informationen sorgfältig und
                    aktualisieren Sie diese gegebenenfalls, um sicherzustellen, dass das Angebot korrekt und aktuell
                    auf der GESA-Plattform repräsentiert wird.
                </div>
                <div>
                    <div style={{textAlign: "left"}}>
                        <OfferForm
                            offerToEdit={offer}
                            headline = {""}
                            isExtern
                            reviewToken={reviewToken}
                            submitButtonText = {"Änderungen zur Prüfung einreichen"}
                            submitSuccessMessage = {"Änderungen erfolgreich eingereicht!"}
                            submitErrorMessage = {"Fehler: Änderungen wurden nicht erfolgreich eingereicht!"}
                            extraButtons={reviewToken && (
                                confirmState === "done" ? (
                                    <Alert severity="success" icon={<CheckCircleOutlineIcon/>}>
                                        Vielen Dank! Wir haben Ihre Bestätigung erhalten.
                                    </Alert>
                                ) : (
                                    <Button
                                        variant="outlined"
                                        color="success"
                                        startIcon={<CheckCircleOutlineIcon/>}
                                        disabled={confirmState === "loading"}
                                        onClick={handleConfirmNoChanges}
                                    >
                                        Keine Änderung erforderlich
                                    </Button>
                                )
                            )}
                        />
                        {confirmState === "error" && (
                            <Alert severity="error" className={"mt-2"}>
                                Fehler beim Senden der Bestätigung. Bitte versuchen Sie es erneut.
                            </Alert>
                        )}
                    </div>
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}
