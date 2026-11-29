import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Radar Leads",
  description: "Encontre negócios sem site e acompanhe cada contato até fechar.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#157347" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
