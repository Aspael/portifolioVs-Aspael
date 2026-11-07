import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // No `next dev`, o Next bloqueia os scripts para origens que não sejam localhost.
  // Sem isto, abrir pelo IP da rede (ex.: no celular) carrega só o HTML: o React
  // não hidrata e tudo que depende de JS (Reveal, Handbook, habilidades...) some.
  // Vale só para desenvolvimento; não afeta o build de produção.
  allowedDevOrigins: ["192.168.0.100", "192.168.*.*", "10.*.*.*"],
  experimental: {
    agentFeedback: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "avatars.githubusercontent.com", pathname: "/u/**" }],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
