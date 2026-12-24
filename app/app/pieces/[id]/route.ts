import { createClient } from "@/lib/supabase/server";

/** Ouvre le fichier d'une pièce par un lien signé, valable une minute. */
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Le layout ne protège pas une route : la session se vérifie ici.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Non connecté", { status: 401 });

  const { data: piece } = await supabase
    .from("pieces")
    .select("chemin")
    .eq("id", (await params).id)
    .maybeSingle();
  if (!piece?.chemin) return new Response("Fichier introuvable", { status: 404 });
  const { data } = await supabase.storage
    .from("pieces")
    .createSignedUrl(piece.chemin, 60);
  if (!data) return new Response("Fichier introuvable", { status: 404 });
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" },
  });
}
