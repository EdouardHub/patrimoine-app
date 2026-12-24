import { Suspense } from "react";
import type { Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/app/sidebar";
import { Toaster } from "@/components/ui/toaster";
import "./maquette.css";

const registre = Mona_Sans({
  variable: "--font-registre",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
});

export const viewport: Viewport = { themeColor: "#064638" };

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
    <div
      className={`${registre.variable} registre flex min-h-dvh flex-col lg:flex-row`}
    >
      <Sidebar email={user.email ?? ""} />
      <main className="min-w-0 flex-1 overflow-x-clip px-4 pt-5 pb-32 sm:px-8 lg:pt-6 lg:pb-14 print:p-0">
        <div className="mx-auto max-w-[80rem]">{children}</div>
      </main>
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </div>
  );
}
