import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {Breadcrumbs} from "@mui/material";
import Searchbar from "../components/Searchbar.jsx";
import OfferForm from "../components/OfferForm.jsx";
import {isDarkMode} from "../utils.jsx";

export default  function NewOfferPage() {
    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/neues-angebot"}>Neues Angebot</a>,
    ]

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
                        Neues Angebot erstellen
                    </div>
                </div>
                <div className={"mt-4"}>
                    Wir freuen uns über Ihr Interesse, den Gesundheits- und Sozialatlas Landkreis Havelland „GESA“ zu erweitern.
                    Durch Ihre Teilnahme stärken Sie das Netzwerk regionaler Angebote und tragen dazu bei, den Bürgerinnen
                    und Bürgern des Landkreises Havelland ein breiteres und detaillierteres Bild der verfügbaren Dienste
                    in den Bereichen Gesundheit, Soziales, Pflege, Behinderung und Migration zu bieten.

                    Um Ihr Angebot auf der GESA-Plattform hinzuzufügen, bitten wir Sie, die folgenden Textfelder sorgfältig
                    auszufüllen, soweit diese für Ihr Angebot von Relevanz sind.
                </div>
                <div>
                    <div style={{textAlign: "left"}}>
                        <OfferForm
                            submitButtonText={"Angebot zur Prüfung einreichen"}
                            submitSuccessMessage={"Angebot erfolgreich eingereicht!"}
                            submitErrorMessage={"Fehler: Angebot wurde nicht erfolgreich eingereicht!"}
                            isExtern
                        />
                    </div>
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}
