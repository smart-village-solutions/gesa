import {useEffect, useState} from "react";
import Api from "../Api.js";
import {
    Alert,
    Button,
    Checkbox,
    FormControl,
    FormControlLabel,
    InputLabel,
    MenuItem,
    Select,
    Snackbar,
    TextField
} from "@mui/material";
import {useParams} from "react-router-dom";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import SuccessSnackbar from "./SuccessSnackbar.jsx";


export default function EditUser() {
    const [email, setEmail] = useState(null);
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [name, setName] = useState(null);
    const [permissionLevel, setPermissionLevel] = useState(0);
    const [categories, setCategories] = useState(null)
    const [selectedCategories, setSelectedCategories] = useState([])
    const [userLoaded, setUserLoaded] = useState(false)
    const [disabled, setDisabled] = useState(false)

    const [openSnackbar, setOpenSnackbar] = useState(false)
    const [snackbarMessage, setSnackbarMessage] = useState("")

    let {userId} = useParams();

    function getUserInfo() {
        setUserLoaded(false)
        Api.getUserInfoById(userId).then((user) => {
            setEmail(user.email)
            setName(user.full_name)
            setPermissionLevel(user.permission_level)
            setSelectedCategories(user.permissions)
            setDisabled(user.disabled)
            setUserLoaded(true)
        })
    }

    useEffect(() => {
        Api.getCategoryTree().then((categories) => setCategories(categories))
        getUserInfo();
    }, [])

    const handleSubmit = async (event) => {
        event.preventDefault();
        let result = await Api.editUser(userId, name, email, disabled, permissionLevel, selectedCategories, password);
        result = JSON.parse(result)
        if(typeof result === "boolean" && result === true) {
            setOpenSnackbar(true)
            setSnackbarMessage("Nutzer erfolgreich bearbeitet!")
        }
        else {
            setOpenSnackbar(true)
            setSnackbarMessage("Fehler: Der Nutzer konnte nicht bearbeitet werden!")
        }

    }

    if (!userLoaded) {
        return (
            <div>
                <h1>Lade Nutzerdaten...</h1>
            </div>
        )
    }

    return (
        <div style={{textAlign:"left"}}>
            <div className={"text-2xl"}>
                Nutzer Bearbeiten
            </div>
            <form onSubmit={handleSubmit}>
                <div className={"mt-3"}>
                    <TextField
                        fullWidth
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
                        id="email-input"
                        label="E-Mail"
                        variant="outlined"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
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
                <div >
                    <FormControlLabel control={<Checkbox checked={disabled} />}
                                      label={"Gesperrt"}
                                      onClick={(event) => setDisabled(event.target.checked)}/>
                </div>
                <div className={"mt-3"}>
                    Passwort Ändern
                </div>
                <div>
                    <div className={"mt-3"}>
                        <TextField
                            fullWidth
                            error={password && confirmPassword && password !== confirmPassword}
                            id="password-input"
                            label="Passwort"
                            variant="outlined"
                            type="password"
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </div>
                    <div className={"mt-3"}>
                        <TextField
                            fullWidth
                            error={password && confirmPassword && password !== confirmPassword}
                            id="password-input"
                            label="Passwort bestätigen"
                            variant="outlined"
                            type="password"
                            onChange={(event) => setConfirmPassword(event.target.value)}
                        />
                    </div>
                </div>
                <div className={"mt-3"} style={{textAlign: "left"}}>
                    <div>Nutzerberechtigungen</div>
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
                <div className={"mt-3 mb-6"}>
                    <Button type="submit" variant="outlined" className={"mt-4"}>
                        Änderungen Speichern
                    </Button>
                    <Button style={{marginLeft: "8px"}} onClick={() => getUserInfo()} variant="outlined">
                        Änderungen Zurücksetzen
                    </Button>
                </div>
            </form>
            <SuccessSnackbar openSnackbar={openSnackbar}
                             setOpenSnackbar={setOpenSnackbar}
                             message={snackbarMessage}/>
        </div>
    )
}