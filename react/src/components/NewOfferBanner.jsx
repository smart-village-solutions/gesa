import {useState} from "react";

export default function NewOfferBanner({className}) {
    const [show, setShow] = useState(false);

    return (
        <div className={"text-black flex ml-4 " + className}>
            <div className={"border-2 border-white"} style={{maxWidth: "16vw", width:"100%"}}>
                <div className={"w-100 font-bold text-white p-3 bg-hvl_dark_blue"}
                     style={{minWidth:""}}
                    onClick={() => setShow(!show)}
                >
                    Fehlt Ihnen etwas?
                </div>
                <div style={{hyphens: "auto"}}
                     className={"pl-4 p-3 pr-2 bg-slate-100"}>
                    Sie vermissen ein Angebot auf unserer Plattform? Fügen Sie es gerne &nbsp;
                    <a className={"link-blue"}
                       rel="noreferrer"
                       href={"/neues-angebot"}
                       style={{overflowWrap: "break-word", wordBreak: "break-word"}}
                    >
                        hier
                    </a>
                    &nbsp; hinzu und unser Fachpersonal wird Ihren Vorschlag zeitnah prüfen und einfügen.
                </div>

            </div>
        </div>
    )

}