import type { Metadata } from "next";
import Link from "next/link";
import resultsData from "../../../public/data/public_results.json";
import picksData from "../../../public/data/public_picks.json";
import StatisticsCharts from "./StatisticsCharts";
import CornerProfitChart from "./CornerProfitChart";
import DoublesStatistics from "./DoublesStatistics";

type HistoricalResult = {
  id: string | number;
  fecha: string;
  liga: string;
  local: string;
  visitante: string;
  mercado: string;
  cuota: number;
  estado: string;
  roi_tipo?: string;
  market_key?: string;
  event_id?: string;
};

type CalculatedResult = HistoricalResult & {
  profit: number;
  normalizedStatus: string;
};

type PerformanceRow = {
  name: string;
  total: number;
  won: number;
  lost: number;
  hitRate: number | null;
  roi: number;
};

const historicalResults = resultsData as HistoricalResult[];
const activePicks = picksData as HistoricalResult[];
const CORNER_MARKETS = [
  { key: "corners_ht_over45", title: "Over 4.5 córners HT" },
  { key: "corners_ft_over125", title: "Over 12.5 córners FT" },
] as const;

type CornerSummary = {
  name: string;
  total: number;
  won: number;
  lost: number;
  pending: number;
  void: number;
  hitRate: number | null;
  profit: number;
  roi: number | null;
  averageOdds: number | null;
};

function cornerSummary(name: string, rows: HistoricalResult[]): CornerSummary {
  const won = rows.filter((row) => normalizeStatus(row.estado) === "won");
  const lost = rows.filter((row) => normalizeStatus(row.estado) === "lost");
  const pending = rows.filter((row) => ["pending", "pendiente", "active"].includes(normalizeStatus(row.estado))).length;
  const voidCount = rows.filter((row) => ["void", "push", "canceled"].includes(normalizeStatus(row.estado))).length;
  const settled = [...won, ...lost];
  const profit = settled.reduce((sum, row) => sum + profitFor(row), 0);
  return {
    name, total: rows.length, won: won.length, lost: lost.length, pending, void: voidCount,
    hitRate: settled.length ? (won.length / settled.length) * 100 : null,
    profit,
    roi: settled.length ? (profit / settled.length) * 100 : null,
    averageOdds: rows.length ? rows.reduce((sum, row) => sum + row.cuota, 0) / rows.length : null,
  };
}

function cornerResults() {
  const unique = new Map<string, HistoricalResult>();
  for (const row of [...historicalResults, ...activePicks]) {
    if (!CORNER_MARKETS.some((market) => market.key === row.market_key)) continue;
    const identity = row.event_id ? `${row.market_key}:${row.event_id}` : String(row.id);
    if (!unique.has(identity) || normalizeStatus(row.estado) !== "pending") unique.set(identity, row);
  }
  return [...unique.values()];
}

function cornerEvolution(rows: HistoricalResult[]) {
  let cumulative = 0;
  return rows.filter((row) => ["won", "lost"].includes(normalizeStatus(row.estado)))
    .sort((a, b) => parseDate(a.fecha).getTime() - parseDate(b.fecha).getTime() || String(a.id).localeCompare(String(b.id)))
    .map((row) => {
      cumulative += profitFor(row);
      return {
        date: new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" }).format(parseDate(row.fecha)),
        match: `${row.local} vs ${row.visitante}`,
        cumulative: Number(cumulative.toFixed(2)),
      };
    });
}

