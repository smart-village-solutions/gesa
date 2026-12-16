// Wording of the data check's findings. Shared by the "Meldungen" page and the
// inline suggestions on "Angebote Überprüfen" so the same finding never reads
// differently depending on where a reviewer runs into it.

export const SOURCE_KIND_LABELS = {
    website: "Webseite",
    source: "Informationsquelle",
    pdf: "PDF",
    other: "sonstige Quelle",
};

export const VERDICT_META = {
    contradicted: { label: "Widerspruch zur Quelle", color: "warning" },
    source_dead: { label: "Quelle nicht erreichbar", color: "error" },
    source_blocked: { label: "Quelle blockiert automatischen Abruf", color: "default" },
    source_moved: { label: "Quelle umgeleitet", color: "info" },
    offer_gone: { label: "Angebot existiert möglicherweise nicht mehr", color: "error" },
};

export const ACCEPT_EFFECT = {
    contradicted: "Erzeugt einen Änderungsvorschlag unter „Änderungen Prüfen“.",
    source_dead: "Schlägt vor, diese Adresse aus dem Angebot zu entfernen.",
    source_blocked: "Markiert die Meldung als geprüft. Die Adresse bleibt unverändert, "
        + "weil die Sperre nichts über das Angebot aussagt.",
    source_moved: "Schlägt vor, die Adresse im Angebot durch die neue zu ersetzen.",
    offer_gone: "Legt einen Löschantrag unter „Änderungen Prüfen“ an.",
};

/** Human-readable name for a finding, including the non-column pseudo fields. */
export function fieldLabel(flag, labels = {}) {
    if (flag.field === "_source") {
        const kind = SOURCE_KIND_LABELS[flag.source_kind];
        return kind ? `Quelle (${kind})` : "Quelle";
    }
    if (flag.field === "_offer") return "Angebot";
    return labels[flag.field] || flag.field;
}

export function verdictMeta(flag) {
    return VERDICT_META[flag.verdict] || { label: flag.verdict, color: "default" };
}
