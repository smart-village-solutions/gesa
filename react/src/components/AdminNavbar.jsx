import {HVL_DARK_BLUE} from "../utils.jsx";
import Api from "../Api.js";
import {Logout, OpenInNew} from "@mui/icons-material";

export default function AdminNavbar() {
    const currentPage = window.location.pathname.split("/").slice(-1)[0]

    return (
        <div className={"w-100"}>
            <div className={"p-3"}>
                <a href={"/"}>
                    <img className={"max-h-14"} alt={"GESA Logo"} src={"/GESA_Logo_2.png"}/>
                </a>
            </div>
            <div style={{background: HVL_DARK_BLUE}}>
                <div className={"flex flex-wrap justify-center w-100"}>
                    <a key={"search-stats"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/"}>
                        {"Statistiken"}
                    </a>
                    <a key={"user-overview"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "all-users" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/all-users"}>
                        {"Nutzerüberblick"}
                    </a>
                    <a key={"new-user"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "new-user" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/new-user"}>
                        {"Neuer Nutzer"}
                    </a>
                    <a key={"new-offer"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "new-offer" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/new-offer"}>
                        {"Neues Angebot"}
                    </a>
                    <a key={"new-cat"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "new-category" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/new-category"}>
                        {"Neue Kategorie"}
                    </a>
                    <a key={"all-cats"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "all-categories" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/all-categories"}>
                        {"Inhalte Anpassen"}
                    </a>
                    <a key={"review-offers"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "review-offers" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/review-offers"}>
                        {"Angebote Prüfen"}
                    </a>
                    <a key={"all-edits"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "edit-overview" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/edit-overview"}>
                        {"Änderungen Prüfen"}
                    </a>
                    <a key={"data-check"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "datenpruefung" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/datenpruefung"}>
                        {"Datenprüfung"}
                    </a>
                    <a key={"flags"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "meldungen" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/meldungen"}>
                        {"Meldungen"}
                    </a>
                    <a key={"review-campaign"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center " + (currentPage === "review-campaign" ? "  bg-hvl_light_blue " : "")}
                       href={"/admin/review-campaign"}>
                        {"E-Mail Kampagnen"}
                    </a>
                    {/* Matomo runs next to the site at /matomo/ (see react/nginx.conf) and has
                        its own login, so it opens in a new tab. */}
                    <a key={"matomo"}
                       className={"p-3 border-white text-white border-l-2 flex-1 basis-0 min-w-[9rem] text-center"}
                       href={"/matomo/"} target={"_blank"} rel={"noopener noreferrer"}
                       title={"Besucherstatistiken in Matomo (eigene Anmeldung)"}>
                        {"Webanalyse (Matomo) "}<OpenInNew fontSize={"small"}/>
                    </a>
                    <div key={"logout"}
                         className={"p-3 border-white text-white border-l-2 w-16 text-center border-r-2 "}
                         style={{cursor: "pointer"}}
                         onClick={() => {
                             Api.removeToken()
                             window.location = "/"
                         }}
                    >
                        <Logout/>
                    </div>
                </div>
            </div>
        </div>

    )
}