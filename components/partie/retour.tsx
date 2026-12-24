"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";

/*
  Le chemin du retour, pour qui a un compte. La session se devine à son cookie :
  les pages du jeu restent statiques, et ne chargent pas de quoi se connecter.
*/

const SESSION = /(?:^|; )sb-[^=;]+-auth-token(?:\.\d+)?=/;
const jamais = () => () => {};

export function RetourMesBiens() {
  const connecte = useSyncExternalStore(
    jamais,
    () => SESSION.test(document.cookie),
    () => false
  );
  if (!connecte) return null;
  return (
    <Link href="/app" className="j-retour">
      Mes biens
    </Link>
  );
}
