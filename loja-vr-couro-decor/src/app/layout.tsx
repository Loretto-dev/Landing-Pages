import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NOME, SLOGAN, site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${NOME} | ${SLOGAN}`, template: `%s | ${NOME}` },
  description:
    "Peças em couro legítimo, feitas à mão por artesãos brasileiros: cintos, carteiras, bolsas e decoração. Conheça a VR Couro e Decor.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: NOME,
    title: `${NOME} | ${SLOGAN}`,
    description: "Couro legítimo, feito à mão por artesãos brasileiros.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${NOME}, ${SLOGAN}` }],
  },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2ece1" },
    { media: "(prefers-color-scheme: dark)", color: "#14100c" },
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
