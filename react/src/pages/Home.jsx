import {useEffect, useState} from 'react'
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {Breadcrumbs} from "@mui/material";
import Searchbar from "../components/Searchbar.jsx";
import {HVL_LIGHT_BLUE, isDarkMode} from "../utils.jsx";
import Api from "../Api.js";
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import Diversity3OutlinedIcon from '@mui/icons-material/Diversity3Outlined';
import AccessibleOutlinedIcon from '@mui/icons-material/AccessibleOutlined';
import PublicOutlinedIcon from '@mui/icons-material/PublicOutlined';
import RoomIcon from '@mui/icons-material/Room';
import NaturePeopleIcon from '@mui/icons-material/NaturePeople';
import {School} from "@mui/icons-material";
import NewOfferBanner from "../components/NewOfferBanner.jsx";
import HVLAppBanner from "../components/HVLAppBanner.jsx";
import DownloadFlyerBanner from "../components/DownloadFlyerBanner.jsx";

function Home() {
    const [categories, setCategories] = useState(null)

    useEffect(() => {
        Api.getTopLevelCategories().then((categories) => {
            setCategories(categories)
        })
    }, []);

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
    ]

    if (categories && categories.length > 0) {
        categories.forEach((category) => {
            if (category.name === "Gesundheit") {
                category["icon"] = <LocalHospitalOutlinedIcon style={{fontSize: "47px"}}/>
            } else if (category.name === "Pflege") {
                category["icon"] = <div>
                    <img style={{width: "47px"}} src={"/oma_mit_stock.png"} />
                </div>
            } else if (category.name === "Soziales") {
                category["icon"] = <Diversity3OutlinedIcon style={{fontSize: "47px"}}/>
            } else if (category.name === "Bildung") {
                category["icon"] = <School style={{fontSize: "47px"}}/>
            } else if (category.name === "Behinderung") {
                category["icon"] = <AccessibleOutlinedIcon style={{fontSize: "47px"}}/>
            } else if (category.name === "Migration") {
                category["icon"] = <PublicOutlinedIcon style={{fontSize: "47px"}}/>
            } else if (category.name === "Sport & Freizeit") {
                category["icon"] = <NaturePeopleIcon style={{fontSize: "47px"}}/>
            } else {
                console.warn("No icon for category: " + category.name)
            }
        })
    }

    return (
        <div className={"sm:flex"}>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <NewOfferBanner/>
                <HVLAppBanner className={"mt-5"}/>
                <DownloadFlyerBanner className={"mt-5"}/>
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
                        Herzlich Willkommen beim Gesundheits- & Sozialatlas
                    </div>
                    <div>
                        des Landkreises Havelland
                    </div>
                </div>
                <div className={"mt-4"}>
                    Der Gesundheits- und Sozialatlas Landkreis Havelland „GESA“ ist eine Internetplattform, die
                    regionale Angebote und Einrichtungen aus den Themenbereichen Gesundheit, Gesundheitsförderung,
                    Soziales,
                    Pflege, Behinderung und Migration zusammenfasst. Der GESA vereint einzelne Angebote
                    lokaler
                    Akteure und arbeitet je nach Themenbereich auch mit Verlinkungen bewährter Datenbanken, wie
                    beispielsweise
                    der Arztsuche über die
                    <a style={{color: "#0000EE"}} href={"https://arztsuche.kvbb.de/ases-kvbb/"}> Kassenärztliche
                        Vereinigung Brandenburg (KVBB)</a>.
                    Neben kurzen Beschreibungen erhalten Sie die Kontaktdaten der gesuchten Angebote. Eine
                    Umgebungskarte
                    zeigt Ihnen die gefundenen Angebote und deren Erreichbarkeit. Die Suche über die Umgebungskarte kann
                    nach Schlagworten, Orten oder Lebensphasen erfolgen.
                </div>
                <div className={"text-2xl mt-5"}>
                    <div className={"font-bold"}>
                        Entdecken Sie unsere Angebote
                    </div>
                </div>
                <div className={"grid sm:grid-cols-4 text-white gap-2 mt-4 mb-5"}>
                    {categories && categories.map((category) => {
                        return (
                            <a key={category.id} href={"/kategorie/" + category.url_slug}
                               className={"p-4 h-28 font-bold flex justify-center items-center"}
                               style={{backgroundColor: HVL_LIGHT_BLUE}}>
                                <div className={"flex justify-center items-center flex-col"}>
                                    <div className={"mb-2"}>
                                        {category.icon}
                                    </div>
                                    <div>
                                        {category.name}
                                    </div>
                                </div>
                            </a>
                        )
                    })}
                    <a href={"/umgebungskarte"}
                       className={"p-4 h-28 col-span-1 font-bold flex justify-center items-center"}
                       style={{backgroundColor: HVL_LIGHT_BLUE}}>
                        <div className={"flex justify-center items-center flex-col"}>
                            <div className={"mb-2"}>
                                <RoomIcon style={{fontSize: "47px"}}/>
                            </div>
                            <div>
                                Umgebungskarte
                            </div>
                        </div>
                    </a>
                </div>
                <div className={"text-2xl mt-6 mb-3"}>
                    <div className={"font-bold"}>
                        GESA ist ein Mitmachportal!
                    </div>
                </div>
                <div className={"mb-8"}>
                    Er lebt von der Aktualität und Anzahl der Eintragungen. Alle Einrichtungen, Beratungsstrukturen,
                    Selbsthilfeinitiativen und Institutionen, die in den o.g. Themenbereichen arbeiten, sind herzlich
                    eingeladen, sich in den Atlas eintragen zu lassen und ihn dadurch zu DER regionalen, landkreisweiten
                    Adressdatenbank zu machen.
                    <br/><br/>
                    Ihre Daten können Sie uns ganz bequem per E-Mail senden
                    <a style={{color: "#0000EE"}} href="mailto:info@gesa-havelland.de">
                        &nbsp;info@gesa-havelland.de
                    </a>
                    &nbsp;oder&nbsp;
                    <a className={"link-blue"}
                       rel="noreferrer"
                       href={"/neues-angebot"}
                       style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                    >
                        hier
                    </a>
                    &nbsp;selbst eintragen.
                    <br/><br/>
                    Der Gesundheits- und Sozialatlas ist ein Gemeinschaftsprojekt des Landkreises Havelland und der
                    Havelland Kliniken Unternehmensgruppe und wurde mit Mitteln aus dem Pakt für Pflege des Landes
                    Brandenburg gefördert.
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>

        </div>
    )
}

export default Home
