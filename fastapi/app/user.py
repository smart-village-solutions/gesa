import os
from typing import Optional, List

import bcrypt
import jwt
from fastapi import APIRouter, HTTPException
from fastapi.params import Depends
from datetime import datetime, timedelta, timezone

from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel
from starlette import status

from dependencies import execute_query, get_sqlalch_session
from models import User

# Signs every login token: whoever knows it can mint an admin token. Generate
# one per installation, e.g. `python -c "import secrets; print(secrets.token_hex(32))"`.
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "")
if len(SECRET_KEY) < 32 or "change-me" in SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY must be set to a random value of at least 32 characters "
        "(see .env.example)"
    )
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "4320"))  # 3 days

# auto_error=False: public endpoints also take the current user (to decide what
# to show), so a missing token must yield None rather than a 401. Every admin
# endpoint checks for None itself.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/user/token", auto_error=False)

userRouter = APIRouter(prefix="/user",
                       tags=["Authentication"],
                       responses={404: {"description": "Authentication Failed"}}, )


class Token(BaseModel):
    access_token: str
    token_type: str


class User(BaseModel):
    id: int
    email: Optional[str] = None
    full_name: Optional[str] = None
    permission_level: Optional[int] = None
    disabled: Optional[bool] = None


class UserInDB(User):
    password: Optional[str] = None


class NewUser(BaseModel):
    email: str
    name: str
    password: str
    permissionLevel: int
    permissions: Optional[List[str]] = None


class EditUser(BaseModel):
    id: int
    email: str
    name: str
    permissionLevel: int
    disabled: bool
    permissions: List[str]
    password: Optional[str] = None


def _password_bytes(password: str) -> bytes:
    # bcrypt only looks at the first 72 bytes. passlib, which created the
    # existing hashes, truncated silently; bcrypt>=5 raises instead, so truncate
    # here to keep long passwords working.
    return password.encode("utf-8")[:72]


def verify_password(plain_password, hashed_password):
    # A row whose password column does not hold a bcrypt hash - anything
    # imported by hand - makes bcrypt raise "Invalid salt". That would turn a
    # login attempt into a 500, which also tells the caller that the account
    # exists. It is simply a password nobody can match.
    if not plain_password or not hashed_password:
        return False
    try:
        return bcrypt.checkpw(_password_bytes(plain_password), hashed_password.encode("utf-8"))
    except ValueError:
        return False


def get_password_hash(password):
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("utf-8")


def getUserRights(user_id: int) -> List[int]:
    get_categories = """ SELECT DISTINCT(app_user_rights.category_id)
                             FROM app_user_rights
                             WHERE app_user_rights.user_id = :user_id """
    categories = execute_query(get_categories, {"user_id": user_id}, has_results=True)
    category_ids = []
    for category_id in categories:
        category_ids.append(category_id["category_id"])
    return category_ids


def get_user(email: str):
    query = """ SELECT app_user.*
                FROM app_user
                WHERE email=:email; """
    results = execute_query(query, {"email": email}, has_results=True)
    if results is None or len(results) == 0:
        return False
    else:
        return UserInDB(**results[0])


def authenticate_user(email: str, password: str):
    user = get_user(email)
    if user is False:
        return False
    if not verify_password(password, user.password):
        return False
    return user


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
        to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)):
    if not token:
        return None
    try:
        # Rejects expired tokens itself (ExpiredSignatureError).
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.InvalidTokenError:
        return None
    email: str = payload.get("sub")
    if email is None:
        return None
    user = get_user(email)
    if user is False or user.disabled:
        return None
    return user


@userRouter.post("/token", response_model=Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    user = authenticate_user(form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if user.disabled:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your Account is disabled",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # if it's an edge device don't expire the token since we currently have no way of refreshing it
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@userRouter.get("/me", response_model=User)
async def me(current_user: User = Depends(get_current_user)):
    if current_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


@userRouter.post("/new/")
def add_new_user(new_user: NewUser, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        insert_query = """ INSERT INTO app_user(email, full_name, password, permission_level, disabled)
                           VALUES (:email, :name, :password, :permissionLevel, :disabled)
                           RETURNING id;"""
        result = execute_query(insert_query, {"email": new_user.email,
                                              "name": new_user.name,
                                              "password": get_password_hash(new_user.password),
                                              "permissionLevel": new_user.permissionLevel,
                                              "disabled": False}, has_results=True)
        user_id = result[0]["id"]

        if new_user.permissions is not None:
            for category_id in new_user.permissions:
                insert_query = """ 
                    INSERT INTO app_user_rights(user_id, category_id)
                    VALUES (:user_id, :category_id);
                """
                execute_query(insert_query, {"user_id": user_id, "category_id": int(category_id)}, has_results=False)

        return True


@userRouter.post("/edit/")
def edit_user(user_info: EditUser, current_user: User = Depends(get_current_user)):
    if current_user is None or current_user.permission_level < 1:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
    else:
        insert_query = """ UPDATE app_user
                           SET email=:email, full_name=:name, permission_level=:permissionLevel, disabled=:disabled
                           WHERE id = :user_id; """
        result = execute_query(insert_query,
                               {"email": user_info.email,
                                "name": user_info.name,
                                "permissionLevel": user_info.permissionLevel,
                                "disabled": user_info.disabled,
                                "user_id": user_info.id},
                               has_results=False)

        if user_info.password is not None:
            insert_query = """ UPDATE app_user
                               SET password=:password
                               WHERE id = :user_id; """
            result = execute_query(insert_query,
                                   {"password": get_password_hash(user_info.password),
                                    "user_id": user_info.id},
                                   has_results=False)

        user_rights = getUserRights(user_info.id)
        if set(user_rights) != set(user_info.permissions):
            print("Permissions Changed")
            delete_query = """ DELETE FROM public.app_user_rights
                               WHERE user_id = :user_id; """
            execute_query(delete_query, {"user_id": user_info.id}, has_results=False)

            for category_id in user_info.permissions:
                print(category_id)
                insert_query = """ 
                    INSERT INTO app_user_rights(user_id, category_id)
                    VALUES (:user_id, :category_id);
                """
                execute_query(insert_query,
                              {"user_id": user_info.id, "category_id": int(category_id)},
                              has_results=False)
        return True


@userRouter.get('/')
def get_users(current_user: User = Depends(get_current_user)):
    if current_user is not None and current_user.permission_level > 0:
        select_query = """ SELECT id, email, full_name, permission_level, disabled FROM app_user """
        return execute_query(select_query, has_results=True)
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )


@userRouter.get('/info')
def get_users(user_id, current_user: User = Depends(get_current_user)):
    if current_user is not None and current_user.permission_level > 0:
        select_query = """ SELECT id, email, full_name, permission_level, disabled
                           FROM app_user WHERE id = :user_id """
        user_data = execute_query(select_query, {"user_id": user_id}, has_results=True)
        if not user_data:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        user_data[0]["permissions"] = getUserRights(user_id)

        return user_data[0]
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Insufficient Permissions",
            headers={"WWW-Authenticate": "Bearer"},
        )
