import {HVL_DARK_BLUE, isMobile} from "../utils.jsx";
import EmergencyNumber from "./EmergencyNumber.jsx";
import NewOfferBannerMobile from "./NewOfferBannerMobile.jsx";
import DownloadFlyerBanner from "./DownloadFlyerBanner.jsx";

export default function Footer() {

    const imageSection =
        <div className={"flex flex-col h-100 text-white "} style={{alignItems: "center", justifyContent: "center"}}>
            <div className={"mb-3 italic"}>
                In Kooperation mit
            </div>
            <div className={"flex flex-col sm:flex-row justify-items-center items-center"}>
                <a href={"https://lasv.brandenburg.de/lasv/de/zuwendungen/pakt-fuer-pflege/"}
                   className={"non-hover"}
                >
                    <img style={{float: "left", objectFit: "cover", marginLeft: "10px"}}
                         className={"h-12 mr-2"}
                         src={"/Pakt_fuer_Pflege_Logo.jpg"}/>
                </a>
                <a className={"h-12 sm:mt-0 mt-4 non-hover"} href={"https://www.havelland-kliniken.de/"}>
                    <img style={{float: "left", objectFit: "cover"}}
                         className={"h-12 mr-2"}
                         src={"/HVLK_Logo.jpg"}/>
                </a>
                <a className={"h-12 sm:mt-0 mt-4 non-hover"} href={"https://www.gkv-buendnis.de/"}>
                    <img style={{float: "left", objectFit: "cover", backgroundColor: "white"}}
                         className={"h-12 mr-2"}
                         src={"/GKV_Buendnis_Logo.png"}/>
                </a>
                <a className={"h-12 sm:mt-0 mt-4 non-hover"} href={"https://www.havelland.de/"}>
                    <img style={{float: "left", objectFit: "cover", backgroundColor: "white"}}
                         className={"h-12 p-1"}
                         src={"/hvl_landkreis_logo.png"}/>
                </a>
            </div>
            <div className={"mt-4 italic text-gray-300 text-center mr-5 ml-5"}>
                Datenschutzhinweis: Soweit Sie Ihr Angebot nicht selbst an uns gerichtet haben, stammt dies aus einer
                öffentlich verfügbaren Quelle bzw. einer internen Liste des Landkreises oder der Havelland
                Unternehmensgruppe. Eventuelle Berichtigungs- oder Löschwünsche können Sie als vertretungsbefugte
                Person an
                <a style={{}} href="mailto:info@gesa-havelland.de">
                    &nbsp;info@gesa-havelland.de&nbsp;
                </a>
                richten.
            </div>
        </div>

    return (
        <div className={"w-100 noprint"}>
            <div>
                <img style={{width: "100%", objectFit: "cover"}} alt={"HVl Welle"}
                     src={"/HVL_Welle.png"}/>
            </div>
            <div className={"sm:flex justify-between"} style={{backgroundColor: HVL_DARK_BLUE}}>
                {isMobile && <div className={"bg-hvl_dark_blue h-1"}/>}
                {isMobile && <div className={"mt-5 mb-5 ml-4"}><EmergencyNumber /></div>}
                {isMobile && <div className={"mt-5 mb-5"}><NewOfferBannerMobile/></div>}
                {isMobile && <div className={"mt-5 mb-5 mr-5"}><DownloadFlyerBanner/></div>}
                <div className={"m-4 text-white"}>
                    <p>
                        <b>Mehr Entdecken</b>
                    </p>
                    {!isMobile && <br/>}
                    <p>
                        <a href={"/barrierefreiheit"}>Erklärung zur Barrierefreiheit</a>
                    </p>
                    <p>
                        <a href={"/impressum"}>Impressum</a>
                    </p>
                    <p>
                        <a href={"/datenschutz"}>Datenschutz</a>
                    </p>
                    <p>
                        <a href={"/admin"}>Administration</a>
                    </p>
                </div>
                {!isMobile && imageSection}
                <div className={"mt-5 m-4 text-white"}>
                    <p>
                        <b>Gesundheits- & Sozialatlas</b>
                    </p>
                    <p>
                        <b>des Landkreises Havelland</b>
                    </p>
                    {!isMobile && <br/>}
                    <p>
                        Gesundheitsamt
                    </p>
                    <p>
                        Platz der Freiheit 1
                    </p>
                    <p>
                        14712 Rathenow
                    </p>
                </div>
                {isMobile && imageSection}
                {isMobile && <div className={"h-5 bg-hvl_dark_blue"}/>}
            </div>
        </div>
    )
}