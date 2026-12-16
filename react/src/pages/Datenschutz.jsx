import {Breadcrumbs} from "@mui/material";
import EmergencyNumber from "../components/EmergencyNumber.jsx";
import Searchbar from "../components/Searchbar.jsx";
import {isDarkMode} from "../utils.jsx";

export default function Datenschutz() {

    const breadcrumbs = [
        <a key={"home"} href={"/"}>Startseite</a>,
        <a key={"home"} href={"/datenschutz"}>Datenschutz</a>
    ]

    return (
        <div className={"flex"}>
            <div className={"sm:basis-1/4 mt-2"}>
            </div>
            <div className={"sm:basis-2/3 mr-5 ml-5 mb-4"}>
                <div className={"mt-2"}>
                    <Searchbar/>
                </div>
                <hr className={"mt-4"}/>
                <div className={"mt-3"}>
                    <Breadcrumbs sx={isDarkMode ? {color: "white"} : {}} separator="›" aria-label="breadcrumb">
                        {breadcrumbs}
                    </Breadcrumbs>
                </div>
                <div className={"text-3xl mt-3"}>
                    <div className={"font-bold"}>
                        Datenschutz
                    </div>
                </div>
                <div className={"mt-4"}>
                    <p>
                    Die nachfolgenden Datenschutzinformationen gelten für die Nutzung der Webseite https://gesundheits-und-sozialatlas-havelland.de/ (nachfolgend „Website“, „GESA“ oder „Onlineangebot“ genannt). 
                    <br/><br/>
                    Wir informieren Sie hiermit im Rahmen Ihrer Rechte gemäß Artikel 12 ff. DSGVO über Art, Zwecke und Umfang der Erhebung und Verarbeitung personenbezogener Daten durch GESA. Den gesetzlichen Rahmen hierfür bilden vor allem die EU Datenschutz-Grundverordnung (DSGVO), das Bundesdatenschutzgesetz (BDSG) sowie das Telekommunikation-Digitale-Dienste-Datenschutz-Gesetz (TDDDG). 
                    <br/><br/>
                    Für einige der bei GESA eingebundenen Online-Dienste gelten möglicherweise gesonderte Datenschutzbestimmungen, auf die wir hiermit verweisen. 
                    <br/><br/>
                    Wir behalten uns vor, unsere Datenschutzinformationen jederzeit im Rahmen der gesetzlichen Bestimmungen zu aktualisieren. Es lohnt sich daher, gelegentlich diese Seite wieder zu besuchen. 
                    </p>
                    <br/>
                    
                    <p>
                        <b className="text-lg">Rechtsgrundlagen</b>
                    </p>
                    
                    <p>
                    Wir erheben, speichern und nutzen Ihre Daten, die bei der Nutzung unseres Online-Angebots entstehen, ausschließlich im gesetzlich zulässigen Rahmen: 
                    </p>
                    <p>
                    <br/>
                        - Bei der Verarbeitung von personenbezogenen Daten, die zur Erfüllung eines Vertrages, dessen Vertragspartei die betroffene Person ist, erforderlich ist, dient Art. 6 Abs. 1 lit. b DSGVO als Rechtsgrundlage. Dies gilt auch für Verarbeitungsvorgänge, die zur Durchführung vorvertraglicher Maßnahmen erforderlich sind. Bei GESA kommen wir überein, Ihre Einrichtung in unseren Sozialatlas aufzunehmen und entsprechend zu veröffentlichen. 
                        <br/><br/>
                        - Soweit eine Verarbeitung personenbezogener Daten zur Erfüllung einer rechtlichen Verpflichtung erforderlich ist, der unser Unternehmen unterliegt, dient Art. 6 Abs. 1 lit. c DSGVO als Rechtsgrundlage. Hierunter zählen beispielsweise technische Zugriffsprotokollierung oder auch vorgeschriebene Speicher- und Archivierungsfristen. 
                        <br/><br/>
                        - Soweit wir für Verarbeitungsvorgänge personenbezogener Daten eine Einwilligung der betroffenen Person einholen, dient Art. 6 Abs. 1 lit. a DSGVO als Rechtsgrundlage. Dies wäre z.B. bei technisch nicht unbedingt erforderlichen Cookies der Fall oder wenn Sie einen Newsletter abonnieren möchten (derzeit nicht vorgesehen). 
                        <br/><br/>
                        - Ist die Verarbeitung zur Wahrung berechtigter Interessen der Kooperationspartner, insbesondere des Landkreises oder eines Dritten, erforderlich und stehen diesen keine überwiegenden Interessen der Betroffenen hinsichtlich der Wahrung ihrer Grundrechte und Grundfreiheiten entgegen, dient Art. 6 Abs. 1 lit. f DSGVO als Rechtsgrundlage für die Verarbeitung. 
                        <br/>
                    </p>

                    <br/>
                    <p>
                        <b className="text-lg">Zweck, Art und Umfang der Verarbeitung sowie Datenempfänger </b>
                    </p>
                    <br/>
                    <p>
                        <b>
                            a) Zweck der Verarbeitung 
                        </b>
                        <p>
                        Der Gesundheits- & Sozialatlas des Landkreises Havelland „GESA“ ist eine interaktive Internetplattform, die den Menschen im Einzugsgebiet einen kompakten Überblick über regionale Angebote und Einrichtungen aus den Themenbereichen Gesundheit, Gesundheitsförderung, Soziales, Pflege, Behinderung und Migration bietet. GESA vereint Angebote lokaler Akteure auf einer Plattform und arbeitet je nach Themenbereich auch mit Verlinkungen zu bewährten Datenbanken, z.B. zur Arztsuche über die Kassenärztliche Vereinigung Brandenburg (KVBB). 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            b) Art und Umfang der Datenverarbeitung 
                        </b>
                        <p>
                        Die bereits eingetragenen Angebote wurden mindestens einem der Kooperationspartner bereits zu einem früheren Zeitpunkt bekannt gemacht oder stammen aus öffentlich zugänglichen Quellen, wie z.B. der Webseite des jeweiligen Anbietenden und allgemein zugänglichen Verzeichnissen. Alle weiteren Einträge kommen von den Anbietern und Einrichtungen selbst. 
                        GESA verfolgt den Verarbeitungsgrundsatz der Datenminimierung. Verarbeitet werden nur die erforderlichen Daten zur Erfüllung der genannten Zwecke von GESA. Es handelt sich dabei um geschäftliche personenbezogene Daten, die jeweilige Anbietende freiwillig zu einem früheren Zeitpunkt oder zum gezielten Eintrag in GESA selbst bekannt gegeben haben. 
                        Die Verarbeitung der Daten umfasst ausschließlich die Bereitstellung auf der Website, so dass eine Verarbeitung personenbezogener Daten durch GESA nur in geringfügigem Rahmen erfolgt. In Frage kommende personenbeziehbare Datenarten sind 
                        <br/>
                        - Name, Adresse und Kontaktdaten der Einrichtung sowie zuständiger Ansprechpartner 
                        <br/>
                        - Kommunikationsinhalte bei Kontaktaufnahme (z.B. E-Mail mit Anliegen) 
                        <br/>
                        - das Leistungsportfolio der Anbietenden (vor allem bei Einzelunternehmen) 
                        <br/>
                        - die üblichen technisch erforderlichen Angaben (z.B. im systemseitig laufenden Logfile) 
                        <br/>
                        - die zur Bereitstellung der Website zwingend erforderlichen Grundeinstellungen (die üblicherweise z.B. über Session-Cookies harmonisiert werden) 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            c) Speicherdauer, Archivierung und Datenlöschung 
                        </b>
                        <p>
                        GESA speichert die bereitgestellten Daten, solange der Geschäftszweck der Plattform gegeben ist und keine Einschränkung der Verarbeitung oder Löschung der Daten - entweder auf Anfrage eines autorisierten betroffenen Anbieters oder bei Wegfall des jeweiligen Angebots - erfolgt. Eine Archivierung ist nicht erforderlich und wird daher nicht durchgeführt. Gelöschte aktive Datensätze werden nach einer Übergangszeit auch im Datenbank-Backup durch systematisches Überschreiben wirksam vernichtet. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            d) Datenempfänger  
                        </b>
                        <p>
                        Die auf GESA zusammengestellten Informationen und Daten sind global jedem Website-Besucher zugänglich. Darüber hinaus können sie maschinell z.B. durch Suchmaschinen und andere Online-Dienste erfasst werden. Wir selbst geben die Daten nicht an Dritte weiter. 

