import Searchbar from "../components/Searchbar.jsx";
import {Breadcrumbs, breadcrumbsClasses, IconButton, TextField} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {useEffect, useState} from "react";
import Api from "../Api.js";
import {useOutletContext, useParams} from "react-router-dom";
import CategoryCard from "../components/CategoryCard.jsx";
import CategorySidebar from "../components/CategorySidebar.jsx";
import OfferCard from "../components/OfferCard.jsx";
import PropTypes from "prop-types";
import {getFullOfferAddress, isDarkMode, sortByName} from "../utils.jsx";
import Edit from "@mui/icons-material/Edit.js";
import NewOfferBanner from "../components/NewOfferBanner.jsx";
import PrintIcon from "@mui/icons-material/Print.js";

export default function CategoryPage() {

    const [cateoryInfo, setCategoryInfo] = useState(null);
    const params = useParams();
    const url_path = params['*']
    const [breadcrumbsData, setBreadcrumbsData] = useState(null);
    const [offerFilter, setOfferFilter] = useState(null);
    const [user, setUser] = useState(null);
    const categorySlugs = params['*'].includes("/") ? params['*'].split('/') : [params['*']];

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
    ]

    if(breadcrumbsData && breadcrumbsData.length > 0) {
        for(let i = 0; i < categorySlugs.length; i++) {
            let url = ""
            for(let j = 0; j <= i; j++) {
                j === 0 ? url += categorySlugs[j] : url += "/" + categorySlugs[j];
            }
            breadcrumbs.push(<a key={i} href={"/kategorie/"+url}>{breadcrumbsData[i]}</a>);
        }
    }

    useEffect(() => {
        Api.getCategoryBySlug(url_path).then((catInfo) => {
            setCategoryInfo(catInfo);
        })
        Api.getCategoryBreadcrumbs(categorySlugs).then((breadcrumbsData) => {
            setBreadcrumbsData(breadcrumbsData);
        })
        if(Api.getToken()) {
            Api.getUser().then((userData) =>
                setUser(userData)
            )
        }
    }, [params]);

    function LinkifyText({ text }) {
        const regex = /(\bhttps?:\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/ig;

        const htmlText = text.replace(regex, function(url) {
            return `<a style="color: #0000EE" href="${url}" target="_blank">${url}</a>`;
        });

        return <div dangerouslySetInnerHTML={{ __html: htmlText }} />;
    }
    LinkifyText.propTypes = {
        text: PropTypes.string
    };

    return (
        <div className={"sm:flex"}>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden noprint"}>
                <CategorySidebar url_path={url_path}/>
                <NewOfferBanner className={"mt-5"} />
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
                <div className={"text-3xl mt-3"}>
                    <div className={"font-bold"}>
                        {cateoryInfo && cateoryInfo.name}
                        {user &&
                            <IconButton style={{marginLeft: "5px", marginBottom: "5px"}}
                                        className={"noprint"}
                                        aria-label="delete"
                                        size="small"
                                        onClick={() => window.location.href = "/admin/edit-category/" + cateoryInfo.id}>
                                <Edit/>
                            </IconButton>
                        }
                        <IconButton style={{marginLeft: "5px", marginBottom: "5px"}}
                                    className={"noprint"}
                                    aria-label="delete"
                                    size="small"
                                    onClick={() => window.print()}>
                            <PrintIcon/>
                        </IconButton>
                    </div>
                </div>
                <div className={"mt-4"}>
                    {cateoryInfo && <LinkifyText text={cateoryInfo.description}/>}
                </div>
                {cateoryInfo && cateoryInfo.children.length > 0 &&
                    <div className={"grid sm:grid-cols-3 lg:grid-cols-4 gap-2 mt-4 mb-5"}>
                        {cateoryInfo.children.sort(sortByName).map((child) => {
                            return (
                                <CategoryCard
                                    key={child.id}
                                    url={"/kategorie/" + params['*'] + "/" + child.url_slug}
                                    name={child.name}
                                />
                            )
                        })}
                    </div>
                }
                {cateoryInfo && cateoryInfo.offers.length > 0 &&
                    <div className={"mt-3"}>
                        <div className={"text-2xl mb-2"}>
                            Unsere Angebote
                        </div>
                        <div className={"mb-4 w-full"}>
                            <TextField
                                className={"bg-white w-full noprint"}
                                id="offer-filter"
                                size={"small"}
                                value={offerFilter}
                                label="Filtern nach Name, PLZ, Ort oder Straße..."
                                variant="outlined"
                                onChange={(event) => setOfferFilter(event.target.value)}
                            />
                        </div>
                        {cateoryInfo && cateoryInfo.offers.sort(sortByName).map((offer) => {
                            if (offerFilter && offerFilter.length > 0) {
                                let offerDetails = getFullOfferAddress(offer) + " " + offer.name;

                                if (!offerDetails.toLowerCase().includes(offerFilter.toLowerCase())) {
                                    return null;
                                }
                            }

                            return (
                                <OfferCard key={offer.id} categoryUrlSlug={cateoryInfo.url} offer={offer}/>
                            )
                        })}
                    </div>
                }
                {cateoryInfo && cateoryInfo.description === "" && cateoryInfo.offers.length === 0 && cateoryInfo.children.length === 0 &&
                    <div>
                        <p>
                            Für diese Kategorie gibt es aktuell noch keine Angebote oder tieferführende Kategorien.
                            Bieten Sie ein Angebot in dieser Rubrik an? Kontaktieren Sie uns gerne!
                        </p>
                    </div>
                }
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden noprint"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}