import copy
import os
from datetime import datetime, time
from uuid import UUID

from redmail import outlook
from fastapi import status
from fastapi.exceptions import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.orm.session import sessionmaker

POSTGRES_HOST = os.environ['POSTGRES_HOST']
POSTGRES_USER = os.environ['POSTGRES_USER']
POSTGRES_PASSWORD = os.environ['POSTGRES_PASSWORD']
POSTGRES_PORT = os.environ['POSTGRES_PORT']
POSTGRES_DB = os.environ['POSTGRES_DB']
NOTIFICATION_EMAIL_USERNAME = os.environ['NOTIFICATION_EMAIL_USERNAME']
NOTIFICATION_EMAIL_PASSWORD = os.environ['NOTIFICATION_EMAIL_PASSWORD']

engine = create_engine(
    'postgresql+psycopg2://{}:{}@{}:{}/{}'.format(POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB),
    pool_size=20, max_overflow=40)
session_maker = sessionmaker(bind=engine)


def send_email(subject: str, user_email: str, html_template: str, body_params: dict) -> bool:
    """Sends an email to the users with the relevant information and returns a boolean indicating success"""
    # Send the actual notification
    outlook.username = NOTIFICATION_EMAIL_USERNAME
    outlook.password = NOTIFICATION_EMAIL_PASSWORD
    outlook.set_template_paths(html=os.getcwd())

    try:
        outlook.send(
            receivers=[user_email],
            subject=subject,
            sender="GESA-Team <info@gesa-havelland.de>",
            html_template=html_template,
            body_params=body_params,
        )
        print("Notification email sent successfully to {}".format(user_email))
        return True
    except Exception as e:
        print("Failed to send email to {}".format(user_email))
        print(e)
        return False


def execute_query(query, values: dict = None, has_results=True, single_result=False):
    with engine.connect() as conn:
        if values is not None:
            results = conn.execute(text(query), values)
        else:
            results = conn.execute(text(query))
        conn.commit()

        if has_results:
            if single_result:
                return results.first()
            cursor = results.cursor
            columns = [x.name for x in cursor.description]
            r = []
            for row in cursor.fetchall():
                r.append(dict(zip(columns, row)))
            return r


def verify_types(row_dict: dict):
    for key, value in row_dict.items():
        parsed_value = None
        if isinstance(value, datetime):
            value: datetime
            parsed_value = value.strftime("%d.%m.%Y %H:%M:%S")
        if isinstance(value, time):
            value: time
            parsed_value = value.strftime("%H:%M:%S")
        if parsed_value is not None:
            row_dict[key] = parsed_value
    return row_dict


def parse_sql_alc_with_single_object(query_result, serialize_uuids=False):
    query_result_copy = copy.deepcopy(query_result)
    if query_result_copy is None:
        print("Encountered None from SQL Alch Result")
    elif type(query_result_copy) == list:
        if len(query_result_copy) > 0:
            result_list = []
            for row in query_result_copy:
                row_dict = row.__dict__
                if serialize_uuids:
                    for key, value in row_dict.items():
                        if type(value) == UUID:
                            row_dict[key] = str(value)
                if "_sa_instance_state" in row_dict:
                    del row_dict["_sa_instance_state"]
                row_dict = verify_types(row_dict)
                result_list.append(row_dict)
            return result_list
        else:
            return None
    else:
        row_dict = query_result.__dict__
        if serialize_uuids:
            for key, value in row_dict.items():
                if type(value) == UUID:
                    row_dict[key] = str(value)
        if "_sa_instance_state" in row_dict.keys():
            del row_dict["_sa_instance_state"]
        row_dict = verify_types(row_dict)
        return query_result.__dict__


def parse_sql_alc_with_col_names(query_result, col_names):
    query_result_copy = copy.deepcopy(query_result)
    if query_result_copy is None:
        print("Encountered None from SQL Alch Result")
    elif type(query_result_copy) == list:
        if len(query_result_copy) > 0:
            result_list = []
            for row in query_result_copy:
                res_dict = {}
                for i, value in enumerate(row):
                    res_dict[col_names[i]] = value
                result_list.append(res_dict)
            return result_list
        else:
            return None
    else:
        res_dict = {}
        for i, value in enumerate(query_result_copy):
            res_dict[col_names[i]] = value
        return res_dict


def parse_sql_alc_with_object_names(query_result, object_names):
    query_result_copy = copy.deepcopy(query_result)
    if query_result_copy is None:
        print("Encountered None from SQL Alch Result")
    elif type(query_result_copy) == list:
        if len(query_result_copy) > 0:
            result_list = []
            for row in query_result_copy:
                res_dict = {}
                for i, db_object in enumerate(row):
                    db_object_dict = db_object.__dict__
                    if "_sa_instance_state" in db_object_dict:
                        del db_object_dict["_sa_instance_state"]
                    res_dict[object_names[i]] = db_object_dict
                result_list.append(res_dict)
            return result_list
    return None


def get_sqlalch_session():
    return session_maker()


def get_permission_level_of_user(user_id):
    query = """ SELECT permission_level FROM app_user
                INNER JOIN app_user_role on app_user.user_role_id = app_user_role.id
                WHERE app_user.id = :id """
    result = execute_query(query, {"id": user_id})
    if len(result) == 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return int(result[0]['permission_level'])

