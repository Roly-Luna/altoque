import path from "node:path";
import type { NextConfig } from "next";

// El proyecto Next.js vive en /frontend, pero el backend (/backend/src) y el
// código compartido (/shared) forman parte de la MISMA aplicación. La raíz de
// Turbopack y del trazado de archivos es la raíz del repositorio para que esos
// módulos se compilen dentro del mismo proceso.
const repoRoot = path.resolve(import.meta.dirname, "..");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  turbopack: { root: repoRoot },
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "pg"],
  typedRoutes: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
