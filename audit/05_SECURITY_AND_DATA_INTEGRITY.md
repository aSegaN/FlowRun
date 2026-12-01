# 05 — Sécurité & intégrité des données

## A. Authentification & sessions — **Conforme vérifié**

| Contrôle | Constat | Preuve |
|---|---|---|
| Hachage mot de passe | scrypt N=32768, r=8, p=1, clé 64 o, sel 16 o aléatoire, `timingSafeEqual`, NFKC, format versionné | `src/lib/mdp.ts` |
| Jeton de session | 256 bits aléatoires ; **seule l'empreinte SHA-256 (avec pepper) est stockée** | `mdp.ts:genererJetonSession/empreinteJeton`, `session.ts` |
| Cookie | `httpOnly`, `sameSite=lax`, `secure` en production, `path=/`, expiration 12 h | `session.ts:ouvrirSession` |
| Révocation / expiration | Vérifiées à chaque lecture ; purge des sessions expirées | `session.ts:80-83`, `purgerSessionsExpirees` |
| Changement de mot de passe | Vérifie l'actuel, interdit la réutilisation, **révoque toutes les autres sessions**, tracé | `actions-auth.ts:changerMotDePasse` |
| Anti-brute force | Verrouillage 15 min après 5 échecs ; message d'erreur **constant** (pas d'énumération) | `actions-auth.ts:MAX_ECHECS` |
| Politique de mot de passe | ≥ 10 caractères, ≥ 3 classes | `mdp.ts:evaluerMotDePasse` |

**Réserves — toutes levées :** secret de session obligatoire hors développement (**AUD-002 ✅ V1**) ; verrouillage **par IP** ajouté + **temps de réponse égalisé** contre l'énumération (**AUD-006 ✅ V3** : `anti-bruteforce.ts`, `consommerTempsVerification`).

## B. Contrôle d'accès (RBAC) — **Conforme vérifié**

- **Double verrou obligatoire** : (1) module accessible (actif + non restreint pour les rôles) **et** (2) permission `ressource.action`. `src/lib/autorisation.ts`.
- **Toujours côté serveur** : `exigerPermission` (pages, redirige `/refus`), `exigerPermissionAction` (actions, lève `ErreurAutorisation`). **98** appels `exigerPermissionAction`, **18/18** fichiers d'actions gardés.
- **Routes API gardées** : les 4 routes vérifient session + permission ; la recherche transverse filtre chaque famille par permission (pas de fuite) ; `export` et `rapports` tracent les refus.
- **Documents** : contrôle `document.lire` + niveau **C3** réservé à `document.administrer` ; consultations C2/C3 tracées.
- **Masquage UI = confort**, pas protection : la couche serveur autorise. Vérifié par conception.

**Test de contournement interface → API :** les routes et actions re-vérifient systématiquement les droits, donc un appel direct (sans passer par l'UI) **est soumis au même contrôle**. ✅ *(vérifié par inspection ; à confirmer par un test d'intégration négatif — AUD-005.)*

**Réserve :** scoping documentaire RH par confidentialité seule (**AUD-004**).

## C. Séparation des fonctions sensibles — **Partiellement conforme**
- Achats : approbateur ≠ demandeur, en ligne (`achats/actions.ts:131`). ✅
- Maintenance : via helper `controleSeparationDesTaches`. ✅
- Commercial (émission de pièces) : **aucun contrôle**. 🟡
- Helper central **sous-utilisé** et docstring **sur-déclarée**. → **AUD-001**.

## D. Injection / XSS / CSRF
| Vecteur | Constat | Preuve |
|---|---|---|
| SQL injection | Prisma (requêtes paramétrées). **1 seul** usage de SQL brut : `VACUUM INTO '...'` avec échappement de quotes, chemin **non** contrôlé par l'utilisateur | `src/lib/sauvegarde.ts:73,102` |
| XSS stored/reflected | Pas d'`innerHTML` d'origine utilisateur ; **1 seul** `dangerouslySetInnerHTML` = script de thème **statique** | `layout.tsx:41`, `theme.tsx:14` |
| XSS via upload | Types dangereux (html/svg) **hors allowlist** ; `Content-Type` déduit de l'extension | `stockage.ts` |
| CSRF | Server Actions Next (vérification d'origine intégrée) + cookie `sameSite=lax` | `session.ts` |
| CSP | **Par nonce (AUD-010 ✅ V3)** : prod `default-src 'self'` + `script-src 'self' 'nonce-…' 'strict-dynamic'` + `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` ; dev assoupli (HMR) | `src/middleware.ts` |
| En-têtes | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, **HSTS** | `next.config.ts` |

## E. Téléversement de fichiers — **Conforme (réserve mineure)**
Allowlist 12 types, **8 Mo** max, **nom disque = UUID** (le nom d'origine ne touche jamais le FS), lecture/suppression via `path.basename` (anti-traversée), stockage **hors dossier public**, service **uniquement** via `/api/documents/[id]` (permission + confidentialité). Réserve levée : validation par **magic bytes** à l'upload (**AUD-011 ✅ V3** : `signatureCompatible`) — tout contenu trahissant l'extension est refusé ; `Content-Disposition: attachment` hors prévisualisation PDF/images.

## F. Intégrité de la base de données — **Conforme vérifié**

| Contrôle | Constat | Preuve |
|---|---|---|
| Modèles | 43 | `schema.prisma` |
| Index | **74** `@@index` | `grep -c @@index` |
| Unicité | **31** `@unique`/`@@unique` | idem |
| Clés étrangères | 58 relations ; `onDelete` : **25 Cascade / 29 SetNull / 4 Restrict** | idem |
| Atomicité | **44** `$transaction` sur 15 fichiers (créations multi-tables, numérotation, PV) | `grep $transaction` |
| Numérotation | Transactionnelle (`sequence.upsert` + `increment`) → **sans trou**, pas de consommation si rollback | `numerotation.ts:96-108` |
| Trop-perçu | Encaissement plafonné au reste dû (`montant > reste + 1` rejeté) | `finances/actions.ts:164` |
| Double facturation / annulation | Annulation refusée si encaissements imputés (« Annulez-les d'abord ») | `commercial/actions.ts:576` |
| Agrégations | `groupBy` batchés, pas de N+1 | `rapports.ts`, `reglement.ts` |

**Réserves :** concurrence SQLite non testée (**AUD-007**) ; `onDelete: SetNull` peut laisser des références sémantiquement « orphelines » (par conception) — à documenter.

## G. Journalisation & traçabilité — **Conforme**
Journal d'audit (`audit.ts`) sur création/modification/suppression/validation/annulation/connexion/échec/**accès refusé**/export/paramétrage ; variante transactionnelle (`tracerDans`) pour inclure la trace dans l'opération atomique ; acteur + IP + agent. Consultations de documents C2/C3 tracées. Refus d'export/accès tracés.

## Synthèse sécurité
**Posture nettement au-dessus de la moyenne.** Aucune faille critique exploitable démontrée. Les écarts de défense en profondeur (AUD-002, AUD-004, AUD-006, AUD-010, AUD-011) et le contrôle interne (AUD-001) sont **tous résolus** (V1–V3). La confirmation par **tests négatifs** (interface/API contournées → refus) est **produite** : intégration `api-documents` (401/403) et E2E navigateur (AUD-005 ✅ V2).
