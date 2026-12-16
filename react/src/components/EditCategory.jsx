import Api from "../Api.js";
import {useEffect, useState} from "react";
import CategoryForm from "./CategoryForm.jsx";
import {useParams} from "react-router-dom";
import {Alert, Snackbar} from "@mui/material";
import SuccessSnackbar from "./SuccessSnackbar.jsx";

export default function EditCategory() {
    let {categoryId} = useParams();
    const [name, setName] = useState(null);
    const [parentCategories, setParentCategories] = useState([]);
    const [description, setDescription] = useState(null);
    const [category, setCategory] = useState(null)
    const [snackbarMessage, setSnackbarMessage] = useState("")
    const [openSnackbar, setOpenSnackbar] = useState(false)

    const handleSubmit = async (event) => {
        event.preventDefault();
        await Api.editCategory(categoryId, name, description, parentCategories).then((response) => {
            response = JSON.parse(response)
            if(typeof response === "boolean" && response === true) {
                setOpenSnackbar(true)
                setSnackbarMessage("Kategorie erfolgreich bearbeitet!")
            }
            else {
                setOpenSnackbar(true)
                setSnackbarMessage("Fehler: Die Kategorie konnte nicht bearbeitet werden!")
            }
        })
    }

    useEffect(() => {
        Api.getCategories(categoryId).then((category) => {
            setCategory(category)
            setName(category.name)
            setDescription(category.description)
            setParentCategories(category.parent_categories)
        })
    }, [categoryId])

    if(!category) {
        return <div></div>
    }

    return(
        <div style={{textAlign: "left"}}>
            <div className={"text-2xl"}>
                Kategorie bearbeiten
            </div>
            <CategoryForm
                handleSubmit={handleSubmit}
                name={name}
                setName={setName}
                description={description}
                setDescription={setDescription}
                parentCategories={parentCategories}
                setParentCategories={setParentCategories}
                submitText={"Änderungen Speichern"}
                editedCategoryId={categoryId}
            />
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    )
}