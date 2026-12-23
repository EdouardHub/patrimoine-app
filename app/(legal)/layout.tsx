import { Feuille } from "@/components/etabli/matieres";
import { PagePublique } from "@/components/etabli/page-publique";

/** Pages légales : une seule feuille, lisible, dans la coquille publique. */
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PagePublique className="max-w-4xl">
      <Feuille as="article" className="redaction !max-w-none sm:px-12 sm:py-11">
        <div className="max-w-[44rem]">{children}</div>
      </Feuille>
    </PagePublique>
  );
}
