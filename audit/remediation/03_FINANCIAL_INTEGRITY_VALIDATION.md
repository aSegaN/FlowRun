# 03 — Validation de l'intégrité financière

Preuves de correction des défauts d'invariante financière (CA-01, CA-02) et de
conservation (CA-04). Tous les tests appellent **les server actions réelles**
(harnais `tests/actions/_harnais.ts`), sur base SQLite isolée, **pool réel**
(pas de `connection_limit=1` — CA-09).

## 1. Stratégie d'atomicité retenue (CA-01)

Le simple déplacement du contrôle dans `$transaction` ne suffit pas sous SQLite :
une transaction interactive démarre en mode DEFERRED, deux transactions
concurrentes liraient le même « déjà réglé ». Stratégie implémentée
(`reglement.ts` / `paiement-achat.ts`) :

1. **Écriture-verrou d'abord** : la transaction met à jour la facture
   (`resteImputableVerrouille` / `resteAPayerVerrouille`) *avant* toute lecture
   d'agrégat → elle prend le verrou RESERVED/EXCLUSIVE ; la transaction
   concurrente attend, puis lit l'état à jour.
2. **Recalcul du reste dû dans la transaction**, juste avant l'écriture ; refus
   (`ErreurMetier` → rollback) si dépassement.
3. **Garde-fou d'invariante** dans `recalculerReglementFacture` /
   `recalculerPaiementFacture` : rejet si `totalRegle > totalTTC + 1`.
4. **Réessai** (`executerAvecReessais`) sur conflit de verrou `SQLITE_BUSY` ; un
   refus métier n'est jamais réessayé.

## 2. CA-01 — Plafond d'encaissement/paiement atomique

| Scénario (server action réelle) | Attendu | Résultat |
|---|---|---|
| `encaisserFacture` 60 000 sur facture 100 000 | accepté, réglé = 60 000 | ✅ |
| `encaisserFacture` 150 000 sur facture 100 000 | refusé | ✅ |
| **`encaisserFacture` × 4 en // sur facture 100 000** | **1 succès, 3 refus, réglé = 100 000** | ✅ |
| `payerFournisseur` 40 000 sur facture 100 000 | accepté | ✅ |
| **`payerFournisseur` × 4 en // sur facture 100 000** | **1 succès, payé = 100 000** | ✅ |

`tests/actions/finances-encaissement.test.ts`, `tests/actions/achats-paiement.test.ts`.
Le test de 4 appels parallèles **échouait** sur le code d'origine (contrôle hors
transaction) et **passe** après correction.

## 3. CA-02 — Avoirs plafonnés sur le reste imputable

Plafond porté sur `totalTTC − déjà réglé (encaissements + avoirs)`, calculé sous
verrou. Règle métier conservatrice **documentée** : une facture déjà soldée par
encaissement ne peut recevoir d'avoir supplémentaire (il impliquerait un
remboursement, non modélisé) — refus explicite plutôt que crédit fictif.

| Scénario | Attendu | Résultat |
|---|---|---|
| 1ᵉ avoir TOTAL sur facture 100 000 non encaissée | accepté | ✅ |
| 2ᵉ avoir TOTAL sur la même facture | refusé ; imputé = 100 000 | ✅ |
| Avoir sur facture déjà soldée par encaissement | refusé (message « remboursement non géré ») | ✅ |
| Encaissement 70 000 puis avoir 50 000 | avoir refusé (reste imputable 30 000) ; avoir 30 000 accepté | ✅ |

`tests/actions/commercial-avoir.test.ts`. Invariante vérifiée :
`Σ encaissements + Σ avoirs ≤ totalTTC`. Le chiffre d'affaires projet ne peut
plus devenir négatif du fait d'avoirs excédentaires.

## 4. CA-04 — Protection des pièces justificatives

`supprimerDocument` refuse désormais la suppression définitive d'un document
rattaché à une opération validée (facture client émise, facture fournisseur,
dossier RH) ; la purge d'un document non probant est réservée à l'administration
de la GED ; en cas de refus **aucun fichier n'est détruit**.

| Scénario | Attendu | Résultat |
|---|---|---|
| Suppression d'un justificatif rattaché à un projet facturé | refus, ligne conservée | ✅ |
| Suppression d'une pièce de dossier RH | refus | ✅ |
| Purge par un profil non-admin GED | refus (archivage seul) | ✅ |
| Purge d'un document non probant par l'admin GED | autorisée | ✅ |

`tests/actions/documents-suppression.test.ts`.

## 5. Numérotation & concurrence (AUD-007 / CA-09)

Test rejoué **sans** `connection_limit=1` (pool réel) : 5 attributions parallèles
→ aucun doublon, aucun trou ; 5 créations parallèles → contrainte `@unique`
jamais violée. La résistance repose sur le réessai applicatif, pas sur une
sérialisation artificielle. `tests/integration/concurrence.test.ts`.

## 6. Ce qui reste hors périmètre (documenté)

- **Remboursements** : non modélisés. L'avoir sur facture soldée est refusé
  (règle conservatrice). L'introduction d'un flux de remboursement (mouvement de
  SORTIE lié à un avoir) est une évolution produit, pas une correction d'anomalie.
- **Contraintes `CHECK` en base** : les invariantes restent applicatives
  (atomicité + garde-fou). SQLite ne les exprime pas nativement ici ; le risque
  est couvert par le verrouillage + les tests de concurrence.
