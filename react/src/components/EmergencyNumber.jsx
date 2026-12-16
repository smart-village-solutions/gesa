import {HVL_DARK_BLUE, isMobile} from "../utils.jsx";
import {useState} from "react";
import ExpandMore from "@mui/icons-material/ExpandMore";

export default function EmergencyNumber() {

    const [show, setShow] = useState(false);

    let emergencyNumbers = {
        "Polizei Notruf": "110",
        "Feuerwehr Rettungsdienst": "112",
        "Ärztlicher Bereitschaftsdienst": ["116 117", "https://bereitschaftspraxen.116117.de/"],
        "Apotheken Notdienst": ["0800 00 22 8 33", "https://www.aponet.de/apotheke/notdienstsuche/"],
        "Zahnärztlicher Bereitschaftsdienst": "https://www.kzvlb.de/bereitschaftsdienst/bereitschaftsdienst/",
        "Telefonseelsorge": ["0800 111 0 111","0800 111 0 222", "https://online.telefonseelsorge.de/"],
        "Hilfetelefon \"Gewalt gegen Frauen\"": "08000 116 016",
        "Giftnotruf für Berlin-Brandenburg": "030 19 240",
        "Drogennotdienst": "030 19 237",
    }

    return (
        <div className={"flex justify-end mr-5 text-black"}>
            <div className={"border-2 border-white"} style={{maxWidth: isMobile ? "98vw" : "16vw", width:"100%"}}>
                <div className={" w-100 font-bold text-white " + (isMobile ? "p-2 bg-hvl_dark_blue" : "p-3 bg-hvl_dark_blue")}
                     style={{minWidth:""}}
                    onClick={() => setShow(!show)}
                >
                    Notfallkontakte
                    {isMobile && <ExpandMore className={"ml-1"}/>}
                </div>
                {isMobile && show && <hr/>}
                <div style={{hyphens: "auto"}}
                     className={"bg-hvl_dark_blue pl-4 pr-4 " + (isMobile ? "text-white bg-hvl_dark_blue" : "bg-slate-100 pb-4 ")}>
                    {emergencyNumbers && (!isMobile || show) && Object.keys(emergencyNumbers).map((key) => {
                        return (
                            <div key={key} className={"pt-3"}>
                                <p>
                                    <b>
                                        {key}
                                    </b>
                                </p>
                                <div>
                                    {typeof emergencyNumbers[key] === "string" && emergencyNumbers[key].startsWith("http") &&
                                        <a className={isMobile ? "link-green" : "link-blue"}
                                           rel="noreferrer"
                                           href={emergencyNumbers[key]}
                                           key={key}
                                           style={{overflowWrap: "break-word", wordBreak: "break-word", fontSize: "15px"}}
                                           target={"_blank"}
                                        >
                                            {emergencyNumbers[key].split('/').slice(0, 3).join('/')}
                                        </a>
                                    }
                                    {Array.isArray(emergencyNumbers[key]) &&
                                        emergencyNumbers[key].map((number) => {
                                                return (number.startsWith("http") ?
                                                        <a className={isMobile ? "link-green" : "link-blue"}
                                                           style={{overflowWrap: "break-word", wordBreak: "break-word", fontSize: "15px"}}
                                                           rel="noreferrer"
                                                           href={number}
                                                           key={key+number}
                                                           target={"_blank"}
                                                        >
                                                            {number.split('/').slice(0, 3).join('/')}
                                                        </a>
                                                        :
                                                        <div key={key+number}>{number}</div>
                                                )
                                            }
                                        )
                                    }
                                    {(!(typeof emergencyNumbers[key] === "string"
                                            && emergencyNumbers[key].startsWith("http"))) && !Array.isArray(emergencyNumbers[key]) &&
                                        emergencyNumbers[key]
                                    }
                                </div>
                                <hr className={"mt-2"}/>
                            </div>
                        )
                    })}
                    {(!isMobile || show) &&
                        <a style={{hyphens: "auto"}}
                           className={"p-4 mt-2 flex justify-center items-center text-white text-center bg-hvl_light_blue " + (isMobile ? "mb-4" : "") }
                           href={"/kategorie/soziales/unterstutzungsangebote-soforthilfen"}
                        >
                            Weitere Soforthilfen
                        </a>
                    }
                </div>
            </div>
        </div>
    )

}