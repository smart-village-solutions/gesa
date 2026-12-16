import React, {useEffect} from 'react'
import {Breadcrumbs} from "@mui/material";
import Api from "../Api.js";
import {useOutletContext} from "react-router-dom";
import {MapContainer, Marker, Polyline, Popup, TileLayer} from "react-leaflet";
import {getFullOfferAddress, HVL_DARK_BLUE, isDarkMode, sortByName} from "../utils.jsx";
import LinkListe from "../components/LinkListe.jsx";
import NewOfferBanner from "../components/NewOfferBanner.jsx";
import {iconToRootCategoryMapping, mapStyles, hvlPolyline, assignIconToOffer} from "../utils/mapUtils.js";


function findSubTree(selectedCategory, categoryTree) {
    let leftToVisit = [...categoryTree]
    while(leftToVisit.length > 0) {
        let current = leftToVisit.pop()
        if(current.url_path === selectedCategory) {
            return current
        }
        if(current.children) {
            leftToVisit = [...leftToVisit, ...current.children]
        }
    }
    return false
}

function RecursiveCategoryDisplay({category, level, selectedCategory, setSelectedCategory}) {
    let isAnyChildSelected = findSubTree(selectedCategory, [...category.children])

    return (
        <div style={{marginLeft: (level * 15).toString() + "px"}} >
            <hr style={{borderColor: "white", borderWidth: "1px"}}/>
            <div className={"border-l-4 border-hvl_dark_blue pb-1 pt-1 " + ((category.url_path === selectedCategory || isAnyChildSelected) ? "bg-hvl_light_blue text-white" : level === 0 ? "bg-slate-100" : "bg-slate-200") }
                 onClick={() => setSelectedCategory(category.url_path)}
            >
                <div className={"mr-3"}>
                    <div className={"ml-2"} style={{minWidth: "100%", hyphens: "auto"}}>
                        {(category.url_path === selectedCategory || isAnyChildSelected) ? <b>{category.name}</b> : category.name}
                    </div>
                </div>
            </div>
            <hr style={{borderColor: "white"}}/>
            <div>
                {(category.url_path === selectedCategory || isAnyChildSelected) && category.children && category.children.length > 0 && category.children.sort(sortByName).map((child) => {
                    return <RecursiveCategoryDisplay
                        level={level+1}
                        key={child.id}
                        category={child}
                        selectedCategory={selectedCategory}
                        setSelectedCategory={setSelectedCategory}
                    />
                })}
            </div>
        </div>
    )
}

