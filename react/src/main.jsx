import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import {BrowserRouter, Route, Routes} from "react-router-dom";
import LoginPage from "./pages/LoginPage.jsx";
import IdentityProvider from "./components/IdentityProvider.jsx";
import UserTable from "./components/UserTable.jsx";
import EditUser from "./components/EditUser.jsx";
import {AddUser} from "./components/AddUser.jsx";
import CategoryPage from "./pages/CategoryPage.jsx";
import OfferPage from "./pages/OfferPage.jsx";
import Home from "./pages/Home.jsx";
import AreaMap from "./pages/AreaMap.jsx";
import AddOffer from "./components/AddOffer.jsx";
import AddCategory from "./components/AddCategory.jsx";
import Impressum from "./pages/Impressum.jsx";
import Datenschutz from "./pages/Datenschutz.jsx";
import Barrierefreiheit from "./pages/Barrierefreiheit.jsx";
import SearchPage from "./pages/SearchPage.jsx";
import EditCategory from "./components/EditCategory.jsx";
import CategoryOverview from "./pages/CategoryOverview.jsx";
import EditOffer from "./components/EditOffer.jsx";
import EditOverview from "./pages/EditOverview.jsx";
import SearchStatistics from "./components/SearchStatistics.jsx";
import NewOfferPage from "./pages/NewOfferPage.jsx";
import DeleteOfferPage from "./pages/DeleteOfferPage.jsx";
import EditOfferPage from "./pages/EditOfferPage.jsx";
import ConfirmEmail from "./pages/ConfirmEmail.jsx";
import ReviewOffers from "./pages/ReviewOffers.jsx";
import ReviewCampaignPage from "./pages/ReviewCampaignPage.jsx";
import ReviewCampaignDetailPage from "./pages/ReviewCampaignDetailPage.jsx";
import DataCheckPage from "./pages/DataCheckPage.jsx";
import DataCheckRunPage from "./pages/DataCheckRunPage.jsx";
import FlagReviewPage from "./pages/FlagReviewPage.jsx";

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <BrowserRouter>
            <Routes>
                <Route path={"/"} element={<App/>}>
                    <Route path={"/"} element={<Home/>}/>
                    <Route path={"/umgebungskarte"} element={<AreaMap/>}/>
                    <Route path={"/kategorie/*"} element={<CategoryPage/>}/>
                    <Route path={"/angebot/*"} element={<OfferPage/>}/>
                    <Route path={"/impressum"} element={<Impressum/>}/>
                    <Route path={"/datenschutz"} element={<Datenschutz/>}/>
                    <Route path={"/barrierefreiheit"} element={<Barrierefreiheit/>}/>
                    <Route path={"/suche"} element={<SearchPage/>}/>
                    <Route path={"/neues-angebot"} element={<NewOfferPage/>}/>
                    <Route path={"/angebot-loeschen/:offerId"} element={<DeleteOfferPage/>}/>
                    <Route path={"/angebot-bearbeiten/:offerId"} element={<EditOfferPage/>}/>
                    <Route path={"/email-bestaetigen/:secret"} element={<ConfirmEmail/>}/>
                </Route>
                <Route path={"/admin"} element={<IdentityProvider/>}>
                    <Route path={"/admin"} element={<SearchStatistics/>}/>
                    <Route path={"/admin/new-user"} element={<AddUser/>}/>
                    <Route path={"/admin/all-users"} element={<UserTable/>}/>
                    <Route path={"/admin/edit-user/:userId"} element={<EditUser/>}/>
                    <Route path={"/admin/edit-category/:categoryId"} element={<EditCategory/>}/>
                    <Route path={"/admin/edit-offer/:offerId"} element={<EditOffer/>}/>
                    <Route path={"/admin/new-offer"} element={<AddOffer/>}/>
                    <Route path={"/admin/new-category"} element={<AddCategory/>}/>
                    <Route path={"/admin/all-categories"} element={<CategoryOverview/>}/>
                    <Route path={"/admin/edit-overview"} element={<EditOverview/>}/>
                    <Route path={"/admin/review-offers"} element={<ReviewOffers/>}/>
                    <Route path={"/admin/review-campaign"} element={<ReviewCampaignPage/>}/>
                    <Route path={"/admin/review-campaign/:campaignId"} element={<ReviewCampaignDetailPage/>}/>
                    <Route path={"/admin/datenpruefung"} element={<DataCheckPage/>}/>
                    <Route path={"/admin/datenpruefung/:runId"} element={<DataCheckRunPage/>}/>
                    <Route path={"/admin/meldungen"} element={<FlagReviewPage/>}/>
                </Route>
                <Route path={"/login"} element={<LoginPage/>}/>
            </Routes>
        </BrowserRouter>
    </React.StrictMode>,
)
