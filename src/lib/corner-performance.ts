import picksData from "../../public/data/public_picks.json";
import resultsData from "../../public/data/public_results.json";
import doublesData from "../../public/data/public_corner_doubles.json";

export const HT_MARKET = "corners_ht_over45";
export const FT_MARKET = "corners_ft_over125";

export type CornerResult = {
  id: string | number; event_id?: string; market_key?: string;
  fecha: string; liga: string; local: string; visitante: string;
  mercado: string; cuota: number; estado: string; roi_tipo?: string;
};

export type CornerSummary = {
  name: string; total: number; won: number; lost: number; pending: number;
  void: number; hitRate: number | null; profit: number; roi: number | null;
  averageOdds: number | null;
};

export function normalizeCornerStatus(status: string) {
  const value = status.trim().toLowerCase();
  if (value === "acertado") return "won";
  if (value === "fallado") return "lost";
  return value;
}

export function cornerResults(): CornerResult[] {
  const unique = new Map<string, CornerResult>();
  for (const row of [...(resultsData as CornerResult[]), ...(picksData as CornerResult[])]) {
    if (row.market_key !== HT_MARKET) continue;
    const identity = row.event_id ? `${row.market_key}:${row.event_id}` : String(row.id);
    if (!unique.has(identity) || normalizeCornerStatus(row.estado) !== "pending") unique.set(identity, row);
  }
  return [...unique.values()];
}

export function cornerSummary(name: string, rows: CornerResult[]): CornerSummary {
  const won = rows.filter((row) => normalizeCornerStatus(row.estado) === "won");
  const lost = rows.filter((row) => normalizeCornerStatus(row.estado) === "lost");
  const pending = rows.filter((row) => ["pending", "pendiente", "active"].includes(normalizeCornerStatus(row.estado))).length;
  const voidCount = rows.filter((row) => ["void", "push", "canceled"].includes(normalizeCornerStatus(row.estado))).length;
  const settled = won.length + lost.length;
  const profit = won.reduce((sum, row) => sum + row.cuota - 1, 0) - lost.length;
  return { name, total: rows.length, won: won.length, lost: lost.length, pending, void: voidCount,
    hitRate: settled ? 100 * won.length / settled : null, profit,
    roi: settled ? 100 * profit / settled : null,
    averageOdds: rows.length ? rows.reduce((sum, row) => sum + row.cuota, 0) / rows.length : null };
}

export type DoubleSummary = typeof doublesData.prospective.summary;

export function prospectiveDoubleSummary(): DoubleSummary {
  return doublesData.prospective.summary;
}
