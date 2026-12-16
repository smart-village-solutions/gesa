"""Fill an empty database with the Havelland category tree and two sample offers.

Run inside the backend container (it uses the container's database settings):

    docker compose exec fastapi python seed_data.py

For a fresh development or test installation only. Production data comes from a
backup (see README). On a database that already holds categories or offers the
script stops; `--reset` deletes all offers, categories and pending changes first.
Admin accounts are not touched, create them with create_admin.py.
"""
import sys

from dependencies import execute_query
from main import generate_url_slug

preset_cat_tree = [
    {
        "name": "Gesundheit",
        "description": "",
        "children": [
            {"name": "Ärzte", "description": "", "children": []},
            {"name": "Therapeuten / Hilfs-u. Heilberufe", "description": "", "children": [
                {"name": "Atem-, Sprech- u. Stimmlehrer/in", "description": "", "children": []},
                {"name": "Diätassistent/in", "description": "", "children": []},
                {"name": "Ergotherapeut/in", "description": "", "children": []},
                {"name": "Frühförderstellen", "description": "", "children": []},
                {"name": "Hebammen", "description": "", "children": []},
                {"name": "Familien-Hebammen", "description": "", "children": []},
                {"name": "Heilpraktiker/in", "description": "", "children": []},
                {"name": "Logopäde/Logopädin", "description": "", "children": []},
                {"name": "Masseur/in u. med. Bademeister", "description": "", "children": []},
                {"name": "Orthoptist/in", "description": "", "children": []},
                {"name": "Physiotherapeut/in", "description": "", "children": []},
                {"name": "Podologe/Podologin", "description": "", "children": []},
                {"name": "Chiropraktiker/in", "description": "", "children": []},
                {"name": "Osteopath/in", "description": "", "children": []},
                {"name": "Phytotherapie", "description": "", "children": []},
                {"name": "Traditionelle Chinesische Medizin", "description": "", "children": []},
                {"name": "Ayurveda", "description": "", "children": []},
                {"name": "Homöopathie", "description": "", "children": []},
                {"name": "Kneipp-Therapie", "description": "", "children": []},
                {"name": "Meditation", "description": "", "children": []},
                {"name": "Schüssler-Salze", "description": "", "children": []},
                {"name": "Yoga", "description": "", "children": []},
                {"name": "Sozialmedizinische-Nachsorge", "description": "", "children": []},
                {"name": "Kinesio Taping", "description": "", "children": []},
            ]},
            {"name": "Ambulante Dienste", "description": "", "children": [
                {"name": "Ambulante Pflegedienste", "description": "", "children": []},
                {"name": "Tages-/Nachtpflegeeinrichtungen", "description": "", "children": []},
                {"name": "Ambulanter Hospizdienst", "description": "", "children": []},
                {"name": "SAPV", "description": "", "children": []},
                {"name": "Alltagsunterstützung", "unique": True, "description": "", "children": [
                    {"name": "Fahrdienste / Taxiunternehmen", "description": "", "children": []},
                    {"name": "Haushaltshilfen", "description": "", "children": []},
                    {"name": "Abrechnungsfähige Unterstützungs- & Entlastungsangebote", "description": "", "children": []},
                    {"name": "Hausnotruf", "description": "", "children": []},
                    {"name": "Umzugsunterstüzung", "description": "", "children": []},
                    {"name": "Essen auf Rädern", "description": "", "children": []},
                    {"name": "Familienpflege", "description": "", "children": []},
                    {"name": "Sozialmedizinische Nachsorge", "description": "", "children": []},
                    {"name": "Einkaufsservice", "description": "", "children": []},
                ]},
            ]},
            {"name": "Kliniken", "description": "", "children": [
                {"name": "Tageskliniken", "description": "", "children": []},
            ]},
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Beratung für Menschen mit körperlicher Behinderung", "description": "", "children": []},
                {"name": "Demenzberatung", "description": "", "children": []},
                {"name": "Doulas", "description": "", "children": []},
                {"name": "Erziehungs- u. Familienberatungsstellen", "description": "", "children": []},
                {"name": "Pflegesützpunkte", "description": "", "children": []},
                {"name": "Psychosoziale Beratung", "description": "", "children": []},
                {"name": "Schwangeren- u. Schwangeren-Konfliktberatung", "description": "", "children": []},
                {"name": "Suchtberatung", "description": "", "children": []},
                {"name": "Interdisziplinäre Frühförderung", "description": "", "children": []},
                {"name": "Schrei-Ambulanz", "description": "", "children": []},
                {"name": "Mutter-Vater-Kind-Kurberatung", "description": "", "children": []},
                {"name": "Ungewollte Schwangerschaft", "description": "", "children": []},
                {"name": "Stillberatung", "description": "", "children": []},
                {"name": "Pflegestützpunkte", "description": "", "children": []},
                {"name": "Sozialamt", "description": "", "children": []},
                {"name": "Kranken- u. Pflegekassen", "description": "", "children": []},
                {"name": "Pflege in Not Beratungstelefon", "description": "", "children": []},
                {"name": "Aufsicht für unterstützende Wohnformen (AuW)", "description": "", "children": []},
                {"name": "Hausnotruf", "description": "", "children": []},
            ]},
            {"name": "Volkshochschulen", "description": "", "children": []},
            {"name": "Apotheken", "description": "", "children": []},
            {"name": "Gesundheits-Sport", "description": "", "children": [
                {"name": "Herzsportgruppe", "description": "", "children": []},
                {"name": "Rückenschule", "description": "", "children": []},
                {"name": "Reha-Sport", "description": "", "children": []},
            ]},
            {"name": "Präventionsangebote", "description": "", "children": [
                {"name": "Havelländisches Netzwerk Gesunde Kinder", "description": "", "children": []},
                {"name": "Sexualprävention", "description": "", "children": []},
                {"name": "Suchtprävention", "description": "", "children": []},
                {"name": "Volkshochschule", "description": "", "children": []},
                {"name": "Trageberatung", "description": "", "children": []},
                {"name": "Schlafcoaching", "description": "", "children": []},
            ]},
            {"name": "Selbsthilfegruppen", "unique": True, "description": "", "children": [
                {"name": "Alkohol, Drogen, etc.", "description": "", "children": []},
                {"name": "Ehe, Familie, Kind, etc.", "description": "", "children": []},
                {"name": "Krankheiten", "description": "", "children": []},
                {"name": "Menschen mit Behinderung", "description": "", "children": []},
                {"name": "Weitere besondere Lebenslagen", "description": "", "children": []},
            ]},
            {"name": "Heil- u. Hilfsmittel", "description": "", "children": [
                {"name": "Hörgeräteakustiker", "description": "", "children": []},
                {"name": "Orthopädische Schuhmacher", "description": "", "children": []},
            ]},
            {"name": "Pflege- u. Betreuung", "description": "", "children": [
                {"name": "Pflegeheime", "description": "", "children": []},
                {"name": "Ambulante Versorgung", "description": "", "children": []},
                {"name": "Pflegestützpunkte", "description": "", "children": []},
                {"name": "SAPV", "description": "", "children": []},
                {"name": "Hospiz", "description": "", "children": []},
                {"name": "Gemeindeschwestern / NEPAS", "description": "", "children": []},
            ]}
        ]
    },
    {
        "name": "Soziales",
        "description": "",
        "children": [
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Sozialamt", "description": "", "children": []},
                {"name": "Verbraucherzentralen", "description": "", "children": []},
                {"name": "Schuldnerberatung", "description": "", "children": []},
                {"name": "Seniorenräte", "description": "", "children": []},
                {"name": "Bürgerservice-Büros", "description": "", "children": []},
                {"name": "Rentenberatung", "description": "", "children": []},
                {"name": "Anlaufstelle Ehrenamt", "description": "", "children": []},
                {"name": "Kommunale Ansprechpartner", "description": "", "children": []},
                {"name": "Erziehungs- u. Familienberatungsstellen", "description": "", "children": []},
                {"name": "Frauenhäuser", "description": "", "children": []},
                {"name": "Psychosoziale Beratung", "description": "", "children": []},
                {"name": "Schwangeren- u. Schwangeren-Konflikt-Beratung", "description": "", "children": []},
                {"name": "Netzwerk Frühe Hilfen / Kinderschutz", "description": "", "children": []},
                {"name": "Havelländisches Netzwerk Gesdunde Kinder", "description": "", "children": []},
                {"name": "Neugeborenen - Hausbesuchs-Dienst", "description": "", "children": []},
                {"name": "Regenbogenfamilien", "description": "", "children": []},
                {"name": "Verband Alleinerziehender", "description": "", "children": []},
                {"name": "Paarberatung", "description": "", "children": []},
                {"name": "Stillberatung", "description": "", "children": []},
                {"name": "Frühe Hilfen", "description": "", "children": []},
                {"name": "Pflegestützpunkte", "description": "", "children": []},
                {"name": "Lern-Therapie", "description": "", "children": []},
            ]},
            {"name": "Unterstützungsangebote, Soforthilfen", "description": "", "children": [
                {"name": "Beratungs- und Krisenzentrum für Frauen", "description": "", "children": []},
                {"name": "Tafeln & Suppenküchen", "description": "", "children": []},
                {"name": "Kleiderkammern & Möbelbörsen", "description": "", "children": []},
                {"name": "Obdachlosenhilfe", "description": "", "children": []},
                {"name": "Telefonseelsorge", "description": "", "children": []},
                {"name": "Trauer", "description": "", "children": []},
                {"name": "Hilfen für Familien in Not", "description": "", "children": []},
                {"name": "Schuldnerberatung", "description": "", "children": []},
                {"name": "Familienentlastender Dienst", "description": "", "children": []},
                {"name": "Mutter-Vater-Kind-Kurberatung", "description": "", "children": []},
            ]},
            {"name": "Begegnungsmöglichkeiten, Bildungs- u. Freizeitangebote", "description": "", "children": [
                {"name": "Begegnungsstätten", "description": "", "children": []},
                {"name": "Mehrgenerationenhäuser", "description": "", "children": []},
                {"name": "Eltern-Kind-Gruppen", "description": "", "children": []},
                {"name": "Bibilotheken / Mediatheken", "description": "", "children": []},
                {"name": "VHS", "description": "", "children": []},
                {"name": "Eltern-Schule", "description": "", "children": []},
                {"name": "Musikschulen", "description": "", "children": []},
            ]},
        ]
    },
    {
        "name": "Pflege",
        "description": "",
        "children": [
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Pflegestützpunkte", "description": "", "children": []},
                {"name": "Sozialamt", "description": "", "children": []},
                {"name": "Kranken- u. Pflegekassen", "description": "", "children": []},
                {"name": "Pflege in Not Beratungstelefon", "description": "", "children": []},
                {"name": "Aufsicht für unterstützende Wohnformen (AuW)", "description": "", "children": []},
            ]},
            {"name": "Soforthilfen", "description": "", "children": [
                {"name": "Pflege in Not Beratungstelefon", "description": "", "children": []},
                {"name": "Beratungstelefon Silbernetz", "description": "", "children": []},
            ]},
            {"name": "Wohnen, Betreuung und Pflege", "description": "", "children": [
                {"name": "Wohnformen", "description": "", "children": [
                    {"name": "Betreutes Wohnen / Servicewohnen", "description": "", "children": []},
                    {"name": "Wohngemeinschaften", "description": "", "children": []},
                    {"name": "Pflegeeinrichtungen", "description": "", "children": []},
                    {"name": "Kurzzeit- / Verhinderungspflege", "description": "", "children": []},
                ]},
                {"name": "Pflege zu Hause", "description": "", "children": [
                    {"name": "Ambulante Pflegedienste", "description": "", "children": []},
                    {"name": "Tages- / Nachtpflegeeinrichtungen", "description": "", "children": []},
                    {"name": "Ambulanter Hospizdienst", "description": "", "children": []},
                    {"name": "SAPV", "description": "", "children": []},
                ]},
            ]},
            {"name": "Alltagsunterstützung", "unique": True, "description": "", "children": [
                {"name": "Abrechnungsfähige Unterstützungs- & Entlastungsangebote", "description": "", "children": []},
                {"name": "Haushaltshilfen", "description": "", "children": []},
                {"name": "Hausnotruf", "description": "", "children": []},
                {"name": "Fahrdienste / Taxiunternehmen", "description": "", "children": []},
                {"name": "Umzugsunterstützung", "description": "", "children": []},
                {"name": "Essen auf Rädern", "description": "", "children": []},
                {"name": "Familienpflege", "description": "", "children": []},
                {"name": "Sozialmedizinische Nachsorge", "description": "", "children": []},
                {"name": "Einkaufsservice", "description": "", "children": []},
            ]},
        ]
    },
    {
        "name": "Gesundheitsförderung",
        "description": "",
        "children": [
            {"name": "Sport und Bewegung", "description": "", "children": [
                {"name": "Lauf- u. Wandergruppen", "description": "", "children": []},
                {"name": "Vereinssport", "description": "", "children": []},
                {"name": "Fitnesstudios", "description": "", "children": []},
                {"name": "Schwimm- u. Freibäder", "description": "", "children": []},
                {"name": "Bewegungsplätze", "description": "", "children": []},
                {"name": "Spielplätze", "description": "", "children": []},
                {"name": "Sonstige Bewegungsangebote", "description": "", "children": []},
                {"name": "Reha- u. Gesundheitssport", "description": "", "children": []},
                {"name": "Mutter-Vater-Kind-Sport", "description": "", "children": []},
                {"name": "Personal-Trainer", "description": "", "children": []},
            ]},
            {"name": "Ernährung", "description": "", "children": [
                {"name": "Beratung", "description": "", "children": []},
                {"name": "Kurse u. Trainings", "description": "", "unique": True, "children": []},
                {"name": "Projekte", "description": "", "unique": True, "children": []},
            ]},
            {"name": "Psychosoziale Gesundheit", "description": "", "children": [
                {"name": "Kurse u. Trainings", "description": "", "unique": True, "children": []},
                {"name": "Psychosoziale Betreuung", "description": "", "children": []},
                {"name": "Projekte", "description": "", "unique": True, "children": []},
            ]},
            {"name": "Stress- u- Ressourcenmanagement", "description": "", "children": [
                {"name": "Kurse u. Trainings", "description": "", "unique": True, "children": []},
            ]},
            {"name": "Sucht", "description": "", "children": [
                {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": []},
                {"name": "Selbsthilfegruppen", "unique": True, "description": "", "children": []},
                {"name": "Projekte", "description": "", "unique": True, "children": []},
            ]},
            {"name": "Hitzeschutz", "description": "", "children": [
                {"name": "Kühle Orte", "description": "", "children": []},
                {"name": "Tipps", "description": "", "children": []},
            ]},
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Belehrungen für Lebensmittel-Personal", "description": "", "children": []},
                {"name": "Aids-Beratung", "description": "", "children": []},
                {"name": "Schwangerschaft, Familie, Sexualität", "description": "", "children": []},
                {"name": "Behinderten- u. Krebsberatung", "description": "", "children": []},
                {"name": "Impfungen", "description": "", "children": []},
                {"name": "Psychische Erkrankungen", "description": "", "children": []},
                {"name": "Suchtberatung", "description": "", "children": []},
                {"name": "Beratung zur Hygiene", "description": "", "children": []},
                {"name": "Tuberkolose-Beratung", "description": "", "children": []},
                {"name": "Beratung für Prostituierte", "description": "", "children": []},
            ]},
        ]
    },
    {
        "name": "Behinderung, Eingliederung",
        "description": "",
        "children": [
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Interdiziplinäre Frühförderung", "description": "", "children": []},
                {"name": "Integrationsberatung", "description": "", "children": []},
            ]},
            {"name": "Selbsthilfe-Gruppen", "description": "", "children": []},
            {"name": "Beiräte und Verbände", "description": "", "children": []},
            {"name": "Beauftragten für die Belange von Menschen mit Behinderungen", "description": "", "children": []},
        ]
    },
    {
        "name": "Migration",
        "description": "",
        "children": [
            {"name": "Kontakt- & Beratungsstellen", "unique": True, "description": "", "children": [
                {"name": "Interkulturelles Familiencafé", "description": "", "children": []},
                {"name": "Eltern-Kind-Gruppen", "description": "", "children": []},
                {"name": "Sonderpädagogische Förder- u. Beratungsstellen", "description": "", "children": []},
                {"name": "Sprachmittler", "description": "", "children": []},
                {"name": "Onlineberatung Migration", "description": "", "children": []},
            ]},
            {"name": "Migrantenselbstorganisationen", "description": "", "children": []},
            {"name": "Willkommens-Initiativen", "description": "", "children": []},
            {"name": "Migrationsbeauftragte", "description": "", "children": []},
        ]
    }
]


