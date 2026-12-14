import doublesData from "../../../public/data/public_corner_doubles.json";
import CornerProfitChart from "./CornerProfitChart";
import { prospectiveDoubleSummary } from "../../lib/corner-performance";

type Match = {
  event_id: string; league: string; home: string; away: string;
  kickoff_utc: string; corners_ht: number | null; status: string;
};
type Double = {
  first_event_id: string; second_event_id: string; status: string;
  return_units: number | null; profit: number | null; detail: string;
};
type Block = {
  id: string; state: string; registered_utc: string | null; incomplete_reason: string;
  matches: Match[]; doubles: Double[]; profit: number;
};
type Summary = {
  blocks_total: number; blocks_finished: number; blocks_pending: number; blocks_incomplete: number;
  matches_used: number; doubles_total: number; won: number; lost: number; pending: number; void: number;
  hit_rate: number | null; investment_total: number; investment_settled: number;
  return_units: number; profit: number; roi: number | null; max_drawdown: number;
  evolution: { block: string; date: string; cumulative: number }[];
};
type Section = { cutoff_utc?: string | null; summary: Summary; blocks: Block[];
  source_counts?: { local_selections: number; local_publications: number; settled_at_cutoff: number; settled_unpublished_at_cutoff: number } };
type Data = { single_odds: number; double_odds: number; stake_per_double: number;
  historical: Section; prospective: Section };

const data = doublesData as Data;

