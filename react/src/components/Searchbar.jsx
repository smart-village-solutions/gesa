import {Autocomplete, Button, FormControl, InputLabel, MenuItem, Select, TextField} from "@mui/material";
import Search from '@mui/icons-material/Search';
import {Navigate} from "react-router-dom";
import {useEffect, useState} from "react";
import {isDarkMode, isMobile, lifePhasesOptions} from "../utils.jsx";
import Api from "../Api.js";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ExpandLess from "@mui/icons-material/ExpandLess";


export default function Searchbar() {
    const [redirect, setRedirect] = useState(false);
    const [searchString, setSearchString] = useState("");
    const [ort, setOrt] = useState("");
    const [umkreis, setUmkreis] = useState("");
    const [lebensphase, setLebensphase] = useState("");
    const [availableCities, setAvailableCities] = useState([]);
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
        Api.getAvailableCities().then((cities) => {
            setAvailableCities(cities.sort());
        })
    }, [])

    // Make the URL to redirect to
    let searchURL = "/suche/";
    let searchComponents = [];
    if(searchString) {
        searchComponents.push(`text=${encodeURIComponent(searchString)}`);
    }
    if(ort) {
        searchComponents.push(`ort=${encodeURIComponent(ort)}`);
    }
    if(umkreis) {
        searchComponents.push(`umkreis=${encodeURIComponent(umkreis)}`);
    }
    if(lebensphase) {
        searchComponents.push(`lebensphase=${encodeURIComponent(lebensphase)}`);
    }
    for (let i = 0; i < searchComponents.length; i++) {
        const searchComponent = searchComponents[i];
        if(i === 0) {
            searchURL += "?"+searchComponent;
        }
        else {
            searchURL += "&"+searchComponent;
        }
    }

    // Refresh if we are already on the search page
    if(redirect && window.location.pathname === "/suche/") {
        window.location.reload();
        window.location.replace(searchURL);
    }

    // Handle key press event
    const handleKeyPress = (event) => {
        if (event.key === 'Enter') {
            setRedirect(true);
        }
    };

    return(
        <div style={{width: "100%"}} className={"noprint"}>
            <div className={"sm:hidden text-gray-500"}>
                Suche
                {expanded ? <ExpandLess onClick={() => setExpanded(false)}/> :
                            <ExpandMore onClick={() => setExpanded(true)}/>
                }
            </div>
            {(expanded || !isMobile) &&
                <div className={"sm:flex"}>
                    <TextField
                        value={searchString}
                        className={"bg-white"}
                        onChange={(e) => setSearchString(e.target.value)}
                        onKeyDown={handleKeyPress}
                        style={{width: isMobile ? "100%" : "25%", marginTop: isMobile ? "0.5rem" : "0rem"}}
                        id="outlined-basic"
                        label="Suche..."
                        variant="outlined"
                        size={"small"}
                    />
                    <Autocomplete
                        value={ort}
                        onChange={(e, newValue) => setOrt(newValue)}
                        style={{width: isMobile ? "100%" : "25%"}}
                        className={"sm:ml-2 sm:mt-0 mt-2 bg-white"}
                        disablePortal
                        id="ort-autocomplete"
                        options={availableCities}
                        renderInput={(params) => <TextField {...params} size={"small"} label="Ort" />}
                    />
                    <div style={{width: isMobile ? "100%" : "25%"}} className={"sm:ml-2 sm:mt-0 mt-2"} >
                        <FormControl style={{width:"100%"}}  size="small">
                            <InputLabel id="umkreis-label">Umkreis</InputLabel>
                            <Select
                                labelId="umkreis-label"
                                id="demo-select-small"
                                value={umkreis}
                                label="Umkreis"
                                className={"bg-white"}
                                onChange={(event) => setUmkreis(event.target.value)}
                            >
                                <MenuItem value="">
                                    <em>Beliebig</em>
                                </MenuItem>
                                <MenuItem value={5}>5km</MenuItem>
                                <MenuItem value={10}>10km</MenuItem>
                                <MenuItem value={25}>25km</MenuItem>
                                <MenuItem value={50}>50km</MenuItem>
                                <MenuItem value={75}>75km</MenuItem>
                            </Select>
                        </FormControl>
                    </div>
                    <Autocomplete
                        value={lebensphase}
                        onChange={(e, newValue) => setLebensphase(newValue)}
                        style={{width: isMobile ? "100%" : "25%"}}
                        className={"sm:ml-2 sm:mt-0 mt-2 bg-white"}
                        disablePortal
                        id="lebensphase-autocomplete"
                        options={lifePhasesOptions}
                        renderInput={(params) => <TextField {...params} size={"small"} label="Lebensphase" />}
                    />
                    <div className={"sm:ml-2 "}/>
                    <Button style={{width: isMobile ? "100%" : "25%", marginTop: isMobile ? "0.5rem" : "0rem"}}
                            variant="outlined"
                            startIcon={<Search />}
                            onClick={() => setRedirect(true)}>
                        Suchen
                    </Button>
                </div>
            }
            {
                redirect && <Navigate to={searchURL} replace={true} />
            }
        </div>
    )
}