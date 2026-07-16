"use client";

import * as React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatEuros } from "@/lib/format";

/*
  Cash-flow mensuel projeté dans le temps, en euros d'aujourd'hui.
  On ne projette AUCUNE revalorisation de loyer ni de charges (pas d'inflation
  inventée) : le seul évènement modélisé est la fin du crédit. Quand la
  dernière mensualité tombe, elle disparaît du cash-flow, qui monte d'un cran.
  D'où une courbe en escalier (stepAfter) : plat pendant le crédit, saut à
  l'année de remboursement, plat ensuite.
*/

function InfoBulle(props: {
  active?: boolean;
  label?: string | number;
  payload?: { value?: number | string }[];
}) {
  const { active, label, payload } = props;
  if (!active || !payload || payload.length === 0) return null;
  const v = payload[0]?.value;
  const valeur = typeof v === "number" ? v : 0;
  return (
    <div className="rounded-lg border border-border bg-[#141414] px-3.5 py-2.5 shadow-xl">
      <div className="text-xs text-muted-foreground">Année {label}</div>
      <div
        className={`mt-0.5 text-sm font-semibold tabular-nums ${
          valeur < 0 ? "text-red-400" : "text-emerald-400"
        }`}
      >
        {formatEuros(valeur, { signe: true })}/mois
      </div>
    </div>
  );
}

export function CourbeCashFlow({
  pendant,
  apres,
  dureeAnnees,
}: {
  pendant: number;
  apres: number;
  dureeAnnees: number;
}) {
  const n = Math.max(1, Math.round(dureeAnnees));
  const finProjection = n + 6;
  const donnees: { annee: number; cf: number }[] = [];
  for (let annee = 1; annee <= finProjection; annee++) {
    donnees.push({ annee, cf: annee <= n ? pendant : apres });
  }

  // Le domaine inclut toujours zéro pour que le passage au positif se voie.
  const bas = Math.min(0, pendant, apres);
  const haut = Math.max(0, pendant, apres);
  const marge = Math.max(20, (haut - bas) * 0.15);

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={donnees}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="cfPositif" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="annee"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#71717a", fontSize: 11 }}
            tickFormatter={(v: number) => `An ${v}`}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "#71717a", fontSize: 11 }}
            width={64}
            domain={[bas - marge, haut + marge]}
            tickFormatter={(v: number) => `${Math.round(v)} €`}
          />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.18)" />
          <ReferenceLine
            x={n}
            stroke="rgba(52,211,153,0.5)"
            strokeDasharray="4 4"
            label={{
              value: "Crédit soldé",
              position: "insideTopRight",
              fill: "#34d399",
              fontSize: 11,
            }}
          />
          <Tooltip
            content={<InfoBulle />}
            cursor={{ stroke: "rgba(255,255,255,0.12)" }}
          />
          <Area
            type="stepAfter"
            dataKey="cf"
            stroke="#34d399"
            strokeWidth={2}
            fill="url(#cfPositif)"
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
