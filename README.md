# Mes biens

Suivi de biens locatifs (parking, garage, box, appartement vide ou meublé) : ce qui rentre, ce qui sort, ce qui arrive bientôt, et ce qu'il faut déclarer.

En ligne : https://patrimoine-app-opal.vercel.app

## Ce que fait l'application

- **Patrimoine** : valeur estimée, capital restant dû et trésorerie de chaque bien.
- **Loyers et dépenses** : pointage mois par mois et journal daté, achats regroupés par chantier, export CSV.
- **Calendrier** : grille au mois pour la courte durée (séjours, ménages, achats), frise sur douze mois pour un bail.
- **Fiscal** : la déclaration remplie d'après les saisies de l'année, dans l'ordre des imprimés (2042, 2044, base du 2033-B), avec ce qu'il reste à compléter. Un régime n'est signalé que s'il manque ou s'il coûte.
- **Mise en location** : pièces exigées selon le type, l'âge et la commune du bien, fichiers et dates de validité ; annonce, bail, état des lieux, inventaire et caution préparés à partir de la fiche.
- **Sans compte** : simulateur d'achat et guides sourcés.

Les calculs fiscaux et les modèles de contrat sont indicatifs et n'ont pas été relus par un professionnel. Les valeurs sont rangées par année de revenus dans `lib/moteur/millesimes.ts`.

## Lancer le projet

Il faut Node 22.12 ou plus récent et un projet [Supabase](https://supabase.com).

```bash
npm ci
npm run dev
```

Créer un fichier `.env.local` à la racine :

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Appliquer ensuite les fichiers de `supabase/migrations/` dans l'ordre. Chaque table est protégée par des règles d'accès par ligne : un compte ne lit et n'écrit que ses propres données.

## Vérifier

```bash
npm run check   # types et lint
npm test        # moteur fiscal, calendrier, suivi
npm run build
```

Les deux premières commandes tournent sur chaque pull request.

## Organisation

| Dossier | Contenu |
|---|---|
| `app/` | Pages : site public, authentification, espace connecté sous `app/app/` |
| `components/` | Interface, par domaine (`suivi`, `calendrier`, `fiscal`, `biens`…) |
| `lib/moteur/` | Calculs fiscaux, sans dépendance à l'interface |
| `lib/` | Suivi, calendrier, échéances, export, accès aux données |
| `supabase/migrations/` | Schéma de la base |

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Supabase, Vitest.

## Composants tiers

- `components/liquid-glass/` : kit sous licence MIT, voir `components/liquid-glass.LICENSE`.
- `public/types/avenir.png` : Fluent Emoji de Microsoft, licence MIT, voir `public/types/LICENCE.md`.

Le reste, code et illustrations, n'est pas publié sous licence libre.