function AreaMap() {
    const [categoryTree, setCategoryTree] = React.useState(null)
    const [selectedCategory, setSelectedCategory] = React.useState(null)

    useEffect(() => {
        Api.getCategoryTreeWithOffers().then((tree) => {
            setCategoryTree(tree);
        })
    }, []);

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"areaMap"} href={"/umgebungskarte"}>Umgebungskarte</a>,
    ]


    // Find the offers we want to display
    let offers = []
    let offerIds = []
    if(categoryTree) {
        if(selectedCategory !== null) {
            let subTree = findSubTree(selectedCategory, categoryTree)

            subTree.offers.forEach((offer) => {
                if(!offerIds.includes(offer.id)) {
                    offers.push(offer)
                    offerIds.push(offer.id)
                }
            })

            let leftToVisit = [...subTree.children]
            while(leftToVisit.length > 0) {
                let current = leftToVisit.pop()
                if(current.offers.length > 0) {
                    current.offers.forEach((offer) => {
                        if(!offerIds.includes(offer.id)) {
                            offers.push(offer)
                            offerIds.push(offer.id)
                        }
                    })
                }
                if(current.children) {
                    leftToVisit = [...leftToVisit, ...current.children]
                }
            }
        }
        else {
            let leftToVisit = [...categoryTree]
            while(leftToVisit.length > 0) {
                let current = leftToVisit.pop()
                if(current.offers.length > 0) {
                    current.offers.forEach((offer) => {
                        if(!offerIds.includes(offer.id)) {
                            offers.push(offer)
                            offerIds.push(offer.id)
                        }
                    })
                }
                if(current.children) {
                    leftToVisit = [...leftToVisit, ...current.children]
                }
            }
        }

        // Get a fitting icon for each offer
        for(let i = 0; i < offers.length; i++) {
            offers[i].icon = assignIconToOffer(offers[i]);
        }
    }


    return (
        <div className={"sm:flex"}>
            <div className={"sm:basis-1/4 mt-2 hidden sm:block"}>
                <div className={"ml-4"} style={{maxWidth: "16vw", fontSize: "14px"}}>
                    <div className={"p-3 w-100 font-bold text-sm text-white"} style={{backgroundColor: HVL_DARK_BLUE}}>
                        Filter
                    </div>
                    <div className={"pt-1 mb-5 text-black"} style={{hyphens: "auto"}}>
                        <div className={"border-l-4 border-hvl_dark_blue pb-1 pt-1 " + ((selectedCategory === null) ? "bg-hvl_light_blue text-white" : "bg-slate-100") }
                             onClick={() => setSelectedCategory(null)}
                        >
                            <div className={"ml-2"}>
                                <div
                                    style={{minWidth: "100%", hyphens: "auto"}}>
                                    {selectedCategory === null ? <b>{"Alle"}</b> : "Alle"}
                                </div>
                            </div>
                        </div>
                        {categoryTree && categoryTree.sort(sortByName).map((child) => {
                            return <RecursiveCategoryDisplay
                                key={child.id}
                                level={0}
                                category={child}
                                selectedCategory={selectedCategory}
                                setSelectedCategory={setSelectedCategory}
                            />;
                        })}
                    </div>
                </div>
                <NewOfferBanner className={"mt-5"} />
            </div>
            <div className={"sm:basis-2/4 mr-5 ml-5"}>
                <div className={"mt-3"}>
                    <Breadcrumbs sx={isDarkMode ? {color: "white"} : {}} separator="›" aria-label="breadcrumb">
                        {breadcrumbs}
                    </Breadcrumbs>
                </div>
                <hr className={"mt-4"}/>
                <div className={"text-3xl mt-4"}>
                    Interaktive Umgebungskarte
                </div>
                <div className={"mt-2"}>
                    Über die Umgebungskarte sind aktuell niedrigschwellige, lokale Beratungs- und Unterstützungsangebote
                    sichtbar. Verlinkte Angebote können nicht angezeigt werden, bitte nutzen Sie für eine Gesamtübersicht
                    die Suchfunktion über Schlagwort, Ort oder Lebensphase.
                </div>
                <div className={"w-100 h-100 mt-5 mb-7"}>
                    <MapContainer className={"w-100 h-100"} style={{height: "50vh"}} center={[52.622336, 12.618448]}
                                  zoom={10} scrollWheelZoom={true}>
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <Polyline pathOptions={mapStyles.polylineOptions} positions={hvlPolyline}/>
                        {offers && offers.map((offer) => {
                            if(offer.latitude != null && offer.latitude !== '' && offer.longitude != null && offer.longitude !== '')
                            return (
                                <Marker
                                    key={offer.id}
                                    icon={offer.icon}
                                    position={[parseFloat(offer.latitude), parseFloat(offer.longitude)]}
                                >
                                    <Popup>
                                        <a href={"/angebot/"+offer.url_path + "/" + offer.url_slug}>{offer.name}</a>
                                        <hr className={"mt-1"}/>
                                        <div className={"mt-2"}>
                                            {getFullOfferAddress(offer)}
                                        </div>
                                        <div>
                                            {offer.telephone}
                                        </div>
                                        <div>
                                            {offer.email}
                                        </div>
                                    </Popup>
                                </Marker>
                            )
                        })}
                    </MapContainer>
                </div>
            </div>
            <div className={"sm:basis-1/4 mt-2 hidden sm:block"}>
                <LinkListe/>
            </div>
        </div>
    )
}

export default React.memo(AreaMap)