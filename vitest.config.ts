import { defineConfig } from "vitest/config";

// Tests unitaires du moteur fiscal (TS pur, sans dépendance Next).
// Les fichiers lib/moteur/*.ts n'importent que des types et des utilitaires
// purs : ils tournent en environnement node, sans transformer React/Next.
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    globals: false,
  },
});
