import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "AUXO OS",
  description: "Plataforma de gestión y automatización de AUXO Consulting",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
