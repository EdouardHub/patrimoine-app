import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/*
  Next 16 : la convention `middleware.ts` est dépréciée, renommée `proxy.ts`
  (fonction exportée `proxy`). Rôle ici : rafraîchir la session Supabase
  sur chaque requête pour que les Server Components lisent un token valide.
*/
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Rafraîchit la session si nécessaire (ne pas supprimer : les Server
  // Components ne peuvent pas écrire les cookies eux-mêmes).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const routeProtegee = pathname === "/app" || pathname.startsWith("/app/");
  const routeAuth = pathname === "/connexion" || pathname === "/inscription";

  if (!user && routeProtegee) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search =
      pathname === "/app" ? "" : `?suivant=${encodeURIComponent(pathname)}`;
    return avecCookies(NextResponse.redirect(url), supabaseResponse);
  }

  if (user && routeAuth) {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    url.search = "";
    return avecCookies(NextResponse.redirect(url), supabaseResponse);
  }

  return supabaseResponse;
}

/** Recopie les cookies de session sur une réponse de redirection. */
function avecCookies(reponse: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => reponse.cookies.set(cookie));
  return reponse;
}

export const config = {
  matcher: [
    // Tout sauf les assets statiques et les images optimisées
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
