import type { Metadata } from "next";
import Link from "next/link";
import { statSync } from "node:fs";
import path from "node:path";
import picksData from "../../public/data/public_picks.json";
import { cornerResults, cornerSummary, prospectiveDoubleSummary, FT_MARKET } from "../lib/corner-performance";

export const metadata: Metadata = {
  title: { absolute: "PicksProAI | Pronósticos de fútbol con estadísticas verificables" },
  description: "Picks de fútbol activos basados en análisis estadístico, probabilidades y valor esperado positivo.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "PicksProAI | Pronósticos de fútbol con estadísticas verificables",
    description: "Consulta picks de fútbol activos basados en datos, probabilidades y valor esperado.",
    url: "/",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "PicksProAI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PicksProAI | Pronósticos de fútbol con estadísticas verificables",
    description: "Picks de fútbol activos basados en datos, probabilidades y valor esperado.",
    images: ["/og-image.png"],
  },
};

type Pick = {
  id: string | number;
  fecha: string;
  liga: string;
  local: string;
  visitante: string;
  mercado: string;
  seleccion: string;
  cuota: number;
  probabilidad: number;
  ev: number;
  categoria: string;
  estado: string;
  cuota_tipo?: string;
  roi_tipo?: string;
  market_key?: string;
};

const picks = picksData as Pick[];
const dataFiles = ["public_picks.json", "public_results.json", "public_corner_doubles.json"];
const latestDataUpdate = new Date(Math.max(...dataFiles.map((file) =>
  statSync(path.join(process.cwd(), "public", "data", file)).mtimeMs
)));
const lastUpdated = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
}).format(latestDataUpdate).replace(",", "");

const formatDate = (date: string) => {
  const parsedDate = new Date(date.includes("T") ? date : `${date}T12:00:00`);

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    ...(date.includes("T") && { hour: "2-digit", minute: "2-digit" }),
  }).format(parsedDate);
};

const formatPercentage = (value: number, signed = false) =>
  `${signed && value >= 0 ? "+" : ""}${new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)} %`;

export default function Home() {
  const publicPicks = picks.filter((pick) => pick.market_key !== FT_MARKET);
  const individual = cornerSummary("Over 4.5 córners HT individual", cornerResults());
  const doubles = prospectiveDoubleSummary();
  const performanceCards = [
    { title: "OVER 4.5 CÓRNERS HT", mode: "Individual — Cuota 2.00", simulated: false,
      profit: individual.profit, roi: individual.roi, hitRate: individual.hitRate,
      won: individual.won, lost: individual.lost, pending: individual.pending, total: individual.total },
    { title: "OVER 4.5 CÓRNERS HT", mode: "Dobles — Cuota teórica 4.00", simulated: true,
      profit: doubles.profit, roi: doubles.roi, hitRate: doubles.hit_rate,
      won: doubles.won, lost: doubles.lost, pending: doubles.pending, total: doubles.doubles_total },
  ];
  return (
    <main>
      <header className="hero">
        <div className="hero__glow" />
        <div className="container hero__content">
          <span className="eyebrow"><i /> Inteligencia aplicada al deporte</span>
          <h1>Picks Pro <span>AI</span></h1>
          <p>Predicciones deportivas basadas en datos históricos.</p>
          <div className="hero-actions">
            <Link className="button-link" href="/resultados">Ver resultados</Link>
            <Link className="button-link button-link--secondary" href="/estadisticas">Ver estadísticas</Link>
          </div>
        </div>
      </header>

      <div className="container content">
        <section className="corner-home-section" aria-labelledby="corner-home-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Seguimiento de córners</span>
              <h2 id="corner-home-title">Rendimiento público de córners</h2>
            </div>
            <span className="last-updated"><i /> Última actualización: {lastUpdated}</span>
          </div>
          <div className="corner-home-grid">
            {performanceCards.map((card) => (
              <article className="corner-home-card" key={card.mode}>
                <span className="section-kicker">{card.title}</span>
                <h3>{card.mode}</h3>
                {card.simulated && <p className="corner-home-note">Simulación prospectiva. El histórico retrospectivo se muestra por separado en Estadísticas.</p>}
                <div className="corner-home-metrics">
                  <div><span>Beneficio acumulado</span><strong className={card.profit >= 0 ? "positive" : "negative"}>{card.profit >= 0 ? "+" : ""}{card.profit.toFixed(2)} u</strong></div>
                  <div><span>ROI</span><strong>{card.roi === null ? "—" : formatPercentage(card.roi, true)}</strong></div>
                  <div><span>Acierto</span><strong>{card.hitRate === null ? "—" : formatPercentage(card.hitRate)}</strong></div>
                  <div><span>Ganados</span><strong>{card.won}</strong></div>
                  <div><span>Perdidos</span><strong>{card.lost}</strong></div>
                  <div><span>Pendientes</span><strong>{card.pending}</strong></div>
                  <div><span>Total</span><strong>{card.total}</strong></div>
                </div>
                <Link className="corner-home-link" href="/estadisticas">Ver seguimiento y resultados →</Link>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="picks-title" className="picks-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Selecciones</span>
              <h2 id="picks-title">Picks activos</h2>
            </div>
            <span className="pick-count">{publicPicks.length} disponibles</span>
          </div>

          {publicPicks.length > 0 ? (
            <div className="picks-grid">
              {publicPicks.map((pick) => (
                <article className="pick-card" key={pick.id}>
                  <div className="pick-card__top">
                    <div>
                      <span className="category">{pick.categoria}</span>
                      <span className="league">{pick.liga}</span>
                    </div>
                    <span className="status"><i /> {pick.estado}</span>
                  </div>

                  <p className="date">{formatDate(pick.fecha)}</p>
                  <h3>{pick.local} <span>vs</span> {pick.visitante}</h3>

                  <div className="selection">
                    <span>{pick.mercado}</span>
                    <strong>{pick.seleccion}</strong>
                  </div>

                  <div className="pick-metrics">
                    <div><span>{pick.cuota_tipo === "CUOTA_ESTANDAR_ESTIMADA" ? "Cuota estándar estimada" : "Cuota"}</span><strong>{pick.cuota.toFixed(2)}</strong></div>
                    <div><span>Probabilidad</span><strong>{pick.probabilidad}%</strong></div>
                    <div><span>EV</span><strong className="positive">+{pick.ev.toFixed(2)}%</strong></div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty-state">Actualmente no hay picks activos.</p>
          )}
        </section>
      </div>

    </main>
  );
}
