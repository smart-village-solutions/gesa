import React, {useEffect, useState} from 'react'
import {MapContainer, Marker, Popup, TileLayer, Polyline} from "react-leaflet";
import {getFullOfferAddress} from "../utils.jsx";
import Api from "../Api.js";
import {currentOfferIcon, assignIconToOffer, mapStyles, hvlPolyline} from "../utils/mapUtils.js";

function OfferLocationMap({currentOffer, categorySlug}) {
    const [sameCategoryOffers, setSameCategoryOffers] = useState([]);

    useEffect(() => {
        // Fetch offers from the same category
        if(categorySlug) {
            Api.getCategoryBySlug(categorySlug).then((categoryData) => {
                if(categoryData && categoryData.offers) {
                    // Filter offers that have location data and are not the current offer
                    const categoryOffers = categoryData.offers.filter(offer => 
                        offer.latitude && offer.longitude &&
                        offer.latitude !== '' && offer.longitude !== '' &&
                        offer.id !== currentOffer.id
                    );
                    
                    // Add appropriate icon based on root category and set url_path
                    categoryOffers.forEach(offer => {
                        offer.icon = assignIconToOffer(offer);
                        // Set the url_path to the current category slug since all offers are from the same category
                        offer.url_path = categorySlug;
                    });
                    
                    setSameCategoryOffers(categoryOffers);
                }
            });
        }
    }, [currentOffer, categorySlug]);

    // Don't render map if current offer has no location
    if(!currentOffer.latitude || !currentOffer.longitude || 
       currentOffer.latitude === '' || currentOffer.longitude === '') {
        return null;
    }

    const mapCenter = [parseFloat(currentOffer.latitude), parseFloat(currentOffer.longitude)];

    return (
        <div>
            <div className={"font-bold mt-4 "}>
                Karte
            </div>
            <div className={"w-100 h-100 mt-2"}>
                <MapContainer className={"w-100 h-100"} style={{height: "50vh"}} center={mapCenter}
                              zoom={15} scrollWheelZoom={true}>
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <Polyline pathOptions={mapStyles.polylineOptions} positions={hvlPolyline}/>
                    
                    {/* Current offer marker */}
                    <Marker
                        icon={currentOfferIcon}
                        position={mapCenter}
                    >
                        <Popup>
                            <b>{currentOffer.name}</b>
                            <hr className={"mt-1"}/>
                            <div className={"mt-2"}>
                                {getFullOfferAddress(currentOffer)}
                            </div>
                            <div>
                                {currentOffer.telephone}
                            </div>
                            <div>
                                {currentOffer.email}
                            </div>
                        </Popup>
                    </Marker>
                    
                    {/* Other offers in same category */}
                    {sameCategoryOffers.map((offer) => (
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
                    ))}
                </MapContainer>
            </div>
        </div>
    )
}

export default React.memo(OfferLocationMap)