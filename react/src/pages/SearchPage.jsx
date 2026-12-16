import Searchbar from "../components/Searchbar.jsx";
import {Breadcrumbs, IconButton, Pagination} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {useEffect, useState} from "react";
import Api from "../Api.js";
import OfferCard from "../components/OfferCard.jsx";
import CategoryCard from "../components/CategoryCard.jsx";
import NewOfferBanner from "../components/NewOfferBanner.jsx";
import {isDarkMode} from "../utils.jsx";
import PrintIcon from "@mui/icons-material/Print";

export default function SearchPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const searchString = urlParams.has("text") ? urlParams.get("text") : "";
    const ort = urlParams.has("ort") ? urlParams.get("ort") : "";
    const umkreis = urlParams.has("umkreis") ? urlParams.get("umkreis") : "";
    const lebensphase = urlParams.has("lebensphase") ? urlParams.get("lebensphase") : "";

    const [offers, setOffers] = useState(null);
    const [categories, setCategories] = useState(null);
    const [page, setPage] = useState(1);
    const [searchPending, setSearchPending] = useState(false);



    useEffect(() => {
        if(!searchPending) {
            setSearchPending(true)
            Api.getSearchResults(searchString, ort, umkreis, lebensphase).then((results) => {
                setOffers(results.offers)
                setCategories(results.categories)
                setSearchPending(false)
            })
        }
    }, [searchString, ort, umkreis, lebensphase]);

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/"}>Suchergebnisse</a>,
    ]

    return (
        <div className={"flex"}>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden noprint"}>
                <NewOfferBanner/>
            </div>
            <div className={"sm:basis-2/3 print:grow mr-5 ml-5"}>
                <div className={"mt-2 noprint"}>
                    <Searchbar/>
                </div>
                <hr className={"mt-4 noprint"}/>
                <div className={"mt-3 noprint"}>
                    <Breadcrumbs sx={isDarkMode ? {color: "white"} : {}} separator="›" aria-label="breadcrumb">
                        {breadcrumbs}
                    </Breadcrumbs>
                </div>
                <div className={"text-3xl mt-4"}>
                    <div className={"font-bold"}>
                        Suchergebnisse
                        <IconButton style={{marginLeft: "5px", marginBottom: "5px"}}
                                    className={"noprint"}
                                    aria-label="delete"
                                    size="small"
                                    onClick={() => window.print()}>
                            <PrintIcon/>
                        </IconButton>
                    </div>
                </div>
                <div className={"mt-2 "}>
                    Sie suchen nach Angeboten und Kategorien mit dem Text
                    {searchString && <b> {searchString}</b>}
                    {ort && <> in <b>{ort}</b></>}
                    {umkreis && <> im Umkreis von <b>{umkreis} km</b></>}
                    {lebensphase && <> für <b>{lebensphase}</b></>}.
                </div>
                <div className={"mt-4"}>
                    {offers ? (
                        <div>
                            <div className={"mb-3"}>
                                <div className={"text-2xl"}>Passende Angebote</div>
                            </div>
                            <div>
                                {offers.length > 0 ? (
                                    offers.slice((page - 1) * 5, page * 5).map((offer, index) => (
                                        <OfferCard key={index} offer={offer} categoryUrlSlug={offer.url_path}/>
                                    ))
                                ) : (
                                    <p className="text-gray-700">Keine Angebote gefunden.</p>
                                )}
                            </div>
                            <div className={"mt-3 mb-5 flex justify-center noprint"}>
                                {offers.length > 0 &&
                                    <Pagination
                                        count={Math.ceil(offers.length / 5)}
                                        page={page}
                                        onChange={(event, page) => setPage(page)}/>
                                }
                            </div>
                            <div className={"mb-3 noprint"}>
                                <div className={"text-2xl"}>Passende Kategorien</div>
                            </div>
                            <div className={"grid sm:grid-cols-4 gap-2 mt-4 mb-5 noprint"}>
                                {categories.length > 0 ? (
                                    categories.map((category, index) => (
                                        <CategoryCard name={category.name} url={"/kategorie/" + category.url_path}/>
                                    ))
                                ) : (
                                    <p className="text-gray-700">Keine Kategorien gefunden.</p>
                                )}
                            </div>
                        </div>
                    ) : (
                        <p className="text-gray-700">Suchergebnisse werden geladen...</p>
                    )}
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden noprint"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}