# Two clearly fictional offers, so the public pages and the admin area have
# something to show. Every address, number and e-mail is made up.
SAMPLE_OFFERS = [
    {
        "category": "Psychosoziale Beratung",
        "name": "Beispiel-Beratungsstelle Musterstadt",
        "subtitle": "Beispieleintrag, kein echtes Angebot",
        "description": "Dieser Eintrag zeigt, wie ein Angebot aussieht. Bitte löschen, "
                       "sobald echte Angebote eingetragen sind.",
        "street": "Musterstraße 1",
        "zip_code": "14712",
        "city": "Rathenow",
        "contact_person": "Erika Mustermann",
        "email": "beratung@example.org",
        "telephone": "03385 000000",
        "website": "https://www.example.org",
        "opening_hours": "Mo-Fr 9-12 Uhr",
        "cost": "kostenfrei",
        "provider": "Beispielträger e.V.",
        "latitude": "52.6036",
        "longitude": "12.3372",
    },
    {
        "category": "Selbsthilfegruppen",
        "name": "Beispiel-Selbsthilfegruppe",
        "subtitle": "Beispieleintrag, kein echtes Angebot",
        "description": "Ein zweiter Beispieleintrag in einer anderen Kategorie.",
        "street": "Beispielweg 2",
        "zip_code": "14641",
        "city": "Nauen",
        "contact_person": "Max Mustermann",
        "email": "selbsthilfe@example.org",
        "telephone": "03321 000000",
        "website": "https://www.example.org",
        "opening_hours": "jeden 1. Montag im Monat, 18 Uhr",
        "cost": "kostenfrei",
        "provider": "Beispielverein e.V.",
        "latitude": "52.6067",
        "longitude": "12.8787",
    },
]


