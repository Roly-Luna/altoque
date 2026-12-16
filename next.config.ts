import type { NextConfig } from "next";

// Configuración mínima: Amplify compila con `adapter-nextjs build` (ver amplify.jsonc),
// que produce la carpeta .amplify/ con el bundle de despliegue. No usar `output`.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg", "tesseract.js"],
  outputFileTracingIncludes: {
    "/api/e/*/pagos": [
      "./node_modules/@tesseract.js-data/spa/4.0.0_best_int/*",
      "./node_modules/tesseract.js/src/**",
      "./node_modules/tesseract.js-core/*.wasm.js",
    ],
  },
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
