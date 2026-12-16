import Api from "../Api.js";
import {useState} from "react";
import CategoryForm from "./CategoryForm.jsx";
import {Alert, Snackbar} from "@mui/material";
import SuccessSnackbar from "./SuccessSnackbar.jsx";

export default function AddCategory() {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [parentCategories, setParentCategories] = useState([]);
    const [snackbarMessage, setSnackbarMessage] = useState("")
    const [openSnackbar, setOpenSnackbar] = useState(false)


    const handleSubmit = async (event) => {
        event.preventDefault();
        await Api.createNewCategory(name, description, parentCategories).then((response) => {
            response = JSON.parse(response)
            if(typeof response === "boolean" && response === true) {
                setOpenSnackbar(true)
                setSnackbarMessage("Kategorie erfolgreich hinzugefügt!")
                setDescription("")
                setName("")
                setParentCategories([])
            }
            else {
                setOpenSnackbar(true)
                setSnackbarMessage("Fehler: Die Kategorie konnte nicht erstellt werden!")
            }
        });
    }

    return(
        <div style={{textAlign: "left"}}>
            <div className={"text-2xl"}>
                Neue Kategorie erstellen
            </div>
            <CategoryForm
                handleSubmit={handleSubmit}
                name={name}
                setName={setName}
                description={description}
                setDescription={setDescription}
                parentCategories={parentCategories}
                setParentCategories={setParentCategories}
                submitText={"Kategorie erstellen"}
            />
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    )
}