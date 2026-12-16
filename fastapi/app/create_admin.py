"""Create an admin account, or reset the password of an existing one.

Run inside the backend container:

    docker compose exec fastapi python create_admin.py admin@example.org "Vorname Nachname"

The password is asked for interactively, so it never ends up in the shell history.
"""
import getpass
import sys

from dependencies import execute_query
from user import get_password_hash

MIN_PASSWORD_LENGTH = 12


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 1
    email, full_name = sys.argv[1].strip(), sys.argv[2].strip()

    password = getpass.getpass("Passwort: ")
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"Das Passwort muss mindestens {MIN_PASSWORD_LENGTH} Zeichen lang sein.")
        return 1
    if password != getpass.getpass("Passwort wiederholen: "):
        print("Die Passwörter stimmen nicht überein.")
        return 1

    existing = execute_query("SELECT id FROM app_user WHERE email = :email", {"email": email})
    password_hash = get_password_hash(password)
    if existing:
        execute_query(
            """UPDATE app_user SET full_name = :name, password = :password,
                                  permission_level = 1, disabled = FALSE
               WHERE email = :email""",
            {"email": email, "name": full_name, "password": password_hash},
            has_results=False,
        )
        print(f"Bestehendes Konto {email} aktualisiert (Admin, aktiv).")
    else:
        execute_query(
            """INSERT INTO app_user (email, full_name, password, permission_level, disabled)
               VALUES (:email, :name, :password, 1, FALSE)""",
            {"email": email, "name": full_name, "password": password_hash},
            has_results=False,
        )
        print(f"Admin-Konto {email} angelegt.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
