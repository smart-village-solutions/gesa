import {Button, Checkbox, Dialog, DialogContent, DialogTitle, FormControlLabel, TextField} from "@mui/material";
import {useState} from "react";

export default function DeletionDialog({openDialog, setOpenDialog, onAccept, dialogTitle, dialogText}) {
    const [sendEmail, setSendEmail] = useState(true)
    const [reason, setReason] = useState("")

    return(
        <Dialog onClose={() => setOpenDialog(false)} open={openDialog}>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogContent>
                <div>
                    {dialogText}
                </div>
                <div className={"mt-3"}>
                    <TextField
                        className={"w-full"}
                        id="textfield-reason"
                        label="Grund für das Ablehnen des Vorschlags"
                        multiline
                        onChange={(e) => setReason(e.target.value)}
                    />
                </div>
                <div className={"mt-3"}>
                    <FormControlLabel control={
                        <Checkbox checked={sendEmail}
                                  onChange={(e) => setSendEmail(e.target.checked)}/>}
                                      label="Entscheid per E-Mail senden?"/>
                </div>
                <div className={"mt-3 flex justify-end"}>
                    <div className={"mr-2"}>
                        <Button className={"m-3"} onClick={() => onAccept(reason, sendEmail)} variant={"outlined"} color={"error"}>Ja</Button>
                    </div>
                    <div>
                        <Button onClick={() => setOpenDialog(false)} variant={"outlined"} color={"success"}>Nein</Button>
                    </div>
                </div>
            </DialogContent>


        </Dialog>
    )
}