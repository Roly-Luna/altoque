import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { MetricsBeacon } from "@/components/metrics-beacon";
import { Toaster } from "@/components/toast";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: "Al Toque Fútbol — partidos y torneos con pago por Yape o Plin", template: "%s · Al Toque Fútbol" },
  description: "Organiza tu partido o torneo, comparte el link y recibe los pagos por Yape o Plin. Sin que tus jugadores creen cuenta.",
  icons: { icon: "/icon.svg" },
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
