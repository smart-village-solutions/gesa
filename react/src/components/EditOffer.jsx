import {useEffect, useState} from "react";
import {useParams} from "react-router-dom";
import Api from "../Api.js";
import OfferForm from "./OfferForm.jsx";

export default function EditOffer() {
    let {offerId} = useParams();
    const [offer, setOffer] = useState(null);

    useEffect(() => {
        Api.getOfferById(offerId).then((offer) => {
            setOffer(offer)
        })
    }, [offerId])

    if(offer == null) {
        return <div></div>
    }

    return(
        <div style={{textAlign: "left"}}>
            <OfferForm
                offerToEdit={offer}
                headline = {"Angebot bearbeiten"}
                submitButtonText = {"Änderungen zur Prüfung einreichen"}
                submitSuccessMessage = {"Änderungen erfolgreich eingereicht!"}
                submitErrorMessage = {"Fehler: Änderungen wurden nicht erfolgreich eingereicht!"}
            />
        </div>
    )
}