def count_rows(table):
    return execute_query(f"SELECT count(*) AS n FROM {table}")[0]["n"]


def reset():
    # app_user is kept: it holds the admins from create_admin.py and the
    # data-check bot user created by migration a7b1c2d3e4f5.
    execute_query("""
        TRUNCATE TABLE app_offer, app_offer_to_category, app_category,
                       app_category_link, app_edit, app_user_rights CASCADE;
    """, has_results=False)


def insert_categories(tree, parent_id=None, by_name=None):
    """Insert the tree. A name that appears twice is one category with two
    parents, unless the entry is marked "unique"."""
    by_name = {} if by_name is None else by_name
    for cat in tree:
        if not cat.get("unique") and cat["name"] in by_name:
            cat_id = by_name[cat["name"]]
        else:
            cat_id = execute_query(
                """INSERT INTO app_category (name, description, url_slug)
                   VALUES (:name, :description, :url_slug) RETURNING id""",
                {"name": cat["name"], "description": cat.get("description", ""),
                 "url_slug": generate_url_slug(cat["name"])},
            )[0]["id"]
            by_name[cat["name"]] = cat_id
        if parent_id is not None:
            execute_query(
                """INSERT INTO app_category_link (parent_category, child_category)
                   VALUES (:parent, :child)""",
                {"parent": parent_id, "child": cat_id}, has_results=False)
        insert_categories(cat.get("children", []), cat_id, by_name)
    return by_name