function CornerLeagueTable({ rows }: { rows: CornerSummary[] }) {
  return (
    <div className="results-table-wrap">
      <table className="results-table performance-table">
        <thead><tr><th>Liga</th><th>Picks</th><th>Ganados</th><th>Perdidos</th><th>Pendientes</th><th>Nulos</th><th>Acierto</th><th>Beneficio</th><th>ROI</th><th>Cuota media</th></tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.name}>
            <td data-label="Liga"><strong>{row.name}</strong></td>
            <td data-label="Picks">{row.total}</td><td data-label="Ganados">{row.won}</td>
            <td data-label="Perdidos">{row.lost}</td><td data-label="Pendientes">{row.pending}</td>
            <td data-label="Nulos">{row.void}</td><td data-label="Acierto">{formatPercentage(row.hitRate)}</td>
            <td data-label="Beneficio">{row.profit >= 0 ? "+" : ""}{row.profit.toFixed(2)} u</td>
            <td data-label="ROI">{formatPercentage(row.roi, true)}</td>
            <td data-label="Cuota media">{row.averageOdds?.toFixed(2) ?? "—"}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

type IndividualSection = {
  key: string; title: string; summary: CornerSummary; leagues: CornerSummary[];
  evolution: ReturnType<typeof cornerEvolution>; rows: HistoricalResult[];
};

function IndividualAccordion({ market, defaultOpen = false }: { market: IndividualSection; defaultOpen?: boolean }) {
  const settledResults = market.rows.filter((row) => ["won", "lost", "void", "push", "canceled"].includes(normalizeStatus(row.estado)))
    .sort((a, b) => parseDate(b.fecha).getTime() - parseDate(a.fecha).getTime());
  return <details className="statistics-accordion" open={defaultOpen}>
    <summary role="button">
      <span><small>Cuota de referencia 2.00</small><strong>{market.title} — Individual</strong></span>
      <span className="accordion-summary-end">{market.summary.total} picks <i className="accordion-arrow" aria-hidden="true" /></span>
    </summary>
    <div className="statistics-accordion-content corner-market-section">
      <div className="results-stats">
        {[
          ["Total de picks", String(market.summary.total)], ["Ganados", String(market.summary.won)],
          ["Perdidos", String(market.summary.lost)], ["Pendientes", String(market.summary.pending)],
          ["Nulos", String(market.summary.void)], ["Acierto", formatPercentage(market.summary.hitRate)],
          ["Beneficio", `${market.summary.profit >= 0 ? "+" : ""}${market.summary.profit.toFixed(2)} u`],
          ["ROI", formatPercentage(market.summary.roi, true)],
          ["Cuota media", market.summary.averageOdds?.toFixed(2) ?? "—"],
        ].map(([label, value]) => (
          <article className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>
        ))}
      </div>
      {market.summary.won + market.summary.lost === 0 && <p className="corner-empty-sample">Sin muestra suficiente de resultados liquidados para calcular acierto o ROI.</p>}
      <div className="corner-market-details">
        <div><h3>Beneficio acumulado</h3><CornerProfitChart points={market.evolution} label={market.title} /></div>
        <div><h3>Por liga</h3>{market.leagues.length ? <CornerLeagueTable rows={market.leagues} /> : <p className="corner-empty-sample">Todavía no hay picks registrados en este mercado.</p>}</div>
      </div>
      <details className="double-block individual-history">
        <summary><span><strong>Histórico de resultados</strong><small>{settledResults.length} liquidados</small></span><i className="accordion-arrow" aria-hidden="true" /></summary>
        <div className="double-block-content">
          {settledResults.length ? <div className="results-table-wrap"><table className="results-table">
            <thead><tr><th>Fecha</th><th>Partido</th><th>Liga</th><th>Estado</th><th>Cuota</th></tr></thead>
            <tbody>{settledResults.map((row) => <tr key={row.id}>
              <td data-label="Fecha">{formatDate(row.fecha)}</td>
              <td data-label="Partido"><strong>{row.local} – {row.visitante}</strong></td>
              <td data-label="Liga">{row.liga}</td><td data-label="Estado">{normalizeStatus(row.estado)}</td>
              <td data-label="Cuota">{row.cuota.toFixed(2)}</td>
            </tr>)}</tbody>
          </table></div> : <p className="corner-empty-sample">Todavía no hay resultados liquidados.</p>}
        </div>
      </details>
    </div>
  </details>;
}

export const metadata: Metadata = {
  title: "Estadísticas y rendimiento",
  description: "Analiza las estadísticas públicas de PicksProAI: ROI, porcentaje de acierto, beneficio acumulado y rendimiento por liga y mercado.",
  alternates: { canonical: "/estadisticas" },
  openGraph: {
    title: "Estadísticas y rendimiento | PicksProAI",
    description: "ROI, porcentaje de acierto, beneficio acumulado y rendimiento histórico verificable.",
    url: "/estadisticas",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "PicksProAI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Estadísticas y rendimiento | PicksProAI",
    description: "ROI, acierto, beneficio acumulado y rendimiento histórico verificable.",
    images: ["/og-image.png"],
  },
};

function normalizeStatus(status: string) {
  const normalized = status.trim().toLowerCase();
  if (normalized === "acertado") return "won";
  if (normalized === "fallado") return "lost";
  return normalized;
}

function profitFor(result: HistoricalResult) {
  const status = normalizeStatus(result.estado);
  if (status === "won") return result.cuota - 1;
  if (status === "lost") return -1;
  return 0;
}

function parseDate(date: string) {
  const shortDate = /^(\d{2})\.(\d{2})$/.exec(date);
  if (shortDate) return new Date(2026, Number(shortDate[2]) - 1, Number(shortDate[1]), 12);
  return new Date(date.includes("T") ? date : `${date}T12:00:00`);
}

function formatDate(date: string) {
  const parsed = parseDate(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function formatPercentage(value: number | null, signed = false) {
  if (value === null) return "—";
  return `${signed && value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function groupPerformance(results: CalculatedResult[], field: "liga" | "mercado"): PerformanceRow[] {
  const groups = new Map<string, CalculatedResult[]>();

  for (const result of results) {
    const current = groups.get(result[field]) ?? [];
    current.push(result);
    groups.set(result[field], current);
  }

  return Array.from(groups, ([name, group]) => {
    const won = group.filter((result) => result.normalizedStatus === "won").length;
    const lost = group.filter((result) => result.normalizedStatus === "lost").length;
    const settled = won + lost;
    const profit = group.reduce((total, result) => total + result.profit, 0);

    return {
      name,
      total: group.length,
      won,
      lost,
      hitRate: settled > 0 ? (won / settled) * 100 : null,
      roi: (profit / group.length) * 100,
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "es"));
}

function PerformanceTable({ rows, label }: { rows: PerformanceRow[]; label: string }) {
  return (
    <div className="results-table-wrap">
      <table className="results-table performance-table">
        <thead>
          <tr>
            <th>{label}</th>
            <th>Total picks</th>
            <th>Ganados</th>
            <th>Perdidos</th>
            <th>Acierto</th>
            <th>ROI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td data-label={label}><strong>{row.name}</strong></td>
              <td data-label="Total picks">{row.total}</td>
              <td data-label="Ganados">{row.won}</td>
              <td data-label="Perdidos">{row.lost}</td>
              <td data-label="Acierto">{formatPercentage(row.hitRate)}</td>
              <td data-label="ROI"><strong className={row.roi >= 0 ? "positive" : "negative"}>{formatPercentage(row.roi, true)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StatisticsPage() {
  const corners = cornerResults();
  const cornerSections = CORNER_MARKETS.map((market) => {
    const rows = corners.filter((row) => row.market_key === market.key);
    const leagues = [...new Set(rows.map((row) => row.liga))]
      .map((league) => cornerSummary(league, rows.filter((row) => row.liga === league)))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "es"));
    return { ...market, summary: cornerSummary(market.title, rows), leagues, evolution: cornerEvolution(rows), rows };
  });
  const results: CalculatedResult[] = historicalResults.filter((result) => result.roi_tipo !== "TEORICO").map((result) => ({
    ...result,
    normalizedStatus: normalizeStatus(result.estado),
    profit: profitFor(result),
  }));
  const won = results.filter((result) => result.normalizedStatus === "won").length;
  const lost = results.filter((result) => result.normalizedStatus === "lost").length;
  const settled = won + lost;
  const hitRate = settled > 0 ? (won / settled) * 100 : null;
  const netProfit = results.reduce((total, result) => total + result.profit, 0);
  const roi = results.length > 0 ? (netProfit / results.length) * 100 : null;
  const byLeague = groupPerformance(results, "liga").sort((a, b) => b.roi - a.roi);
  const byMarket = groupPerformance(results, "mercado");

  let cumulativeProfit = 0;
  const evolution = [...results]
    .sort((a, b) => parseDate(a.fecha).getTime() - parseDate(b.fecha).getTime() || String(a.id).localeCompare(String(b.id)))
    .map((result) => {
      cumulativeProfit += result.profit;
      return { ...result, cumulativeProfit };
    });

  const metrics = [
    { label: "Total resultados", value: results.length, note: "Picks históricos" },
    { label: "Ganados", value: won, note: "Resultados positivos" },
    { label: "Perdidos", value: lost, note: "Resultados negativos" },
    { label: "Acierto", value: formatPercentage(hitRate), note: "Sobre ganados y perdidos" },
    { label: "ROI simple", value: formatPercentage(roi, true), note: "Stake fijo de 1 unidad" },
    { label: "Beneficio neto", value: `${netProfit >= 0 ? "+" : ""}${netProfit.toFixed(2)} u`, note: "Beneficio acumulado" },
  ];

  const chartEvolution = evolution.map((result) => ({
    date: new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" }).format(parseDate(result.fecha)),
    match: `${result.local} vs ${result.visitante}`,
    profit: Number(result.profit.toFixed(2)),
    cumulative: Number(result.cumulativeProfit.toFixed(2)),
  }));
  const chartMarkets = byMarket.map((market) => ({
    name: market.name,
    total: market.total,
    won: market.won,
    roi: Number(market.roi.toFixed(1)),
  }));
  const chartLeagues = byLeague.map((league) => ({
    name: league.name,
    total: league.total,
    hitRate: Number((league.hitRate ?? 0).toFixed(1)),
    roi: Number(league.roi.toFixed(1)),
  }));

  return (
    <main>
      <header className="page-hero">
        <div className="hero__glow" />
        <div className="container page-hero__content">
          <Link className="back-link" href="/">← Volver al inicio</Link>
          <span className="eyebrow"><i /> Seguimiento real</span>
          <h1>Estadísticas</h1>
          <p>Seguimiento de los mercados de córners y archivo histórico de goles.</p>
          <div className="hero-actions">
            <Link className="button-link button-link--secondary" href="/resultados">Ver resultados</Link>
          </div>
        </div>
      </header>

      <div className="container results-content">
        <section aria-labelledby="corner-statistics-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Mercados principales</span>
              <h2 id="corner-statistics-title">Estadísticas de córners</h2>
            </div>
          </div>
          <p className="corner-statistics-note">Resultados del seguimiento real. Cuota de referencia fija 2.00; beneficio y ROI teóricos con 1 unidad por pick liquidado. Los pendientes y nulos no cuentan en la rentabilidad.</p>
        </section>

        <IndividualAccordion market={cornerSections[0]} defaultOpen />
        <details className="statistics-accordion">
          <summary role="button"><span><small>Cuota doble teórica 4.00 · 1 u ficticia</small><strong>Over 4.5 córners HT — Dobles</strong></span><i className="accordion-arrow" aria-hidden="true" /></summary>
          <div className="statistics-accordion-content"><DoublesStatistics /></div>
        </details>
        <IndividualAccordion market={cornerSections[1]} />

        <details className="statistics-accordion">
          <summary role="button"><span><small>Cuotas históricas registradas</small><strong>Histórico de mercados de goles</strong></span><i className="accordion-arrow" aria-hidden="true" /></summary>
          <div className="statistics-accordion-content">
            <p className="corner-statistics-note">Over/Under 2.5, Ambos marcan y los demás mercados de goles conservan su histórico y gráficos.</p>
        <section aria-labelledby="statistics-summary-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Resumen</span>
              <h2 id="statistics-summary-title">Resumen de goles</h2>
            </div>
          </div>
          <div className="results-stats">
            {metrics.map((metric) => (
              <article className="stat-card" key={metric.label}>
                <span>{metric.label}</span>
                <strong>{metric.value}</strong>
                <small>{metric.note}</small>
              </article>
            ))}
          </div>
        </section>

        <section className="statistics-section" aria-labelledby="visual-dashboard-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Dashboard</span>
              <h2 id="visual-dashboard-title">Rendimiento visual</h2>
            </div>
            <span className="pick-count">{results.length} picks analizados</span>
          </div>
          <StatisticsCharts evolution={chartEvolution} markets={chartMarkets} leagues={chartLeagues} />
        </section>

        <section className="statistics-section" aria-labelledby="league-performance-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Competiciones</span>
              <h2 id="league-performance-title">Rendimiento por liga</h2>
            </div>
          </div>
          <PerformanceTable rows={byLeague} label="Liga" />
        </section>

        <section className="statistics-section" aria-labelledby="market-performance-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Selecciones</span>
              <h2 id="market-performance-title">Rendimiento por mercado</h2>
            </div>
          </div>
          <PerformanceTable rows={byMarket} label="Mercado" />
        </section>

        <section className="statistics-section" aria-labelledby="evolution-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Cronología</span>
              <h2 id="evolution-title">Evolución acumulada</h2>
            </div>
          </div>
          <div className="results-table-wrap">
            <table className="results-table evolution-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Partido</th>
                  <th>Beneficio</th>
                  <th>Acumulado</th>
                </tr>
              </thead>
              <tbody>
                {evolution.map((result) => (
                  <tr key={result.id}>
                    <td data-label="Fecha">{formatDate(result.fecha)}</td>
                    <td data-label="Partido">
                      <strong>{result.local} <span className="versus">vs</span> {result.visitante}</strong>
                      <small>{result.liga} · {result.mercado}</small>
                    </td>
                    <td data-label="Beneficio"><strong className={result.profit >= 0 ? "positive" : "negative"}>{result.profit >= 0 ? "+" : ""}{result.profit.toFixed(2)} u</strong></td>
                    <td data-label="Acumulado"><strong className={result.cumulativeProfit >= 0 ? "positive" : "negative"}>{result.cumulativeProfit >= 0 ? "+" : ""}{result.cumulativeProfit.toFixed(2)} u</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
          </div>
        </details>
      </div>

    </main>
  );
}
