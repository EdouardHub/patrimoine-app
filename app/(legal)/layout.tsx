import { ScrollNavbar } from "@/components/ui/scroll-navigation-menu";
import { Footer } from "@/components/ui/footer";

/*
  Coquille commune aux pages légales (mentions légales, confidentialité) :
  navbar + article lisible centré + footer, cohérent avec les pages publiques
  (guides, landing).
*/
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <ScrollNavbar />
      <main className="flex-1 pt-16">
        <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          {children}
        </article>
        <Footer />
      </main>
    </>
  );
}
