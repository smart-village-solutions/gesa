import {useEffect, useState} from "react"
import Api from "../Api.js"
import {Alert, Button, FormControl, InputLabel, MenuItem, Select, Snackbar, TextField} from "@mui/material";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import SuccessSnackbar from "./SuccessSnackbar.jsx";

function AddUser() {
    const [email, setEmail] = useState(null);
    const [password, setPassword] = useState(null);
    const [name, setName] = useState(null);
    const [permissionLevel, setPermissionLevel] = useState(0);
    const [categories, setCategories] = useState(null)
    const [selectedCategories, setSelectedCategories] = useState([])
    const [snackbarMessage, setSnackbarMessage] = useState("")
    const [openSnackbar, setOpenSnackbar] = useState(false)

    useEffect(() =>  {
        Api.getCategoryTree().then((categories) => setCategories(categories))
    }, [])

    const handleSubmit = async (event) => {
        event.preventDefault();
        await Api.createNewUser(email, password, name, permissionLevel, selectedCategories).then((response) => {
            response = JSON.parse(response)
            if(typeof response === "boolean" && response === true) {
                setOpenSnackbar(true)
                setSnackbarMessage("Nutzer erfolgreich erstellt!")
                setEmail("")
                setPassword("")
                setName("")
                setPermissionLevel(0)
                setSelectedCategories([])
            }
            else {
                setOpenSnackbar(true)
                setSnackbarMessage("Fehler: Der Nutzer konnte nicht erstellt werden!")
            }
        })
    }

    return (
        <div>
            <div className={"text-2xl"}>
                Nutzererstellung
            </div>
            <div className={"text-lg mt-4"}>Basisinformationen</div>
            <form onSubmit={handleSubmit}>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        required
                        id="name-input"
                        label="Name"
                        variant="outlined"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        required
                        id="email-input"
                        label="E-Mail"
                        variant="outlined"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
                        required
                        id="password-input"
                        label="Passwort"
                        variant="outlined"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </div>
                <div className={"mt-3"}>
                    <FormControl fullWidth>
                        <InputLabel id="permission-level-select-label">Nutzerlevel</InputLabel>
                        <Select
                            labelId={"permission-level-select-label"}
                            id="permission-level-select"
                            value={permissionLevel}
                            label="Nutzerlevel"
                            onChange={(event) => setPermissionLevel(event.target.value)}
                        >
                            <MenuItem value={0}>Redakteur</MenuItem>
                            <MenuItem value={1}>Administrator</MenuItem>
                        </Select>
                    </FormControl>
                </div>
                <div style={{textAlign: "left"}} className={"mt-5"}>
                    <div className={"text-lg"}>Berechtigungen</div>
                    {categories && categories.map((category) =>
                        <HierarchicalCheckbox
                            level={0}
                            key={category.id}
                            categoryJSON={category}
                            parentChecked={false}
                            selectedCategories={selectedCategories}
                            setSelectedCategories={setSelectedCategories}
                        />
                    )}
                </div>
                <div className={"mt-4"}>
                    <Button type="submit" variant="outlined">Nutzer hinzufügen</Button>
                </div>
            </form>
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    )
}

export {AddUser}