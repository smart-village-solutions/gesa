import {Alert, Snackbar} from "@mui/material";

export default function SuccessSnackbar({openSnackbar, setOpenSnackbar, message}) {

    return <Snackbar open={openSnackbar}
                     anchorOrigin={{vertical: "bottom", horizontal: "center"}}
                     autoHideDuration={6000}
                     onClose={() => setOpenSnackbar(false)}>
        <Alert
            onClose={() => setOpenSnackbar(false)}
            variant={"filled"}
            style={{
                padding: "20px",
                width: "600px",
                backgroundColor: message.includes("Fehler") ? "#ff0000" : "#57ba57",
                color: "white",
                fontSize: "19px"
            }}
            sx={{width: '100%'}}>
            {message}
        </Alert>
    </Snackbar>
}