def insert_sample_offers(categories):
    for sample in SAMPLE_OFFERS:
        offer = dict(sample)
        category_id = categories[offer.pop("category")]
        offer["url_slug"] = generate_url_slug(offer["name"])
        columns = ", ".join(offer)
        params = ", ".join(":" + key for key in offer)
        offer_id = execute_query(
            f"INSERT INTO app_offer ({columns}, last_edit) VALUES ({params}, NOW()) RETURNING id",
            offer)[0]["id"]
        execute_query(
            "INSERT INTO app_offer_to_category (offer_id, category_id) VALUES (:o, :c)",
            {"o": offer_id, "c": category_id}, has_results=False)


def main():
    existing = count_rows("app_category") + count_rows("app_offer")
    if existing and "--reset" not in sys.argv:
        print("Die Datenbank enthält bereits Kategorien oder Angebote, es wurde nichts geändert.\n"
              "Mit --reset werden ALLE Angebote, Kategorien und offenen Änderungen gelöscht "
              "und neu angelegt. Niemals auf dem Produktivsystem verwenden.")
        return 1
    if existing:
        reset()
    categories = insert_categories(preset_cat_tree)
    insert_sample_offers(categories)
    print(f"{count_rows('app_category')} Kategorien und {count_rows('app_offer')} Beispielangebote angelegt.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
