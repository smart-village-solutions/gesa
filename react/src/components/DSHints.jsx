import ExpandLess from "@mui/icons-material/ExpandLess.js";
import ExpandMore from "@mui/icons-material/ExpandMore.js";
import {useState} from "react";

export default function DSHints({className="mt-4"}) {
    const [showDSHints, setDSShowHints] = useState(false)

    return (
        <div className={className}>
            <div onClick={() => setDSShowHints(!showDSHints)}>
                Hinweise zum Datenschutz
                {showDSHints ? <ExpandLess/> : <ExpandMore/>}
            </div>
            {showDSHints &&
                <div className={"ml-4"}>
                    Wir, der Landkreis Havelland als Verantwortlicher und die Havelland Kliniken Unternehmensgruppe als
                    Kooperationspartner, verwenden Ihre Angaben ausschließlich zur Bereitstellung im Rahmen des
                    Gesundheits- und Sozialatlas. Die *Pflichtfelder dienen uns intern zur Kontaktaufnahme mit
                    Ihnen im Bedarfsfall, z.B. wenn Rückfragen zu Ihrem Eintrag nötig sein sollten. Wir geben
                    Ihre Daten nicht an unbefugte Dritte weiter. Weitere Details zu unserem Umgang mit Ihren
                    personenbeziehbaren Daten finden Sie in unseren <a className={"link-blue"}
                                                                       href={"/datenschutz"}>Datenschutzinformationen</a>.
                </div>
            }
        </div>
    )
}