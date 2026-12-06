# 01 — Synthèse de la remédiation post-contre-audit

**Produit :** FlowNRG ERP (FlowRun). **Point de départ :** contre-audit indépendant
**72,3/100, Grade S rejeté**, 4 P1 / 5 P2 / 8 P3, conditions éliminatoires 1, 3, 4
non levées. **Contraintes respectées :** SQLite conservée, aucun PostgreSQL, aucun
déploiement, aucune donnée métier altérée, rapports historiques conservés.

## Risques éliminés (prouvés par test sur server actions réelles)

- **Trop-perçu / sur-paiement (CA-01, P1)** — plafonds rendus **atomiques**
  (verrou-écriture SQLite + recalcul en transaction + garde-fou + réessai).
  Preuve décisive : **4 encaissements concurrents de 100 000 sur une facture de
  100 000 → 1 seul règlement** ; idem côté fournisseur.
- **Avoirs non plafonnés (CA-02, P1)** — plafond porté sur le **reste imputable** ;
  plus de crédit fictif, plus de marge projet négative silencieuse.
- **Fuite de métadonnées C3 / RH en liste et export (CA-03, P1)** — filtre de
  session **centralisé** appliqué à la liste, la pagination et l'export.
- **Destruction de pièces probantes (CA-04, P1)** — suppression définitive
  refusée sur les justificatifs d'opérations validées ; purge réservée à l'admin
  GED ; aucun fichier détruit en cas de refus.
- **Actions sous-protégées (CA-05, P2)** — double verrou (module ∧ permission)
  rétabli sur 9 actions ; **tout refus est désormais journalisé** (couvre ~98 gardes).
- **Fail-open (CA-13)** — un utilisateur sans rôle n'accède plus qu'au noyau.

## Fiabilité, preuve et finitions

- **Tests applicatifs réels (CA-06)** — harnais + 6 suites de Server Actions,
  démarche red→green sur les P1. `npx vitest run` → **223 tests**.
- **Concurrence réelle (CA-09)** — `connection_limit=1` retiré ; pool réel + réessai.
- **Accessibilité (CA-07)** — `--accent` porté au contraste AA ; audit axe élargi
  à 22 pages + clavier + restitution d'erreurs (résultat dans `06`).
- **CI honnête + git local (CA-08)** — étape d'audit informative (ne prétend plus
  à une conformité non vérifiée) ; dépôt versionné localement.
- **CA-10/11/12/16/17** — banc corrigé ; lien équipement ; justificatif de dépense
  intégré à la GED ; CSP sandbox sur fichiers servis ; signature HEIC renforcée.
- **CA-14/15** — historique préservé + addendum daté ; exemption super-admin
  documentée.

## Bilan des statuts (détail : `02`)

**17/17 VALIDÉE** après les finitions de preuve (CA-06 : couverture de code
mesurée + seuils CI ; CA-13 : `calculerModulesAccessibles` testé ; CA-16 :
en-têtes du fichier servi testés). **0 CORRIGÉE À VÉRIFIER, 0 EN COURS,
0 BLOQUÉE. Les 4 anomalies P1 sont VALIDÉE.** Seul reste un item de
**démonstration** non blocant : l'E2E métier UI écran-par-écran.

## Limites persistantes (détail : `07`)

Vulnérabilités d'outillage de build acceptées et documentées ; remboursements
clients hors modèle ; performance mesurée localement ; ISO/SYSCOHADA hors champ
technique. **Le Grade S ne s'auto-déclare pas** : voir `08` pour l'aptitude à un
nouveau contre-audit.
