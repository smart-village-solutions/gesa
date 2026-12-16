
export default class Api {

    static getToken() {
        const tokenString = localStorage.getItem("token");
        const userToken = JSON.parse(tokenString);
        return userToken?.access_token;
    }

    static setToken(userToken) {
        localStorage.setItem("token", JSON.stringify(userToken));
    }

    static removeToken() {
        localStorage.removeItem("token");
    }

    static async requestWithData(
        method,
        location,
        body,
        stringify = true,
        parseJSON = true,
        returnsFile = false,
        formData = false,
        detailedError = false
    ) {
        if (formData) {
            const formData = new FormData();
            for (let key in body) {
                formData.append(key, body[key]);
            }
            body = formData;
        }

        let headers = null
        if(formData) {
            headers = new Headers({
                Authorization: "Bearer " + Api.getToken(),
            })
        }
        else {
            headers = new Headers({
                Authorization: "Bearer " + Api.getToken(),
                "Content-Type": "application/json"
            })
        }


        const response = await fetch(Api.hostname + location, {
            method,
            headers: headers,
            body: stringify ? JSON.stringify(body) : body,
            withCredentials: true,
        });
        if (!response.ok) {
            const result = await (parseJSON ? response.json() : response.text());
            return Promise.reject(
                detailedError ? { status: response.status, body: result } : result
            );
        }
        if (returnsFile) {
            return response;
        }

        return parseJSON ? response.json() : response.text();
    }

    static put(location, body = "", stringify = true, parseJSON = true) {
        return Api.requestWithData("PUT", location, body, stringify, parseJSON);
    }

    static post(
        location,
        body = "",
        {
            stringify = true,
            parseJSON = true,
            returnsFile = false,
            formData = false,
            detailedError = false,
        } = {}
    ) {
        return Api.requestWithData(
            "POST",
            location,
            body,
            stringify,
            parseJSON,
            returnsFile,
            formData,
            detailedError
        );
    }

    static delete(location, body = "", stringify = true, parseJSON = true) {
        return Api.requestWithData("DELETE", location, body, stringify, parseJSON);
    }

    static async get(location, { parseJSON = true, detailedError = false, formData = false } = {}) {
        return Api.requestWithData(
            "GET",
            location,
            null,
            false,
            parseJSON,
            formData,
            false,
            detailedError
        );
    }

    // #################################
    // #           USER API            #
    // #################################


     static async get_token(email, password) {
        const url = Api.hostname + '/user/token'; // Replace with your API's URL
        const body = new URLSearchParams();
        body.append('username', email);
        body.append('password', password);

        const requestOptions = {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body
        };

        try {
            const response = await fetch(url, requestOptions);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Error fetching access token:', error);
        }
    }

    static verifyToken() {
        let token = Api.getToken();
        if (token !== undefined) {
            return fetch(Api.hostname + "/user/me", {
                method: "GET",
                headers: new Headers({
                    Authorization: "Bearer " + Api.getToken(),
                }),
            }).then((response) => response.status === 200);
        } else {
            return Promise.resolve(false);
        }
    }

    static createNewUser(
        email,
        password,
        name,
        permissionLevel,
        permissionList = [],
    ) {
        let data = {
            email: email,
            password: password,
            name: name,
            permissionLevel: permissionLevel,
            permissions: permissionList,
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/user/new", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static getEdits() {
        return Api.get("/offer/edit")
    }

    static getAllCities() {
        return Api.get("/offer/get-all-cities")
    }

    static checkedOffer(offer_id) {
        return Api.post("/offer/checked?offer_id=" + offer_id)
    }

    static createEdit(
        offer_id = null,
        name = null,
        subtitle = null,
        description = null,
        street = null,
        zip_code = null,
        city = null,
        district = null,
        contact_person = null,
        email = null,
        telephone = null,
        telephone_mobile = null,
        website = null,
        barrier_free = null,
        cost = null,
        opening_hours = null,
        provider = null,
        life_phase = null,
        information_source = null,
        internal_email = null,
        longitude = null,
        latitude = null,
        associated_categories = [],
        external_name = null,
        external_email = null,
        review_token = null
    ) {
        let data = {
            offer_id: offer_id,
            name: name,
            subtitle: subtitle,
            description: description,
            street: street,
            zip_code: zip_code ? zip_code.toString() : null,
            city: city,
            district: district,
            contact_person: contact_person,
            email: email,
            website: website,
            telephone: telephone,
            telephone_mobile: telephone_mobile,
            barrier_free: barrier_free,
            cost: cost,
            opening_hours: opening_hours,
            provider: provider,
            life_phase: life_phase,
            information_source: information_source,
            internal_email: internal_email,
            longitude: longitude,
            latitude: latitude,
            associated_categories: associated_categories,
            external_email: external_email,
            external_name: external_name,
            review_token: review_token,
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/offer/create-edit", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => {
            // Callers treat "resolved" as "saved". Without this check a 401 from
            // an expired token, a 422 or a 500 resolves like a success and the
            // change the user typed is discarded with a confirmation message.
            if (!response.ok) {
                return response.text().then((text) => Promise.reject(text));
            }
            return response.text();
        });
    }