Für den Fall einer erheblichen Datenschutz-Verletzung ist die Meldung durch die verantwortliche Stelle an die zuständige Datenschutzaufsichtsbehörde vorgesehen. Hat die Verletzung ein hohes Risiko für die persönlichen Rechte und Freiheiten einer natürlichen Person zur Folge, benachrichtigt der Verantwortliche zusätzlich auch die betroffenen Personen. 
                        </p>
                    </p>

                   <br/>
                   <p>
                        <b className="text-lg">Konkrete Datenverarbeitungsformen unseres Onlineangebots </b>
                   </p>
                   Grundsätzlich können Sie unsere Website ohne Registrierung und ohne optionale Cookies besuchen und nutzen. 
                    <br/><br/>
                    <p>
                        <b>
                            a) Technische Datenerfassung   
                        </b>
                        <p>
                        Automatisch gespeichert werden folgende Informationen: 
                        <br/>
                        - Name des Internet-Providers 
                        <br/>
                        - Name der abgerufenen Webseiten 
                        <br/>
                        - Datum und Uhrzeit des Abrufs 
                        <br/>
                        - Browsertyp und genutzte Version 
                        <br/>
                        - Betriebssystem des Nutzers 
                        <br/>
                        - IP-Adresse des Rechners 
                        <br/>
                        Diese Daten werden grundsätzlich ohne Personenbezug zur Sicherstellung des ordnungsgemäßen Betriebs unserer Systeme sowie für statistische Zwecke ausgewertet (siehe „Reichweitemessung“). 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            b) Cookies & Reichweitenmessung, Ihre Browserkonfiguration   
                        </b>
                        <p>
                            Beim Zugriff auf unsere Internetseiten werden keine personenbeziehbaren Cookies, insbesondere keine solchen von Drittanbietern in unsicheren Drittstaaten (z.B. Google) eingesetzt. Daher benötigen wir kein sogenanntes „Cookie-Banner“. Sofern wir zu einem späteren Zeitpunkt einen begründeten Bedarf solcher Cookies für den Betrieb von GESA erkennen, würden diese erst aktiv, wenn Sie in den Einsatz dieser in einem dann gesetzten Cookie-Banner ausdrücklich zugestimmt haben. 
                            Zur statistischen Auswertung der Besucherzugriffe und des Benutzungsverhaltens auf unserer Seite („Reichweitenmessung“) benutzen wir Webanalysedienst Matomo (ehemals Piwik). Diese Anwendung ermöglicht uns unter anderem, die für Ihre Internetverbindung automatisch übertragene IP-Adressen zu anonymisieren und auf diese Weise einen möglichen Bezug auf Sie als Person auszuschließen. Erhobenen anonymisierten Daten werden zudem ausschließlich zu internen Statistikzwecken verwendet. 
                            Wenn Sie im Internet surfen, übermitteln Sie grundsätzlich über das von Ihnen genutzte Endgerät und Ihren Weg durch das Internet. Sie haben die Möglichkeit, Ihren Webbrowser zu konfigurieren und selbst zu bestimmen, welche Daten Sie beim Surfen übermitteln. Hierzu hat das Bundesamt für Sicherheit in der Informationstechnik ausführliche Anleitung zur sicheren Konfiguration der meistverbreiteten Internet-Browser erstellt. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            c) Soziale Medien und Social Plugins   
                        </b>
                        <p>
                            Aufgrund der datenschutzrechtlichen Bedenklichkeit setzen wir auf dieser Webseite keine Social-Plugins, wie z.B. den Facebook-Like-Button, ein. So werden keine Daten im Hintergrund an Anbieter der sozialen Medien übertragen. Die Nutzung des Like-Buttons oder entsprechender Funktionen ist auf den verlinkten Webseiten der sozialen Medien möglich. Hierbei sollten Sie die Datenschutzhinweise und die Einstellungsmöglichkeiten zum Schutz der Privatsphäre des jeweiligen Anbieters der sozialen Medien beachten. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            d) Online-Formular für neue Angebotseinträge   
                        </b>
                        <p>
                            Möchten Sie ein neues Angebot für GESA melden, können Sie dafür unser übersichtliches Online-Formular verwenden. Mit Ausnahme der wenigen Pflichtangaben, die wir zur Erfüllung unserer Sorgfaltspflicht benötigen, sind alle weiteren Angaben und Datenfelder freiwillig, so dass Eintragende selbst sich an der aktiven Datenminimierung beteiligen können. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            e) E-Mail    
                        </b>
                        <p>
                            Wenn Sie Daten per E-Mail an uns senden, werden die mit der E-Mail verbundenen Daten und Inhalte ausschließlich für den Kontakt mit Ihnen verwendet. Die E-Mails und die damit verbundenen Daten und Inhalte werden gelöscht, sobald sie zur Erfüllung der Aufgaben nicht mehr erforderlich bzw. die hierfür gesetzlich vorgeschriebenen Archivierungsfristen abgelaufen sind. 
                            Wenn Sie Informationen per E-Mail an uns senden, ist der Übertragungsweg verschlüsselt, nicht aber die Endpunkte am Sender- und Empfängersystem oder die Inhalte Ihrer Nachricht. Somit können Ihre Daten möglicherweise unbefugt von Dritten mitgelesen oder manipuliert werden. 
                            Für die sichere Übermittlung vertraulicher Informationen nutzen Sie den Postweg. Alternativ können Sie uns ein mit „7-Zip“ verschlüsseltes Dokument als E-Mail-Anhang zukommen lassen. Bitte teilen Sie uns das zugehörige Passwort dann nicht per E-Mail, sondern auf einem anderen Kommunikationsweg mit. 
                            Die Gesamtgröße einer E-Mail inkl. aller Anhänge ist auf eine Größe von 20 MB beschränkt. Größere E-Mails können technisch nicht verarbeitet werden und werden abgewiesen. 
                            GESA verwendet eine Software zur Filterung von unerwünschten E-Mails (Spam-Filter). Durch den Spam-Filter können Ihre E-Mails abgewiesen werden, wenn diese aufgrund bestimmter Merkmale (irrtümlich) als Spam identifiziert werden oder wenn sie ausführbare Programme enthalten. Solche E-Mails werden nicht angenommen, da sie ggf. Schadsoftware enthalten können. Über die Ablehnung Ihrer E-Mail erhalten Sie keine Information. Im Zweifelsfall wenden Sie sich gerne per Telefon an uns. 
                        </p>
                    </p>



                   <br/>
                   <p>
                        <b className="text-lg">Betroffenenrechte</b>
                   </p>
                   Werden durch GESA Daten verarbeitet, die direkt Sie als Mensch und Persönlichkeit betreffen, haben Sie besondere Rechte zum Schutz Ihrer Privatsphäre. 
                   
                   <br/><br/>
                   <p>
                        <b>
                            a) Auskunft, Berichtigung, Löschung, Einschränkung     
                        </b>
                        <p>
                        - nach Art. 15 DSGVO einen individuellen Auskunftsanspruch über ihre durch die Verantwortliche verarbeiteten personenbezogenen Daten 
                        <br/>
                        - nach Art. 16 DSGVO das Recht, von GESA die Berichtigung unrichtiger bzw. die Ergänzung unvollständiger personenbezogener Daten zu verlangen 
                        <br/>
                        - nach Art. 17 DSGVO das Recht, GESA zur Löschung der betreffenden personenbezogenen Daten aus ihrer Datenbank aufzufordern 
                        <br/>
                        - nach Art. 18 DSGVO das Recht, die Einschränkung der Datenverarbeitung unter den dort genannten Voraussetzungen zu verlangen 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            b) Widerspruch bzw. Widerruf konkludenter Einwilligung    
                        </b>
                        <p>
                        Als betroffene Person können Sie aus Gründen einer besonderen Situation der Verarbeitung ihrer personenbezogenen Daten zur Aufgabenerfüllung nach Art. 6 Abs. 1 lit. e DSGVO widersprechen, sofern GESA keine schutzwürdigen Gründe für eine weitere Verarbeitung nachweisen kann. 
