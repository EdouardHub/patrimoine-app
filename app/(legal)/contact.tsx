import { URL_CONTACT } from "@/lib/site";

/** Comment joindre l'éditeur, partout où une page légale le demande. */
export function LienContact() {
  return (
    <a href={URL_CONTACT} target="_blank" rel="noopener noreferrer">
      son profil GitHub
    </a>
  );
}
