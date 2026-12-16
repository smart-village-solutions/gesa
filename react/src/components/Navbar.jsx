import {HVL_DARK_BLUE, isMobile} from "../utils.jsx";
import React, {useEffect, useState} from "react";
import Api from "../Api.js";
import HomeIcon from '@mui/icons-material/Home';
import ExpandMore from "@mui/icons-material/ExpandMore";

export default function Navbar({fontSize, setFontSize}) {
    const [categories, setCategories] = useState(null)
    const [selectedTopLevelCategory, setSelectedTopLevelCategory] = useState(null)
    const [extendedNavbar, setExtendedNavbar] = useState(null)

    useEffect(() => {
        Api.getTopLevelCategories().then((categories) => {
            setCategories(categories)
        })
    }, []);

    useEffect(() => {
        let url_segments = window.location.pathname.split("/")
        if (url_segments.length >= 3) {
            if (url_segments[1] === "kategorie") {
                setSelectedTopLevelCategory(url_segments[2])
            } else if (url_segments[1] === "umgebungskarte") {
                setSelectedTopLevelCategory("umgebungskarte")
            }
        }
    }, []);

    let navbarItems = []
    let selectedCategoryName = ""
    if (categories) {
        for (let i = 0; i < categories.length; i++) {
            let additionalCss = ""
            if(selectedTopLevelCategory && selectedTopLevelCategory === categories[i].url_slug) {
                additionalCss = " bg-hvl_light_blue"
                selectedCategoryName = categories[i].name
            }
            navbarItems.push(
                <a key={categories[i].id}
                   className={"sm:p-3 border-white text-white sm:border-l-2 w-56 text-center " + additionalCss}
                   href={"/kategorie/" + categories[i].url_slug}>
                    <div className={"h-full border-t-2 sm:border-t-0" + additionalCss} style={{display: "flex", justifyContent: "center", alignItems: "center"}}>
                        {categories[i].name}
                    </div>
                </a>
            )
        }

        let additionalCss = ""
        if(selectedTopLevelCategory && selectedTopLevelCategory === "umgebungskarte") {
            additionalCss = " bg-hvl_light_blue"
            selectedCategoryName = "Umgebungskarte"
        }
        navbarItems.push(
            <a key={"umgebungskarte"}
               className={"sm:p-3 border-white text-white sm:border-l-2 sm:border-r-2 w-56 text-center " + additionalCss}
               href={"/umgebungskarte/"}>
                <div className={"h-full border-t-2 sm:border-t-0" + additionalCss} style={{display: "flex", justifyContent: "center", alignItems: "center"}}>
                    {"Umgebungskarte"}
                </div>
            </a>
        )
        if(isMobile) {
            navbarItems.push(
                <a key={"neues-angebot"}
                   className={"sm:p-3 border-white text-white sm:border-l-2 sm:border-r-2 w-56 text-center " + additionalCss}
                   href={"/neues-angebot/"}>
                    <div className={"h-full border-t-2 sm:border-t-0" + additionalCss} style={{display: "flex", justifyContent: "center", alignItems: "center"}}>
                        {"Neues Angebot einreichen"}
                    </div>
                </a>
            )
        }

        additionalCss = ""
        if(selectedTopLevelCategory === null) {
            additionalCss = " bg-hvl_light_blue"
            selectedCategoryName = "Startseite"
        }
        navbarItems.unshift(
            <a key={"Startseite"}
               className={"sm:p-3 border-white text-white sm:border-l-2 text-center " + additionalCss}
               href={"/"}>
                <div className={"h-full border-t-2 sm:border-t-0" + additionalCss} style={{display: "flex", justifyContent: "center", alignItems: "center"}}>
                    <HomeIcon/>
                </div>
            </a>
        )
    }

    let selectedClass = "bg-hvl_light_blue text-white"

    return (
        <div className={"w-100"}>
            <div style={{maxHeight: "25vh"}}>
                <img style={{maxHeight: "20vh"}}
                     className={"w-full object-cover hidden sm:block"}
                     alt={"Banner"}
                     src={"/hvl_banner.jpeg"}/>
                <div className={"flex sm:absolute justify-between w-full items-center "} style={{left: "2vh", top: "2vh"}}>
                    <a href={"/"}  style={{ backgroundImage: isMobile ? "url(/hvl_banner.jpeg)" : "none",
                                            backgroundSize: "cover",
                                            backgroundPosition: "center"}}
                       className={"non-hover"}
                    >
                        <img className={"p-4 sm:w-1/4"}
                             style={{backgroundColor: "rgba(255,255,255,0.6)"}}
                             alt={"Banner"} src={"/GESA_Logo_2.png"}/>
                    </a>
                    <div className={"sm:flex text-black mr-10 hidden noprint"}
                         style={{height: "30%",backgroundColor: "rgba(255,255,255,0.87)"}}
                    >
                        <div onClick={() => setFontSize("text-base")}
                             className={"text-base p-2 border-2 " + (fontSize === "text-base" ? selectedClass : "")}
                        >
                            <div style={{alignItems: "center", height: "100%", display: "flex"}}>
                                A
                            </div>
                        </div>
                        <div onClick={() => setFontSize("text-xl")}
                             className={"text-xl p-2 border-2 " + (fontSize === "text-xl" ? selectedClass : "")}
                        >
                            <div style={{alignItems: "center", height: "100%", display: "flex"}}>
                                A
                            </div>
                        </div>
                        <div onClick={() => setFontSize("text-2xl")}
                             className={"text-2xl p-2 border-2 " + (fontSize === "text-2xl" ? selectedClass : "")}
                        >
                            <div style={{alignItems: "center", height: "100%", display: "flex"}}>
                                A
                            </div>
                        </div>
                        <div className={"p-2 border-2"}>
                            <a href={"/"}>
                            <div style={{
                                height: "32px",
                                width: "30px",
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                backgroundImage: "url(/leichte_sprache_small.png)"}}
                            />
                            </a>
                        </div>
                    </div>
                </div>
            </div>
            <div style={{background: HVL_DARK_BLUE}} className={"noprint"}>
                {!isMobile ?
                    <div className={"sm:flex justify-center items-stretch w-100 h-full"}
                         style={{ hyphens: "auto"}}>
                        {navbarItems}
                    </div>
                    :

                    <div className={"sm:flex justify-center items-stretch w-100 h-full"}
                         style={{hyphens: "auto"}}>
                        <div key={"top-cat"}
                             className={"sm:p-3 border-white text-white sm:border-l-2 w-100 text-center h-full border-t-2 border-b-2 sm:border-t-0"}
                             onClick={() => {
                                 setExtendedNavbar(!extendedNavbar)
                             }}
                        >
                            <div style={{display: "flex", justifyContent: "center", alignItems: "center"}}>
                                {selectedCategoryName}
                                <ExpandMore className={"ml-2"}/>
                            </div>
                        </div>
                        <div>
                            {extendedNavbar && navbarItems}
                        </div>

                    </div>

                }
            </div>
        </div>

    )
}