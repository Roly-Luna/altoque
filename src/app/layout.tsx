import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { MetricsBeacon } from "@/components/metrics-beacon";
import { Toaster } from "@/components/toast";
import { env } from "@/server/env";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "Al Toque Fútbol — partidos y torneos con pago por Yape o Plin", template: "%s · Al Toque Fútbol" },
  description: "Organiza tu partido o torneo, comparte el link y recibe los pagos por Yape o Plin. Sin que tus jugadores creen cuenta.",
  icons: { icon: "/icon.svg" },
  // Vista previa al compartir por WhatsApp, Instagram o Facebook. El título y el texto salen de cada página.
  metadataBase: new URL(env().APP_URL ?? "https://altoque-futbol.amplify.app"),
  openGraph: { siteName: "Al Toque Fútbol", locale: "es_PE", type: "website", images: [{ url: "/compartir.jpg", width: 1200, height: 630, alt: "Al Toque Fútbol: crea tu versus y cobra por Yape o Plin" }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3faf5" },
    { media: "(prefers-color-scheme: dark)", color: "#07150e" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT pone data-theme en <html> antes de que React hidrate.
    <html lang="es-PE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <Toaster />
        <MetricsBeacon />
      </body>
    </html>
  );
}
