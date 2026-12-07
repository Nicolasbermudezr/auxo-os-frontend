import type { NextConfig } from "next";

// Cabeceras de seguridad estáticas. La CSP (con nonce por petición) se aplica en src/proxy.ts.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  experimental: {
    serverActions: {
      // Evidencias de reposición (máx. 5 MB) y adjuntos del chat (hasta 3 de 5 MB), con margen para el multipart.
      bodySizeLimit: "16mb",
      allowedOrigins: process.env.AUXO_PUBLIC_ORIGIN ? [new URL(process.env.AUXO_PUBLIC_ORIGIN).host] : [],
    },
  },
};

export default config;
