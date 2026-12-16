import {Button, IconButton, Snackbar, TextField} from "@mui/material";
import {useState} from "react";
import Api from "../Api.js";
import CloseIcon from '@mui/icons-material/Close';

export default function LoginPage() {
    const [username, setUsername] = useState(null);
    const [password, setPassword] = useState(null);
    const [openSnackbar, setOpenSnackbar] = useState(false);
    const [snackbarMessage, setSnackbarMessage] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        try {
            const token = await Api.get_token(username, password);
            if (token.detail) {
                setSnackbarMessage(token.detail);
                setOpenSnackbar(true);
                return;
            }
            Api.setToken(token);
            // Inside /admin this form is shown in place of the admin page, so a
            // reload opens it. Opened directly at /login, go to the admin area.
            if (window.location.pathname.startsWith("/login")) {
                window.location.assign("/admin");
            } else {
                window.location.reload();
            }
        } catch (error) {
            console.log(error)
            let errorMessage = "Encountered unknown problem";
            if (typeof error.detail === "string") {
                errorMessage = error.detail;
            } else if (!username || !password) {
                errorMessage = "Please specify a username and a password to login";
            }
            setSnackbarMessage(errorMessage);
            setOpenSnackbar(true);
        }
    }

    const handleSnackbarClose = (event, reason) => {
        if (reason === "clickaway") {
            return;
        }
        setOpenSnackbar(false);
    };

    return (
        <div className={"w-screen h-screen"} style={{display: "flex", flexDirection: "column", justifyContent: "space-between"}}>
            <div className={"flex justify-center mt-20"}>
                <div className={"w-80"}>
                    <div className={"p-3"}>
                        <a href={"/"}>
                            <img className={"max-h-24"} alt={"GESA Logo"} src={"/GESA_Logo_2.png"}/>
                        </a>
                    </div>
                    <form onSubmit={handleSubmit} className={"mt-8"}>
                        <div>
                            <TextField
                                id="email-input"
                                className={"w-full"}
                                label="E-Mail"
                                variant="outlined"
                                onChange={(event) => setUsername(event.target.value)}
                            />
                        </div>
                        <div className={"mt-3"}>
                            <TextField
                                id="password-input"
                                className={"w-full"}
                                label="Passwort"
                                variant="outlined"
                                type="password"
                                onChange={(event) => setPassword(event.target.value)}
                            />
                        </div>
                        <div className={"mt-3"}>
                            <Button className={"w-full"} type="submit" variant="outlined">
                                Login
                            </Button>
                        </div>
                    </form>
                    <Snackbar
                        anchorOrigin={{
                            vertical: "bottom",
                            horizontal: "center",
                        }}
                        open={openSnackbar}
                        id={"login-snackbar"}
                        autoHideDuration={3000}
                        onClose={handleSnackbarClose}
                        message={<span>{snackbarMessage}</span>}
                        action={
                            <IconButton
                                size="small"
                                aria-label="close"
                                color="inherit"
                                onClick={handleSnackbarClose}
                            >
                                <CloseIcon fontSize="small"/>
                            </IconButton>
                        }
                    />
                </div>
            </div>
            <div>
                <img style={{width: "100%", objectFit: "cover"}} alt={"HVl Welle"}
                     src={"/HVL_Welle.png"}/>
            </div>
        </div>
    )
}