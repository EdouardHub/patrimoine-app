export function Footer() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-block h-5 w-5 rounded bg-secondary" />
            <span className="text-sm font-bold">Mes biens</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Informations données à titre indicatif, ne constituant pas un
            conseil fiscal personnalisé.
          </p>
        </div>
      </div>
    </footer>
  );
}
