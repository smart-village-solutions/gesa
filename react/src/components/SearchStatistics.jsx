import {Button, ButtonGroup, Tooltip} from "@mui/material";
import {useEffect, useState} from "react";
import Api from "../Api.js";
import {ResponsivePie} from "@nivo/pie";
import HelpOutline from "@mui/icons-material/HelpOutline.js";
import { ResponsiveBar } from '@nivo/bar';

export default function SearchStatistics() {
    const [allOffers, setAllOffers] = useState([])
    const [timeframe, setTimeframe] = useState(30)
    const [totalSearches, setTotalSearches] = useState(0)
    const [topCities, setTopCities] = useState([])
    const [topPerimeters, setTopPerimeters] = useState([])
    const [topLifePhases, setTopLifePhases] = useState([])
    const [topSearchTerms, setTopSearchTerms] = useState([])
    const [topCombinedSearched, setTopCombinedSearched] = useState([])
    const [failedSearchTerms, setFailedSearchTerms] = useState([])
    const [failedCombinedSearches, setFailedCombinedSearches] = useState([])

    useEffect(() => {
        Api.getSearchStatistics(timeframe).then((response) => {
            setTotalSearches(response.total_searches)
            setTopCities(response.cities)
            setTopPerimeters(response.perimeters)
            setTopLifePhases(response.life_phases)
            setTopSearchTerms(response.search_terms)
            setTopCombinedSearched(response.top_combined_searches)
            setFailedSearchTerms(response.failed_search_terms)
            setFailedCombinedSearches(response.failed_combined_searches)
        })
        Api.getOffers(false).then((response) => {
            setAllOffers(response)
        })
    }, [timeframe]);

    function binOffersByMonth(allOffers, column) {
        const monthMap = {};

        allOffers.forEach((offer) => {
            if (!offer[column]) return;

            const d = new Date(offer[column]);
            // Convert to a simple "YYYY-MM" string (zero-padded month).
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

            if (!monthMap[key]) {
                monthMap[key] = 0;
            }
            monthMap[key]++;
        });

        // Turn that object into a sorted array of { month: 'YYYY-MM', count: X }
        const binnedData = Object.entries(monthMap).map(([month, count]) => ({
            month,
            count,
        })).sort((a, b) => a.month.localeCompare(b.month));

        return binnedData;
    }

    // One shared colour per trust tier, used by every chart on this page so the
    // same colour always means the same level of assurance.
    const TIER_COLORS = {
        human_edit: "#1b5e20",   // a person looked AND changed something
        human: "#2e7d32",        // a person confirmed it
        provider: "#66bb6a",     // the organisation itself confirmed by email
        ki: "#b3d4c1",           // automated check only, deliberately pale
        stale: "#e0e0e0",        // was checked, just not recently
        none: "#9e9e9e",         // never checked at all, a real gap
    };
    const TIER_LABELS = {
        human_edit: "Mensch geprüft + geändert",
        human: "Mensch bestätigt",
        provider: "Träger bestätigt",
        ki: "KI geprüft",
        stale: "veraltet (> 6 Monate)",
        none: "noch nie geprüft",
    };

    /**
     * Human and provider checks per month, split by tier.
     *
     * Each offer appears exactly once, in the month of its own last_check. The
     * automated check is deliberately NOT in here: a single full scan would add
     * a bar taller than every other month combined and bury the thing this
     * chart exists to show, whether real review is keeping up.
     */
    function binHumanChecks(offers) {
        const months = {};
        offers.forEach((offer) => {
            if (!offer.last_check) return;
            const d = new Date(offer.last_check);
            const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            if (!months[month]) months[month] = { month, human_edit: 0, human: 0, provider: 0 };
            const kind = offer.last_check_kind === "provider" ? "provider"
                : offer.last_check_kind === "human_edit" ? "human_edit" : "human";
            months[month][kind]++;
        });
        return Object.values(months).sort((a, b) => a.month.localeCompare(b.month));
    }

    /** Automated checks per month, each offer once, in its own chart. */
    function binAiChecks(offers) {
        const months = {};
        offers.forEach((offer) => {
            if (!offer.last_ai_check) return;
            const d = new Date(offer.last_ai_check);
            const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            if (!months[month]) months[month] = { month, ki: 0 };
            months[month].ki++;
        });
        return Object.values(months).sort((a, b) => a.month.localeCompare(b.month));
    }

    /** Current coverage by tier, the strongest check an offer still qualifies for. */
    function coverageByTier(offers, monthsValid = 6) {
        const cutoff = new Date();
        cutoff.setMonth(cutoff.getMonth() - monthsValid);
        const tiers = { human_edit: 0, human: 0, provider: 0, ki: 0, stale: 0, none: 0 };
        offers.forEach((offer) => {
            const humanFresh = offer.last_check && new Date(offer.last_check) >= cutoff;
            const aiFresh = offer.last_ai_check && new Date(offer.last_ai_check) >= cutoff;
            if (humanFresh && offer.last_check_kind === "provider") tiers.provider++;
            else if (humanFresh && offer.last_check_kind === "human_edit") tiers.human_edit++;
            else if (humanFresh) tiers.human++;
            else if (aiFresh) tiers.ki++;
            // Never checked at all is a different problem from a check that has
            // simply aged out: one is a gap in the data, the other a backlog.
            else if (offer.last_check || offer.last_ai_check) tiers.stale++;
            else tiers.none++;
        });
        return Object.entries(tiers)
            .filter(([, value]) => value > 0)
            .map(([key, value]) => ({
                id: TIER_LABELS[key], label: TIER_LABELS[key],
                value, color: TIER_COLORS[key],
            }));
    }

    let binnedLastEdit = binOffersByMonth(allOffers, "last_edit");
    let binnedLastCheck = binHumanChecks(allOffers);
    let binnedAiCheck = binAiChecks(allOffers);
    let checkCoverage = coverageByTier(allOffers);
    // Headline number, so the donut can never be read as "everything is fine"
    // just because the pale KI slice grew after a scan.
    const humanCovered = checkCoverage
        .filter((slice) => ![TIER_LABELS.ki, TIER_LABELS.stale, TIER_LABELS.none]
            .includes(slice.id))
        .reduce((sum, slice) => sum + slice.value, 0);
    const humanCoveredPercent = allOffers.length
        ? Math.round((humanCovered / allOffers.length) * 100) : 0;

    if(!totalSearches || !binnedLastEdit || !binnedLastCheck) {
        return(
            <div>
                Lädt...
            </div>
        )
    }

    return(
        <div className={"mb-8"}>
            <div className={"flex justify-between mt-5"}>
                <div className={"text-2xl"}>
                    Suchstatistiken ({totalSearches[0].count} Suchen)
                </div>
                <div>
                    <ButtonGroup variant="outlined" aria-label="outlined button group">
                        <Button onClick={() => setTimeframe(null)}
                                variant={timeframe === null ? "contained" : "outlined"}>Alle
                            Daten</Button>
                        <Button onClick={() => setTimeframe(90)} variant={timeframe === 90 ? "contained" : "outlined"}>90
                            Tage</Button>
                        <Button onClick={() => setTimeframe(60)} variant={timeframe === 60 ? "contained" : "outlined"}>60
                            Tage</Button>
                        <Button onClick={() => setTimeframe(30)} variant={timeframe === 30 ? "contained" : "outlined"}>30
                            Tage</Button>
                        <Button onClick={() => setTimeframe(7)} variant={timeframe === 7 ? "contained" : "outlined"}>7
                            Tage</Button>
                    </ButtonGroup>
                </div>
            </div>

            <div className={"mt-3"} style={{width: "100%", height: " 300px"}}>
                <div className={"text-xl"}>
                    Top Städte
                    <Tooltip
                        title={"Welche Städte werden häufigsten gesucht? Suchen ohne Städteangaben werden nicht berücksichtigt."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                {topCities.length > 0 ? <ResponsivePie
                    value={"count"}
                    id={"city"}
                    data={topCities}
                    margin={{top: 40, right: 80, bottom: 80, left: 80}}
                    innerRadius={0.5}
                    padAngle={0.7}
                    cornerRadius={1}
                    activeOuterRadiusOffset={8}
                    borderWidth={1}
                    borderColor={{
                        from: 'color',
                        modifiers: [
                            [
                                'darker',
                                0.2
                            ]
                        ]
                    }}
                    legends={[
                        {
                            anchor: 'bottom',
                            direction: 'row',
                            justify: false,
                            translateX: 0,
                            translateY: 56,
                            itemsSpacing: 0,
                            itemWidth: 100,
                            itemHeight: 18,
                            itemTextColor: '#999',
                            itemDirection: 'left-to-right',
                            itemOpacity: 1,
                            symbolSize: 18,
                            symbolShape: 'circle',
                            effects: [
                                {
                                    on: 'hover',
                                    style: {
                                        itemTextColor: '#000'
                                    }
                                }
                            ]
                        }
                    ]}
                /> : <div className={"flex min-w-full flex-wrap min-h-full content-center justify-center"}>
                    <div>Keine Daten vorhanden</div>
                </div>}
            </div>
            <hr className={"mt-8 mb-5"}/>
            <div className={"mt-5"} style={{width: "100%", height: " 300px"}}>
                <div className={"text-xl"}>
                    Top Umkreise
                    <Tooltip
                        title={"Welche Umkreise werden am häufigsten ausgewählt? Suchen ohne Umkreise werden nicht berücksichtigt."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                {topPerimeters.length > 0 ? <ResponsivePie
                    value={"count"}
                    id={"perimeter"}
                    data={topPerimeters}
                    margin={{top: 40, right: 80, bottom: 80, left: 80}}
                    innerRadius={0.5}
                    padAngle={0.7}
                    cornerRadius={1}
                    activeOuterRadiusOffset={8}
                    borderWidth={1}
                    arcLinkLabel={(value) => value.label + " km"}

                    borderColor={{
                        from: 'color',
                        modifiers: [
                            [
                                'darker',
                                0.2
                            ]
                        ]
                    }}
                    legends={[
                        {
                            anchor: 'bottom',
                            direction: 'row',
                            justify: false,
                            translateX: 0,
                            translateY: 56,
                            itemsSpacing: 0,
                            itemWidth: 100,
                            itemHeight: 18,
                            itemTextColor: '#999',
                            itemDirection: 'left-to-right',
                            itemOpacity: 1,
                            symbolSize: 18,
                            symbolShape: 'circle',
                            effects: [
                                {
                                    on: 'hover',
                                    style: {
                                        itemTextColor: '#000'
                                    }
                                }
                            ]
                        }
                    ]}
                /> : <div className={"flex min-w-full flex-wrap min-h-full content-center justify-center"}>
                    <div>Keine Daten vorhanden</div>
                </div>}
            </div>
            <hr className={"mt-8 mb-5"}/>
            <div className={"mt-5"} style={{width: "100%", height: " 300px"}}>
                <div className={"text-xl"}>
                    Top Lebensphasen
                    <Tooltip
                        title={"Welche Lebensphasen werden am häufigsten gesucht? Suchen ohne Lebensphasen werden nicht berücksichtigt."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                {topLifePhases.length > 0 ?
                    <ResponsivePie
                        value={"count"}
                        id={"life_phase"}
                        data={topLifePhases}
                        margin={{top: 40, right: 80, bottom: 80, left: 80}}
                        innerRadius={0.5}
                        padAngle={0.7}
                        cornerRadius={1}
                        activeOuterRadiusOffset={8}
                        borderWidth={1}
                        borderColor={{
                            from: 'color',
                            modifiers: [
                                [
                                    'darker',
                                    0.2
                                ]
                            ]
                        }}
                        legends={[
                            {
                                anchor: 'bottom',
                                direction: 'row',
                                justify: false,
                                translateX: 0,
                                translateY: 56,
                                itemsSpacing: 0,
                                itemWidth: 100,
                                itemHeight: 18,
                                itemTextColor: '#999',
                                itemDirection: 'left-to-right',
                                itemOpacity: 1,
                                symbolSize: 18,
                                symbolShape: 'circle',
                                effects: [
                                    {
                                        on: 'hover',
                                        style: {
                                            itemTextColor: '#000'
                                        }
                                    }
                                ]
                            }
                        ]}
                    /> : <div className={"flex min-w-full flex-wrap min-h-full content-center justify-center"}>
                        <div>Keine Daten vorhanden</div>
                    </div>}
            </div>
            <hr className={"mt-8 mb-5"}/>
            <div className={"mt-5"}>
                <div className={"text-xl"}>
                    Top 10 Suchbegriffe
                    <Tooltip
                        title={"Welche Suchbegriffe werden am häufigsten gesucht? Suchen ohne Suchbegriffe werden nicht berücksichtigt."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    {topSearchTerms.map((searchTerm) =>
                        <div key={searchTerm.search_term}>
                            {searchTerm.search_term} ({searchTerm.count}x)
                        </div>
                    )}
                </div>
            </div>
            <hr className={"mt-5 mb-5"}/>
            <div className={"mt-5"}>
                <div className={"text-xl"}>
                    Top 10 Fehlgeschlagene Suchbegriffe
                    <Tooltip
                        title={"Welche Suchbegriffe werden am häufigsten gesucht, welche keine Ergebnisse hatten? Suchen ohne Suchbegriffe werden nicht berücksichtigt. Es zählen nur Suchen, welche keine Kateogrie oder Angebot als Ergebnis hatten."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    {failedSearchTerms.map((searchTerm) =>
                        <div key={searchTerm.search_term}>
                            {searchTerm.search_term} ({searchTerm.count}x)
                        </div>
                    )}
                </div>
            </div>
            <hr className={"mt-5 mb-5"}/>
            <div>
                <div className={"text-xl"}>
                    Top 10 Kombinierte Suchen
                    <Tooltip
                        title={"Welche kombinierten Suchen werden am häufigsten getätigt? Suchen ohne Suchbegriffe werden nicht berücksichtigt."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    <table className={"w-full"}>
                        <thead>
                            <tr style={{borderBottom: "1px solid #ddd", marginBottom: "10px"}}>
                                <th>Suchbegriff</th>
                                <th>Stadt</th>
                                <th>Umkreis</th>
                                <th>Lebensphase</th>
                                <th>Anzahl</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topCombinedSearched.map((combinedSearch, i) =>
                                <tr key={i} style={{borderBottom: "1px solid #ddd"}}>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.search_term}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.city}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.perimeter && combinedSearch.perimeter + "km"}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.life_phase}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.count}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className={"mt-10"}>
                <div className={"text-xl"}>
                    Top 10 Fehlgeschlagene Kombinierte Suchen
                    <Tooltip
                        title={"Welche kombinierten Suchen werden am häufigsten getätigt, welche keine Ergebnisse hatten? Es zählen nur Suchen, welche keine Kateogrie oder Angebot als Ergebnis hatten."}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-3"}>
                    <table className={"w-full"}>
                        <thead>
                            <tr style={{borderBottom: "1px solid #ddd", marginBottom: "10px"}}>
                                <th>Suchbegriff</th>
                                <th>Stadt</th>
                                <th>Umkreis</th>
                                <th>Lebensphase</th>
                                <th>Anzahl</th>
                            </tr>
                        </thead>
                        <tbody>
                            {failedCombinedSearches.map((combinedSearch, i) =>
                                <tr key={i} style={{borderBottom: "1px solid #ddd"}}>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.search_term}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.city}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.perimeter && combinedSearch.perimeter + "km"}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.life_phase}
                                    </td>
                                    <td className={"p-2"} style={{borderRight: "1px solid #ddd", marginLeft: "5px"}}>
                                        {combinedSearch.count}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className={"mt-10"}>
                <div className={"text-xl"}>
                    Inhaltsaktualität
                    <Tooltip
                        title={"Wie aktuell sind die Daten in GESA?"}
                        placement={"right"}>
                        <HelpOutline className={"ml-1"}/>
                    </Tooltip>
                </div>
                <div className={"mt-2"}>
                    Aktuell gibt es {allOffers.length} Angebote in GESA.
                </div>
                <div className={"mt-4"}>
                    <b>Letze Angebotsanpassung</b>
                </div>
                <div className={"mt-3"}>
                    <div style={{width: '100%', height: 400}}>
                        <ResponsiveBar
                            data={binnedLastEdit}
                            keys={['count']}
                            indexBy="month"
                            margin={{top: 20, right: 50, bottom: 50, left: 60}}
                            padding={0.3}
                            axisBottom={{
                                tickRotation: 45,
                            }}
                            axisLeft={{
                                legend: 'Anzahl der Angebote',
                                legendPosition: 'middle',
                                legendOffset: -40,
                            }}
                            enableGridY={true}
                            colors={{scheme: 'accent'}}
                        />
                    </div>
                </div>
                <div className={"mt-4"}>
                    <b>Letze Angebotsüberprüfung</b>
                </div>
                <div className={"mt-3"}>
                    <div style={{width: '100%', height: 400}}>
                        <ResponsiveBar
                            data={binnedLastCheck}
                            keys={['human_edit', 'human', 'provider']}
                            indexBy="month"
                            margin={{top: 20, right: 50, bottom: 50, left: 60}}
                            padding={0.3}
                            axisBottom={{
                                tickRotation: 45,
                            }}
                            axisLeft={{
                                legend: 'Anzahl der Angebote',
                                legendPosition: 'middle',
                                legendOffset: -40,
                            }}
                            enableGridY={true}
                            colors={({id}) => TIER_COLORS[id]}
                            tooltip={({id, value}) => (
                                <div className={"bg-white border p-2 text-sm shadow"}>
                                    {TIER_LABELS[id]}: <b>{value}</b>
                                </div>
                            )}
                        />
                    </div>
                    <div className={"flex gap-4 text-xs mt-1"}>
                        {['human_edit', 'human', 'provider'].map((tier) => (
                            <span key={tier} className={"flex items-center gap-1"}>
                                <span style={{background: TIER_COLORS[tier], width: 10, height: 10,
                                              display: "inline-block"}}/>
                                {TIER_LABELS[tier]}
                            </span>
                        ))}
                    </div>
                </div>

                <div className={"mt-4"}>
                    <div className={"flex"}>
                        <b>KI-Prüfungen</b>
                        <Tooltip title={"Automatische Prüfungen pro Monat. Bewusst getrennt " +
                            "dargestellt: ein einzelner Komplettlauf prüft mehr Angebote als ein " +
                            "ganzes Jahr manueller Arbeit und würde die obere Grafik unlesbar machen. " +
                            "Eine KI-Prüfung ersetzt keine menschliche Prüfung."}>
                            <HelpOutline className={"ml-2"} fontSize={"small"}/>
                        </Tooltip>
                    </div>
                    <div style={{height: 220}}>
                        <ResponsiveBar
                            data={binnedAiCheck}
                            keys={['ki']}
                            indexBy="month"
                            margin={{top: 20, right: 50, bottom: 50, left: 60}}
                            padding={0.3}
                            axisBottom={{tickRotation: 45}}
                            axisLeft={{
                                legend: 'Anzahl der Angebote',
                                legendPosition: 'middle',
                                legendOffset: -40,
                            }}
                            enableGridY={true}
                            colors={TIER_COLORS.ki}
                            tooltip={({value}) => (
                                <div className={"bg-white border p-2 text-sm shadow"}>
                                    KI geprüft: <b>{value}</b>
                                </div>
                            )}
                        />
                    </div>
                </div>

                <div className={"basis-1/2 p-3"}>
                    <div className={"flex"}>
                        <b>Prüfabdeckung heute</b>
                        <Tooltip title={"Stärkste gültige Prüfung je Angebot innerhalb der letzten " +
                            "6 Monate. Eine KI-Prüfung zählt nur, solange kein Mensch und kein Träger " +
                            "das Angebot in diesem Zeitraum bestätigt hat. " +
                            "„veraltet“ = wurde geprüft, aber vor mehr als 6 Monaten. " +
                            "„noch nie geprüft“ = überhaupt keine Prüfung hinterlegt."}>
                            <HelpOutline className={"ml-2"} fontSize={"small"}/>
                        </Tooltip>
                    </div>
                    <div className={"text-sm mt-1"}>
                        Von Menschen oder Trägern geprüft:{" "}
                        <b>{humanCovered} von {allOffers.length} ({humanCoveredPercent} %)</b>
                    </div>
                    <div style={{height: 300}}>
                        <ResponsivePie
                            data={checkCoverage}
                            margin={{top: 30, right: 90, bottom: 30, left: 90}}
                            innerRadius={0.55}
                            padAngle={1}
                            cornerRadius={3}
                            colors={{datum: 'data.color'}}
                            arcLinkLabel={(d) => `${d.label}: ${d.value}`}
                            arcLinkLabelsSkipAngle={8}
                            arcLabelsSkipAngle={12}
                        />
                    </div>
                </div>
            </div>
        </div>

    )
}