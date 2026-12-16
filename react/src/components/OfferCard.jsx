import PropTypes from "prop-types";
import {Card} from "@mui/material";
import {getFullOfferAddress} from "../utils.jsx";

export default function OfferCard({categoryUrlSlug, offer}) {

    return (
        <div className={"p-3 mb-4 dropYep bg-slate-50 text-black"}>
            <a href={"/angebot/"+categoryUrlSlug+"/"+offer.url_slug}>
                <div className={"text-2xl"}>
                    {offer.name}
                </div>
                <hr className={"mt-2"}/>
                {getFullOfferAddress(offer).length > 0 &&
                    <div className={"mt-2"}>
                        <div>
                            <b>Hausanschrift&nbsp;</b>
                        </div>
                        <div>
                            {getFullOfferAddress(offer)}
                        </div>
                    </div>
                }
                {(offer.telephone || offer.email) &&
                    <div className={"mt-4"}>
                        <div>
                            <b>Kontakt&nbsp;</b>
                        </div>
                        {offer.telephone &&
                            <div>
                                Telefon: {offer.telephone}
                            </div>
                        }
                        {offer.email &&
                            <div>
                                Email: {offer.email}
                            </div>
                        }
                    </div>
                }
            </a>
        </div>
    )
}

OfferCard.propTypes = {
    offer: PropTypes.object,
    categoryUrlSlug: PropTypes.string
}