Aufgrund der öffentlich verfügbaren oder uns anderweitig bereitgestellten Datenquellen gehen wir zur Entlastung aller Beteiligten bei der Eintragung Ihrer personenbezogenen Daten von Ihrer stillschweigenden Einwilligung zur Nutzung der Daten als Anbieter für GESA aus. Als Betroffene haben Sie das Recht, diese konkludente Einwilligung jederzeit mit Wirkung für die Zukunft zu widerrufen. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            c) Datenübertragbarkeit   
                        </b>
                        <p>
                        Erfolgt die Verarbeitung mithilfe eines automatisierten Verfahrens auf Grundlage einer Einwilligung der betroffenen Person, so haben Sie das Recht, die Bereitstellung Ihrer Daten in einem strukturierten, gängigen und maschinenlesbaren Format zu verlangen. Sie können Ihren Datensatz daher direkt über Ihren Browser exportieren. Alternativ können wir Ihnen diesen im JSON-Format zur Verfügung stellen. 
                        </p>
                    </p>
                    <br/>
                    <p>
                        <b>
                            d) Beschwerde    
                        </b>
                        <p>
                        Wenn Sie der Meinung sind, dass wir personenbezogene Daten nicht gemäß den geltenden Bestimmungen verarbeiten, freuen wir uns in jedem Fall über eine Nachricht von Ihnen, um den Sachverhalt prüfen und ggf. optimieren zu können. Davon unberührt bleibt natürlich Ihr Recht, sich bei einer Datenschutzbehörde zu beschweren. 
