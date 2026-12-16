import copy
import io
import os
import time
import uuid
from datetime import datetime
from typing import Optional, List
from geopy import distance
from jinja2 import Environment, FileSystemLoader

import pandas as pd
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator
from starlette import status
from starlette.responses import StreamingResponse, Response, HTMLResponse, RedirectResponse

from dependencies import execute_query, send_email

from user import userRouter, oauth2_scheme, get_current_user, User

# API Code
app = FastAPI()
debug = False

app.include_router(userRouter)

# Only needed when the frontend is served from another origin (the Vite dev
# server). In production nginx serves both under one origin via /api/.
origins = [o.strip() for o in os.environ.get(
    "CORS_ORIGINS", "http://localhost,http://localhost:3000,http://localhost:5173"
).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Columns of app_offer that are not shown on the public site: the internal
# contact address and the name/address of whoever submitted the offer.
PRIVATE_OFFER_FIELDS = ("internal_email", "external_name", "external_email")


def strip_private_offer_fields(offers):
    for offer in offers:
        for field in PRIVATE_OFFER_FIELDS:
            offer.pop(field, None)
    return offers


def first_or_404(rows, what="Entry"):
    """The single row a lookup by id/slug expects, or a 404 instead of an IndexError (500)."""
    if not rows:
        raise HTTPException(status_code=404, detail=f"{what} not found")
    return rows[0]


class NewOffer(BaseModel):
    name: str
    subtitle: Optional[str] = None
    description: Optional[str] = None
    street: Optional[str] = None
    zip_code: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    telephone: Optional[str] = None
    telephone_mobile: Optional[str] = None
    website: Optional[str] = None
    barrier_free: Optional[str] = None
    opening_hours: Optional[str] = None
    cost: Optional[str] = None
    provider: Optional[str] = None
    life_phase: Optional[List[str]] = None
    information_source: Optional[str] = None
    internal_email: Optional[str] = None
    longitude: Optional[float] = None
    latitude: Optional[float] = None
    associated_categories: Optional[List[int]] = None


class EditOffer(BaseModel):
    offer_id: Optional[int] = None
    name: Optional[str] = None
    subtitle: Optional[str] = None
    description: Optional[str] = None
    street: Optional[str] = None
    zip_code: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    contact_person: Optional[str] = None
    email: Optional[str] = None
    telephone: Optional[str] = None
    telephone_mobile: Optional[str] = None
    website: Optional[str] = None
    barrier_free: Optional[str] = None
    opening_hours: Optional[str] = None
    cost: Optional[str] = None
    provider: Optional[str] = None
    life_phase: Optional[List[str]] = None
    information_source: Optional[str] = None
    internal_email: Optional[str] = None
    longitude: Optional[str] = None
    latitude: Optional[str] = None
    associated_categories: Optional[List[int]] = None
    external_email: Optional[str] = None
    external_name: Optional[str] = None
    review_token: Optional[str] = None


class NewCategory(BaseModel):
    name: str
    description: Optional[str] = None
    parent_categories: Optional[List[int]] = None


class EditCategory(BaseModel):
    id: int
    name: str
    description: str
    parent_categories: List[int]


class DeletionRequest(BaseModel):
    offer_id: int = None
    reason: str = None
    external_name: str = None
    external_email: str = None


class GetBreadcrumbs(BaseModel):
    category_slug: List[str]


def generate_url_slug(name: str):
    char_map = {
        "ä": "ae","ö": "oe","ü": "ue","ß": "ss"," ": "_",
        "(": "",")": "",",": "",".": "",":": "",";": "","!": "","?": "",
        "'": "",'"': "","/": "","\\": "","@": "","#": "","$": "","%": "",
        "^": "","&": "","*": "","+": "","=": "","~": "","`": "","|": "",
        "{": "","}": "","[": "","]": "","<": "",">": "","°": "","§": "",
        "²": "","³": "","´": "","€": "","µ": "","°": "","¨": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
        "²": "","³": "","´": "","¸": "","·": "","¯": "","¸": "","¹": "",
    }
    name = name.lower()
    for key, value in char_map.items():
        name = name.replace(key, value)
    return name


def get_full_category_url_path(category_id: str):
    # Recursively find the parent categories and build the url path for this category
    # Selects one of the possible paths to a top level category
    select_query = """ SELECT * FROM app_category_link;"""
    category_links = execute_query(select_query, has_results=True)
    select_query = """ SELECT * FROM app_category;"""
    categories = execute_query(select_query, has_results=True)

    category = [category for category in categories if category["id"] == category_id][0]

    def find_parent_categories(category_id: str, path: str = ""):
        parent_category_ids = [category_link["parent_category"] for category_link in category_links if category_link["child_category"] == category_id]
        parent_categories = [category for category in categories if category["id"] in parent_category_ids]
        if len(parent_categories) == 0:
            return path
        else:
            if path == "":
                return find_parent_categories(parent_categories[0]["id"], parent_categories[0]["url_slug"])
            return find_parent_categories(parent_categories[0]["id"], parent_categories[0]["url_slug"] + "/" + path)

    return find_parent_categories(category_id) + "/" + category["url_slug"]


@app.get("/me")
def get_user(current_user: User = Depends(get_current_user)):
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


# API Routes
@app.get('/category/tree')
def get_category_tree(with_offers=False):
    """
        Calculates and returns the whole category tree with all categories in a tree-like datastructure
    """
    select_query = """ SELECT * FROM app_category """
    categories = execute_query(select_query, has_results=True)
    select_query = """ SELECT * FROM app_category_link;"""
    category_links = execute_query(select_query, has_results=True)

    if with_offers:
        select_query = """ SELECT app_offer.*, category_id
                           FROM app_offer 
                           INNER JOIN public.app_offer_to_category aotc on app_offer.id = aotc.offer_id
                           ORDER BY name; """
        all_offers = strip_private_offer_fields(execute_query(select_query, has_results=True))

        for category in categories:
            category["offers"] = []
            for offer in all_offers:
                if offer["category_id"] == category["id"]:
                    # Deepcopy to avoid changing the original offer if it is used twice
                    category["offers"].append(copy.deepcopy(offer))

    # Find parent categories
    no_parents = [category_link["child_category"] for category_link in category_links ]
    top_level_categories = []
    for category in categories:
        if category["id"] not in no_parents:
            category["children"] = []
            top_level_categories.append(category)

    def find_children(category, root=None, path=""):
        child_ids = [category_link["child_category"] for category_link in category_links if category_link["parent_category"] == category["id"]]
        children = [copy.deepcopy(child_category) for child_category in categories if child_category["id"] in child_ids]
        if with_offers:
            for offer in category["offers"]:
                offer["root_category_slug"] = root["url_slug"]
                offer["url_path"] = path
        category["children"] = children
        category["url_path"] = path
        for child in children:
            find_children(child, root, path=path + "/" + child["url_slug"])

    for top_level_category in top_level_categories:
        find_children(top_level_category, root=top_level_category, path=top_level_category["url_slug"])

    return top_level_categories


@app.get('/category/tree-with-offers')
def get_category_tree_with_offers():
    return get_category_tree(with_offers=True)


@app.get('/category/sidebar-tree')
def get_category_sidebar_tree(url_path: str):
    """
        This function tries to build a tree from the leaf node (the category with the given slug) up to the root node.
        It includes all children of the categories, its parents and siblings.
        First, we find the node and the children. Then, we find the parent and its children. We repeat this until we
        reach the root node.
    """
    select_query = """ SELECT * FROM app_category;"""
    categories = execute_query(select_query, has_results=True)
    select_query = """ SELECT * FROM app_category_link;"""
    category_links = execute_query(select_query, has_results=True)

    url_segments = []
    if "/" in url_path:
        url_segments.extend(url_path.split("/"))
    else:
        url_segments.append(url_path)

    # Narrow down the search space until we find the category, then find its children and offers
    root_node = None
    search_base = categories
    for i, url_segment in enumerate(url_segments):
        matches = [category for category in search_base if category["url_slug"] == url_segment]
        if not matches:
            raise HTTPException(status_code=404, detail="Category not found")
        cat = matches[0]
        cat["url"] = "/".join(url_segments[0:i+1])

        child_category_links = [category_link for category_link in category_links if category_link["parent_category"] == cat["id"]]

        search_base = []
        for category in categories:
            for cat_link in child_category_links:
                if category["id"] == cat_link["child_category"] and cat["id"] == cat_link["parent_category"]:
                    category["url"] = "/".join(url_segments[0:i+1]) + "/" + category["url_slug"]
                    search_base.append(category)
        cat["children"] = search_base

        if root_node is None:
            root_node = cat

        if url_segment == url_segments[-1]:
            cat["children"] = search_base
            cat["selected"] = True

    return root_node


@app.get('/category/')
def get_categories(category_id= None):
    if category_id is not None:

        cat_link = """ SELECT * FROM app_category_link WHERE child_category = :id"""
        cat_links = execute_query(cat_link, {"id": category_id}, has_results=True)

        select_query = """ SELECT * FROM app_category WHERE id = :id"""
        category = first_or_404(execute_query(select_query, {"id": category_id}, has_results=True), "Category")
        category["parent_categories"] = [link["parent_category"] for link in cat_links]

        return category
    else:
        select_query = """ SELECT * FROM app_category """
        return execute_query(select_query, has_results=True)


@app.delete('/category/')
def delete_category(category_id, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    delete_query = """ DELETE FROM app_category WHERE id = :id"""
    return execute_query(delete_query, {"id": category_id}, has_results=False)


@app.post("/category/edit")
def add_new_category(category_info: EditCategory, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        url_slug = generate_url_slug(category_info.name)

        update_query = """ UPDATE public.app_category
                           SET name=:name, description=:description, url_slug=:url_slug
                           WHERE id = :id; """
        execute_query(update_query, {"id": category_info.id,
                                     "name": category_info.name,
                                     "description": category_info.description,
                                     "url_slug": url_slug}, has_results=False)

        delete_parent_links = """ DELETE FROM app_category_link WHERE child_category = :child_category; """
        execute_query(delete_parent_links, {"child_category": category_info.id}, has_results=False)

        for parent_category_id in category_info.parent_categories:
            insert_query = """ INSERT INTO app_category_link(parent_category, child_category)
                               VALUES (:parent_category, :child_category); """
            execute_query(insert_query, {"parent_category": parent_category_id,
                                         "child_category": category_info.id}, has_results=False)
        return True


@app.post("/category/new")
def add_new_category(new_category: NewCategory, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        url_slug = generate_url_slug(new_category.name)

        insert_query = """ INSERT INTO app_category(name, description, url_slug)
                           VALUES (:name, :description, :url_slug)
                           RETURNING id; """
        cat_insert = execute_query(insert_query, {"name": new_category.name,
                                            "description": new_category.description,
                                            "url_slug": url_slug}, has_results=True)

        for parent_category_id in new_category.parent_categories:
            insert_query = """ INSERT INTO app_category_link(parent_category, child_category)
                               VALUES (:parent_category, :child_category); """
            link_insert = execute_query(insert_query, {"parent_category": parent_category_id,
                                                            "child_category": cat_insert[0]["id"]}, has_results=False)
        return True


@app.get('/category/top-level')
def get_top_level_categories():
    select_query = """ SELECT app_category.*, app_category_link.child_category
                       FROM app_category 
                       LEFT OUTER JOIN app_category_link ON app_category.id = app_category_link.child_category
                       WHERE app_category_link.child_category IS NULL"""
    return execute_query(select_query, has_results=True)


@app.get('/category/by-url-slug/')
def get_category_by_slug(url_path: str):
    """
        This method gets the relevant info for a given category (by url path). It extracts the info about the category
        itself, as well as its children and potential offers.
        This is done by getting all db-data and then narrowing the path down to the category, since only the path to a
        category identifies it uniquely.
    """
    select_query = """ SELECT * FROM app_category;"""
    categories = execute_query(select_query, has_results=True)
    select_query = """ SELECT * FROM app_category_link;"""
    category_links = execute_query(select_query, has_results=True)
    url_segments = []
    if "/" in url_path:
        url_segments.extend(url_path.split("/"))
    else:
        url_segments.append(url_path)

    # Narrow down the search space until we find the category, then find its children and offers
    search_base = categories
    for url_segment in url_segments:
        matches = [category for category in search_base if category["url_slug"] == url_segment]
        if not matches:
            raise HTTPException(status_code=404, detail="Category not found")
        cat = matches[0]
        child_category_links = [category_link for category_link in category_links if category_link["parent_category"] == cat["id"]]

        search_base = []
        for category in categories:
            for cat_link in child_category_links:
                if category["id"] == cat_link["child_category"] and cat["id"] == cat_link["parent_category"]:
                    search_base.append(category)

        if url_segment == url_segments[-1]:
            cat["children"] = search_base
            relevant_offers = """ SELECT app_offer.* 
                                  FROM app_offer_to_category
                                  INNER JOIN app_offer on app_offer_to_category.offer_id = app_offer.id
                                  WHERE app_offer_to_category.category_id = :category_id"""
            cat["offers"] = strip_private_offer_fields(
                execute_query(relevant_offers, {"category_id": cat["id"]}, has_results=True))
            cat["url"] = url_path
            return cat


@app.get('/offer/by-url-slug/')
def get_offer_by_slug(category_slug: str, offer_slug: str):
    parent_category = get_category_by_slug(category_slug)

    select_query = """ SELECT app_offer.* 
                       FROM app_offer 
                       INNER JOIN app_offer_to_category ON app_offer.id = app_offer_to_category.offer_id
                       WHERE url_slug = :url_slug 
                       AND app_offer_to_category.category_id = :parent_category_id"""
    offer = execute_query(select_query,
                         {"url_slug": offer_slug, "parent_category_id": parent_category["id"]},
                          has_results=True)
    if len(offer) == 0:
        raise HTTPException(status_code=404, detail="Category slug not found")
    return strip_private_offer_fields(offer)[0]


@app.get('/offer/by-id/')
def get_offer_by_id(offer_id: int, current_user: User = Depends(get_current_user)):
    select_query = """ SELECT app_offer.* 
                       FROM app_offer 
                       WHERE id = :id;"""
    offer = first_or_404(execute_query(select_query, {"id": offer_id}, has_results=True), "Offer")

    if current_user is None:
        offer["internal_email"] = None
        offer["external_name"] = None
        offer["external_email"] = None

    get_offer_categories = """ SELECT * FROM app_offer_to_category WHERE offer_id = :id; """
    offer_to_edit = execute_query(get_offer_categories, {"id": offer_id}, has_results=True)
    offer["selected_categories"] = [category["category_id"] for category in offer_to_edit]

    return offer

@app.get('/offer/selected-infos-by-id/')
def get_offer_by_slug(offer_id: int):
    select_query = """ SELECT name, street, zip_code, district, city, website
                       FROM app_offer 
                       WHERE id = :id;"""
    offer = first_or_404(execute_query(select_query, {"id": offer_id}, has_results=True), "Offer")

    return offer

@app.get('/offer/')
def get_all_offers(with_parent_category: bool = False, current_user: User = Depends(get_current_user)):
    # If with_parent_cateogry is true, we return a random parent category with the offer for link generation
    if with_parent_category:
        distinct_offer_names = []
        result_offers = []
        query = """ SELECT app_offer.*, app_category.url_slug as category_url_slug
            FROM app_offer
            INNER JOIN app_offer_to_category on app_offer.id = app_offer_to_category.offer_id
            INNER JOIN app_category on app_offer_to_category.category_id = app_category.id """
        offers = execute_query(query, {}, has_results=True)

        for offer in offers:
            if offer["name"] not in distinct_offer_names:
                distinct_offer_names.append(offer["name"])
                result_offers.append(offer)
    else:
        select_query = """ SELECT * FROM app_offer"""
        result_offers = execute_query(select_query, {}, has_results=True)

    if current_user is None:
        strip_private_offer_fields(result_offers)
    return result_offers


@app.post("/offer/create-deletion-request")
def create_deletion_request(request: DeletionRequest):
    current_user: User = Depends(get_current_user)

    email_secret = uuid.uuid4()
    query = """
        INSERT INTO app_deletion_request(offer_id, reason, external_name, external_email, created, email_secret, email_confirmed)
        VALUES (:offer_id, :reason, :external_name, :external_email, NOW(), :email_secret, :email_confirmed);
    """
    execute_query(query, {"offer_id": request.offer_id,
                          "external_name": request.external_name,
                          "external_email": request.external_email,
                          "reason": request.reason,
                          "email_secret": email_secret,
                          "email_confirmed": current_user is not None}, has_results=False)

    # Send confirmation email
    if current_user is None:
        send_email("Bestätigungs-Email", request.external_email, "email_template.html", {
            "title": "Bestätigungs-Email",
            "has_text": True,
            "text": "vielen Dank für Ihre Anfrage, ein Angebot von GESA zu löschen.",
            "username": request.external_name,
            "delete_offer_approved": False,
            "edit_offer_approved": False,
            "new_offer_approved": False,
            "confirmation_email": True,
            "confirmation_email_link": os.environ["PLATFORM_URL"] + "/email-bestaetigen/" + str(email_secret),
        })

    return True


@app.get('/offer/deletion-requests')
def get_deletion_requests(current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    query = """
        SELECT app_deletion_request.*, app_offer.name, app_offer.street, app_offer.zip_code, app_offer.district,
               app_offer.city, app_offer.website, app_offer.url_slug, app_offer_to_category.category_id
        FROM app_deletion_request
        LEFT OUTER JOIN app_offer ON app_deletion_request.offer_id = app_offer.id
        LEFT OUTER JOIN app_offer_to_category ON app_offer_to_category.offer_id = app_offer.id;
    """
    deletion_requests = execute_query(query, has_results=True)

    for request in deletion_requests:
        offer_url = get_full_category_url_path(request["category_id"]) + "/" + request["url_slug"]
        offer_url = os.environ["PLATFORM_URL"] + "/angebot/" + offer_url
        request["offer_url"] = offer_url

    return deletion_requests


@app.post('/offer/conclude-deletion-request')
def get_deletion_requests(deletion_request_id: str, offer_id: str, decision: bool, reason: str, should_send_email: bool,
                          current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    query = """ SELECT app_deletion_request.*, app_offer.name
                FROM app_deletion_request 
                LEFT OUTER JOIN app_offer ON app_deletion_request.offer_id = app_offer.id
                WHERE app_deletion_request.id = :id; """
    deletion_request = execute_query(query, {"id": deletion_request_id}, has_results=True)[0]

    if decision:
        # Delete the offer if the request was approved
        delete_offer = """
            DELETE FROM app_offer WHERE id = :offer_id;
        """
        execute_query(delete_offer, {"offer_id": offer_id}, has_results=False)

    # Delete the request to conclude it
    delete_request = """
        DELETE FROM app_deletion_request WHERE id = :request_id
    """
    execute_query(delete_request, {"request_id": deletion_request_id}, has_results=False)

    if should_send_email:
        if decision:
            send_email("Löschanfrage genehmigt", deletion_request["external_email"], "email_template.html", {
                "title": "Löschanfrage genehmigt",
                "has_text": False,
                "username": deletion_request["external_name"],
                "delete_offer_approved": True,
                "offer_name": deletion_request["name"],
            })
        else:
            send_email("Löschanfrage abgelehnt", deletion_request["external_email"], "email_template.html", {
                "title": "Löschanfrage abgelehnt",
                "has_text": False,
                "username": deletion_request["external_name"],
                "delete_offer_declined": True,
                "decline_reason": reason,
                "offer_name": deletion_request["name"],
            })

    return True


@app.delete('/offer/')
def delete_offer(offer_id: int, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        delete_query = """ DELETE FROM app_offer WHERE id = :id; """
        execute_query(delete_query, {"id": offer_id}, has_results=False)
        return True


@app.get('/offer/get-all-cities')
def get_all_cities():
    query = """ SELECT DISTINCT city FROM app_offer WHERE CHAR_LENGTH(city) > 0 AND CITY IS NOT NULL ORDER BY city; """
    return execute_query(query, has_results=True)


@app.post("/offer/new")
def add_new_offer(new_offer: NewOffer, current_user: User = Depends(get_current_user)):
    # TODO: !!! unused Code !!!
    if current_user is None or current_user.permission_level < 2:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        # TODO: Insert not commited for some reason
        # TODO: Improve Slug generation
        url_slug = generate_url_slug(new_offer.name)
        a = 1

        insert_query = """ INSERT INTO app_offer(name, subtitle, description, street, zip_code, city, district,
                                                 contact_person, email, telephone,
                                                 telephone_mobile, website, barrier_free, opening_hours, cost, provider,
                                                 life_phase, url_slug, information_source, internal_email, longitude,
                                                 latitude, last_edit, last_edited_by)
                           VALUES (:name, :subtitle, :description, :street, :zip_code, :city, :district, :contact_person,
                                   :email, :telephone, :telephone_mobile, :website, :barrier_free, :opening_hours, :cost,
                                   :provider, :life_phase, :url_slug, :information_source, :internal_email, :longitude,
                                   :latitude, NOW(), :last_edited_by)
                           RETURNING  id;"""
        result = execute_query(insert_query, {"name": new_offer.name,
                                              "subtitle": new_offer.subtitle,
                                              "description": new_offer.description,
                                              "street": new_offer.street,
                                              "zip_code": new_offer.zip_code,
                                              "city": new_offer.city,
                                              "district": new_offer.district,
                                              "contact_person": new_offer.contact_person,
                                              "email": new_offer.email,
                                              "telephone": new_offer.telephone,
                                              "telephone_mobile": new_offer.telephone_mobile,
                                              "website": new_offer.website,
                                              "barrier_free": new_offer.barrier_free,
                                              "opening_hours": new_offer.opening_hours,
                                              "cost": new_offer.cost,
                                              "provider": new_offer.provider,
                                              "life_phase": new_offer.life_phase,
                                              "url_slug": url_slug,
                                              "information_source": new_offer.information_source,
                                              "internal_email": new_offer.internal_email,
                                              "longitude": new_offer.longitude,
                                              "latitude": new_offer.latitude,
                                              "last_edited_by": current_user.id},
                               has_results=True)
        offer_id = result[0]["id"]

        if new_offer.associated_categories is not None:
            for category_id in new_offer.associated_categories:
                insert_query = """ 
                    INSERT INTO app_offer_to_category(offer_id, category_id)
                    VALUES (:offer_id, :category_id);
                """
                execute_query(insert_query, {"offer_id": offer_id, "category_id": int(category_id)}, has_results=False)

        return True


@app.get('/offer/edit')
def get_all_edits(current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        select_query = """ SELECT app_edit.*, app_user.full_name as editor_name
                           FROM app_edit
                           LEFT OUTER JOIN app_user ON app_edit.created_by = app_user.id
                           ORDER BY app_edit.created DESC; """
        edits = execute_query(select_query, {}, has_results=True)

        offers_query = """ SELECT * FROM app_offer; """
        offers = execute_query(offers_query, {}, has_results=True)
        for edit in edits:
            if edit["offer_id"] is not None:
                edit["offer"] = [offer for offer in offers if offer["id"] == edit["offer_id"]][0]
            else:
                edit["offer"] = None

        # Todo: the full category slug would be nicer actually
        # Add the associated Categories
        cat_query = """ SELECT app_category.name 
                        FROM app_offer_to_category 
                        INNER JOIN app_category ON app_offer_to_category.category_id = app_category.id
                        WHERE offer_id = :offer_id
                        ORDER BY app_category.name; """
        all_cateogries_query = """ SELECT * FROM app_category ORDER BY app_category.name; """
        all_categories = execute_query(all_cateogries_query, {}, has_results=True)
        for edit in edits:
            # Offer
            if edit["offer_id"] is not None:
                edit["offer"]["associated_categories"] = [category["name"] for category in execute_query(cat_query, {"offer_id": edit["offer_id"]}, has_results=True)]
            # Edit
            if edit["associated_categories"] is not None:
                edit["associated_categories"] = [category["name"] for category in all_categories if category["id"] in edit["associated_categories"]]
            else:
                edit["associated_categories"] = []
        return edits


@app.post("/offer/create-edit")
def create_edit(offer: EditOffer, current_user: User = Depends(get_current_user)):
    email_secret = uuid.uuid4()

    if offer.offer_id is None:
        # This means, that we are creating a new offer
        url_slug = generate_url_slug(offer.name)

        insert_query = """ INSERT INTO app_edit(name, subtitle, description, street, zip_code, city, district,
                                                 contact_person, email, telephone, telephone_mobile, website,
                                                 barrier_free, opening_hours, cost, provider,
                                                 life_phase, url_slug, information_source, internal_email, longitude,
                                                 latitude, created, created_by, associated_categories, external_email,
                                                 external_name, email_secret, email_confirmed)
                           VALUES (:name, :subtitle, :description, :street, :zip_code, :city, :district, :contact_person,
                                   :email, :telephone, :telephone_mobile, :website, :barrier_free, :opening_hours, :cost,
                                   :provider, :life_phase, :url_slug, :information_source, :internal_email, :longitude,
                                   :latitude, NOW(), :created_by, :associated_categories, :external_email,
                                   :external_name, :email_secret, :email_confirmed);"""
        result = execute_query(insert_query, {"name": offer.name,
                                              "subtitle": offer.subtitle,
                                              "description": offer.description,
                                              "street": offer.street,
                                              "zip_code": offer.zip_code,
                                              "city": offer.city,
                                              "district": offer.district,
                                              "contact_person": offer.contact_person,
                                              "email": offer.email,
                                              "telephone": offer.telephone,
                                              "telephone_mobile": offer.telephone_mobile,
                                              "website": offer.website,
                                              "barrier_free": offer.barrier_free,
                                              "opening_hours": offer.opening_hours,
                                              "cost": offer.cost,
                                              "provider": offer.provider,
                                              "life_phase": offer.life_phase,
                                              "url_slug": url_slug,
                                              "information_source": offer.information_source,
                                              "internal_email": offer.internal_email,
                                              "longitude": offer.longitude,
                                              "latitude": offer.latitude,
                                              "external_email": offer.external_email,
                                              "external_name": offer.external_name,
                                              "created_by": current_user.id if current_user is not None else None,
                                              "associated_categories": offer.associated_categories,
                                              "email_secret": email_secret,
                                              "email_confirmed": current_user is not None},
                               has_results=False)
    else:
        # This means we are editing an existing offer
        isExternal = current_user is None

        get_offer = """ SELECT * FROM app_offer WHERE id = :id; """
        offer_to_edit = execute_query(get_offer, {"id": offer.offer_id}, has_results=True)[0]

        get_offer_categories = """ SELECT * FROM app_offer_to_category WHERE offer_id = :id; """
        offer_categories = execute_query(get_offer_categories, {"id": offer.offer_id}, has_results=True)
        old_associated_categories = [category["category_id"] for category in offer_categories]

        url_slug = generate_url_slug(offer.name)

        # Since externals do not see the internal email, do not override if they didn't put any
        if isExternal and (offer.internal_email is None or offer.internal_email == ""):
            offer.internal_email = offer_to_edit["internal_email"]

        insert_query = """ INSERT INTO app_edit(offer_id, name, subtitle, description, street, zip_code, city, district,
                                                 contact_person, email, telephone, telephone_mobile, website,
                                                 barrier_free, opening_hours, cost, provider,
                                                 life_phase, url_slug, information_source, internal_email, longitude,
                                                 latitude, created, created_by, associated_categories, external_email,
                                                 external_name, email_secret, email_confirmed)
                           VALUES (:offer_id, :name, :subtitle, :description, :street, :zip_code, :city, :district, :contact_person,
                                   :email, :telephone, :telephone_mobile, :website, :barrier_free, :opening_hours, :cost,
                                   :provider, :life_phase, :url_slug, :information_source, :internal_email, :longitude,
                                   :latitude, NOW(), :created_by, :associated_categories, :external_email,
                                    :external_name, :email_secret, :email_confirmed);"""
        result = execute_query(insert_query, {"offer_id": offer.offer_id,
                                              "name": offer.name,
                                              "subtitle": offer.subtitle,
                                              "description": offer.description,
                                              "street": offer.street,
                                              "zip_code": offer.zip_code,
                                              "city": offer.city,
                                              "district": offer.district,
                                              "contact_person": offer.contact_person,
                                              "email": offer.email,
                                              "telephone": offer.telephone,
                                              "telephone_mobile": offer.telephone_mobile,
                                              "website": offer.website,
                                              "barrier_free": offer.barrier_free,
                                              "opening_hours": offer.opening_hours,
                                              "cost": offer.cost,
                                              "provider": offer.provider,
                                              "life_phase": offer.life_phase,
                                              "url_slug": url_slug,
                                              "information_source": offer.information_source,
                                              "internal_email": offer.internal_email,
                                              "longitude": offer.longitude,
                                              "latitude": offer.latitude,
                                              "created_by": current_user.id if current_user is not None else None,
                                              "external_email": offer.external_email,
                                              "external_name": offer.external_name,
                                              "associated_categories": offer.associated_categories,
                                              "email_secret": email_secret,
                                              "email_confirmed": current_user is not None},
                               has_results=False)

    # Record edit submission against a real (non-test) review campaign email if token provided
    if offer.review_token:
        execute_query(
            """UPDATE app_review_email SET edit_submitted_at = NOW()
               WHERE tracking_token = :token AND edit_submitted_at IS NULL AND is_test = FALSE;""",
            {"token": offer.review_token}, has_results=False
        )

    # Send confirmation email
    if current_user is None:
        text = ""
        if offer.offer_id is None:
            text = "vielen Dank für Ihr Interesse, ein neues Angebot zu GESA hinzuzufügen!"
        else:
            text = "vielen Dank für Ihr Interesse, ein Angebot von GESA zu bearbeiten!"

        send_email("Bestätigungs-Email", offer.external_email, "email_template.html", {
            "title": "Bestätigungs-Email",
            "has_text": True,
            "text": text,
            "username": offer.external_name,
            "delete_offer_approved": False,
            "edit_offer_approved": False,
            "new_offer_approved": False,
            "confirmation_email": True,
            "confirmation_email_link": os.environ["PLATFORM_URL"] + "/email-bestaetigen/" + str(email_secret),
        })

    return True


@app.post("/offer/adapt-edit/{edit_id}")
def adapt_edit(edit_id: int, adapted_edit: EditOffer, current_user: User = Depends(get_current_user)):
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    update_query = """  UPDATE app_edit
                        SET name=:name, subtitle=:subtitle, description=:description, street=:street, zip_code=:zip_code,
                            city=:city, district=:district, contact_person=:contact_person, email=:email,
                            telephone=:telephone, telephone_mobile=:telephone_mobile, website=:website,
                            barrier_free=:barrier_free, opening_hours=:opening_hours, cost=:cost, provider=:provider,
                            life_phase=:life_phase, url_slug=:url_slug, information_source=:information_source,
                            internal_email=:internal_email, longitude=:longitude, latitude=:latitude,
                            associated_categories=:associated_categories, external_email=:external_email, external_name=:external_name
                        WHERE id = :id; """
    execute_query(update_query, {"id": edit_id,
                                 "name": adapted_edit.name,
                                 "subtitle": adapted_edit.subtitle,
                                 "description": adapted_edit.description,
                                 "street": adapted_edit.street,
                                 "zip_code": adapted_edit.zip_code,
                                 "city": adapted_edit.city,
                                 "district": adapted_edit.district,
                                 "contact_person": adapted_edit.contact_person,
                                 "email": adapted_edit.email,
                                 "telephone": adapted_edit.telephone,
                                 "telephone_mobile": adapted_edit.telephone_mobile,
                                 "website": adapted_edit.website,
                                 "barrier_free": adapted_edit.barrier_free,
                                 "opening_hours": adapted_edit.opening_hours,
                                 "cost": adapted_edit.cost,
                                 "provider": adapted_edit.provider,
                                 "life_phase": adapted_edit.life_phase,
                                 "url_slug": adapted_edit,
                                 "information_source": adapted_edit.information_source,
                                 "internal_email": adapted_edit.internal_email,
                                 "longitude": adapted_edit.longitude,
                                 "latitude": adapted_edit.latitude,
                                 "external_email": adapted_edit.external_email,
                                 "external_name": adapted_edit.external_name,
                                 "associated_categories": adapted_edit.associated_categories},
                  has_results=False)
    return True


@app.post("/offer/approve-edit")
def approve_edit(edit_id: int, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        get_edit = """ SELECT * FROM app_edit WHERE id = :id; """
        edit = execute_query(get_edit, {"id": edit_id}, has_results=True)[0]

        if edit["offer_id"] is None:
            # This means, that we are creating a new offer
            url_slug = generate_url_slug(edit["name"])

            insert_query = """INSERT INTO app_offer(name, subtitle, description, street, zip_code, city, district,
                                                     contact_person, email, telephone, telephone_mobile, website,
                                                     barrier_free, opening_hours, cost, provider,
                                                     life_phase, url_slug, information_source, internal_email, longitude,
                                                     latitude, last_edit, last_edited_by, external_email, external_name)
                               VALUES (:name, :subtitle, :description, :street, :zip_code, :city, :district, :contact_person,
                                       :email, :telephone, :telephone_mobile, :website, :barrier_free, :opening_hours, :cost,
                                       :provider, :life_phase, :url_slug, :information_source, :internal_email, :longitude,
                                       :latitude, NOW(), :last_edited_by, :external_email, :external_name)
                               RETURNING  id;"""
            result = execute_query(insert_query, {"name": edit["name"],
                                                  "subtitle": edit["subtitle"],
                                                  "description": edit["description"],
                                                  "street": edit["street"],
                                                  "zip_code": edit["zip_code"],
                                                  "city": edit["city"],
                                                  "district": edit["district"],
                                                  "contact_person": edit["contact_person"],
                                                  "email": edit["email"],
                                                  "telephone": edit["telephone"],
                                                  "telephone_mobile": edit["telephone_mobile"],
                                                  "website": edit["website"],
                                                  "barrier_free": edit["barrier_free"],
                                                  "opening_hours": edit["opening_hours"],
                                                  "cost": edit["cost"],
                                                  "provider": edit["provider"],
                                                  "life_phase": edit["life_phase"],
                                                  "url_slug": url_slug,
                                                  "information_source": edit["information_source"],
                                                  "internal_email": edit["internal_email"],
                                                  "longitude": edit["longitude"],
                                                  "latitude": edit["latitude"],
                                                  "external_email": edit["external_email"],
                                                  "external_name": edit["external_name"],
                                                  "last_edited_by": edit["created_by"]},
                                      has_results=True)
            offer_id = result[0]["id"]
            _sync_offer_sources(offer_id, execute_query)
            if edit["associated_categories"] is not None and len(edit["associated_categories"]) > 0:
                for category_id in edit["associated_categories"]:
                    insert_query = """ 
                            INSERT INTO app_offer_to_category(offer_id, category_id)
                            VALUES (:offer_id, :category_id);
                        """
                    execute_query(insert_query, {"offer_id": offer_id, "category_id": int(category_id)}, has_results=False)
        else:
            # This means we are editing an existing offer
            get_offer = """ SELECT * FROM app_offer WHERE id = :id; """
            offer_to_edit = execute_query(get_offer, {"id": edit["offer_id"]}, has_results=True)[0]

            get_offer_categories = """ SELECT * FROM app_offer_to_category WHERE offer_id = :id; """
            offer_associated_categories = execute_query(get_offer_categories, {"id": edit["offer_id"]}, has_results=True)
            old_associated_categories = [category["category_id"] for category in offer_associated_categories]

            url_slug = generate_url_slug(edit["name"]) if edit["name"] is not None else offer_to_edit["url_slug"]

            update_query = """  UPDATE app_offer
                                SET name=:name, subtitle=:subtitle, description=:description, street=:street, zip_code=:zip_code,
                                    city=:city, district=:district, contact_person=:contact_person, email=:email,
                                    telephone=:telephone, telephone_mobile=:telephone_mobile, website=:website,
                                    barrier_free=:barrier_free, opening_hours=:opening_hours, cost=:cost, provider=:provider,
                                    life_phase=:life_phase, url_slug=:url_slug, information_source=:information_source,
                                    internal_email=:internal_email, longitude=:longitude, latitude=:latitude,
                                    last_edit=NOW(), last_edited_by=:last_edited_by, external_email=:external_email,
                                    external_name=:external_name, last_check=NOW(), last_checked_by=:last_edited_by,
                                    last_check_kind='human_edit'
                                WHERE id = :id; """

            def compare(new, old):
                return new if new is not None and new != old else old

            values = {"id": edit["offer_id"],
                      "name": compare(edit["name"], offer_to_edit["name"]),
                      "subtitle": compare(edit["subtitle"], offer_to_edit["subtitle"]),
                      "description": compare(edit["description"], offer_to_edit["description"]),
                      "street": compare(edit["street"], offer_to_edit["street"]),
                      "zip_code": compare(edit["zip_code"], offer_to_edit["zip_code"]),
                      "city": compare(edit["city"], offer_to_edit["city"]),
                      "district": compare(edit["district"], offer_to_edit["district"]),
                      "contact_person": compare(edit["contact_person"], offer_to_edit["contact_person"]),
                      "email": compare(edit["email"], offer_to_edit["email"]),
                      "telephone": compare(edit["telephone"], offer_to_edit["telephone"]),
                      "telephone_mobile": compare(edit["telephone_mobile"], offer_to_edit["telephone_mobile"]),
                      "website": compare(edit["website"], offer_to_edit["website"]),
                      "barrier_free": compare(edit["barrier_free"], offer_to_edit["barrier_free"]),
                      "opening_hours": compare(edit["opening_hours"], offer_to_edit["opening_hours"]),
                      "cost": compare(edit["cost"], offer_to_edit["cost"]),
                      "provider": compare(edit["provider"], offer_to_edit["provider"]),
                      "life_phase": edit["life_phase"] if edit["life_phase"] is not None and set(edit["life_phase"]) != set(offer_to_edit["life_phase"]) else offer_to_edit["life_phase"],
                      "url_slug": compare(edit["url_slug"], offer_to_edit["url_slug"]),
                      "information_source": compare(edit["information_source"], offer_to_edit["information_source"]),
                      "internal_email": compare(edit["internal_email"], offer_to_edit["internal_email"]),
                      "longitude": compare(edit["longitude"], offer_to_edit["longitude"]),
                      "latitude": compare(edit["latitude"], offer_to_edit["latitude"]),
                      "external_email": compare(edit["external_email"], offer_to_edit["external_email"]),
                      "external_name": compare(edit["external_name"], offer_to_edit["external_name"]),
                      "last_edited_by": edit["created_by"]}
            execute_query(update_query, values, has_results=False)
            # website / information_source may have changed, so the checker's
            # source list has to follow.
            _sync_offer_sources(edit["offer_id"], execute_query)

            # Change Associated Categories if necessary
            if edit["associated_categories"] is not None and set(old_associated_categories) != set(edit["associated_categories"]):
                delete_query = """ DELETE FROM app_offer_to_category WHERE offer_id = :offer_id; """
                execute_query(delete_query, {"offer_id": edit["offer_id"]}, has_results=False)

                for category_id in edit["associated_categories"]:
                    insert_query = """ 
                                    INSERT INTO app_offer_to_category(offer_id, category_id)
                                    VALUES (:offer_id, :category_id);
                                """
                    execute_query(insert_query, {"offer_id": edit["offer_id"],"category_id": int(category_id)},
                                  has_results=False)

        # Delete Edit
        delete_query = """ DELETE FROM app_edit WHERE id = :id; """
        execute_query(delete_query, {"id": edit["id"]}, has_results=False)

        # Send success E-Mail to externals
        if edit["created_by"] is None:
            offer_url = get_full_category_url_path(edit["associated_categories"][0]) + "/" + edit["url_slug"]
            offer_url = os.environ["PLATFORM_URL"] + "/angebot/" + offer_url
            print(offer_url)
            if edit["offer_id"] is None:
                # New Offer Confirmed
                send_email("Neues Angebot genehmigt", edit["external_email"], "email_template.html", {
                    "title": "Neues Angebot genehmigt",
                    "has_text": False,
                    "username": edit["external_name"],
                    "delete_offer_approved": False,
                    "edit_offer_approved": False,
                    "new_offer_approved": True,
                    "offer_link": offer_url,
                    "offer_name": edit["name"]
                })
            else:
                # Edit Confirmed
                send_email("Änderungsvorschlag genehmigt", edit["external_email"], "email_template.html", {
                    "title": "Änderungsvorschlag genehmigt",
                    "has_text": False,
                    "username": edit["external_name"],
                    "delete_offer_approved": False,
                    "edit_offer_approved": True,
                    "new_offer_approved": False,
                    "offer_link": offer_url,
                    "offer_name": edit["name"]
                })

        return True


@app.delete("/offer/edit")
def delete_edit(edit_id: int, reason: str, should_send_email: bool, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        query = """ SELECT * FROM app_edit WHERE id = :id; """
        edit = execute_query(query,{"id": edit_id}, has_results=True)[0]

        if should_send_email:
            if edit["offer_id"] is None:
                send_email("Neues Angebot abgelehnt", edit["external_email"], "email_template.html", {
                    "title": "Neues Angebot abgelehnt",
                    "has_text": False,
                    "username": edit["external_name"],
                    "new_offer_declined": True,
                    "decline_reason": reason,
                    "offer_name": edit["name"],
                })
            else:
                send_email("Änderungsvorschlag abgelehnt", edit["external_email"], "email_template.html", {
                    "title": "Änderungsvorschlag abgelehnt",
                    "has_text": False,
                    "username": edit["external_name"],
                    "edit_offer_declined": True,
                    "decline_reason": reason,
                    "offer_name": edit["name"],
                })

        delete_query = """ DELETE FROM app_edit WHERE id = :id; """
        execute_query(delete_query, {"id": edit_id}, has_results=False)

        return True


@app.post("/offer/checked")
def offer_checked(offer_id: int, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        update_query = """ UPDATE app_offer SET last_check = NOW(), last_checked_by = :last_checked_by,
                                                last_check_kind = 'human'
                           WHERE id = :id; """
        execute_query(update_query, {"id": offer_id, "last_checked_by": current_user.id}, has_results=False)
        return True


@app.post('/category/breadcrumbs/')
def get_category_breadcrumbs(category_slugs: list[str]):
    select_query = """ SELECT * FROM app_category; """
    all_categories = execute_query(select_query, has_results=True)

    # TODO: Optimize if you have more time
    correct_names = []
    for category_slug in category_slugs:
        for category in all_categories:
            if category_slug == category["url_slug"]:
                correct_names.append(category["name"])
                break

    return correct_names


@app.get('/search/available-cities/')
def get_available_cities():
    select_query = """ SELECT DISTINCT(city) FROM app_offer WHERE city IS NOT NULL AND city != ''; """
    result = execute_query(select_query, has_results=True)
    return [city["city"] for city in result]


@app.get('/search/')
def search_results(search_term: str = None, place: str = None, umkreis: int = None, life_phase: str = None):
    # Life Phase acts like a filter
    # Place in some way too
    if search_term is None and place is None and life_phase is None:
        return {"offers": [], "categories": []}

    select_offers = """ 
       SELECT DISTINCT ON (app_offer.id) app_offer.*, aotc.category_id 
       FROM app_offer 
       INNER JOIN public.app_offer_to_category aotc on app_offer.id = aotc.offer_id
    """
    values = {}

    additional_terms = []
    if search_term is not None:
        additional_terms.append(""" LOWER(app_offer.name) LIKE :search_term OR LOWER(app_offer.contact_person) LIKE :search_term """)
        values["search_term"] = "%{}%".format(search_term.lower())
    if place is not None and umkreis is None:
        # If we get an umkreis, we will filter later
        additional_terms.append(""" app_offer.city = :place """)
        values["place"] = place
    if life_phase is not None:
        additional_terms.append(""" :life_phase = ANY(app_offer.life_phase) """)
        values["life_phase"] = life_phase

    for i, term in enumerate(additional_terms):
        if i == 0:
            select_offers += " WHERE " + term
        else:
            select_offers += " AND " + term

    select_offers += " LIMIT 50;"
    offers = strip_private_offer_fields(execute_query(select_offers, values, has_results=True))

    if umkreis is not None and place is not None:
        city_centers = """ SELECT AVG(longitude::float) as long, AVG(latitude::float) as lat, city
                           FROM public.app_offer
                           WHERE app_offer.city = :place 
                           AND app_offer.longitude IS NOT NULL
                           AND app_offer.longitude <> ''
                           AND app_offer.longitude::float > 11 AND app_offer.longitude::float < 14
                           AND app_offer.latitude IS NOT NULL
                           AND app_offer.latitude <> ''
                           AND app_offer.latitude::float > 51 AND app_offer.latitude::float < 54
                           GROUP BY app_offer.city; """
        centers = execute_query(city_centers, {"place": place}, has_results=True)
        if not centers:
            # No offer in that place has coordinates, so there is no centre to
            # measure the radius from: fall back to offers in the place itself.
            offers = [offer for offer in offers if offer.get("city") == place]
        else:
            city_center = centers[0]

            to_delete = []
            for offer in offers:
                # Calculate distance in km
                km_difference = distance.distance((city_center["lat"], city_center["long"]),
                                                  (offer["latitude"], offer["longitude"])).km
                offer["distance"] = km_difference
                if km_difference > umkreis:
                    to_delete.append(offer)

            for offer in to_delete:
                offers.remove(offer)

            # Sort by distance
            offers.sort(key=lambda x: x["distance"])

    for offer in offers:
        offer["url_path"] = get_full_category_url_path(offer["category_id"])

    categories = []
    if search_term is not None:
        select_categories = """ SELECT * 
                                FROM app_category
                                WHERE LOWER(name) LIKE :text
                                LIMIT 10; """
        categories = execute_query(select_categories, {"text": "%{}%".format(search_term.lower())}, has_results=True)
        for category in categories:
            category["url_path"] = get_full_category_url_path(category["id"])

    search_history_insert = """ INSERT INTO app_search_history(search_term, city, perimeter, life_phase, fitting_offers_count, fitting_categories_count, time)
                                VALUES (:search_term, :city, :perimeter, :life_phase, :fitting_offers_count, :fitting_categories_count, NOW()); """
    execute_query(search_history_insert,
                  {"search_term": search_term,
                   "city": place,
                   "perimeter": umkreis,
                   "life_phase": life_phase,
                   "fitting_offers_count": len(offers),
                   "fitting_categories_count": len(offers)},
                  has_results=False)

    return {"offers": offers, "categories": categories}


@app.get('/search/statistics')
def get_search_statistics(since_x_days: int = 3650, current_user: User = Depends(get_current_user)):
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    total_searches_query = """ SELECT COUNT(*)
                       FROM app_search_history
                       WHERE time > NOW() - INTERVAL '{} day';""".format(since_x_days)
    total_searches = execute_query(total_searches_query, has_results=True)

    common_cities = """ SELECT COUNT(*), city 
                       FROM app_search_history
                       WHERE time > NOW() - INTERVAL '{} day'
                       AND city IS NOT NULL
                       GROUP BY city
                       ORDER BY COUNT(*) DESC;""".format(since_x_days)
    cities = execute_query(common_cities, has_results=True)

    common_perimeters = """ SELECT COUNT(*), perimeter 
                           FROM app_search_history
                           WHERE time > NOW() - INTERVAL '{} day'
                           AND perimeter IS NOT NULL
                           GROUP BY perimeter
                           ORDER BY COUNT(*) DESC;""".format(since_x_days)
    perimeters = execute_query(common_perimeters, has_results=True)

    common_life_phases = """ SELECT COUNT(*), life_phase
                            FROM app_search_history
                            WHERE time > NOW() - INTERVAL '{} day'
                            AND life_phase IS NOT NULL
                            GROUP BY life_phase
                            ORDER BY COUNT(*) DESC;""".format(since_x_days)
    life_phases = execute_query(common_life_phases, has_results=True)

    common_search_terms = """ SELECT COUNT(*), search_term
                                FROM app_search_history
                                WHERE time > NOW() - INTERVAL '{} day'
                                AND search_term IS NOT NULL
                                GROUP BY search_term
                                ORDER BY COUNT(*) DESC
                                LIMIT 10;""".format(since_x_days)
    search_terms = execute_query(common_search_terms, has_results=True)

    # top 10 combined searches
    top_combined_searches = """ SELECT COUNT(*), search_term, city, perimeter, life_phase 
                       FROM app_search_history
                       WHERE time > NOW() - INTERVAL '{} day'
                       GROUP BY search_term, city, perimeter, life_phase
                       ORDER BY COUNT(*) DESC
                       LIMIT 10;""".format(since_x_days)
    top_combined_searches_result = execute_query(top_combined_searches, has_results=True)

    # top failed searches
    failed_search_terms = """ SELECT COUNT(*), search_term
                          FROM app_search_history
                          WHERE time > NOW() - INTERVAL '{} day'
                          AND fitting_offers_count = 0
                          AND fitting_categories_count = 0
                          AND search_term IS NOT NULL
                          GROUP BY search_term
                          ORDER BY COUNT(*) DESC
                          LIMIT 10;""".format(since_x_days)
    failed_search_terms_result = execute_query(failed_search_terms, has_results=True)

    # top failed combined searches
    failed_combined_searches = """ SELECT COUNT(*), search_term, city, perimeter, life_phase 
                           FROM app_search_history
                           WHERE time > NOW() - INTERVAL '{} day'
                           AND fitting_offers_count = 0
                           AND fitting_categories_count = 0
                           GROUP BY search_term, city, perimeter, life_phase
                           ORDER BY COUNT(*) DESC
                           LIMIT 10;""".format(since_x_days)
    failed_combined_searches_result = execute_query(failed_combined_searches, has_results=True)

    return {"total_searches": total_searches,
            "cities": cities,
            "perimeters": perimeters,
            "life_phases": life_phases,
            "search_terms": search_terms,
            "top_combined_searches": top_combined_searches_result,
            "failed_search_terms": failed_search_terms_result,
            "failed_combined_searches": failed_combined_searches_result}


@app.post('/confirm-email/{secret}')
def confirm_email(secret: str):
    edit_update_query = """
        UPDATE app_edit
        SET email_confirmed = TRUE
        WHERE email_secret = :secret;
    """
    execute_query(edit_update_query, {"secret": secret}, has_results=False)

    delete_update_query = """
        UPDATE app_deletion_request
        SET email_confirmed = TRUE
        WHERE email_secret = :secret;
    """
    execute_query(delete_update_query, {"secret": secret}, has_results=False)


@app.get('/export-offers')
def export_offers(current_user: User = Depends(get_current_user)):
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    query = """ SELECT
                    app_offer.name as Name,
                    app_offer.address as Adresse,
                    app_offer.contact_person as Kontakt_Person,
                    app_offer.email as Email,
                    app_offer.internal_email as Interne_Email,
                    app_offer.provider as Anbieter,
                    app_offer.telephone as Telefon,
                    app_offer.telephone_mobile as Mobiltelefon,
                    app_offer.website as Webseite,
                    app_offer.barrier_free as Barrierefrei,
                    app_offer.opening_hours as Öffnungszeiten,
                    app_offer.cost as Kosten,
                    app_offer.subtitle as Subtitel,
                    app_offer.description as Beschreibung,
                    app_offer.life_phase as Lebensphase,
                    app_offer.information_source as Informationsquelle,
                    app_offer.street as Straße,
                    app_offer.zip_code as PLZ,
                    app_offer.city as Stadt,
                    app_offer.district as Bezirk,
                    app_offer.longitude as Längengrad,
                    app_offer.latitude as Breitengrad,
					STRING_AGG(app_category.name,',')
                FROM app_offer
                LEFT OUTER JOIN app_offer_to_category ON app_offer.id = app_offer_to_category.offer_id
                LEFT OUTER JOIN app_category ON app_offer_to_category.category_id = app_category.id
                GROUP BY app_offer.id
                ORDER BY name
            """
    offers = execute_query(query, has_results=True)
    df = pd.DataFrame(offers)

    # Create an in-memory buffer
    buffer = io.BytesIO()

    # Write the DataFrame to the buffer as an Excel file
    with pd.ExcelWriter(buffer, engine='xlsxwriter') as writer:
        df.to_excel(writer, index=False)

    # Set the buffer position to the beginning of the stream
    buffer.seek(0)

    # Return the buffer as a StreamingResponse with the appropriate MIME type
    return StreamingResponse(buffer, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                             headers={"Content-Disposition":"attachment;filename=GESA_Angebote.xlsx"})


# 1x1 transparent GIF for email open tracking
TRACKING_PIXEL = (
    b'\x47\x49\x46\x38\x39\x61\x01\x00\x01\x00\x80\x00\x00'
    b'\xff\xff\xff\x00\x00\x00\x21\xf9\x04\x00\x00\x00\x00'
    b'\x00\x2c\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02'
    b'\x44\x01\x00\x3b'
)


class NewReviewCampaign(BaseModel):
    name: str


class TestEmailRequest(BaseModel):
    recipient: str


class ConfirmNoChangesRequest(BaseModel):
    token: str


@app.get('/track/pixel/{token}')
def track_email_open(token: str):
    update_query = """
        UPDATE app_review_email
        SET opened_at = NOW()
        WHERE tracking_token = :token AND opened_at IS NULL;
    """
    execute_query(update_query, {"token": token}, has_results=False)
    return Response(content=TRACKING_PIXEL, media_type="image/gif")


@app.post('/review-campaign/')
def create_review_campaign(campaign: NewReviewCampaign, current_user: User = Depends(get_current_user)):
    """Create a draft campaign - no emails are sent yet."""
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    offers_count_query = """
        SELECT COUNT(*) AS cnt FROM app_offer
        WHERE COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) IS NOT NULL;
    """
    count_result = execute_query(offers_count_query, has_results=True)
    recipient_count = count_result[0]["cnt"] if count_result else 0

    insert_campaign_query = """
        INSERT INTO app_review_campaign (name, created_at, total_sent, status)
        VALUES (:name, NOW(), 0, 'draft')
        RETURNING id;
    """
    campaign_row = execute_query(insert_campaign_query, {"name": campaign.name}, has_results=True)
    campaign_id = campaign_row[0]["id"]

    return {"campaign_id": campaign_id, "recipient_count": recipient_count}


@app.post('/review-campaign/{campaign_id}/test-email')
def send_test_email(campaign_id: int, body: TestEmailRequest, current_user: User = Depends(get_current_user)):
    """Send a single test email to a given address so the admin can preview the template."""
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    campaign_rows = execute_query(
        "SELECT id, name FROM app_review_campaign WHERE id = :id;",
        {"id": campaign_id}, has_results=True
    )
    if not campaign_rows:
        raise HTTPException(status_code=404, detail="Campaign not found")

    platform_url = os.environ.get("PLATFORM_URL", "")
    test_token = str(uuid.uuid4())

    # Pick a real offer so the test link actually works
    sample_offer = execute_query(
        "SELECT id, name FROM app_offer ORDER BY id LIMIT 1;",
        has_results=True
    )
    sample_offer_id = sample_offer[0]["id"] if sample_offer else None
    sample_offer_name = sample_offer[0]["name"] if sample_offer else "Musterangebot"

    success = send_email(
        "[TEST] Überprüfung Ihrer Angaben im GESA (Gesundheits- und Sozialatlas Havelland)",
        body.recipient,
        "email_template.html",
        {
            "title": "[TEST] Überprüfung Ihrer Angaben im GESA (Gesundheits- und Sozialatlas Havelland)",
            "username": sample_offer_name + " (Testversand)",
            "has_text": False,
            "review_offer": True,
            "offer_name": sample_offer_name + " (Testversand)",
            "edit_link": platform_url + "/api/track/click/" + test_token,
            "pixel_url": platform_url + "/api/track/pixel/" + test_token,
            "randomness": str(uuid.uuid4()),
        }
    )

    if not success:
        raise HTTPException(status_code=500, detail="Failed to send test email")

    # Insert the tracking row only after the email was actually sent.
    # Marked is_test=TRUE so it's excluded from campaign analytics and
    # sent_at is populated so the worker will not try to deliver it again.
    if sample_offer_id:
        execute_query(
            """INSERT INTO app_review_email
                   (campaign_id, offer_id, recipient_email, tracking_token, sent_at, is_test)
               VALUES (:campaign_id, :offer_id, :recipient_email, :tracking_token, NOW(), TRUE);""",
            {
                "campaign_id": campaign_id,
                "offer_id": sample_offer_id,
                "recipient_email": body.recipient,
                "tracking_token": test_token,
            }, has_results=False
        )

    return {"sent_to": body.recipient}


@app.post('/review-campaign/{campaign_id}/launch')
def launch_review_campaign(campaign_id: int, current_user: User = Depends(get_current_user)):
    """Launch the campaign: queue emails for all offers with an internal_email.
    Emails are sent by the background email worker, not in this request.
    Can only be called once - raises 409 if already launched."""
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    campaign_rows = execute_query(
        "SELECT id, name, status FROM app_review_campaign WHERE id = :id;",
        {"id": campaign_id}, has_results=True
    )
    if not campaign_rows:
        raise HTTPException(status_code=404, detail="Campaign not found")

    campaign = campaign_rows[0]
    if campaign["status"] in ("sending", "sent"):
        raise HTTPException(status_code=409, detail="Campaign has already been launched")

    offers_query = """
        SELECT id, name,
               COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) AS resolved_email
        FROM app_offer
        WHERE COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) IS NOT NULL;
    """
    offers = execute_query(offers_query, has_results=True)

    # Insert one row per offer - sent_at stays NULL until the worker sends it
    for offer in offers:
        tracking_token = str(uuid.uuid4())
        insert_email_query = """
            INSERT INTO app_review_email (campaign_id, offer_id, recipient_email, tracking_token)
            VALUES (:campaign_id, :offer_id, :recipient_email, :tracking_token);
        """
        execute_query(insert_email_query, {
            "campaign_id": campaign_id,
            "offer_id": offer["id"],
            "recipient_email": offer["resolved_email"],
            "tracking_token": tracking_token,
        }, has_results=False)

    # Set status to 'sending' - the email worker will pick it up
    execute_query(
        "UPDATE app_review_campaign SET status = 'sending' WHERE id = :id;",
        {"id": campaign_id},
        has_results=False
    )

    return {"campaign_id": campaign_id, "total_queued": len(offers)}


@app.get('/review-campaign/')
def get_review_campaigns(current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    query = """
        SELECT
            arc.id,
            arc.name,
            arc.created_at,
            arc.total_sent,
            arc.status,
            COUNT(are.id) FILTER (WHERE are.opened_at IS NOT NULL) AS opened_count,
            COUNT(are.id) FILTER (WHERE are.confirmed_at IS NOT NULL) AS confirmed_count,
            COUNT(are.id) FILTER (WHERE are.edit_submitted_at IS NOT NULL) AS edit_submitted_count
        FROM app_review_campaign arc
        LEFT JOIN app_review_email are ON arc.id = are.campaign_id AND are.is_test = FALSE
        GROUP BY arc.id
        ORDER BY arc.created_at DESC;
    """
    campaigns = execute_query(query, has_results=True)
    if campaigns is None:
        return []
    for c in campaigns:
        for key, value in c.items():
            if isinstance(value, datetime):
                c[key] = value.strftime("%d.%m.%Y %H:%M:%S")
    return campaigns


@app.get('/review-campaign/{campaign_id}')
def get_review_campaign_details(campaign_id: int, page: int = 1, page_size: int = 50,
                                current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    campaign_rows = execute_query(
        "SELECT id, name, created_at, total_sent, status FROM app_review_campaign WHERE id = :id;",
        {"id": campaign_id}, has_results=True
    )
    if not campaign_rows:
        raise HTTPException(status_code=404, detail="Campaign not found")
    campaign = campaign_rows[0]
    for key, value in campaign.items():
        if isinstance(value, datetime):
            campaign[key] = value.strftime("%d.%m.%Y %H:%M:%S")

    # For draft campaigns: show which offers would be contacted
    recipients_query = """
        SELECT id, name,
               internal_email,
               email,
               COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) AS resolved_email
        FROM app_offer
        WHERE COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) IS NOT NULL
        ORDER BY name ASC;
    """
    recipients = execute_query(recipients_query, has_results=True) or []
    recipient_count = len(recipients)
    unreachable_query = """
        SELECT id, name FROM app_offer
        WHERE COALESCE(NULLIF(internal_email, ''), NULLIF(email, '')) IS NULL
        ORDER BY name ASC;
    """
    unreachable = execute_query(unreachable_query, has_results=True) or []

    # Aggregate stats (always computed from full dataset, not paginated)
    # Exclude rows marked is_test so admin test sends don't inflate metrics.
    stats_query = """
        SELECT
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE sent_at IS NOT NULL) AS sent_count,
            COUNT(*) FILTER (WHERE opened_at IS NOT NULL) AS opened_count,
            COUNT(*) FILTER (WHERE clicked_at IS NOT NULL) AS clicked_count,
            COUNT(*) FILTER (WHERE confirmed_at IS NOT NULL) AS confirmed_count,
            COUNT(*) FILTER (WHERE edit_submitted_at IS NOT NULL) AS edit_submitted_count
        FROM app_review_email
        WHERE campaign_id = :campaign_id AND is_test = FALSE;
    """
    stats_rows = execute_query(stats_query, {"campaign_id": campaign_id}, has_results=True)
    stats = stats_rows[0] if stats_rows else {
        "total": 0, "sent_count": 0, "opened_count": 0,
        "clicked_count": 0, "confirmed_count": 0, "edit_submitted_count": 0
    }

    # Paginated email list
    offset = (max(1, page) - 1) * page_size
    emails_query = """
        SELECT
            are.id,
            are.offer_id,
            ao.name AS offer_name,
            are.recipient_email,
            are.sent_at,
            are.opened_at,
            are.clicked_at,
            are.confirmed_at,
            are.edit_submitted_at
        FROM app_review_email are
        LEFT JOIN app_offer ao ON are.offer_id = ao.id
        WHERE are.campaign_id = :campaign_id AND are.is_test = FALSE
        ORDER BY are.sent_at ASC NULLS LAST
        LIMIT :limit OFFSET :offset;
    """
    emails = execute_query(emails_query, {
        "campaign_id": campaign_id,
        "limit": page_size,
        "offset": offset,
    }, has_results=True)
    if emails is None:
        emails = []
    for e in emails:
        for key, value in e.items():
            if isinstance(value, datetime):
                e[key] = value.strftime("%d.%m.%Y %H:%M:%S")

    return {
        "campaign": campaign,
        "recipient_count": recipient_count,
        "recipients": recipients,
        "unreachable": unreachable,
        "stats": stats,
        "emails": emails,
        "page": page,
        "page_size": page_size,
        "total_emails": stats["total"],
    }


@app.get('/review-campaign/{campaign_id}/preview')
def preview_review_email(campaign_id: int, current_user: User = Depends(get_current_user)):
    """Render the review email template with sample data and return it as HTML for in-browser preview."""
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )

    platform_url = os.environ.get("PLATFORM_URL", "")
    env = Environment(loader=FileSystemLoader(os.path.dirname(os.path.abspath(__file__))))
    template = env.get_template("email_template.html")
    html = template.render(
        title="Überprüfung Ihrer Angaben im GESA (Gesundheits- und Sozialatlas Havelland)",
        username="Musterangebot (Vorschau)",
        has_text=False,
        review_offer=True,
        offer_name="Musterangebot (Vorschau)",
        edit_link=platform_url + "/angebot-bearbeiten/1",
        pixel_url="",
        randomness="preview",
    )
    return HTMLResponse(content=html)


@app.post('/offer/confirm-no-changes')
def confirm_no_changes_api(body: ConfirmNoChangesRequest):
    """Called by the 'Keine Änderung erforderlich' button on the edit page.
    Public - no auth; authorization is implicit via possession of the tracking token."""
    token = body.token
    rows = execute_query(
        "SELECT offer_id, is_test FROM app_review_email WHERE tracking_token = :token;",
        {"token": token}, has_results=True
    )
    # Only bump last_check when this is a real campaign email, not an admin test
    if rows and rows[0]["offer_id"] and not rows[0].get("is_test"):
        execute_query(
            "UPDATE app_offer SET last_check = NOW(), last_checked_by = NULL, "
            "last_check_kind = 'provider' WHERE id = :id;",
            {"id": rows[0]["offer_id"]}, has_results=False
        )
    execute_query(
        "UPDATE app_review_email SET confirmed_at = NOW() WHERE tracking_token = :token AND confirmed_at IS NULL;",
        {"token": token}, has_results=False
    )
    return {"ok": True}


@app.get('/track/click/{token}')
def track_email_click(token: str):
    """Record a click and redirect to the actual edit page."""
    rows = execute_query(
        "SELECT offer_id FROM app_review_email WHERE tracking_token = :token;",
        {"token": token}, has_results=True
    )
    execute_query(
        "UPDATE app_review_email SET clicked_at = NOW() WHERE tracking_token = :token AND clicked_at IS NULL;",
        {"token": token}, has_results=False
    )
    platform_url = os.environ.get("PLATFORM_URL", "")
    if rows and rows[0]["offer_id"]:
        return RedirectResponse(url=platform_url + "/angebot-bearbeiten/" + str(rows[0]["offer_id"]) + "?token=" + token)
    return RedirectResponse(url=platform_url + "/")

# #################################
# #        DATA CHECK API         #
# #################################
# Automated data check. Three hard rules hold throughout:
#   1. Nothing here ever writes to app_offer. Findings become app_field_flag
#      rows; a human promotes accepted ones into app_edit, which then goes
#      through the existing approval flow.
#   2. Every billed action is bounded by a budget that is checked before the
#      spend, and recorded from OpenRouter's own reported cost afterwards.

from checker import openrouter as _openrouter
from checker import runner as _runner
from checker.fetcher import same_location as _same_location
from checker.settings import as_float, get_settings, set_setting
from checker.sources import extract_urls as _extract_urls
from checker.sources import replace_url_in_field as _replace_url_in_field
from checker.sources import sync_offer_sources as _sync_offer_sources
from checker.verify import CHECKED_FIELDS, PSEUDO_FIELDS

BOT_USER_EMAIL = "datenpruefung@gesa-havelland.de"

RUN_SCOPES = ("all", "never_checked", "stale", "dead_sources", "selected")


class NewCheckRun(BaseModel):
    name: str
    mode: Optional[str] = "full"           # link_only | full
    scope: Optional[str] = "all"
    stale_days: Optional[int] = 180
    offer_ids: Optional[List[int]] = None
    only_changed: Optional[bool] = True
    max_cost_usd: Optional[float] = None
    model: Optional[str] = None
    # Cap the number of offers, taking the ones checked longest ago first.
    # Makes it practical to run a small, bounded check against production.
    limit: Optional[int] = None

    @field_validator("max_cost_usd", "stale_days", "limit", mode="before")
    @classmethod
    def _blank_to_none(cls, value):
        """An empty form field arrives as "" - treat it as "not set".

        Without this the dialog's untouched cost field makes the whole request
        fail validation, which is what made the live estimate disappear.
        """
        if value == "" or value is None:
            return None
        return value


class FlagDecision(BaseModel):
    flag_ids: List[int]


class ReviewEdit(BaseModel):
    """One in-place edit from the review page, plus the findings it answers."""
    offer_id: int
    fields: dict
    flag_ids: List[int] = []


class SettingsBody(BaseModel):
    values: dict


def _require_admin(current_user: User):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )


def _bot_user_id():
    rows = execute_query(
        "SELECT id FROM app_user WHERE email = :email;",
        {"email": BOT_USER_EMAIL}, has_results=True
    )
    return rows[0]["id"] if rows else None


# ── Settings, credit and usage ────────────────────────────────────────────────
@app.get('/data-check/settings')
def get_data_check_settings(current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    settings = get_settings()

    credits, credits_error = None, None
    try:
        credits = _openrouter.get_credits()
    except Exception as exc:
        credits_error = str(exc)

    monthly_cap = as_float(settings.get("monthly_budget_usd"), 0)
    spent = _openrouter.month_to_date_spend()
    return {
        "settings": settings,
        "credits": credits,
        "credits_error": credits_error,
        "month_spend_usd": round(spent, 4),
        "monthly_budget_usd": monthly_cap,
        "monthly_budget_remaining_usd": round(max(monthly_cap - spent, 0), 4) if monthly_cap else None,
        "checked_fields": CHECKED_FIELDS,
    }


@app.put('/data-check/settings')
def update_data_check_settings(body: SettingsBody, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    allowed = set(get_settings().keys())
    for key, value in (body.values or {}).items():
        if key in allowed:
            set_setting(key, value)
    return {"ok": True, "settings": get_settings()}


@app.get('/data-check/usage')
def get_data_check_usage(days: int = 30, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    by_day = execute_query(
        """SELECT date_trunc('day', created_at)::date AS day,
                  SUM(cost_usd) AS cost, COUNT(*) AS calls,
                  SUM(prompt_tokens) AS prompt_tokens,
                  SUM(completion_tokens) AS completion_tokens
           FROM app_ai_usage
           WHERE created_at >= NOW() - (:days || ' days')::interval
           GROUP BY 1 ORDER BY 1;""",
        {"days": days}, has_results=True
    ) or []
    by_stage = execute_query(
        """SELECT stage, model, SUM(cost_usd) AS cost, COUNT(*) AS calls
           FROM app_ai_usage
           WHERE created_at >= NOW() - (:days || ' days')::interval
           GROUP BY 1, 2 ORDER BY cost DESC NULLS LAST;""",
        {"days": days}, has_results=True
    ) or []
    return {
        "by_day": by_day,
        "by_stage": by_stage,
        "month_spend_usd": round(_openrouter.month_to_date_spend(), 4),
    }


@app.post('/data-check/estimate')
def estimate_data_check(body: NewCheckRun, current_user: User = Depends(get_current_user)):
    """Cost preview for a scope, without creating anything."""
    _require_admin(current_user)
    offer_ids = _resolve_scope(body)
    if body.mode == "link_only":
        return {"offer_count": len(offer_ids), "estimated_cost_usd": 0.0,
                "note": "Reine Linkprüfung - keine Modellkosten."}
    estimate = _runner.estimate_cost(len(offer_ids))
    if body.only_changed:
        estimate["note"] = (
            "Obergrenze. Angebote, deren Quellen sich seit der letzten Prüfung "
            "nicht geändert haben, werden übersprungen und kosten nichts."
        )
    return estimate


def _resolve_scope(body: NewCheckRun) -> list:
    """Offer ids selected by a run's scope. Only offers with a checkable source."""
    scope = (body.scope or "all").lower()
    if scope not in RUN_SCOPES:
        raise HTTPException(status_code=400, detail=f"Unbekannter Bereich: {scope}")

    # The ordering expression is selected as well, because SELECT DISTINCT
    # requires every ORDER BY expression to be in the select list.
    #
    # GREATEST ignores NULLs in Postgres and is NULL only when both inputs are,
    # so this reads as "how long since anyone, person or checker, last looked at
    # this offer", with never-touched offers first.
    base = """SELECT DISTINCT o.id,
                     GREATEST(o.last_check, o.last_ai_attempt) AS last_touch
              FROM app_offer o
              JOIN app_offer_source s ON s.offer_id = o.id
              WHERE s.url IS NOT NULL"""
    params = {}

    if scope == "never_checked":
        base += " AND o.last_check IS NULL"
    elif scope == "stale":
        base += " AND (o.last_check IS NULL OR o.last_check < NOW() - (:days || ' days')::interval)"
        params["days"] = body.stale_days or 180
    elif scope == "dead_sources":
        base += " AND (s.consecutive_failures > 0 OR s.last_http_status >= 400)"
    elif scope == "selected":
        if not body.offer_ids:
            raise HTTPException(status_code=400, detail="Keine Angebote ausgewählt")
        base += " AND o.id = ANY(:ids)"
        params["ids"] = body.offer_ids

    # Oldest first: never-touched offers lead, then the longest-untouched ones.
    # Combined with the limit this is what makes a bounded production run useful
    # AND what makes consecutive bounded runs advance through the catalogue.
    #
    # It must be last_ai_attempt rather than last_check here. The automated check
    # never writes last_check by design, so ordering on that alone meant a run of
    # "the oldest 100" returned the same 100 offers every single time and the
    # remaining 1,259 were never reached.
    base += " ORDER BY GREATEST(o.last_check, o.last_ai_attempt) ASC NULLS FIRST, o.id"
    if body.limit:
        base += " LIMIT :limit"
        params["limit"] = max(1, int(body.limit))

    rows = execute_query(base + ";", params, has_results=True) or []
    return [row["id"] for row in rows]


# ── Runs ──────────────────────────────────────────────────────────────────────
@app.post('/data-check/run')
def create_check_run(body: NewCheckRun, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    offer_ids = _resolve_scope(body)
    if not offer_ids:
        raise HTTPException(status_code=400, detail="Der gewählte Bereich enthält keine Angebote.")

    settings = get_settings()
    estimate = _runner.estimate_cost(len(offer_ids), settings)
    # The run's recorded estimate drives the credit pre-flight, so take the
    # higher of "what the configured prices predict" and "what past runs
    # actually cost". Under-stating it would let a run start that cannot
    # finish, which is the exact failure the pre-flight exists to prevent.
    est_cost = 0.0 if body.mode == "link_only" else max(
        estimate["estimated_cost_usd"], estimate.get("measured_cost_usd") or 0.0
    )
    max_cost = body.max_cost_usd
    if max_cost is None and body.mode != "link_only":
        max_cost = as_float(settings.get("default_run_budget_usd"), 25)

    run_rows = execute_query(
        """INSERT INTO app_check_run
             (name, created_at, created_by, status, mode, model, scope_description,
              only_changed, total_items, est_cost_usd, max_cost_usd)
           VALUES (:name, NOW(), :created_by, 'draft', :mode, :model, :scope,
                   :only_changed, :total, :est_cost, :max_cost)
           RETURNING id;""",
        {
            "name": body.name,
            "created_by": current_user.id,
            "mode": body.mode or "full",
            "model": body.model or settings.get("model"),
            "scope": f"{body.scope} ({len(offer_ids)} Angebote)",
            "only_changed": True if body.only_changed is None else body.only_changed,
            "total": len(offer_ids),
            "est_cost": est_cost,
            "max_cost": max_cost,
        },
        has_results=True,
    )
    run_id = run_rows[0]["id"]

    for offer_id in offer_ids:
        execute_query(
            """INSERT INTO app_check_item (run_id, offer_id, status)
               VALUES (:run_id, :offer_id, 'pending')
               ON CONFLICT (run_id, offer_id) DO NOTHING;""",
            {"run_id": run_id, "offer_id": offer_id}, has_results=False
        )

    return {"run_id": run_id, "offer_count": len(offer_ids),
            "estimated_cost_usd": est_cost, "max_cost_usd": max_cost}


@app.get('/data-check/run')
def list_check_runs(current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    return execute_query(
        """SELECT r.*, u.full_name AS created_by_name,
                  (SELECT COUNT(*) FROM app_check_item i
                   WHERE i.run_id = r.id AND i.status = 'pending') AS pending_items
           FROM app_check_run r
           LEFT JOIN app_user u ON u.id = r.created_by
           ORDER BY r.id DESC;""",
        has_results=True
    ) or []


@app.get('/data-check/run/{run_id}')
def get_check_run(run_id: int, page: int = 1, page_size: int = 50,
                  current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    runs = execute_query("SELECT * FROM app_check_run WHERE id = :id;",
                         {"id": run_id}, has_results=True)
    if not runs:
        raise HTTPException(status_code=404, detail="Lauf nicht gefunden")

    offset = max(page - 1, 0) * page_size
    items = execute_query(
        """SELECT i.*, o.name AS offer_name, o.city AS offer_city
           FROM app_check_item i
           LEFT JOIN app_offer o ON o.id = i.offer_id
           WHERE i.run_id = :id
           ORDER BY i.id
           LIMIT :limit OFFSET :offset;""",
        {"id": run_id, "limit": page_size, "offset": offset}, has_results=True
    ) or []

    skipped = execute_query(
        """SELECT skip_reason, COUNT(*) AS count FROM app_check_item
           WHERE run_id = :id AND status = 'skipped' GROUP BY 1;""",
        {"id": run_id}, has_results=True
    ) or []

    return {"run": runs[0], "items": items, "page": page, "page_size": page_size,
            "skipped_breakdown": skipped}


@app.post('/data-check/run/{run_id}/start')
def start_check_run(run_id: int, current_user: User = Depends(get_current_user)):
    """Pre-flight, then hand the run to the worker.

    Refuses to start when the estimate exceeds the remaining OpenRouter credit,
    so a run cannot die halfway through for a reason we could have seen first.
    """
    _require_admin(current_user)
    runs = execute_query("SELECT * FROM app_check_run WHERE id = :id;",
                         {"id": run_id}, has_results=True)
    if not runs:
        raise HTTPException(status_code=404, detail="Lauf nicht gefunden")
    run = runs[0]

    if run["status"] == "running":
        return {"ok": True, "status": "running", "note": "Lauf läuft bereits."}
    if run["status"] in ("done", "cancelled"):
        raise HTTPException(status_code=400, detail="Abgeschlossene Läufe können nicht neu gestartet werden.")

    if run["mode"] != "link_only":
        check = _runner.preflight(run)
        if not check["ok"]:
            raise HTTPException(status_code=400, detail=" ".join(check["warnings"]))

    execute_query(
        """UPDATE app_check_run
           SET status = 'running', last_error = NULL,
               started_at = COALESCE(started_at, NOW()), finished_at = NULL
           WHERE id = :id;""",
        {"id": run_id}, has_results=False
    )
    return {"ok": True, "status": "running"}


@app.post('/data-check/run/{run_id}/pause')
def pause_check_run(run_id: int, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    execute_query(
        """UPDATE app_check_run SET status = 'paused_budget',
               last_error = 'Manuell pausiert.'
           WHERE id = :id AND status = 'running';""",
        {"id": run_id}, has_results=False
    )
    return {"ok": True}


@app.post('/data-check/run/{run_id}/cancel')
def cancel_check_run(run_id: int, current_user: User = Depends(get_current_user)):
    """Ask the worker to stop between items. Pending work is kept, not deleted."""
    _require_admin(current_user)
    execute_query(
        "UPDATE app_check_run SET status = 'cancelling' WHERE id = :id;",
        {"id": run_id}, has_results=False
    )
    return {"ok": True}


@app.delete('/data-check/run/{run_id}')
def delete_check_run(run_id: int, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    execute_query("DELETE FROM app_check_run WHERE id = :id;",
                  {"id": run_id}, has_results=False)
    return {"ok": True}


# ── Flags: review and promotion ───────────────────────────────────────────────
@app.get('/data-check/flags/summary')
def flag_summary(status_filter: str = "open",
                 current_user: User = Depends(get_current_user)):
    """How many findings each offer has, nothing else.

    The review page holds every offer in the browser and only needs to know
    which of them carry a finding, for the "only AI suggestions" filter and the
    badge. Pulling the findings themselves for the whole catalogue would be a
    far bigger answer for the same information.
    """
    _require_admin(current_user)
    conditions = ["offer_id IS NOT NULL"]
    params = {}
    if status_filter and status_filter != "all":
        conditions.append("status = :status")
        params["status"] = status_filter
    rows = execute_query(
        f"""SELECT offer_id, COUNT(*) AS count
             FROM app_field_flag
             WHERE {' AND '.join(conditions)}
             GROUP BY offer_id;""",
        params, has_results=True
    ) or []
    return {"counts": {str(row["offer_id"]): row["count"] for row in rows},
            "offers": len(rows),
            "total": sum(row["count"] for row in rows)}


@app.get('/data-check/flags')
def list_flags(status_filter: str = "open", offer_id: Optional[int] = None,
               run_id: Optional[int] = None, page: int = 1, page_size: int = 100,
               current_user: User = Depends(get_current_user)):
    """Open findings, grouped per offer by the frontend."""
    _require_admin(current_user)

    conditions = []
    params = {"limit": page_size, "offset": max(page - 1, 0) * page_size}
    if status_filter and status_filter != "all":
        conditions.append("f.status = :status")
        params["status"] = status_filter
    if offer_id is not None:
        conditions.append("f.offer_id = :offer_id")
        params["offer_id"] = offer_id
    if run_id is not None:
        conditions.append("f.run_id = :run_id")
        params["run_id"] = run_id
    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    flags = execute_query(
        f"""SELECT f.*, o.name AS offer_name, o.city AS offer_city, o.url_slug,
                   u.full_name AS resolved_by_name, s.kind AS source_kind
            FROM app_field_flag f
            LEFT JOIN app_offer o ON o.id = f.offer_id
            LEFT JOIN app_offer_source s ON s.id = f.source_id
            LEFT JOIN app_user u ON u.id = f.resolved_by
            {where}
            ORDER BY f.offer_id, f.field, f.id DESC
            LIMIT :limit OFFSET :offset;""",
        params, has_results=True
    ) or []

    total = execute_query(
        f"SELECT COUNT(*) AS count FROM app_field_flag f {where};",
        {k: v for k, v in params.items() if k not in ("limit", "offset")},
        has_results=True
    )
    return {"flags": flags, "total": total[0]["count"] if total else 0,
            "page": page, "page_size": page_size,
            # Pseudo fields are merged in for display only - accept_flags still
            # uses CHECKED_FIELDS alone to decide what becomes an app_edit.
            "field_labels": {**CHECKED_FIELDS, **PSEUDO_FIELDS}}


@app.post('/data-check/flags/reject')
def reject_flags(body: FlagDecision, current_user: User = Depends(get_current_user)):
    _require_admin(current_user)
    if not body.flag_ids:
        return {"ok": True, "rejected": 0}
    # Count the rows actually rejected, not the ids sent: a selection can
    # contain findings that are no longer open.
    rows = execute_query(
        """UPDATE app_field_flag
           SET status = 'rejected', resolved_by = :user_id, resolved_at = NOW()
           WHERE id = ANY(:ids) AND status = 'open'
           RETURNING id;""",
        {"ids": body.flag_ids, "user_id": current_user.id}, has_results=True
    ) or []
    return {"ok": True, "rejected": len(rows)}


@app.post('/data-check/flags/accept')
def accept_flags(body: FlagDecision, current_user: User = Depends(get_current_user)):
    """Promote accepted findings.

    Field findings become ONE app_edit per offer containing only the accepted
    fields - apply_edit keeps the existing value for every column left NULL, so
    a partial edit is safe. The edit still has to be approved in "Änderungen
    Prüfen"; accepting here does not change the offer.

    Link findings change app_offer.website / .information_source, so they join
    the very same edit. An offer reported as gone becomes a deletion request -
    never an actual deletion. A source that merely blocks the crawler is not a
    finding about the offer at all, so accepting it only records that a human
    looked at it.

    A finding that ends up proposing nothing stays open. It has to be findable
    again, which it would not be if accepting it closed it regardless.

    Nothing in here modifies an offer or a source. Every single outcome is a
    proposal that a human approves separately.
    """
    _require_admin(current_user)
    # Every exit returns the same shape: the frontend interpolates all four
    # counters into its confirmation banner, so a short answer showed the
    # reviewer "undefined Quellenänderungen".
    empty = {"ok": True, "edits_created": 0, "source_changes": 0,
             "deletion_requests": 0, "acknowledged": 0, "skipped_no_value": 0,
             "left_open": 0}
    if not body.flag_ids:
        return empty

    flags = execute_query(
        "SELECT * FROM app_field_flag WHERE id = ANY(:ids) AND status = 'open';",
        {"ids": body.flag_ids}, has_results=True
    ) or []
    if not flags:
        return {**empty, "note": "Keine offenen Meldungen ausgewählt."}

    bot_id = _bot_user_id()
    if bot_id is None:
        # A NULL created_by reads as "external submitter" to approve_edit, which
        # would mail a NULL address and subscript a NULL category list - after it
        # has already written the offer and deleted the edit. Refuse up front.
        raise HTTPException(
            status_code=500,
            detail=(f"Der Bot-Benutzer {BOT_USER_EMAIL} fehlt in app_user. "
                    "Bitte die Datenbank-Migrationen ausführen."),
        )
    edits_created, source_changes, deletion_requests = 0, 0, 0
    skipped_no_value = 0
    # Only flags that actually produced something are closed at the end. A flag
    # that proposed nothing stays open instead of disappearing silently.
    resolved_ids, acknowledged_ids = [], []

    by_offer = {}
    for flag in flags:
        by_offer.setdefault(flag["offer_id"], []).append(flag)

    for offer_id, offer_flags in by_offer.items():
        field_flags = [f for f in offer_flags if f["field"] in CHECKED_FIELDS]
        source_flags = [f for f in offer_flags if f["field"] == "_source"]
        gone_flags = [f for f in offer_flags if f["field"] == "_offer"]

        # A finding with no replacement value has nothing to propose, and
        # approve_edit's compare() takes any non-None value - so letting "" into
        # the edit would wipe the column instead of correcting it. verify.py no
        # longer produces these; this covers flags stored before that.
        with_value = [f for f in field_flags if (f["found_value"] or "").strip()]
        skipped_no_value += len(field_flags) - len(with_value)
        field_flags = with_value

        # ── Link findings change the offer's own fields ───────────────────────
        # A source URL lives in app_offer.website or .information_source, so
        # removing or replacing one is an ordinary column change: it becomes
        # part of the same app_edit and goes through the same approval.
        # A blocked source answered with 403/429 rather than "gone" - the flag's
        # own wording says it probably still exists. Removing the URL on the
        # strength of a bot block would cost the offer its public website link,
        # so accepting one only marks it as seen.
        blocked_flags = [f for f in source_flags if f["verdict"] == "source_blocked"]
        source_flags = [f for f in source_flags if f["verdict"] != "source_blocked"]
        acknowledged_ids.extend(f["id"] for f in blocked_flags)

        source_field_values = {}
        source_field_ops = {}
        applied_source_flags = []
        if source_flags:
            offer_now = execute_query(
                "SELECT website, information_source FROM app_offer WHERE id = :id;",
                {"id": offer_id}, has_results=True
            )
            if offer_now:
                current = dict(offer_now[0])
                for flag in source_flags:
                    replacement = (flag["found_value"]
                                   if flag["verdict"] == "source_moved" and flag["found_value"]
                                   else None)
                    # Both columns, not just the one the source row's "kind"
                    # names. desired_sources dedupes by URL, so an offer whose
                    # website and information_source hold the same link has a
                    # single source row of kind "website" - dropping the URL
                    # from that column alone leaves the copy behind, the next
                    # sync_offer_sources re-creates the source, and the flag
                    # comes back on every run. replace_url_in_field is a no-op
                    # on a column that does not contain the URL.
                    touched = False
                    for column in ("website", "information_source"):
                        base = source_field_values.get(column, current.get(column))
                        updated = _replace_url_in_field(
                            base, flag["db_value"], replacement
                        )
                        # replace_url_in_field strips the value, so compare
                        # against the stripped base - otherwise trailing
                        # whitespace alone would look like a source change.
                        if updated == (base or "").strip():
                            continue
                        source_field_values[column] = updated
                        source_field_ops.setdefault(column, []).append(
                            (flag["db_value"], replacement)
                        )
                        touched = True
                    if touched:
                        source_changes += 1
                        applied_source_flags.append(flag)
                    # An untouched flag found its URL no longer in either column
                    # - somebody edited the offer between the run and this
                    # review. There is nothing to propose, so it stays open.

        # ── "Offer no longer exists" becomes a deletion request ───────────────
        for flag in gone_flags:
            execute_query(
                """INSERT INTO app_deletion_request
                     (offer_id, reason, external_name, external_email, created,
                      email_secret, email_confirmed)
                   VALUES (:offer_id, :reason, 'GESA Datenprüfung', NULL, NOW(),
                           NULL, TRUE);""",
                {
                    "offer_id": offer_id,
                    "reason": (
                        "Automatische Prüfung: Die Quelle deutet darauf hin, dass das "
                        f"Angebot nicht mehr besteht. Beleg: {flag['evidence_url'] or '-'}"
                    ),
                },
                has_results=False,
            )
            deletion_requests += 1
            resolved_ids.append(flag["id"])

        if not field_flags and not source_field_values:
            continue

        # ── Field findings become one partial edit ────────────────────────────
        offer_rows = execute_query("SELECT * FROM app_offer WHERE id = :id;",
                                   {"id": offer_id}, has_results=True)
        if not offer_rows:
            continue
        offer = offer_rows[0]

        columns = ["offer_id", "created", "created_by", "email_confirmed"]
        placeholders = [":offer_id", "NOW()", ":created_by", "TRUE"]
        values = {"offer_id": offer_id, "created_by": bot_id}

        # Naming the same column twice in the INSERT is a hard Postgres error,
        # so keep the best-evidenced value per field. save_flags supersedes verify
        # findings per field now, so a second open flag for one column should no
        # longer occur - this still covers flags stored before that.
        best_per_field = {}
        for flag in field_flags:
            current = best_per_field.get(flag["field"])
            if current is None or (flag["confidence"] or 0) > (current["confidence"] or 0):
                best_per_field[flag["field"]] = flag

        for field, flag in best_per_field.items():
            columns.append(field)
            placeholders.append(f":{field}")
            values[field] = flag["found_value"]

        # website / information_source changes derived from the link findings
        for column, new_value in source_field_values.items():
            if column in values:
                # A field finding already proposes a value for this column.
                # Apply the link change on top of it rather than dropping it:
                # the source change was counted and the flag marked accepted, so
                # discarding it here reported a change that was never written.
                merged = values[column]
                for old_url, replacement in source_field_ops.get(column, []):
                    merged = _replace_url_in_field(merged, old_url, replacement)
                values[column] = merged
                continue
            columns.append(column)
            placeholders.append(f":{column}")
            values[column] = new_value

        # apply_edit derives url_slug from name, so a name change needs the
        # column present; every other column stays NULL and keeps its value.
        edit_rows = execute_query(
            f"""INSERT INTO app_edit ({', '.join(columns)})
                VALUES ({', '.join(placeholders)})
                RETURNING id;""",
            values, has_results=True
        )
        edit_id = edit_rows[0]["id"]
        edits_created += 1

        # Every field finding that went into the edit, plus the source findings
        # whose URL change actually landed in it. A duplicate flag for a field
        # loses to the better-evidenced one above but names the same column, so
        # it is addressed by the same edit.
        in_edit = [f["id"] for f in field_flags + applied_source_flags]
        resolved_ids.extend(in_edit)
        execute_query(
            """UPDATE app_field_flag SET edit_id = :edit_id
               WHERE id = ANY(:ids);""",
            {"edit_id": edit_id, "ids": in_edit}, has_results=False
        )

    # Only what really produced a proposal is closed. Marking every selected
    # flag accepted hid findings that proposed nothing at all - a source flag
    # whose URL had meanwhile been edited out of the offer, or a finding without
    # a new value - and they could never be found again.
    if resolved_ids:
        execute_query(
            """UPDATE app_field_flag
               SET status = 'accepted', resolved_by = :user_id, resolved_at = NOW()
               WHERE id = ANY(:ids) AND status = 'open';""",
            {"ids": resolved_ids, "user_id": current_user.id}, has_results=False
        )
    if acknowledged_ids:
        execute_query(
            """UPDATE app_field_flag
               SET status = 'acknowledged', resolved_by = :user_id, resolved_at = NOW()
               WHERE id = ANY(:ids) AND status = 'open';""",
            {"ids": acknowledged_ids, "user_id": current_user.id}, has_results=False
        )

    left_open = len(flags) - len(resolved_ids) - len(acknowledged_ids)
    note = ("Alle Vorschläge liegen jetzt unter 'Änderungen Prüfen' zur Freigabe. "
            "Es wurde noch nichts geändert.")
    if acknowledged_ids:
        note += (f" {len(acknowledged_ids)} blockierte Quelle(n) wurden als geprüft "
                 "markiert, ohne die Adresse zu ändern.")
    if skipped_no_value:
        note += (f" {skipped_no_value} Meldung(en) ohne neuen Wert bleiben offen.")
    if left_open - skipped_no_value > 0:
        note += (f" {left_open - skipped_no_value} Meldung(en) konnten nichts vorschlagen "
                 "(die Quelle steht nicht mehr im Angebot) und bleiben offen.")

    return {
        "ok": True,
        "edits_created": edits_created,
        "source_changes": source_changes,
        "deletion_requests": deletion_requests,
        "acknowledged": len(acknowledged_ids),
        "skipped_no_value": skipped_no_value,
        "left_open": left_open,
        "note": note,
    }


# Columns the review page may write. CHECKED_FIELDS is what the model compares
# against a source; the two extra ones are editable in the same table but are
# never verified automatically.
REVIEW_EDIT_FIELDS = set(CHECKED_FIELDS) | {"information_source", "internal_email"}


def _same_value(new, old) -> bool:
    """Whitespace- and type-insensitive comparison against the stored column."""
    left = "" if new is None else str(new).strip()
    right = "" if old is None else str(old).strip()
    return left == right


def _flag_answered(flag, changed: dict, offer) -> bool:
    """Does this edit actually address the finding?

    A field finding is answered when its column is part of the edit. A source
    finding is about a URL rather than a column, and the review page answers it
    by editing that URL out of website or information_source - so it counts as
    answered once the URL is gone from both columns after the edit, and not
    because the reviewer happened to change something else about them.
    """
    if flag["field"] in changed:
        return True
    if flag["field"] != "_source":
        return False
    target = (flag["db_value"] or "").rstrip("/").lower()
    if not target:
        return False
    for column in ("website", "information_source"):
        after = changed.get(column, offer[column])
        if any(url.rstrip("/").lower() == target for url in _extract_urls(after)):
            return False
    return True


@app.post('/data-check/flags/review-edit')
def create_review_edit(body: ReviewEdit, current_user: User = Depends(get_current_user)):
    """The review page's inline edit, together with the findings it answers.

    Same route as every other change: nothing here touches app_offer. One
    partial app_edit is created and still has to be approved under "Änderungen
    Prüfen". Columns left out keep their value on approval, so only what really
    differs is written - an edit carrying the unchanged rest would bury the
    actual change in the approval view.

    Findings the edit really answers are linked to it and closed: a field
    finding whose column is part of the edit, and a source finding whose URL the
    edit removes from website and information_source. A suggestion taken over
    here would otherwise still sit under "Meldungen" and be promoted a second
    time.

    created_by is the reviewing admin, not the bot user: this is a human
    decision, and approve_edit only mails external submitters anyway.
    """
    _require_admin(current_user)

    unknown = sorted(f for f in body.fields if f not in REVIEW_EDIT_FIELDS)
    if unknown:
        raise HTTPException(status_code=400,
                            detail=f"Unbekannte Felder: {', '.join(unknown)}")
    # Every column here is a character varying. A list or an object would reach
    # the driver as an array and fail somewhere deep inside the INSERT, so it is
    # refused with a readable message instead.
    bad_types = sorted(f for f, v in body.fields.items()
                       if v is not None and not isinstance(v, (str, int, float)))
    if bad_types:
        raise HTTPException(status_code=400,
                            detail=f"Unerwarteter Werttyp: {', '.join(bad_types)}")

    offer_rows = execute_query("SELECT * FROM app_offer WHERE id = :id;",
                               {"id": body.offer_id}, has_results=True)
    if not offer_rows:
        raise HTTPException(status_code=404, detail="Angebot nicht gefunden.")
    offer = offer_rows[0]

    changed = {field: value for field, value in body.fields.items()
               if not _same_value(value, offer[field])}
    if not changed:
        raise HTTPException(
            status_code=400,
            detail="Keine Änderung: alle Werte entsprechen dem gespeicherten Stand.")

    # Only findings about a column that really changed. A suggestion that was
    # accepted and then edited back to the stored value proposed nothing in the
    # end, so it stays open instead of being recorded as taken over.
    flags = []
    if body.flag_ids:
        flags = execute_query(
            """SELECT id, field, db_value FROM app_field_flag
               WHERE id = ANY(:ids) AND offer_id = :offer_id AND status = 'open';""",
            {"ids": body.flag_ids, "offer_id": body.offer_id}, has_results=True
        ) or []
        flags = [flag for flag in flags if _flag_answered(flag, changed, offer)]

    columns = ["offer_id", "created", "created_by", "email_confirmed"]
    placeholders = [":offer_id", "NOW()", ":created_by", "TRUE"]
    values = {"offer_id": body.offer_id, "created_by": current_user.id}
    for field, value in changed.items():
        columns.append(field)
        placeholders.append(f":{field}")
        values[field] = value
    # approve_edit copies url_slug straight out of the edit row, so a renamed
    # offer needs the new slug alongside the name.
    if "name" in changed:
        columns.append("url_slug")
        placeholders.append(":url_slug")
        values["url_slug"] = generate_url_slug(changed["name"])

    edit_rows = execute_query(
        f"""INSERT INTO app_edit ({', '.join(columns)})
            VALUES ({', '.join(placeholders)})
            RETURNING id;""",
        values, has_results=True
    )
    edit_id = edit_rows[0]["id"]

    if flags:
        execute_query(
            """UPDATE app_field_flag
               SET status = 'accepted', resolved_by = :user_id, resolved_at = NOW(),
                   edit_id = :edit_id
               WHERE id = ANY(:ids) AND status = 'open';""",
            {"ids": [flag["id"] for flag in flags], "user_id": current_user.id,
             "edit_id": edit_id},
            has_results=False
        )

    return {"ok": True, "edit_id": edit_id, "flags_accepted": len(flags),
            "changed_fields": sorted(changed)}


# offer_id -> (fetched_at, payload). The review page asks for this whenever an
# offer is selected, and every miss fetches every source of the offer
# synchronously: FETCH_TIMEOUT seconds each, plus the fetcher's per-domain
# politeness wait, which is a process-wide lock. Paging back and forth through
# the catalogue would otherwise hit the same third-party pages over and over.
_SOURCE_TEXT_TTL_SECONDS = 15 * 60
_SOURCE_TEXT_CACHE_MAX = 64
_source_text_cache = {}


def _source_text_cached(offer_id: int):
    entry = _source_text_cache.get(offer_id)
    if entry is None:
        return None
    fetched_at, payload = entry
    if time.time() - fetched_at > _SOURCE_TEXT_TTL_SECONDS:
        _source_text_cache.pop(offer_id, None)
        return None
    return payload


def _source_text_store(offer_id: int, payload) -> None:
    _source_text_cache[offer_id] = (time.time(), payload)
    # Plain oldest-first eviction. The whole point is one review session, so a
    # handful of entries is enough and the page text is large.
    while len(_source_text_cache) > _SOURCE_TEXT_CACHE_MAX:
        oldest = min(_source_text_cache, key=lambda key: _source_text_cache[key][0])
        _source_text_cache.pop(oldest, None)


@app.get('/data-check/offer/{offer_id}/source-text')
def get_offer_source_text(offer_id: int, refresh: bool = False,
                          current_user: User = Depends(get_current_user)):
    """Fetch the offer's sources and report which stored values appear on them.

    Free: no model is involved. Pure text matching, so the reviewer gets a
    deterministic answer to "is this value actually on the page?" plus the
    character spans needed to highlight it.

    The result is cached per offer for a quarter of an hour, so paging through
    the catalogue does not re-crawl the same third-party pages; ?refresh=1
    forces a fresh fetch.
    """
    _require_admin(current_user)

    if not refresh:
        cached = _source_text_cached(offer_id)
        if cached is not None:
            return cached

    offer_rows = execute_query("SELECT * FROM app_offer WHERE id = :id;",
                               {"id": offer_id}, has_results=True)
    if not offer_rows:
        raise HTTPException(status_code=404, detail="Angebot nicht gefunden")
    offer = offer_rows[0]

    sources = execute_query(
        """SELECT * FROM app_offer_source
           WHERE offer_id = :id AND url IS NOT NULL
           ORDER BY position, id;""",
        {"id": offer_id}, has_results=True
    ) or []

    from checker.fetcher import fetch as _fetch
    from checker.matcher import match_offer as _match_offer

    fetched, texts = [], []
    for source in sources:
        result = _fetch(source["url"])
        fetched.append({
            "id": source["id"],
            "url": source["url"],
            "final_url": result.final_url,
            "kind": source["kind"],
            "ok": result.ok,
            "http_status": result.http_status,
            "error": result.error,
            "text": result.text,
            "chars": result.chars,
        })
        texts.append(result.text or "")

    fields, spans_per_text = _match_offer(offer, texts, CHECKED_FIELDS)
    for index, entry in enumerate(fetched):
        entry["spans"] = spans_per_text[index] if index < len(spans_per_text) else []

    payload = {
        "offer_id": offer_id,
        "sources": fetched,
        "fields": fields,
        "readable_sources": sum(1 for f in fetched if f["ok"] and f["text"]),
    }
    _source_text_store(offer_id, payload)
    return payload


@app.get('/offer/{offer_id}/source-status')
def get_offer_source_status(offer_id: int, current_user: User = Depends(get_current_user)):
    """Read-only check status per source URL, shown beside the URL in the form.

    Sources themselves are not editable here - they are derived from the offer's
    website and information_source fields.
    """
    _require_admin(current_user)
    rows = execute_query(
        """SELECT url, kind, last_http_status, last_fetch_error, last_final_url,
                  last_fetched_at, content_chars, consecutive_failures
           FROM app_offer_source WHERE offer_id = :id ORDER BY position, id;""",
        {"id": offer_id}, has_results=True
    ) or []
    for row in rows:
        if row["last_fetch_error"]:
            row["state"] = "error"
        elif row["last_final_url"] and not _same_location(row["last_final_url"], row["url"]):
            # Same comparison as the source_moved flag, so a plain http -> https
            # upgrade is not shown as a redirect the checker does not report.
            row["state"] = "redirected"
        elif row["last_fetched_at"]:
            row["state"] = "ok"
        else:
            row["state"] = "unchecked"
    return rows


@app.get('/offer/{offer_id}/categories')
def get_offer_categories(offer_id: int, current_user: User = Depends(get_current_user)):
    """Categories of one offer, each with the public URL the offer sits under.

    Used by the review page so a reviewer can see where the offer is filed and
    open it exactly as a visitor sees it.
    """
    _require_admin(current_user)
    offer_rows = execute_query(
        "SELECT url_slug FROM app_offer WHERE id = :id;", {"id": offer_id}, has_results=True
    )
    if not offer_rows:
        raise HTTPException(status_code=404, detail="Angebot nicht gefunden")
    offer_slug = offer_rows[0]["url_slug"]

    categories = execute_query(
        """SELECT c.id, c.name, c.url_slug
           FROM app_offer_to_category oc
           JOIN app_category c ON c.id = oc.category_id
           WHERE oc.offer_id = :id
           ORDER BY c.name;""",
        {"id": offer_id}, has_results=True
    ) or []

    platform_url = os.environ.get("PLATFORM_URL", "")
    for category in categories:
        try:
            path = get_full_category_url_path(category["id"])
        except Exception:
            path = category["url_slug"]
        category["offer_path"] = f"/angebot/{path}/{offer_slug}"
        category["offer_url"] = f"{platform_url}{category['offer_path']}" if platform_url \
            else category["offer_path"]
    return categories
