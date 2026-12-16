import {useEffect, useState} from "react";
import Api from "../Api.js";
import {
    Link,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TablePagination,
    TableRow
} from "@mui/material";

export default function UserTable() {
    const [users, setUsers] = useState(null);
    const [pageNumber, setPageNumber] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    useEffect(() =>  {
        Api.getAllUsers().then((response) => setUsers(response))
    }, [])

    function permissionLevelToStr(permission_level) {
        switch (permission_level) {
            case 0:
                return "Redakteur"
            case 1:
                return "Administrator"
            case 2:
                return "Super-Administrator"
            default:
                return "Unbekannt"
        }
    }

    if(!users) {
        return <></>
    }

    return (
        <div>
            <div className={"text-2xl"}>
                Nutzerübersicht
            </div>
            <TableContainer className={"mt-2"} component={Paper}>
                <Table sx={{ minWidth: 650 }} aria-label="simple table">
                    <TableHead>
                        <TableRow>
                            <TableCell align="right">Vor- & Nachname</TableCell>
                            <TableCell align="right">E-Mail</TableCell>
                            <TableCell align="right">Nutzerart</TableCell>
                            <TableCell align="right">Deaktiviert</TableCell>
                            <TableCell align="right">Nuzer Anpassen</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {users && users.slice(pageNumber * rowsPerPage, (pageNumber + 1) * rowsPerPage).map((row) => (
                            <TableRow
                                key={row.id}
                                sx={{ '&:last-child td, &:last-child th': { border: 0 } }}
                            >
                                <TableCell component="th" scope="row">{row.full_name}</TableCell>
                                <TableCell align="right">{row.email}</TableCell>
                                <TableCell align="right">{permissionLevelToStr(row.permission_level)}</TableCell>
                                <TableCell align="right">{row.disabled? "Ja" : "Nein"}</TableCell>
                                <TableCell align="right"><a href={"/admin/edit-user/"+row.id}>Anpassen</a></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            <TablePagination
                rowsPerPageOptions={[10, 25, 100]}
                component="div"
                count={users && users.length}
                rowsPerPage={rowsPerPage}
                page={pageNumber}
                onPageChange={(event, newPage) => setPageNumber(newPage)}
                onRowsPerPageChange={(event) => {
                    setRowsPerPage(+event.target.value);
                    setPageNumber(0);
                }}
            />
        </div>
    );
}