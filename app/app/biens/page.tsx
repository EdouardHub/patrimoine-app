import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Building2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Bien } from "@/lib/types";
import { CarteBien } from "@/components/biens/carte-bien";

export const metadata: Metadata = {
  title: "Mes biens — Mes biens",
};

export default async function PageBiens() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("biens")
    .select("*")
    .order("created_at", { ascending: false });

  const biens = (data ?? []) as Bien[];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mes biens</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {biens.length === 0
              ? "Aucun bien pour l'instant."
              : `${biens.length} bien${biens.length > 1 ? "s" : ""} suivi${
                  biens.length > 1 ? "s" : ""
                }.`}
          </p>
        </div>
        <Link
          href="/app/biens/nouveau"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
        >
          <Plus className="h-4 w-4" />
          Ajouter un bien
        </Link>
      </div>

      {biens.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-white/15 p-12 text-center">
          <span className="inline-flex rounded-2xl bg-white/5 p-4 text-zinc-400">
            <Building2 className="h-8 w-8" />
          </span>
          <p className="mx-auto mt-5 max-w-md text-sm text-muted-foreground">
            Ajoutez votre premier bien, parking, garage, box ou appartement,
            pour suivre sa rentabilité, son cash-flow et son régime fiscal.
            La saisie est guidée et chaque champ est expliqué.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {biens.map((bien) => (
            <CarteBien key={bien.id} bien={bien} />
          ))}
        </div>
      )}
    </div>
  );
}
