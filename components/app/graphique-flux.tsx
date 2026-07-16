"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatEuros } from "@/lib/format";

/*
  Flux annuels par bien : loyers encaissés vs sorties (charges + crédit).
  Style DA : barres neutres (blanc cassé / gris), grille discrète, aucun
  accent de couleur, l'information vient du contraste.
*/

export interface FluxBien {
  nom: string;
  loyers: number;
  sorties: number;
}

function InfoBulle(props: {
  active?: boolean;
  label?: string | number;
  payload?: { dataKey?: string | number; value?: number | string }[];
}) {
  const { active, label, payload } = props;
  if (!active || !payload || payload.length === 0) return null;

  const valeur = (cle: string) => {
    const entree = payload.find((p) => p.dataKey === cle);
    return typeof entree?.value === "number" ? entree.value : 0;
  };
  const loyers = valeur("loyers");
  const sorties = valeur("sorties");
  const reste = loyers - sorties;

  return (
    <div className="rounded-lg border border-border bg-[#141414] px-3.5 py-3 shadow-xl">
      <div className="text-xs font-medium">{label}</div>
      <dl className="mt-2 space-y-1 text-xs tabular-nums">
        <div className="flex justify-between gap-6">
          <dt className="text-muted-foreground">Loyers</dt>
          <dd className="font-medium">{formatEuros(loyers)}</dd>
        </div>
        <div className="flex justify-between gap-6">
          <dt className="text-muted-foreground">Sorties</dt>
          <dd className="font-medium">{formatEuros(sorties)}</dd>
        </div>
        <div className="flex justify-between gap-6 border-t border-border pt-1">
          <dt className="text-muted-foreground">Reste</dt>
          <dd className={`font-semibold ${reste < 0 ? "text-red-400" : ""}`}>
            {formatEuros(reste, { signe: true })}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function GraphiqueFlux({ donnees }: { donnees: FluxBien[] }) {
  return (
    <div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={donnees}
            barGap={6}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.06)" />
            <XAxis
              dataKey="nom"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#a3a3a3", fontSize: 12 }}
              interval={0}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#71717a", fontSize: 11 }}
              tickFormatter={(v: number) =>
                `${v.toLocaleString("fr-FR")} €`
              }
              width={70}
            />
            <Tooltip
              content={<InfoBulle />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar
              dataKey="loyers"
              name="Loyers"
              fill="#e4e4e7"
              radius={[4, 4, 0, 0]}
              maxBarSize={44}
            />
            <Bar
              dataKey="sorties"
              name="Sorties"
              fill="#52525c"
              radius={[4, 4, 0, 0]}
              maxBarSize={44}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Légende statique, plus sobre que celle de Recharts */}
      <div className="mt-3 flex items-center gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#e4e4e7]" />
          Loyers encaissés
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#52525c]" />
          Sorties (charges + crédit)
        </span>
      </div>
    </div>
  );
}
