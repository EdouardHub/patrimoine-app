import { parseMontant } from "./format";
import { dateValide } from "./dates";

/*
  Lecture d'un formulaire côté serveur. Une action se joint par simple requête :
  rien de ce qui vient du navigateur n'est tenu pour valide. Un champ vide donne
  null ; un champ invalide est refusé et nommé, jamais effacé en silence.
*/

export type Erreurs = Record<string, string>;

export type Resultat<T = object> =
  | ({ ok: true } & T)
  | { ok: false; erreur: string; champs?: Erreurs };

export class Lecteur {
  readonly erreurs: Erreurs = {};
  constructor(private readonly donnees: FormData) {}

  private brut(nom: string): string {
    const v = this.donnees.get(nom);
    return typeof v === "string" ? v.trim() : "";
  }

  montant(nom: string, max = 100_000_000): number | null {
    const v = parseMontant(this.brut(nom));
    if (v == null) return null;
    if (Number.isNaN(v) || v < 0 || v > max) {
      this.erreurs[nom] = "Valeur invalide.";
      return null;
    }
    return Math.round(v * 1000) / 1000;
  }

  texte(nom: string, longueur = 200): string | null {
    return this.brut(nom).slice(0, longueur) || null;
  }

  date(nom: string): string | null {
    const v = this.brut(nom);
    if (v === "") return null;
    if (!dateValide(v)) {
      this.erreurs[nom] = "Date invalide.";
      return null;
    }
    return v;
  }

  choix<T extends string>(nom: string, valeurs: readonly T[]): T | null {
    const v = this.brut(nom);
    return (valeurs as readonly string[]).includes(v) ? (v as T) : null;
  }

  coche(nom: string): boolean {
    return this.brut(nom) === "oui";
  }

  exiger(nom: string, valeur: unknown, message: string) {
    if (valeur == null && !(nom in this.erreurs)) this.erreurs[nom] = message;
  }

  get valide(): boolean {
    return Object.keys(this.erreurs).length === 0;
  }

  /** Le refus à renvoyer au formulaire. */
  refus(): Resultat<never> {
    return {
      ok: false,
      erreur: "Certains champs sont à corriger.",
      champs: this.erreurs,
    };
  }
}
