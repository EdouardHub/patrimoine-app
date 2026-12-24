import { useId } from "react";
import { cn } from "@/lib/utils";

/*
  Champs non contrôlés d'un formulaire du registre : le navigateur tient la
  saisie, le serveur la valide. Une aide seulement quand une convention le
  demande ; l'erreur vient du serveur et prend sa place.
*/

interface Base {
  nom: string;
  libelle: string;
  aide?: React.ReactNode;
  erreur?: string;
  className?: string;
}

function Cadre({
  id,
  libelle,
  aide,
  erreur,
  className,
  children,
}: Omit<Base, "nom"> & { id: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-[0.9375rem] font-semibold">
        {libelle}
      </label>
      {children}
      {(erreur || aide) && (
        <p
          id={`${id}-aide`}
          role={erreur ? "alert" : undefined}
          className={cn(
            "mt-1 text-[0.875rem] leading-snug",
            erreur ? "font-semibold text-destructive" : "text-muted-foreground"
          )}
        >
          {erreur ?? aide}
        </p>
      )}
    </div>
  );
}

const relie = (id: string, p: Pick<Base, "aide" | "erreur">) => ({
  id,
  "aria-describedby": p.erreur || p.aide ? `${id}-aide` : undefined,
  "aria-invalid": p.erreur ? (true as const) : undefined,
});

/** Un nombre de la base, tel qu'on l'écrit : « 1250,5 ». */
export function enSaisie(v: number | null | undefined): string {
  return v == null ? "" : String(v).replace(".", ",");
}

export function Montant({
  defaut,
  suffixe = "€",
  requis,
  focus,
  ...p
}: Base & {
  defaut?: number | null;
  suffixe?: string;
  requis?: boolean;
  /** Prend la main à l'affichage : réservé à une saisie qui en suit une autre. */
  focus?: boolean;
}) {
  const id = useId();
  return (
    <Cadre id={id} {...p}>
      <div className="relative">
        <input
          {...relie(id, p)}
          name={p.nom}
          defaultValue={enSaisie(defaut)}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={focus}
          required={requis}
          className={cn(
            "champ-input tabular-nums",
            suffixe.length > 2 ? "!pr-16" : "!pr-9"
          )}
        />
        <span className="legende pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
          {suffixe}
        </span>
      </div>
    </Cadre>
  );
}

export function Texte({
  defaut,
  requis,
  autoComplete = "off",
  placeholder,
  suggestions,
  ...p
}: Base & {
  defaut?: string | null;
  requis?: boolean;
  autoComplete?: string;
  placeholder?: string;
  /** Déjà saisis ailleurs : proposés, jamais imposés. */
  suggestions?: string[];
}) {
  const id = useId();
  return (
    <Cadre id={id} {...p}>
      <input
        {...relie(id, p)}
        name={p.nom}
        defaultValue={defaut ?? ""}
        required={requis}
        autoComplete={autoComplete}
        placeholder={placeholder}
        list={suggestions?.length ? `${id}-liste` : undefined}
        className="champ-input"
      />
      {suggestions && suggestions.length > 0 && (
        <datalist id={`${id}-liste`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </Cadre>
  );
}

/** Texte de plusieurs lignes ; sa hauteur suit la saisie là où le navigateur le permet. */
export function Paragraphe({
  defaut,
  lignes = 3,
  ...p
}: Base & { defaut?: string | null; lignes?: number }) {
  const id = useId();
  return (
    <Cadre id={id} {...p}>
      <textarea
        {...relie(id, p)}
        name={p.nom}
        defaultValue={defaut ?? ""}
        rows={lignes}
        className="champ-input block !h-auto resize-y py-2.5 leading-snug [field-sizing:content]"
      />
    </Cadre>
  );
}

export function DateSaisie({
  defaut,
  requis,
  max,
  onChange,
  ...p
}: Base & {
  defaut?: string | null;
  requis?: boolean;
  max?: string;
  onChange?: (v: string) => void;
}) {
  const id = useId();
  return (
    <Cadre id={id} {...p}>
      <input
        {...relie(id, p)}
        type="date"
        name={p.nom}
        defaultValue={defaut ?? ""}
        required={requis}
        max={max}
        onChange={onChange && ((e) => onChange(e.target.value))}
        className="champ-input"
      />
    </Cadre>
  );
}

export function Liste({
  defaut,
  options,
  onChange,
  requis,
  ...p
}: Base & {
  defaut?: string | null;
  options: readonly (readonly [valeur: string, libelle: string])[];
  onChange?: (v: string) => void;
  requis?: boolean;
}) {
  const id = useId();
  return (
    <Cadre id={id} {...p}>
      <select
        {...relie(id, p)}
        name={p.nom}
        defaultValue={defaut ?? ""}
        required={requis}
        onChange={onChange && ((e) => onChange(e.target.value))}
        className="champ-input"
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Cadre>
  );
}

export function Case({
  nom,
  libelle,
  defaut,
  onChange,
  className,
}: {
  nom: string;
  libelle: string;
  defaut?: boolean;
  onChange?: (v: boolean) => void;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold",
        className
      )}
    >
      <input
        type="checkbox"
        name={nom}
        value="oui"
        defaultChecked={defaut}
        onChange={onChange && ((e) => onChange(e.target.checked))}
        className="size-5 flex-none accent-[#0a6b53]"
      />
      {libelle}
    </label>
  );
}
