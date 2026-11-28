import type { NextConfig } from "next";

const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  // El navegador habla con /api/* en este mismo dominio y Next lo reenvía a la API en Render.
  // Así la cookie de sesión es del mismo sitio (sin problemas de cookies de terceros).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
