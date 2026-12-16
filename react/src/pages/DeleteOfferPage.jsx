import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {Breadcrumbs} from "@mui/material";
import Searchbar from "../components/Searchbar.jsx";
import OfferForm from "../components/OfferForm.jsx";
import {isDarkMode} from "../utils.jsx";
import DeleteOfferForm from "../components/DeleteOfferForm.jsx";
import {useParams} from "react-router-dom";

export default  function DeleteOfferPage() {
    let {offerId} = useParams();

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/angebot-loeschen"}>Angebotslöschung beantragen</a>,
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
                        Angebotslöschung beantragen
                    </div>
                </div>
                <div className={"mt-4"}>
                    Falls ein Angebot in unserem Gesundheits- und Sozialatlas nicht mehr existiert oder es anderweitige
                    persönliche oder rechtliche Gründe für eine Löschung gibt, können Sie hier einfach und sicher einen
                    Löschungsantrag stellen. Bitte geben Sie die
                    nötigen Details an, um uns bei der schnellen Bearbeitung Ihres Antrags zu unterstützen.
                </div>
                <div>
                    <DeleteOfferForm offerId={offerId}/>
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>

        </div>
    )
}
