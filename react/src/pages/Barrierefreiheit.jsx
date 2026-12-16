import {Breadcrumbs} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import Searchbar from "../components/Searchbar.jsx";
import {isDarkMode} from "../utils.jsx";

export default function Barrierefreiheit() {

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/barrierefreiheit"}>Erklärung zur Barrierefreiheit</a>
    ]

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
                        Erklärung zur Barrierefreiheit
                    </div>
                </div>
                <div className={"mt-4"}>
                    <p>
                        Das GESA-Team ist bemüht,
                        seine Website www.gesundheits-und-sozialatlas-havelland.de barrierefrei zugänglich
                        zu machen. Rechtsgrundlage sind das Behindertengleichstellungsgesetz (BGG),
                        die Barrierefreie-Informationstechnik-Verordnung (BITV 2.0) und die harmonisierte
                        europäische Norm EN 301 549 in ihrer jeweils gültigen Fassung.
                    </p>
                    <br/>
                    <b>Bewertung der Barrierefreiheit</b>
                    <p>
                        Das GESA-Team bewertet aktuell noch die Barrierefreiheit der Webseite.
                    </p>
                    <br/>
                    <b>Feedback und Kontaktangaben</b>
                    <p>
                        Sind Ihnen Mängel in der Zugänglichkeit von Inhalten aufgefallen?
                        Oder haben Sie Fragen zum Thema Barrierefreiheit? Dann können Sie sich gern bei uns melden.

                        Sie können per E-Mail oder telefonisch kontaktieren:
                    </p>
                    <br/>
                    <p>
                        Marvin Thiele<br/>
                        Telefon: +49 152 25492492<br/>
                        E-Mail: info@gesa-havelland.de<br/>
                    </p>
                    <br/>
                    <p>
                        Diese Erklärung wurde am 17. April 2024 erstellt.
                    </p>

                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}