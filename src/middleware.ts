import { NextResponse, type NextRequest } from "next/server";

/**
 * CSP par nonce (AUD-010). Chaque requête HTML reçoit un nonce unique :
 *  - en production, `script-src 'self' 'nonce-…' 'strict-dynamic'` — seuls les
 *    scripts portant le nonce (ceux de Next + le script de thème) s'exécutent ;
 *  - en développement, la politique est assouplie (`unsafe-eval`/`unsafe-inline`)
 *    pour ne pas casser le rechargement à chaud de Next.
 *
 * Next lit le nonce depuis l'en-tête CSP de la requête et l'applique
 * automatiquement à ses propres scripts ; le layout l'ajoute au script de thème.
 * Les routes API, les assets statiques et les images optimisées sont exclus.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";

  const scriptSrc = dev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`;

  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next détecte le nonce dans cet en-tête de requête pour l'appliquer à ses scripts.
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Tout le HTML applicatif, hors API (téléchargements binaires), assets Next,
    // images optimisées et ressources de marque.
    "/((?!api|_next/static|_next/image|marque|favicon.ico).*)",
  ],
};
