import React from 'react'
import './App.css'
import {Outlet} from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";

function App() {
    const [fontSize, setFontSize] = React.useState("text-base")

    return (
        <div style={{fontFamily: "Lato"}} className={" " + fontSize}>
            <div className={"top-0 w-100"} >
                <Navbar fontSize={fontSize} setFontSize={setFontSize}/>
            </div>
            <div className={"h-full"} style={{display: "flex", flexDirection: "column", justifyContent: "space-between"}}>
                <div className={"w-100 mt-3"} >
                    <Outlet />
                </div>
                <div className={"w-100"}>
                    <Footer/>
                </div>
            </div>
        </div>
    )
}

export default App
