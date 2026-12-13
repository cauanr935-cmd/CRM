import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Os demais cabeçalhos de segurança são postos pelo `src/proxy.ts` (a CSP usa nonce por requisição).
  poweredByHeader: false,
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