    static getUser() {
        if(!Api.getToken()) {
            return
        }
        return Api.get("/me")
    }

    static adaptEdit(
        edit_id = null,
        name = null,
        subtitle = null,
        description = null,
        street = null,
        zip_code = null,
        city = null,
        district = null,
        contact_person = null,
        email = null,
        telephone = null,
        telephone_mobile = null,
        website = null,
        barrier_free = null,
        cost = null,
        opening_hours = null,
        provider = null,
        life_phase = null,
        information_source = null,
        internal_email = null,
        longitude = null,
        latitude = null,
        associated_categories = [],
    ) {
        let data = {
            name: name === null || name === "" ? null : name,
            subtitle: subtitle === null || subtitle === "" ? null : subtitle,
            description: description === null || description === "" ? null : description,
            street: street === null || street === "" ? null : street,
            zip_code: zip_code === null || zip_code === "" ? null : zip_code.toString(),
            city: city === null || city === "" ? null : city,
            district: district === null || district === "" ? null : district,
            contact_person: contact_person === null || contact_person === "" ? null : contact_person,
            email: email === null || email === "" ? null : email,
            website: website === null || website === "" ? null : website,
            telephone: telephone === null || telephone === "" ? null : telephone,
            telephone_mobile: telephone_mobile === null || telephone_mobile === "" ? null : telephone_mobile,
            barrier_free: barrier_free === null || barrier_free === "" ? null : barrier_free,
            cost: cost === null || cost === "" ? null : cost,
            opening_hours: opening_hours === null || opening_hours === "" ? null : opening_hours,
            provider: provider === null || provider === "" ? null : provider,
            life_phase: life_phase === null || life_phase === "" ? null : life_phase,
            information_source: information_source === null || information_source === "" ? null : information_source,
            internal_email: internal_email === null || internal_email === "" ? null : internal_email,
            longitude: longitude === null || longitude === "" ? null : longitude,
            latitude: latitude === null || latitude === "" ? null : latitude,
            associated_categories: associated_categories
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/offer/adapt-edit/" + edit_id, {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static approveEdit(edit_id) {
        return Api.post("/offer/approve-edit?edit_id=" + edit_id)
    }

    static deleteEdit(edit_id, reason, sendEmail) {
        return Api.delete("/offer/edit?edit_id=" + edit_id + "&reason=" + reason + "&should_send_email=" + sendEmail)
    }

    static createNewOffer(
        name,
        subtitle = null,
        description = null,
        street = null,
        zip_code = null,
        city = null,
        district = null,
        contact_person = null,
        email = null,
        telephone = null,
        telephone_mobile = null,
        website = null,
        barrier_free = null,
        cost = null,
        opening_hours = null,
        provider = null,
        life_phase = null,
        information_source = null,
        internal_email = null,
        longitude = null,
        latitude = null,
        associated_categories = [],
    ) {
        let data = {
            name: name === null || name === "" ? null : name,
            subtitle: subtitle === null || subtitle === "" ? null : subtitle,
            description: description === null || description === "" ? null : description,
            street: street === null || street === "" ? null : street,
            zip_code: zip_code === null || zip_code === "" ? null : zip_code.toString(),
            city: city === null || city === "" ? null : city,
            district: district === null || district === "" ? null : district,
            contact_person: contact_person === null || contact_person === "" ? null : contact_person,
            email: email === null || email === "" ? null : email,
            website: website === null || website === "" ? null : website,
            telephone: telephone === null || telephone === "" ? null : telephone,
            telephone_mobile: telephone_mobile === null || telephone_mobile === "" ? null : telephone_mobile,
            barrier_free: barrier_free === null || barrier_free === "" ? null : barrier_free,
            cost: cost === null || cost === "" ? null : cost,
            opening_hours: opening_hours === null || opening_hours === "" ? null : opening_hours,
            provider: provider === null || provider === "" ? null : provider,
            life_phase: life_phase === null || life_phase === "" ? null : life_phase,
            information_source: information_source === null || information_source === "" ? null : information_source,
            internal_email: internal_email === null || internal_email === "" ? null : internal_email,
            longitude: longitude === null || longitude === "" ? null : longitude,
            latitude: latitude === null || latitude === "" ? null : latitude,
            associated_categories: associated_categories
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/offer/new", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static createNewCategory(
        name,
        description = null,
        parent_categories = null
    ) {
        let data = {
            name: name,
            description: description,
            parent_categories: parent_categories
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/category/new", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static editCategory(
        id,
        name,
        description,
        parent_categories
    ) {
        let data = {
            id: id,
            name: name,
            description: description,
            parent_categories: parent_categories
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/category/edit", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static deleteCategory(category_id) {
        return Api.delete("/category/?category_id=" + category_id)
    }

    static editUser(
        id,
        name,
        email,
        disabled,
        permissionLevel,
        permissions,
        password = "",
    ) {
        let data = {
            id: id,
            name: name,
            email: email,
            disabled: disabled,
            permissionLevel: permissionLevel,
            permissions: permissions,
        };

        if(password !== "") {
            data.password = password;
        }

        let token = Api.getToken();
        return fetch(Api.hostname + "/user/edit", {
            method: "POST",
            headers: new Headers({
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static getUserInfoById(user_id) {
        return Api.get("/user/info?user_id=" + String(user_id))
    }

    static getAllUsers() {
        return Api.get("/user")
    }


    // Categories
    static getCategories(id=null) {
        if(id !== null) {
            return Api.get("/category/?category_id="+id)
        }
        return Api.get("/category")
    }

    static getTopLevelCategories() {
        return Api.get("/category/top-level")
    }

    static getCategoryTree() {
        return Api.get("/category/tree")
    }

    static getCategoryBySlug(slug) {
        return Api.get("/category/by-url-slug/?url_path=" + slug)
    }

    static getCategorySidebarTree(slug) {
        return Api.get("/category/sidebar-tree?url_path=" + slug)
    }

    static getCategoryTreeWithOffers() {
        return Api.get("/category/tree-with-offers")
    }

    static getOfferBySlug(category_slug, offer_slug) {
        return Api.get("/offer/by-url-slug/?category_slug=" + category_slug + "&offer_slug=" + offer_slug)
    }

    static getOfferById(offer_id) {
        return Api.get("/offer/by-id/?offer_id=" + offer_id)
    }

    static getSelectedOfferInfosById(offer_id) {
        return Api.get("/offer/selected-infos-by-id/?offer_id=" + offer_id)
    }
    static getOffers(with_parent_cateogry= false) {
        return Api.get("/offer/?with_parent_category=" + with_parent_cateogry)
    }


    static createDeletionRequest(
        offer_id,
        reason,
        external_name,
        external_email
    ) {
        let data = {
            offer_id: offer_id,
            reason: reason,
            external_name: external_name,
            external_email: external_email,
        };

        let token = Api.getToken();
        return fetch(Api.hostname + "/offer/create-deletion-request", {
            method: "POST",
            headers: new Headers({
                "Content-Type": "application/json",
            }),
            body: JSON.stringify(data),
        }).then((response) => response.text());
    }

    static getDeletionRequest() {
        return Api.get("/offer/deletion-requests")
    }

    static concludeDeletionRequest(deletion_request_id, offer_id, decision, reason, sendEmail) {
        let url = "/offer/conclude-deletion-request/?"
        url += "deletion_request_id=" + deletion_request_id
        url += "&offer_id=" + offer_id
        url += "&decision=" + decision
        url += "&reason=" + reason
        url += "&should_send_email=" + sendEmail
        return Api.post(url)
    }

    static deleteOffer(offer_id) {
        return Api.delete("/offer/?offer_id=" + offer_id)
    }

    static getCategoryBreadcrumbs(categorySlugs) {
        return Api.post("/category/breadcrumbs/", categorySlugs)
    }

    static getAvailableCities() {
        return Api.get("/search/available-cities/")
    }

    static getSearchResults(text=null, place=null, umkreis=null, lifePhase=null) {
        let url = "/search/?";
        if(text !== null && text !== "") {
            url += "search_term=" + text;
        }
        if(place !== null && place !== "") {
            url += "&place=" + place;
        }
        if(umkreis !== null && umkreis !== "") {
            url += "&umkreis=" + umkreis;
        }
        if(lifePhase !== null && lifePhase !== "") {
            url += "&life_phase=" + lifePhase;
        }
        return Api.get(url)
    }

    static getSearchStatistics(since_x_days= null) {
        let url = "/search/statistics?";
        if(since_x_days !== null && since_x_days !== "") {
            url += "since_x_days=" + since_x_days;
        }
        return Api.get(url)
    }

    static confirmEmail(secret) {
        return Api.post("/confirm-email/" + secret)
    }

    static createReviewCampaign(name) {
        return Api.post("/review-campaign/", { name })
    }

    static getReviewCampaigns() {
        return Api.get("/review-campaign/")
    }

    static getReviewCampaignDetails(campaignId, page = 1, pageSize = 50) {
        return Api.get("/review-campaign/" + campaignId + "?page=" + page + "&page_size=" + pageSize)
    }

    static sendTestEmail(campaignId, recipient) {
        return Api.post("/review-campaign/" + campaignId + "/test-email", { recipient })
    }

    static launchReviewCampaign(campaignId) {
        return Api.post("/review-campaign/" + campaignId + "/launch")
    }

    static getReviewCampaignPreview(campaignId) {
        return Api.get("/review-campaign/" + campaignId + "/preview", { parseJSON: false })
    }

    static confirmNoChanges(token) {
        return Api.post("/offer/confirm-no-changes", { token })
    }


    // #################################
    // #        DATA CHECK API         #
    // #################################





    static getDataCheckSettings() {
        return Api.get("/data-check/settings")
    }

    static updateDataCheckSettings(values) {
        return Api.put("/data-check/settings", { values })
    }

    static getDataCheckUsage(days = 30) {
        return Api.get("/data-check/usage?days=" + days)
    }

    static estimateDataCheck(config) {
        return Api.post("/data-check/estimate", config)
    }

    static createCheckRun(config) {
        return Api.post("/data-check/run", config, { detailedError: true })
    }

    static getCheckRuns() {
        return Api.get("/data-check/run")
    }

    static getCheckRun(runId, page = 1, pageSize = 50) {
        return Api.get("/data-check/run/" + runId + "?page=" + page + "&page_size=" + pageSize)
    }

    static startCheckRun(runId) {
        return Api.post("/data-check/run/" + runId + "/start", "", { detailedError: true })
    }

    static pauseCheckRun(runId) {
        return Api.post("/data-check/run/" + runId + "/pause")
    }

    static cancelCheckRun(runId) {
        return Api.post("/data-check/run/" + runId + "/cancel")
    }

    static deleteCheckRun(runId) {
        return Api.delete("/data-check/run/" + runId)
    }

    static getFlags({ statusFilter = "open", offerId = null, runId = null, page = 1, pageSize = 100 } = {}) {
        let url = "/data-check/flags?status_filter=" + statusFilter + "&page=" + page + "&page_size=" + pageSize
        if (offerId !== null) url += "&offer_id=" + offerId
        if (runId !== null) url += "&run_id=" + runId
        return Api.get(url)
    }

    static getFlagSummary(statusFilter = "open") {
        return Api.get("/data-check/flags/summary?status_filter=" + statusFilter)
    }

    static acceptFlags(flagIds) {
        return Api.post("/data-check/flags/accept", { flag_ids: flagIds })
    }

    /** Inline edit from the review page. `fields` is column -> new value; the
     *  named findings are closed and linked to the edit it creates. */
    static createReviewEdit(offerId, fields, flagIds = []) {
        return Api.post("/data-check/flags/review-edit",
            { offer_id: offerId, fields: fields, flag_ids: flagIds })
    }

    static rejectFlags(flagIds) {
        return Api.post("/data-check/flags/reject", { flag_ids: flagIds })
    }


    static getOfferCategories(offerId) {
        return Api.get("/offer/" + offerId + "/categories")
    }

    static getOfferSourceStatus(offerId) {
        return Api.get("/offer/" + offerId + "/source-status")
    }

    static getOfferSourceText(offerId, refresh = false) {
        // The server caches the crawled text per offer for a quarter of an
        // hour; refresh skips that and fetches the pages again.
        return Api.get("/data-check/offer/" + offerId + "/source-text"
            + (refresh ? "?refresh=true" : ""))
    }





}

Api.hostname = "/api";