function dateTime(value: string) {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

function percentage(value: number | null) {
  return value === null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function units(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)} u`;
}

function status(value: string) {
  return { WON: "Ganada", LOST: "Perdida", VOID: "Nula", PENDING: "Pendiente",
           FINISHED: "Finalizado", INCOMPLETE: "Incompleto" }[value] ?? value;
}

function SummaryCards({ summary }: { summary: Summary }) {
  const cards = [
    ["Bloques totales", summary.blocks_total], ["Finalizados", summary.blocks_finished],
    ["Pendientes", summary.blocks_pending], ["Incompletos", summary.blocks_incomplete],
    ["Dobles totales", summary.doubles_total], ["Ganadas", summary.won],
    ["Perdidas", summary.lost], ["Dobles pendientes", summary.pending], ["Nulas", summary.void],
    ["Acierto", percentage(summary.hit_rate)], ["Inversión ficticia", `${summary.investment_total} u`],
    ["Retorno liquidado", `${summary.return_units.toFixed(2)} u`],
    ["Beneficio neto", summary.investment_settled ? units(summary.profit) : "—"],
    ["ROI", percentage(summary.roi)], ["Máxima caída", `${summary.max_drawdown.toFixed(2)} u`],
  ];
  return <div className="results-stats doubles-stats">{cards.map(([label, value]) => (
    <article className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>
  ))}</div>;
}

function BlockDetails({ block }: { block: Block }) {
  const names = new Map(block.matches.map((match) => [match.event_id, `${match.home} – ${match.away}`]));
  return (
    <details className="double-block">
      <summary>
        <span><strong>{block.id.replace("retrospective-", "Bloque ").replace("prospective-", "Bloque ")}</strong>
          <small>{block.matches.length} partidos · {status(block.state)} · {block.matches[0] ? dateTime(block.matches[0].kickoff_utc) : ""}</small></span>
        <span>{block.doubles.length ? units(block.profit) : "Sin dobles"}<i className="accordion-arrow" aria-hidden="true" /></span>
      </summary>
      <div className="double-block-content">
        {block.registered_utc && <p className="corner-statistics-note">Registrado: {dateTime(block.registered_utc)} · antes del primer inicio. Composición congelada al completar cinco.</p>}
        {block.incomplete_reason && <p className="corner-empty-sample">{block.incomplete_reason}. No se generan dobles ni inversión para este bloque.</p>}
        <h4>Selecciones</h4>
        <div className="double-match-list">{block.matches.map((match) => (
          <article key={match.event_id}>
            <strong>{match.home} – {match.away}</strong>
            <span>{dateTime(match.kickoff_utc)} · {match.league}</span>
            <small>Córners HT: {match.corners_ht ?? "—"} · {status(match.status)} · ID {match.event_id}</small>
          </article>
        ))}</div>
        {block.doubles.length > 0 && <>
          <h4>Las diez dobles · cuota teórica 4.00 · 1 u cada una</h4>
          <div className="results-table-wrap">
            <table className="results-table double-pair-table">
              <thead><tr><th>Doble</th><th>Resultado</th><th>Retorno</th><th>Beneficio</th></tr></thead>
              <tbody>{block.doubles.map((pair) => (
                <tr key={`${pair.first_event_id}-${pair.second_event_id}`}>
                  <td data-label="Doble"><strong>{names.get(pair.first_event_id)} + {names.get(pair.second_event_id)}</strong></td>
                  <td data-label="Resultado">{status(pair.status)}{pair.detail.includes("anulada") ? ` · ${pair.detail}` : ""}</td>
                  <td data-label="Retorno">{pair.return_units === null ? "—" : `${pair.return_units.toFixed(2)} u`}</td>
                  <td data-label="Beneficio">{pair.profit === null ? "—" : units(pair.profit)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="double-block-total">Beneficio liquidado del bloque: <strong>{units(block.profit)}</strong></p>
        </>}
      </div>
    </details>
  );
}

function DoubleSection({ title, note, section }: { title: string; note: string; section: Section }) {
  const evolution = section.summary.evolution.map((point) => ({
    date: new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short" }).format(new Date(point.date)),
    match: point.block.replace("retrospective-", "Bloque ").replace("prospective-", "Bloque "),
    cumulative: point.cumulative,
  }));
  return <section className="double-source-section">
    <div className="section-heading"><div><span className="section-kicker">{title}</span><h3>{title === "Retrospectivo" ? "Histórico inicial" : "Seguimiento futuro"}</h3></div></div>
    <p className="corner-statistics-note">{note}</p>
    <SummaryCards summary={section.summary} />
    <div className="corner-market-details"><div><h4>Beneficio acumulado</h4><CornerProfitChart points={evolution} label={`dobles ${title.toLowerCase()}`} /></div></div>
    <h4>Histórico de bloques</h4>
    <div className="double-block-list">{section.blocks.map((block) => <BlockDetails block={block} key={block.id} />)}</div>
  </section>;
}

export default function DoublesStatistics() {
  const counts = data.historical.source_counts;
  const excluded = data.historical.blocks.filter((block) => block.state === "INCOMPLETE")
    .reduce((total, block) => total + block.matches.length, 0);
  return <div className="double-statistics">
    <p className="corner-statistics-note">Seguimiento ficticio de los mismos picks HT. Cinco partidos distintos por bloque, diez dobles, cuota individual teórica {data.single_odds.toFixed(2)}, cuota doble {data.double_odds.toFixed(2)} e importe ficticio {data.stake_per_double.toFixed(0)} unidad por doble. No se realizan apuestas.</p>
    {counts && <p className="corner-statistics-note">Fuente local: {counts.local_selections} selecciones HT registradas, {counts.local_publications} publicadas individualmente. El histórico usa {counts.settled_at_cutoff} liquidadas del seguimiento, incluidas {counts.settled_unpublished_at_cutoff} que no llegaron a publicarse como picks individuales.</p>}
    <DoubleSection title="Retrospectivo" note={`Simulación inicial calculada desde los resultados originales del seguimiento. ${excluded} partidos de bloques incompletos quedan fuera del balance.`} section={data.historical} />
    <DoubleSection title="Prospectivo" note="Simulación prospectiva: bloques registrados antes del primer partido y congelados al llegar a cinco selecciones. Los pendientes no cuentan en beneficio ni ROI; un bloque iniciado incompleto nunca se rellena después." section={{ ...data.prospective, summary: prospectiveDoubleSummary() }} />
  </div>;
}
