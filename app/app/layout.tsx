import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/app/sidebar";
import { Toaster } from "@/components/ui/toaster";

/** Espace connecté. Le proxy redirige déjà, cette vérification est la ceinture de sécurité. */
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion");
  }

  return (
    <div className="flex min-h-dvh">
      <Sidebar email={user.email ?? ""} />
      <main className="min-w-0 flex-1 px-4 pt-20 pb-24 sm:px-6 md:px-10 md:pt-10 md:pb-16">
        {children}
      </main>
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </div>
  );
}
