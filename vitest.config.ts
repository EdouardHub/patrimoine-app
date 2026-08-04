import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitaires du moteur fiscal (TS pur, sans dépendance Next).
// Les fichiers lib/moteur/*.ts n'importent que des types et des utilitaires
// purs : ils tournent en environnement node, sans transformer React/Next.
const racine = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Même alias « @/ » que tsconfig.json : vitest ne lit pas les paths de
  // TypeScript, il faut les lui redonner pour tester un module qui les utilise.
  resolve: {
    alias: { "@": racine },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    globals: false,
  },
});
