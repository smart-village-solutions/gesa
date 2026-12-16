import {useEffect, useState} from "react";
import Api from "../Api.js";
import EditCard from "../components/EditCard.jsx";
import OfferDeletionCard from "../components/OfferDeletionCard.jsx";

export default function EditOverview() {
    const [edits, setEdits] = useState(null)
    const [deletionRequests, setDeletionRequests] = useState(null)

    useEffect(() => {
        Api.getEdits().then((edits) => setEdits(edits))
        Api.getDeletionRequest().then((requests) => setDeletionRequests(requests))
    }, [])

    return(
        <div style={{textAlign: "left"}}>
            <div className={"text-2xl"}>
                Änderungen Prüfen
            </div>
            <div className={"mt-3"}>
                Hier können Sie alle Änderungsvorschläge einsehen und diese annehmen oder ablehnen.
            </div>
            <div className={"text-xl mt-6"}>
                Neue Angebote und Änderungswünsche
            </div>
            <div>
                {edits && edits.map((edit) =>
                    <EditCard key={edit.id} edit={edit}/>
                )}
                {edits && edits.length === 0 &&
                    <div className={"mt-6"}>
                        <i>Es gibt aktuell keine Änderungsvorschläge.</i>
                    </div>
                }
            </div>
            <div className={"text-xl mt-10"}>
                Löschanfragen
            </div>
            <div className={"mb-6"}>
                {deletionRequests && deletionRequests.map((request) =>
                    <OfferDeletionCard key={request.id} deletionRequest={request}/>
                )}
                {deletionRequests && deletionRequests.length === 0 &&
                    <div className={"mt-6"}>
                        <i>Es gibt aktuell keine Löschanfragen.</i>
                    </div>
                }
            </div>
        </div>
    )
}