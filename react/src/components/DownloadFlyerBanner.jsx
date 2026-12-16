import {useState} from "react";
import {isMobile} from "../utils.jsx";
import ExpandMore from "@mui/icons-material/ExpandMore";

export default function DownloadFlyerBanner({className}) {
    const [show, setShow] = useState(!isMobile);

    let containerStyle = {maxWidth: "16vw", width:"100%"};
    let divStyle = "pl-4 p-3 pr-2 bg-slate-100"
    if (isMobile) {
        containerStyle = {maxWidth: "98vw", width:"100%"};
        divStyle = "bg-hvl_dark_blue pl-4 pr-4 mt-3 text-white mb-3"
    }

    return (
        <div className={"text-black flex ml-4 " + className}>
            <div className={"border-2 border-white"} style={containerStyle}>
                <div className={"w-100 font-bold text-white p-3 bg-hvl_dark_blue"}
                     style={{minWidth:""}}
                     onClick={() => {
                         if(isMobile) {
                             setShow(!show)
                         }}
                     }
                >
                    GESA-Infothek
                    {isMobile && <ExpandMore className={"ml-1"}/>}
                </div>
                {show && isMobile && <hr/>}
                {show &&
                    <div style={{hyphens: "auto"}}
                         className={divStyle}>
                        Würden Sie gerne mehr über GESA erfahren oder GESA bewerben? Dafür stellen wir ein&nbsp;
                        <a className={isMobile ? "link-green" : "link-blue"}
                           href={"/pdf/GESA_Poster.pdf"}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            Poster
                        </a>
                        , verschiedene&nbsp;
                        <a className={isMobile ? "link-green" : "link-blue"}
                           href={"/pdf/GESA_Banner.zip"}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            Banner
                        </a>
                        , einen&nbsp;
                        <a className={isMobile ? "link-green" : "link-blue"}
                           href={"/pdf/Flyer_GESA_Akteure.pdf"}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            Flyer für Akteure
                        </a>
                        &nbsp;sowie einen&nbsp;
                        <a className={isMobile ? "link-green" : "link-blue"}
                           href={"/pdf/Flyer_GESA_Bevölkerung.pdf"}
                           style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                        >
                            Flyer für Bürger
                        </a>
                        &nbsp;bereit.
                    </div>
                }

            </div>
        </div>
    )

}