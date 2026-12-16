import {Alert, Autocomplete, Button, Snackbar, TextField, Tooltip} from "@mui/material";
import Api from "../Api.js";
import {useEffect, useState} from "react";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import {lifePhasesOptions} from "../utils.jsx";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HelpOutline from "@mui/icons-material/HelpOutline";
import {useFormik} from "formik";
import OfferForm from "./OfferForm.jsx";


export default function AddOffer() {

    return (
        <div style={{textAlign: "left"}}>
            <OfferForm
                headline = {"Neues Angebot"}
                submitButtonText = {"Angebot zur Prüfung einreichen"}
                submitSuccessMessage = {"Angebot erfolgreich eingereicht!"}
                submitErrorMessage = {"Fehler: Angebot wurde nicht erfolgreich eingereicht!"}
            />
        </div>
    )
}