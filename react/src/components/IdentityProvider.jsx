import { useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import Api from "../Api.js"
import LoginPage from "../pages/LoginPage.jsx";
import { AddUser } from "./AddUser.jsx";
import AdminNavbar from "./AdminNavbar.jsx";

// Admin pages that put two panes side by side and want the full viewport width
// instead of the usual centred column with large gutters.
const FULL_WIDTH_ROUTES = [
    "/admin/review-offers",
];

export default function IdentityProvider() {
    const [tokenValid, setTokenValid] = useState(false);
    const { pathname } = useLocation();

    useEffect(() => {
        Api.verifyToken().then((isValid) => setTokenValid(isValid));
    }, [])

    if (!tokenValid) {
        return (
            <LoginPage/>
        )
    }

    const fullWidth = FULL_WIDTH_ROUTES.some((route) => pathname.startsWith(route));

    return (
        <div>
            <AdminNavbar/>
            {fullWidth ? (
                <div className={"w-full mt-2 pt-4 px-4"}>
                    <Outlet/>
                </div>
            ) : (
                <div className={"flex"}>
                    <div className={"basis-1/5 mt-2"}/>
                    <div className={"basis-3/4 mt-2 pt-4"}>
                        <Outlet/>
                    </div>
                    <div className={"basis-1/5 mt-2"}/>
                </div>
            )}

        </div>
    )
}