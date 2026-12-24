"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChartNoAxesColumn, House, Landmark, MapPinned, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { moisEnMots } from "@/lib/partie/dire";
import type { Partie } from "@/lib/partie/etat";
import { avancer, enAttente, repondre } from "@/lib/partie/mois";
import { cn } from "@/lib/utils";
import { VueAnnonces } from "./annonces";
import { VueBanque } from "./banque";
import { PanneauBien } from "./bien";
import { aller, useLieu, Vers, type Lieu, type Vue } from "./chemin";
import { VueComptes } from "./comptes";
import { Nouvelles, Question } from "./courrier";
import { Fin } from "./fin";
import { Frise } from "./frise";
import { jouer, useMagasin, type Sauvegarde } from "./magasin";
import { Plateau } from "./plateau";
import { VueVous } from "./vie";
import { Bandeau } from "./vous";

/*
  La table de jeu. Le temps n'avance que si on le lui demande ; il s'arrête à la
  première décision, et dès qu'on ouvre un autre écran.
*/

const DELAIS = [1700, 850, 260];

const ECRANS: { vue: Vue; titre: string; icone: typeof House }[] = [
  { vue: "quartier", titre: "Quartier", icone: House },
  { vue: "annonces", titre: "Annonces", icone: MapPinned },
  { vue: "banque", titre: "Banque", icone: Landmark },
  { vue: "comptes", titre: "Comptes", icone: ChartNoAxesColumn },
  { vue: "vous", titre: "Vous", icone: UserRound },
];

export function Jeu() {
  const { pret, jeu, perdu } = useMagasin();
  if (!pret) return <div className="j-table" aria-busy="true" />;
  if (!jeu) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <Image src="/miniatures/terrain.webp" width={640} height={640} sizes="288px" alt="" className="size-64" />
        <h1 className="titre text-3xl">Aucune partie en cours</h1>
        <p className="text-muted-foreground">
          Les parties sont gardées dans ce navigateur, et seulement là.
        </p>
        <Link href="/jeu" className="bouton">
          Choisir une vie
        </Link>
      </main>
    );
  }
  if (jeu.partie.terminee) return <Fin jeu={jeu} />;
  return <Table jeu={jeu} perdu={perdu} />;
}

const cleDe = (l: Lieu) => [l.vue, l.bien, l.annonce].join("|");

function Table({ jeu, perdu }: { jeu: Sauvegarde; perdu: boolean }) {
  const e = jeu.partie;
  const lieu = useLieu();
  const ici = cleDe(lieu);
  // Le temps se déroule pour l'écran où on l'a lancé : en changer l'arrête.
  const [lance, setLance] = useState<string | null>(null);
  const [vitesse, setVitesse] = useState(1);
  const joue = lance === ici;
  const attend = enAttente(e);

  const basculer = useCallback(() => setLance((l) => (l === ici ? null : ici)), [ici]);
  const unMois = useCallback(() => {
    setLance(null);
    jouer(avancer);
  }, []);

  useEffect(() => {
    if (!joue || attend) return;
    const t = setTimeout(() => {
      if (document.hidden) setLance(null);
      else jouer(avancer);
    }, DELAIS[vitesse]);
    return () => clearTimeout(t);
  }, [joue, attend, vitesse, e]);

  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.defaultPrevented) return;
      const cible = ev.target instanceof Element ? ev.target : null;
      if (cible?.closest("input, select, textarea, dialog")) return;
      const m = e.courrier[0];
      if (m && /^[1-9]$/.test(ev.key)) {
        const c = m.choix[Number(ev.key) - 1];
        if (c && !c.ferme) jouer((x) => repondre(x, m.id, c.cle));
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        unMois();
      } else if (ev.key === " " && !cible?.closest("a, button, summary")) {
        ev.preventDefault();
        basculer();
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [e, basculer, unMois]);

  const bien = lieu.vue === "quartier" ? (e.biens.find((b) => b.id === lieu.bien) ?? null) : null;

  return (
    <div className="j-table">
      <Entete vue={lieu.vue} attend={attend} />
      <main className="j-corps">
        <p role="status" className="sr-only">
          {attend ? `Décision à prendre : ${e.courrier[0].titre}` : joue ? "" : moisEnMots(e.mois)}
        </p>
        {perdu && (
          <p role="alert" className="volet mb-3 px-4 py-3 font-semibold text-destructive">
            Ce navigateur ne garde pas la partie : elle sera perdue en fermant la page.
          </p>
        )}
        <Bandeau partie={e} />
        {lieu.vue === "quartier" ? (
          <div className="j-plan">
            <h1 className="sr-only">Votre quartier, {moisEnMots(e.mois)}</h1>
            <Plateau partie={e} choisi={bien?.id ?? null} />
            <aside className="j-cote" aria-label="Ce qui arrive">
              {attend ? (
                <Question partie={e} />
              ) : bien ? (
                <PanneauBien key={bien.id} partie={e} bien={bien} fermer={() => aller({}, false)} />
              ) : (
                <Nouvelles partie={e} />
              )}
            </aside>
          </div>
        ) : (
          <div className="j-page">
            {attend && <Question partie={e} large />}
            <Ecran partie={e} lieu={lieu} />
          </div>
        )}
      </main>
      <div className="j-pied">
        <Frise
          partie={e}
          joue={joue}
          vitesse={vitesse}
          attend={attend}
          basculer={basculer}
          unMois={unMois}
          regler={setVitesse}
        />
        <nav className="j-onglets" aria-label="Écrans du jeu">
          {ECRANS.map(({ vue, titre, icone: Icone }) => (
            <Vers key={vue} vue={vue} aria-current={lieu.vue === vue ? "page" : undefined}>
              <Icone aria-hidden="true" />
              {titre}
            </Vers>
          ))}
        </nav>
      </div>
    </div>
  );
}

function Ecran({ partie, lieu }: { partie: Partie; lieu: Lieu }) {
  switch (lieu.vue) {
    case "annonces":
      return <VueAnnonces partie={partie} lieu={lieu} />;
    case "banque":
      return <VueBanque partie={partie} />;
    case "comptes":
      return <VueComptes partie={partie} />;
    default:
      return <VueVous partie={partie} />;
  }
}

function Entete({ vue, attend }: { vue: Vue; attend: boolean }) {
  const calme = useReducedMotion();
  return (
    <header className="j-entete">
      <Link href="/jeu" className="j-marque" title="Vos vies">
        Pierre à pierre
      </Link>
      <nav aria-label="Écrans">
        {ECRANS.map((x) => {
          const actif = vue === x.vue;
          return (
            <Vers key={x.vue} vue={x.vue} aria-current={actif ? "page" : undefined}>
              {actif && (
                <motion.span
                  layoutId="j-plaque"
                  aria-hidden="true"
                  className="j-plaque"
                  transition={calme ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <span className={cn("relative", x.vue === "quartier" && attend && "j-appel")}>{x.titre}</span>
            </Vers>
          );
        })}
      </nav>
    </header>
  );
}
