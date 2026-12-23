import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { anneeDe, aujourdhui } from "@/lib/dates";
import { anneeDemandee, lireDossier } from "@/lib/donnees";
import { journalCsv } from "@/lib/export";

/** Le journal d'une année, à garder ou à donner à un comptable. */
export async function GET(request: NextRequest) {
  // Le layout ne protège pas une route : la session se vérifie ici.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Non connecté", { status: 401 });

  const jour = aujourdhui();
  const annee = anneeDemandee(
    request.nextUrl.searchParams.get("annee") ?? undefined,
    anneeDe(jour)
  );
  const { biens, suivi } = await lireDossier();
  return new Response(journalCsv(biens, suivi, annee, jour), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mes-biens-${annee}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
