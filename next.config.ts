import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Écrans d'avant le recentrage sur le suivi : les anciens liens arrivent au
  // plus proche. Non permanent, un navigateur ne doit pas les mémoriser.
  async redirects() {
    return [
      { source: "/app/biens", destination: "/app", permanent: false },
      { source: "/app/foyer", destination: "/app/fiscal", permanent: false },
      {
        source: "/app/biens/:id/simulations",
        destination: "/app/biens/:id/revente",
        permanent: false,
      },
      {
        source: "/app/biens/:id/declaration",
        destination: "/app/fiscal",
        permanent: false,
      },
      {
        source: "/app/fiscal/declaration",
        destination: "/app/fiscal",
        permanent: false,
      },
      { source: "/premium", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
