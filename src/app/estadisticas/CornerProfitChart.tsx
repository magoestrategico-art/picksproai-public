"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { date: string; match: string; cumulative: number };

export default function CornerProfitChart({ points, label }: { points: Point[]; label: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!points.length) return <p className="corner-empty-sample">La gráfica aparecerá cuando haya resultados liquidados.</p>;
  if (!mounted) return <div className="chart-card chart-placeholder corner-profit-chart" aria-hidden="true" />;

  return (
    <div className="chart-card corner-profit-chart" role="img" aria-label={`Beneficio acumulado de ${label}`}>
      <div className="chart-canvas chart-canvas--line">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 12, right: 14, left: -12, bottom: 4 }}>
            <CartesianGrid stroke="rgba(148, 163, 184, .09)" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "#778498", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={30} />
            <YAxis tick={{ fill: "#778498", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => `${value}u`} />
            <ReferenceLine y={0} stroke="rgba(148, 163, 184, .3)" strokeDasharray="4 4" />
            <Tooltip
              contentStyle={{ background: "rgba(8, 13, 21, .96)", border: "1px solid rgba(148, 163, 184, .2)", borderRadius: 10, color: "#f3f6fb" }}
              formatter={(value) => [`${Number(value).toFixed(2)} u`, "Acumulado"]}
              labelFormatter={(value, payload) => payload?.[0]?.payload?.match ?? value}
            />
            <Line type="monotone" dataKey="cumulative" stroke="#4ade80" strokeWidth={3} dot={{ r: 2, fill: "#070b12", stroke: "#4ade80" }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