Die richtigen Ansprechpartner zur Wahrnehmung Ihrer Rechte finden Sie nachfolgend. 
                        </p>
                    </p>

                    <br/>
                    <p>
                        <b className="text-lg">Verantwortliche Stelle & Ansprechpartner</b>
                   </p>
                    <br/>
                    <b>Verantwortliche Stelle im Sinne der DSGVO ist:</b>
                    <p>
                        Landkreis Havelland - Der Landrat<br/>
                        Platz der Freiheit 1<br/>
                        14712 Rathenow<br/>
                        Telefon: +49 03385/551 0<br/>
                        E-Mail: landkreis@havelland.de<br/>
                    </p>

                    <br/>
                    <b>Der zuständige Datenschutzbeauftragte ist: </b>
                    <p>
                        Daniel Binder<br/>
                        Platz der Freiheit 1<br/>
                        14712 Rathenow<br/>
                        Telefon: +49 3385/551 1295<br/>
                        E-Mail: datenschutz@havelland.de<br/>
                    </p>

                    <br/>
                    <b>Als Datenschutz-Aufsichtsbehörde für GESA zuständig ist: </b>
                    <p>
                        Landesbeauftragte für den Datenschutz Brandenburg <br/>
                        Stahnsdorfer Damm 77<br/>
                        14532 Kleinmachnow<br/>
                        Internet: www.lda.brandenburg.de<br/>
                        Telefon: +49 33203/356 0<br/>
                        E-Mail: poststelle@lda.brandenburg.de<br/>
                    </p>
                    <br/>
                </div>
            </div>
            <div className={"sm:basis-1/4 sm:mt-2 sm:block hidden"}>
                <EmergencyNumber/>
            </div>
        </div>
    )
}