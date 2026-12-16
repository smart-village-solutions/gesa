import {useState} from "react";
import {isMobile} from "../utils.jsx";
import ExpandMore from "@mui/icons-material/ExpandMore.js";

export default function NewOfferBannerMobile({className}) {
    const [show, setShow] = useState(false);

    return (
        <div className={"text-black flex ml-4 mr-5 " + className}>
            <div className={"border-2 border-white"} style={{maxWidth: "98vw", width:"100%"}}>
                <div className={"w-100 font-bold text-white p-2 bg-hvl_dark_blue"}
                     style={{minWidth:""}}
                    onClick={() => setShow(!show)}
                >
                    Fehlt Ihnen etwas?
                    {isMobile && <ExpandMore className={"ml-1"}/>}
                </div>
                {show && <hr/>}
                {show && <div style={{hyphens: "auto"}}
                     className={"bg-hvl_dark_blue pl-4 pr-4 mt-3 text-white mb-3"}>
                    Sie vermissen ein Angebot auf unserer Plattform? Fügen Sie es gerne &nbsp;
                    <a className={"link-green"}
                       rel="noreferrer"
                       href={"/neues-angebot"}
                       style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                    >
                        hier
                    </a>
                    &nbsp; hinzu und unser Fachpersonal wird Ihren Vorschlag zeitnah prüfen und einfügen.
                </div>}
            </div>
        </div>
    )

}