# 04 — Validation sécurité & RBAC

## 1. CA-05 — Double verrou rétabli sur les 9 actions + traçage des refus

Les 9 actions (`projets/operations-actions.ts` ×4, `qhse/actions.ts` ×2,
`rh/actions.ts` ×2, `commercial/actions.ts` ×1) vérifiaient la permission mais
**pas le module**, et refusaient **silencieusement** (`return` sans message).

Correction : chaque contrôle manuel `lireSession()` + `permissions.has()` est
remplacé par `exigerPermissionAction("<permission>")` (module **et** permission).
`exigerPermissionAction` **trace** désormais chaque refus (`ACCES_REFUSE`) — ce
qui couvre d'un coup les ~98 gardes existantes. Plus aucune occurrence de
`lireSession()` hors `actions-auth.ts` et des routes API.

| Scénario | Attendu | Résultat |
|---|---|---|
| `changerStatutRisque`, module `qhse` inaccessible | refusé, risque non muté, refus journalisé | ✅ |
| `changerStatutRisque`, module + permission présents | appliqué | ✅ |
| `encaisserFacture`, module `commercial` inaccessible | refusé + `ACCES_REFUSE` journalisé | ✅ |

`tests/actions/rbac-refus.test.ts`.

## 2. CA-13 — Fin du fail-open

`lireSession` (`src/lib/session.ts`) accordait **tous** les modules non-noyau à un
utilisateur **sans rôle** (`idsRoles.size === 0 || …`). Clause retirée : un
utilisateur sans rôle n'accède plus qu'aux modules **noyau** (deny by default).
Le super administrateur conserve l'accès à tous les modules actifs.

## 3. CA-03 — Cloisonnement documentaire centralisé

Filtre unique `filtreDocumentsAutorises(session)` (`autorisation.ts`) : exclut les
C3 sauf `document.administrer`/super admin, et les pièces rattachées à un
collaborateur sauf droit RH. Appliqué à la **liste**, au **compteur de
pagination** et à l'**export** (session transmise à `charger`). Exports déjà
tracés (`EXPORT`). Prouvé : `tests/actions/documents-confidentialite.test.ts`.

## 4. CA-16 — En-têtes sur les fichiers servis par /api

La CSP globale (middleware) ne couvre pas `/api`. La réponse de
`/api/documents/[id]` pose désormais
`Content-Security-Policy: sandbox; default-src 'none'; img-src 'self' data:;
object-src 'none'; style-src 'unsafe-inline'`, en plus de `X-Content-Type-Options:
nosniff` et du `Content-Disposition: attachment` pour les types non
prévisualisables. Un PDF/HTML piégé ne peut exécuter aucun script. L'export CSV
(`/api/export`) sert déjà en `attachment` + `nosniff`.

## 5. CA-17 — Validation HEIC renforcée

`signatureCompatible("heic", …)` exige, au-delà de la boîte `ftyp` (offset 4), une
**marque de format HEIF** à l'offset 8 (`heic`, `heix`, `mif1`, `heif`…). Un
fichier MP4/MOV renommé (`isom`, `qt `) est refusé. `tests/regressions.test.ts`.

## 6. CA-15 — Exemption super-administrateur de la séparation des tâches

`controleSeparationDesTaches` (`autorisation.ts`) **exempte le super
administrateur** du contrôle « créateur ≠ validateur ». Fonctionnement réel :
quand le super admin valide une pièce qu'il a lui-même créée, l'opération est
**autorisée mais tracée** (message dédié dans le résultat du contrôle).

- **Risque** : concentration des pouvoirs sur un compte unique (fréquent en PME :
  le gérant est souvent seul administrateur). Un super admin peut émettre et
  valider une même pièce financière.
- **Justification** : sans cette exemption, une PME mono-administrateur serait
  bloquée. Le compromis retenu est l'**exception explicite et tracée** plutôt que
  l'interdiction.
- **Recommandation de gouvernance** (hors code) : réserver le rôle super admin à
  une seule personne, créer des comptes nominatifs distincts pour la saisie et la
  validation courantes, et **réviser périodiquement** les traces `ACCES_REFUSE` et
  les validations super-admin au journal d'audit.

## 7. Permissions — matrice

La matrice rôle × permission reste générée depuis la source unique du catalogue
(`docs/PERMISSIONS.md`, `scripts/generer-permissions.ts`). Les corrections CA-05
/CA-13 ne modifient pas les permissions, seulement leur **application** serveur.
