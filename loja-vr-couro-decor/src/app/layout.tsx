import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NOME, SLOGAN, site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${NOME} | ${SLOGAN}`, template: `%s | ${NOME}` },
  description:
    "Cintos, carteiras, bolsas, selaria e decoração rústica em couro e madeira. Veja as peças e fale com a VR Couro e Decor.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: NOME,
    title: `${NOME} | ${SLOGAN}`,
    description: "Artigos de couro e decorações rústicas.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${NOME}, ${SLOGAN}` }],
  },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5ede0" },
    { media: "(prefers-color-scheme: dark)", color: "#1c100a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
