import {Breadcrumbs} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import Searchbar from "../components/Searchbar.jsx";
import {isDarkMode} from "../utils.jsx";
import {useParams} from "react-router-dom";
import {useEffect} from "react";
import Api from "../Api.js";

export default function ConfirmEmail() {
    let {secret} = useParams();

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/barrierefreiheit"}>E-Mail Bestätigen</a>
    ]

    useEffect(() => {
        Api.confirmEmail(secret)
    }, [])

    return (
        <div className={"flex"}>
            <div className={"sm:basis-1/4 mt-2"}>
            </div>
            <div className={"sm:basis-2/3 mr-5 ml-5 mb-10"}>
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
                        E-Mail erfolgreich bestätigt
                    </div>
                </div>
                <div className={"mt-4"}>
                    <p>
                        Vielen Dank für die Bestätigung Ihrer E-Mail-Adresse. Das GESA-Administrationsteam wird sich nun
                        Ihre Anfrage ansehen und Sie über das Ergebnis informieren. In der Regel dauert dieser Prozess
                        maximal eine Woche.
                    </p>
                    <br/>
                    <p>
                        Falls Sie Fragen haben, können Sie uns gerne unter
                        <a style={{}} href="mailto:info@gesa-havelland.de">&nbsp;info@gesa-havelland.de&nbsp;</a>
                        kontaktieren.
                    </p>
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
            <EmergencyNumber/>
            </div>
        </div>
    )
}