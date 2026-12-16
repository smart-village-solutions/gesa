import {isMobile} from "../utils.jsx";
import React, {useState} from "react";

export default function HVLAppBanner({className}) {
    const [show, setShow] = useState(false);

    return (
        <div className={"text-black flex ml-4 " + className}>
            <div className={"border-2 border-white"} style={{maxWidth: isMobile ? "98vw" : "16vw", width:"100%"}}>
                <div className={"w-100 font-bold text-white p-3 bg-hvl_dark_blue"}
                     style={{minWidth:""}}
                     onClick={() => setShow(!show)}
                >
                    Landkreis-App
                </div>
                <div style={{hyphens: "auto"}} className={"pl-4 p-3 pr-2 bg-slate-100"}>
                    &quot;Mein HVL&quot; bietet umfassende lokale Infos, Services und Veranstaltungstipps für den Landkreis in einer App.
                    <div className={"flex justify-center mt-2"}>
                        <a className={"link-blue"}
                           rel="noreferrer"
                           target={"_blank"}
                           href={"https://itsb-hvl.de/meinhvlapp/meinhvlapp-1.html"}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            <img style={{maxHeight: "10vh"}}
                                 className={""}
                                 alt={"HVL App Button"}
                                 src={"/Mein_HVL_Button.png"}/>
                        </a>
                    </div>
                </div>

            </div>
        </div>
    )

}