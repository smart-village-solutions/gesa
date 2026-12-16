import {HVL_DARK_BLUE} from "../utils.jsx";

export default function LinkListe() {

    let linkListe = {
        "Ärztesuche KVBB": "https://arztsuche.kvbb.de/ases-kvbb",
        "Psychotherapeutensuche KVBB": "https://arztsuche.kvbb.de/ases-kvbb/ases.jsf?t=pt",
        "Volkshochschule Havelland": "https://vhs-havelland.de/",
        "Sportvereine Brandenburg" : "https://www.sportverein-finden.de/",
        "AOK-Pflegenavigator": "https://www.aok.de/pk/pflegenavigator/",
        "Zentrale Prüfstelle Prävention": "https://portal.zentrale-pruefstelle-praevention.de/portfolio/gkv-sv/suche"
    }

    return (
        <div className={"flex justify-end mr-5"}>
            <div style={{maxWidth: "16vw", fontSize: "14px"}}>
                <div className={" p-3 w-100 font-bold text-sm text-white"} style={{backgroundColor: HVL_DARK_BLUE}}>
                    Weitere Angebote
                </div>
                <div className={"bg-slate-100 text-black pl-2 pr-2"}>
                    {linkListe && Object.keys(linkListe).map((key) => {
                        return (
                            <div key={key} className={"pt-3 mr-3"}>
                                <p style={{hyphens: "auto"}}>
                                    <b>
                                        {key}
                                    </b>
                                </p>
                                <a className={"text-blue-600"}
                                   style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                                   href={linkListe[key]}>
                                    {linkListe[key]}
                                </a>
                                <hr className={"mt-2"}/>
                            </div>
                        )
                    })}
                </div>

            </div>
        </div>
    )

}