import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Les binaires Prisma ne doivent pas etre bundles par Turbopack/Webpack.
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  experimental: {
    // Les Server Actions portent des pieces jointes (justificatifs, PV).
    serverActions: { bodySizeLimit: "8mb" },
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // HSTS : ignoré en HTTP, actif dès que l'app est servie en HTTPS.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // La CSP complète (par nonce) est posée par `src/middleware.ts` (AUD-010) :
          // elle doit varier par requête, ce que `headers()` statique ne permet pas.
        ],
      },
    ];
  },
};

export default nextConfig;
