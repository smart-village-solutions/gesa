import {useParams} from "react-router-dom";
import Api from "../Api.js";
import {useEffect, useState} from "react";
import CategorySidebar from "../components/CategorySidebar.jsx";
import Searchbar from "../components/Searchbar.jsx";
import {Breadcrumbs, Chip, IconButton} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import {getFullOfferAddress, isDarkMode} from "../utils.jsx";
import Edit from "@mui/icons-material/Edit.js";
import PrintIcon from '@mui/icons-material/Print';
import {Delete, DeleteOutline} from "@mui/icons-material";
import OfferLocationMap from "../components/OfferLocationMap.jsx";

function InfoElement({label, value, first = false, isArray = false, isLink = false, isEmail = false}) {
    if (!value) {
        return <></>
    }

    return (
        <div key={"label"} className={first ? "" : "mt-5"}>
            <b>
                {label}
            </b>
            {isArray &&
                <div className={"mt-1"}>
                    {value.map((item) => {
                        return <Chip className={"mr-2"} label={item}/>
                    })}
                </div>
            }
            {isLink &&
                <div className={"mt-1"}>
                    <a className={"link-blue"} href={value} target={"_blank_"}>{value}</a>
                </div>
            }
            {isEmail &&
                <div className={"mt-1"}>
                    <a className={"link-blue"} href={"mailto:" + value}>{value}</a>
                </div>
            }
            {!isArray && !isLink && !isEmail &&
                <div>
                    {value}
                </div>
            }
        </div>
    )
}

export default function OfferPage() {
    const [offerInfo, setOfferInfo] = useState(null);
    const [breadcrumbsData, setBreadcrumbsData] = useState(null);
    const [user, setUser] = useState(null)
    const params = useParams();
    const url_path = params['*'].split("/")
    const categorySlugs = url_path.slice(0, url_path.length - 1);
    const offerSlug = url_path.slice(url_path.length - 1, url_path.length)[0];

    // Breadcrumbs
    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
    ]

    if (offerInfo && breadcrumbsData && breadcrumbsData.length > 0) {
        for (let i = 0; i < categorySlugs.length; i++) {
            let url = ""
            for (let j = 0; j <= i; j++) {
                j === 0 ? url += categorySlugs[j] : url += "/" + categorySlugs[j];
            }
            breadcrumbs.push(<a key={i} href={"/kategorie/" + url}>{breadcrumbsData[i]}</a>);
        }
        breadcrumbs.push(<a key={"offer"} href={window.location}>{offerInfo.name}</a>)
    }

    useEffect(() => {
        Api.getOfferBySlug(categorySlugs.join("/"), offerSlug).then((offerInfo) => {
            setOfferInfo(offerInfo);
        })
        Api.getCategoryBreadcrumbs(categorySlugs).then((breadcrumbsData) => {
            setBreadcrumbsData(breadcrumbsData);
        })
        if (Api.getToken()) {
            Api.getUser().then((userData) =>
                setUser(userData)
            )
        }
    }, [params]);

    if (!offerInfo) {
        return <div></div>
    }

    return (
        <div className={"sm:flex"}>
            <div className={"sm:basis-1/4 hidden sm:block noprint"}>
                <CategorySidebar url_path={categorySlugs.join("/")}/>
            </div>
            <div className={"mr-5 ml-5 sm:basis-2/3 print:grow"} >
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
                        {offerInfo.name}
                        {user &&
                            <IconButton style={{marginLeft: "5px", marginBottom: "5px"}}
                                        className={"noprint"}
                                        aria-label="delete"
                                        size="small"
                                        onClick={() => window.location.href = "/admin/edit-offer/" + offerInfo.id}>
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
                    {offerInfo.subtitle &&
                        <div className={"text-2xl mt-2"}>
                            {offerInfo.subtitle}
                        </div>
                    }
                </div>
                {offerInfo.description &&
                    <div className={"mt-4 mb-4"}>
                        {offerInfo.description}
                    </div>
                }
                <div/>
                <div className={"mt-4 mb-5 text-black bg-slate-50 p-4 dropShadowStatic"}>
                    <InfoElement label={"Hausanschrift"} value={getFullOfferAddress(offerInfo)} first/>
                    <InfoElement label={"Kontaktperson"} value={offerInfo.contact_person}/>
                    <InfoElement label={"E-Mail"} value={offerInfo.email} isEmail/>
                    <InfoElement label={"Telefon"} value={offerInfo.telephone}/>
                    <InfoElement label={"Mobil"} value={offerInfo.telephone_mobile}/>
                    <InfoElement label={"Website"} value={offerInfo.website} isLink/>
                    <InfoElement label={"Öffnungszeiten"} value={offerInfo.opening_hours}/>
                    <InfoElement label={"Barrierefreiheit"} value={offerInfo.barrier_free}/>
                    <InfoElement label={"Kosten"} value={offerInfo.cost}/>
                    <InfoElement label={"Anbieter / Träger"} value={offerInfo.provider}/>
                    <InfoElement label={"Lebensphase"} value={offerInfo.life_phase} isArray/>
                    <OfferLocationMap currentOffer={offerInfo} categorySlug={categorySlugs.join("/")} />
                </div>
                <div className={"mb-2 flex items-center noprint"}>
                    <div className={"mr-3"}>
                        <Edit/>
                    </div>
                    <div>
                        Ist eine Information im Angebot nicht korrekt? Sie können eine Änderungsanfrage
                        <a className={"link-blue"}
                           rel="noreferrer"
                           href={"/angebot-bearbeiten/" + offerInfo.id}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            &nbsp;hier&nbsp;
                        </a>
                        einreichen.
                    </div>
                </div>
                <div className={"mb-10 flex items-center noprint"}>
                    <div className={"mr-3"}>
                        <DeleteOutline/>
                    </div>
                    <div>
                        Wenn das
                        Angebot nicht mehr existiert oder Sie nicht auf GESA repräsentiert werden möchten, können Sie
                        <a className={"link-blue"}
                           rel="noreferrer"
                           href={"/angebot-loeschen/" + offerInfo.id}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            &nbsp;hier&nbsp;
                        </a>
                        eine Löschung beantragen.
                    </div>
                </div>      
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden noprint"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}