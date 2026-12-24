"use client";

import { ajouterMois, anneeDe } from "@/lib/dates";
import { budget } from "@/lib/partie/budget";
import { etatBien, loyerCC } from "@/lib/partie/dire";
import {
  coutsAnnuels,
  dettes,
  jourDe,
  patrimoine,
  restantDu,
  valeurBien,
  valeurs,
  type Categorie,
  type ImpotLoyers,
  type Partie,
} from "@/lib/partie/etat";
import { DEBUT } from "@/lib/partie/monde";
import { cn } from "@/lib/utils";
import { Vers } from "./chemin";
import { Mur } from "./mur";
import { Defilant, Detail, eur, signe } from "./pieces";

/* Les comptes : un mois ordinaire, ce que l'on a, ce que l'on doit, année par année. */

export function VueComptes({ partie: e }: { partie: Partie }) {
  const b = budget(e);
  const lignes = [
    { libelle: "Revenus du travail", valeur: b.salaires },
    { libelle: "Loyers, charges comprises", valeur: b.loyers },
    { libelle: "Dépenses courantes", valeur: -b.vie },
    { libelle: "Se loger", valeur: -b.toit },
    { libelle: "Impôt sur le revenu", valeur: -b.impot },
    { libelle: "Prêts immobiliers", valeur: -b.prets },
    { libelle: "Autres mensualités", valeur: -b.dettes },
    { libelle: "Charges des biens loués", valeur: -b.charges },
  ].filter((l) => Math.abs(l.valeur) >= 1);
  const jour = jourDe(e);
  // Le mur ne montre que la pierre : ni épargne, ni crédit à la consommation.
  const du = e.biens.reduce((s, x) => s + restantDu(x, jour), 0);
  return (
    <div>
      <h1 className="titre text-[1.75rem] sm:text-[2rem]">Comptes</h1>
      <div className="j-duo mt-5">
        <section className="volet j-carte">
          <h2>Un mois ordinaire</h2>
          <Detail lignes={lignes} total={{ libelle: b.reste < 0 ? "Il manque" : "Il reste", valeur: b.reste }} ecrire={signe} />
          <p className="mt-3 text-[0.9375rem] text-muted-foreground">
            Taxes et assurances y sont lissées sur l&apos;année. L&apos;impôt sur les loyers vient en plus, en
            septembre.
          </p>
        </section>
        <section className="volet j-carte">
          <h2>Aujourd&apos;hui</h2>
          <Detail
            lignes={[
              { libelle: "Sur le compte", valeur: e.compte },
              { libelle: "Vos biens, au prix du marché", valeur: valeurs(e) },
              { libelle: "Ce que vous devez", valeur: -dettes(e) },
            ]}
            total={{ libelle: "En tout", valeur: patrimoine(e) }}
            ecrire={eur}
          />
          <Mur valeur={valeurs(e)} dette={du} className="mt-5" />
        </section>
      </div>

      {e.biens.length > 0 && (
        <section className="volet mt-5" aria-labelledby="biens">
          <h2 id="biens" className="px-5 pt-4 pb-1 text-[1.1875rem] font-[680]">
            Vos biens
          </h2>
          <Defilant nom="Vos biens">
            <table className="tableau">
              <thead>
                <tr>
                  <th scope="col">Bien</th>
                  <th scope="col" className="n">Vaudrait</th>
                  <th scope="col" className="n">Reste dû</th>
                  <th scope="col" className="n">Loyer et charges</th>
                  <th scope="col" className="n">Charges, par an</th>
                  <th scope="col" className="n">Passé par le compte</th>
                </tr>
              </thead>
              <tbody>
                {e.biens.map((x) => {
                  const f = e.fiches[x.id];
                  const an = coutsAnnuels(e, x);
                  const total = Object.values(f.cumul).reduce((s, v) => s + (v ?? 0), 0);
                  return (
                    <tr key={x.id}>
                      <th scope="row">
                        <Vers bien={x.id} className="lien">
                          {x.nom}
                        </Vers>
                        <span className="block text-[0.9375rem] font-normal text-muted-foreground">{etatBien(e, x).mot}</span>
                      </th>
                      <td className="n">{eur(valeurBien(e, x))}</td>
                      <td className="n">{eur(restantDu(x, jour))}</td>
                      <td className="n">{f.locataire ? eur(loyerCC(e, x)) : ""}</td>
                      <td className="n">{eur(an.taxe + an.copro + an.assurance)}</td>
                      <td className="n">{signe(total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Defilant>
        </section>
      )}

      <Annees partie={e} />
      <Impots impots={e.impots} />
    </div>
  );
}

/** L'état des comptes au 31 décembre de chaque année. */
function Annees({ partie: e }: { partie: Partie }) {
  const l = e.releves.filter((r) => r.mois % 12 === 11).toReversed();
  if (!l.length) return null;
  return (
    <section className="volet mt-5" aria-labelledby="annees">
      <h2 id="annees" className="px-5 pt-4 pb-1 text-[1.1875rem] font-[680]">
        Au 31 décembre
      </h2>
      <Defilant nom="Au 31 décembre">
        <table className="tableau">
          <thead>
            <tr>
              <th scope="col">Année</th>
              <th scope="col" className="n">Compte</th>
              <th scope="col" className="n">Biens</th>
              <th scope="col" className="n">Dettes</th>
              <th scope="col" className="n">En tout</th>
            </tr>
          </thead>
          <tbody>
            {l.map((r) => (
              <tr key={r.mois}>
                <th scope="row">{anneeDe(ajouterMois(DEBUT, r.mois))}</th>
                <td className={cn("n", r.compte < 0 && "text-destructive")}>{eur(r.compte)}</td>
                <td className="n">{r.valeur ? eur(r.valeur) : ""}</td>
                <td className="n">{r.dette ? eur(r.dette) : ""}</td>
                <td className="n font-semibold">{eur(r.compte + r.valeur - r.dette)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Defilant>
    </section>
  );
}

/** Une ligne par année et par façon de louer : les deux ne se déclarent pas ensemble. */
function Impots({ impots }: { impots: ImpotLoyers[] }) {
  const l = impots.filter((i) => i.foncier || i.meuble).toReversed();
  if (!l.length) return null;
  return (
    <section className="volet mt-5" aria-labelledby="impots">
      <h2 id="impots" className="px-5 pt-4 pb-1 text-[1.1875rem] font-[680]">
        Impôt sur les loyers
      </h2>
      <Defilant nom="Impôt sur les loyers">
        <table className="tableau">
          <thead>
            <tr>
              <th scope="col">Loyers de</th>
              <th scope="col">Location</th>
              <th scope="col" className="n">Reçus</th>
              <th scope="col" className="n">Imposés au micro</th>
              <th scope="col" className="n">Imposés au réel</th>
              <th scope="col" className="n">Payé en septembre</th>
            </tr>
          </thead>
          <tbody>
            {l.flatMap((i) => {
              const categories: [string, Categorie | null][] = [["Nue", i.foncier], ["Meublée", i.meuble]];
              const presentes = categories.filter((c): c is [string, Categorie] => c[1] != null);
              return presentes.map(([nom, c], k) => (
                <tr key={`${i.annee}-${nom}`} className={k > 0 ? "j-suivante" : undefined}>
                  <th scope="row">{i.annee}</th>
                  <td>{nom}</td>
                  <td className="n">{eur(c.recettes)}</td>
                  <td className="n">{c.micro != null ? eur(c.micro) : "Pas ouvert"}</td>
                  <td className="n">{c.reel < 0 ? `Déficit de ${eur(-c.reel)}` : eur(c.reel)}</td>
                  {k === 0 && (
                    <td className="n" rowSpan={presentes.length}>
                      {i.paye != null ? eur(i.paye) : "À venir"}
                    </td>
                  )}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </Defilant>
    </section>
  );
}
