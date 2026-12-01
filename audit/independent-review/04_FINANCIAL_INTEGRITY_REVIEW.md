# 04 — Intégrité financière et conservation des données

> Axe 2 du mandat. Toutes les simulations ont été conduites sur des **bases SQLite jetables**
> (`<scratch>/contre-audit.db`, base E2E `/tmp/flowrun-e2e/e2e.db`), créées par `prisma db push` puis
> détruites. **Aucune donnée métier réelle n'a été lue, écrite ni altérée.** Le code applicatif n'a
> pas été modifié : les scénarios **reproduisent à l'identique la séquence d'opérations** des server
> actions, ligne par ligne, afin que le résultat soit imputable au produit et non au test.

---

## 1. Questions du mandat — réponses directes

| Question | Réponse | Qualif. |
|---|---|:---:|
| Une facture validée ou émise peut-elle être supprimée physiquement ? | **Non.** Aucun `pieceVente.delete` / `pieceAchat.delete` dans `src/`. L'annulation se fait par statut (`ANNULEE`), le numéro est conservé. | **FV** |
| Les références et justificatifs restent-ils accessibles ? | **Non garanti.** `supprimerDocument` détruit définitivement la ligne **et le fichier sur disque**, sans vérifier si la pièce est un justificatif rattaché à une opération validée (**CA-04, P1**). | **DI** |
| Un paiement peut-il perdre son rattachement historique ? | **Pas par l'application** (aucune suppression de facture). Hors application, le `SetNull` détacherait le mouvement, mais le **numéro de facture est dénormalisé dans son libellé**, ce qui préserve une piste d'audit. | **RRA** |
| Les avoirs, annulations et corrections préservent-ils l'historique ? | L'historique est préservé (aucune suppression), **mais les avoirs ne sont pas plafonnés cumulativement** : des avoirs supérieurs à la facture sont enregistrables et invisibles (**CA-02, P1**). | **DI** |
| Les contraintes SQLite empêchent-elles les incohérences ? | **Partiellement.** Les contraintes d'unicité et de clé étrangère tiennent (31 `@unique`, 58 relations, 4 `Restrict`). Mais **aucune contrainte `CHECK`** ne borne les montants réglés : les invariantes financières reposent uniquement sur le code applicatif. | **DPC** |
| Les transactions sont-elles atomiques et les opérations critiques idempotentes ? | **Atomicité : FV** (44 `$transaction`, rollback de numérotation prouvé). **Idempotence du recalcul de règlement : FV.** Mais **les contrôles d'invariante sont hors transaction**, donc non atomiques (**CA-01, P1**). | **DPC** |
| Les numérotations et les soldes résistent-ils aux opérations concurrentes ? | **Numérotation : FV** (transactionnelle, `upsert` + `increment`, sans trou). **Soldes : DI** — le plafond de règlement est contournable en concurrence. | **DPC** |

---

## 2. CA-01 (P1) — Le plafond anti trop-perçu n'est pas atomique

### 2.1 Le défaut dans le code

`src/app/(app)/finances/actions.ts`, `encaisserFacture` :

```ts
const dejaRegle = await montantRegleFacture(facture.id);      // ← ligne 163, HORS transaction
const reste = facture.totalTTC - dejaRegle;
if (v.montant > reste + 1) { return { erreurs: { montant: … } }; }   // ← ligne 165-168, contrôle

await prisma.$transaction(async (tx) => {                      // ← ligne 175, DANS la transaction
  const numero = await attribuerNumero(tx, "MOUVEMENT", v.date);
  await tx.mouvement.create({ … montant: v.montant … });
  await recalculerReglementFacture(tx, facture.id);
});
```

Entre la lecture (163) et l'écriture (175), **rien ne verrouille la facture**. Le contrôle est donc
une **validation consultative**, pas une invariante de base de données. Le même schéma est présent
côté fournisseur — où l'enjeu est une **sortie de trésorerie réelle** :
`src/app/(app)/achats/actions.ts:390-396` puis `:396` (`payerFactureAchat`).

Aucune contrainte `CHECK` ni index partiel ne borne la somme des mouvements imputés dans le schéma
(`prisma/schema.prisma`, modèle `Mouvement` lignes 752-792).

### 2.2 Démonstration

Scénario reproduisant la séquence exacte de `encaisserFacture`, sur base jetable. Facture de
**100 000 F CFA**, quatre demandes d'encaissement de 100 000 F CFA chacune.

**Variante A — 4 connexions indépendantes, `Promise.all` nu** (aucun ordonnancement artificiel) :
```
[V-A 4 connexions / Promise.all] encaissements=4  total=400000  TTC=100000  trop-percu=300000
                                 -> PLAFOND CONTOURNE
```

**Variante B — lectures puis écritures** (entrelacement possible dès que deux requêtes arrivent dans
la fenêtre de latence de la lecture) :
```
   V-B restes lus par les 4 requêtes : [100000,100000,100000,100000]
[V-B lectures puis ecritures] encaissements=4  total=400000  TTC=100000  trop-percu=300000
                             -> PLAFOND CONTOURNE
   statut de la facture apres trop-percu : EMISE (aucun recalcul declenche)
```

**Variante C — un seul client Prisma, `Promise.all` nu** : `plafond tenu`. La sérialisation fortuite
du pool a fait lire `reste = 0` à trois des quatre requêtes. **Ce résultat négatif est rapporté** : la
course est réelle mais **non systématique**.

### 2.3 La concurrence requise existe-t-elle dans l'application ?

Question décisive, car l'application n'instancie qu'**un seul** `PrismaClient`
(`src/lib/prisma.ts:8-12`) et son `DATABASE_URL` ne fixe **aucun** `connection_limit`
(`.env`: `file:/Users/…/.flowrun-local/data/flowrun.db`). Mesure directe :

```
cpus = 14
1 requête : 312 ms
4 en //   : 303 ms   (ratio 0,97×)
→ le client unique exécute les requêtes EN PARALLÈLE (pool > 1 connexion)
```

**Oui.** Le pool comporte plusieurs connexions et SQLite en mode WAL autorise les lectures
concurrentes. La condition d'exploitation est donc présente **dans la configuration réelle**.

À l'inverse, le test officiel de concurrence tourne sous
`?connection_limit=1&socket_timeout=20` (`tests/integration/chemin-base.ts:24`), **avec le
commentaire assumé** *« sérialise les écritures sur une seule connexion »*. Les conditions du test
sont donc **plus favorables que la réalité** (CA-09, P2).

### 2.4 Déclenchement en exploitation

| Vecteur | Possible ? |
|---|---|
| Double-clic sur « Valider l'encaissement » | **Non** — `BoutonSoumettre` désactive le bouton via `useFormStatus` (`components/ui/bouton.tsx:71`) |
| Deux onglets ouverts sur la même facture | **Oui** |
| Deux utilisateurs encaissant la même facture simultanément | **Oui** |
| Rechargement puis resoumission du formulaire | **Oui** |
| Rejeu ou forge de la requête POST de la server action | **Oui** |

La protection effective est donc **côté interface** — ce que la doctrine de sécurité du projet
lui-même récuse : *« Masquage UI = confort, pas protection : la couche serveur autorise »*
(`audit/05` §B). Le contrôle serveur, lui, reste consultatif.

### 2.5 Qualification

| Champ | Valeur |
|---|---|
| **Identifiant** | CA-01 |
| **Sévérité** | **P1 — Majeure** |
| **Cause probable** | Contrôle d'invariante placé hors de la transaction qui l'applique (lecture-puis-écriture non sérialisée) |
| **Preuve** | Simulation ci-dessus ; `finances/actions.ts:163-175` ; `achats/actions.ts:390-396` ; mesure de parallélisme du pool |
| **Impact métier** | Trésorerie et comptes clients faux ; côté fournisseur, **décaissement supérieur au dû** ; aucune alerte, aucun recalcul de statut déclenché |
| **Reproductibilité** | **Systématique** en laboratoire (variantes A et B) ; en exploitation, exige deux requêtes concurrentes sur la même pièce |
| **Recommandation** | Déplacer lecture **et** contrôle **dans** la `$transaction`, puis re-vérifier le reste dû avant l'écriture et lever si dépassement. Ajouter un contrôle de cohérence post-écriture dans `recalculerReglementFacture` (rejet si `totalRegle > totalTTC + 1`). |
| **Test de validation** | Test d'intégration appelant **la server action réelle** 4 fois en parallèle sur une facture soldée : exactement 1 succès, 3 refus, `somme(mouvements) ≤ totalTTC`. Idem pour `payerFactureAchat`. |

---

## 3. CA-02 (P1) — Les avoirs cumulés ne sont plafonnés par rien

### 3.1 Le défaut dans le code

`src/app/(app)/commercial/actions.ts`, `creerAvoir` :

```ts
if (!peutCreerAvoir(facture.type, facture.statut)) { … }   // autorise EMISE, PARTIELLE, PAYEE, EN_RETARD
…
const montantTTC = v.mode === "TOTAL" ? facture.totalTTC : (v.montantTTC ?? 0);
if (montantTTC <= 0 || montantTTC > facture.totalTTC) {    // ← ligne 502 : SEUL contrôle
  return { erreurs: { montantTTC: "Montant d'avoir invalide…" } };
}
```

Le plafond compare le montant au total **brut** de la facture. Il ne somme **ni les avoirs déjà
émis, ni les encaissements déjà reçus**. Le nombre d'avoirs n'est pas borné, et `peutCreerAvoir`
(`src/lib/ventes.ts:224-226`) accepte explicitement le statut `PAYEE`.

Conséquence en aval : `recalculerReglementFacture` (`src/lib/reglement.ts:36`) additionne
encaissements **et** avoirs, puis `statutReglement` (`src/lib/ventes.ts:195-196`) renvoie `PAYEE` dès
que `reste <= 0` et **borne le reste affiché à 0**. Le dépassement est donc **mathématiquement
absorbé et visuellement effacé**.

### 3.2 Démonstration — aucune concurrence requise

```
Facture FAC-2026-0004 — TTC 100 000, statut EMISE

1. Encaissement 100 000        -> réglé=100000  statut=PAYEE
2. Avoir TOTAL 100 000 ACCEPTE -> réglé=200000  statut=PAYEE  reste affiché=0
3. Avoir TOTAL 100 000 ACCEPTE -> réglé=300000  statut=PAYEE  reste affiché=0
4. Avoir TOTAL 100 000 ACCEPTE -> réglé=400000  statut=PAYEE  reste affiché=0

--- État final ---
Facture TTC          : 100000
Encaissé             : 100000
Avoirs émis          : 3 pour 300000 F CFA
Total imputé (réglé) : 400000
VERDICT : AVOIRS CUMULES SUPERIEURS A LA FACTURE (plafond non cumulatif)
```

Trois clics successifs, aucune manipulation technique, **aucune concurrence**. C'est le défaut le
plus grave du lot : déterministe, trivial à déclencher, et **silencieux**.

### 3.3 Propagation aux états financiers

Les avoirs non annulés sont agrégés sans borne dans :
- `src/lib/rapports.ts:84` et `:273` — chiffre d'affaires et rapports commerciaux ;
- `src/lib/rentabilite.ts:42` — marge réelle par projet.

Trois avoirs de 100 000 sur une facture de 100 000 **retranchent 300 000 F CFA** du chiffre
d'affaires et de la marge du projet, pour une facture réellement encaissée. Le chiffre d'affaires
d'un projet peut devenir **négatif** sans qu'aucun écran ne le signale.

### 3.4 Qualification

| Champ | Valeur |
|---|---|
| **Identifiant** | CA-02 |
| **Sévérité** | **P1 — Majeure** |
| **Cause probable** | Plafond exprimé par rapport au total de la facture et non au **reste imputable** (`totalTTC − déjà réglé − avoirs existants`) |
| **Preuve** | Simulation ci-dessus ; `commercial/actions.ts:500-503` ; `ventes.ts:224-226` ; `ventes.ts:195-196` ; `reglement.ts:30-36` |
| **Impact métier** | Chiffre d'affaires et créances faussés ; crédit client fictif ; marge projet erronée ; **anomalie invisible** (statut `PAYEE`, reste 0) |
| **Reproductibilité** | **100 %, déterministe**, en 3 opérations consécutives |
| **Recommandation** | Plafonner l'avoir au **reste imputable** calculé **dans la transaction** : `montantTTC ≤ totalTTC − montantRegleFacture()`. Interdire ou encadrer explicitement l'avoir sur facture `PAYEE`. Ajouter un garde-fou dans `recalculerReglementFacture` rejetant `totalRegle > totalTTC + 1`. Exposer un indicateur « sur-imputation » sur la fiche facture. |
| **Test de validation** | Appel de la server action `creerAvoir` réelle : le 2ᵉ avoir total sur une facture déjà soldée doit être **refusé** ; invariante `somme(encaissements) + somme(avoirs) ≤ totalTTC` vérifiée après chaque opération. |

---

## 4. CA-04 (P1) — Destruction définitive de pièces justificatives

`src/app/(app)/documents/actions.ts:114-137`, `supprimerDocument` :

```ts
const session = await exigerPermissionAction("document.annuler");
const document = await prisma.document.findUnique({ where: { id } });
if (document.archiveLe === null) { return { message: "Archivez d'abord…" }; }

await prisma.document.delete({ where: { id } });   // ← ligne 123 : suppression DÉFINITIVE
await supprimerFichier(document.fichier);          // ← et destruction du fichier sur disque
```

Deux seules conditions : la permission `document.annuler` et un archivage préalable. **Aucune
vérification** que le document est une pièce probante rattachée à une opération validée — facture
émise, facture fournisseur payée, PV de réception signé, incident QHSE clos. Le journal d'audit
conserve l'intitulé (« Suppression définitive du document « X » »), mais **la pièce elle-même est
irrécupérable**.

Défaut secondaire : la suppression de la ligne et celle du fichier ne sont pas dans la même
transaction ; un échec de `supprimerFichier` laisse un fichier orphelin sur disque.

Le mandat qualifie expressément *« toute perte irréversible de traçabilité financière »* de risque
majeur : **P1**.

| Champ | Valeur |
|---|---|
| **Recommandation** | Refuser la suppression définitive d'un document rattaché à un projet, un tiers ou un collaborateur portant une opération validée ; ou retirer la suppression définitive au profit de l'archivage seul, réservé au super administrateur avec double confirmation. Rendre la paire (ligne, fichier) atomique. |
| **Test de validation** | Tenter la suppression définitive d'un document rattaché à un projet disposant d'une facture émise → **refus**. Vérifier qu'aucun fichier n'est détruit en cas de refus. |

---

## 5. Comportement `SetNull` — risque résiduel acceptable sous condition

Le mandat demandait un examen particulier de ce point. Conclusion : **le risque est surévalué par le
mandat et correctement maîtrisé par le produit**, contrairement aux deux défauts de plafonnement
ci-dessus qui, eux, étaient déclarés conformes.

**Constats :**
1. `Mouvement.pieceVenteId` et `Mouvement.pieceAchatId` portent bien `onDelete: SetNull`
   (`prisma/schema.prisma:772,774`).
2. **Aucun chemin applicatif ne supprime une pièce** : `grep -rn '\.delete('` sur `src/` ne retourne
   aucun `pieceVente.delete` ni `pieceAchat.delete`. Le `SetNull` n'est donc **pas atteignable par
   l'application**.
3. L'annulation passe exclusivement par un changement de statut, avec un garde-fou : `annulerPiece`
   refuse si des encaissements non annulés sont imputés (`commercial/actions.ts:583`). Le numéro est
   conservé, conformément à l'obligation de séquence sans trou.
4. **Contrôle compensatoire réel** : l'encaissement dénormalise le numéro de facture dans le libellé
   du mouvement — `libelle: \`Encaissement facture ${facture.numero}\`` (`finances/actions.ts:190`),
   symétriquement `Paiement facture fournisseur ${facture.numero}` (`achats/actions.ts:411`). Même
   après un détachement hors application, **le mouvement conserve le numéro de la pièce**.
5. Le test officiel `integrite.test.ts:66-90` vérifie ce comportement, mais avec `libelle: "Enc"` :
   il prouve le détachement sans prouver le contrôle compensatoire. Il **constate la perte du lien et
   la qualifie de fonctionnalité**, sans vérifier qu'une trace subsiste.

**Qualification : RRA — risque résiduel accepté sous condition.** Conditions : (a) le contrôle
compensatoire (numéro dans le libellé) doit être couvert par un test et documenté comme exigence, et
non laissé à la convention ; (b) l'accès direct à la base (Prisma Studio, `sqlite3`) doit être tenu
pour un chemin privilégié hors modèle de menace applicatif.

---

## 6. Ce que l'intégrité financière réussit

Pour ne pas laisser croire à une défaillance générale — ces points sont **vérifiés conformes** :

| Mécanisme | Constat | Preuve |
|---|---|---|
| Numérotation transactionnelle | `sequence.upsert` + `increment` **dans** la transaction de création : pas de consommation si rollback, pas de trou | `numerotation.ts:96-108` ; `integrite.test.ts:14-44` rejoué vert |
| Unicité des numéros sous concurrence | 40 attributions parallèles sans doublon ; 25 créations parallèles sans collision `@unique` | `concurrence.test.ts` rejoué vert (sous réserve CA-09 sur les conditions) |
| Atomicité | 44 `$transaction` sur 15 fichiers ; échec en milieu de transaction → aucun écrit partiel, compteur inchangé | vérifié |
| Idempotence du règlement | `recalculerReglementFacture` rejoué n fois → même résultat ; le « réglé » n'est jamais une valeur saisie | `reglement.ts:14-47` |
| Immutabilité des pièces émises | `modifierDevis` refuse tout ce qui n'est pas un devis **en brouillon** : une facture émise n'est modifiable par aucun chemin | `commercial/actions.ts:134-142` |
| Annulation protégée | Annulation refusée si des encaissements sont imputés | `commercial/actions.ts:583` |
| Arithmétique monétaire | Entiers F CFA, `Math.round` à chaque étape, remise sur brut HT, TVA sur net, TVA par taux ; couvert par 22 tests et 68 assertions | `ventes.ts:120-172` ; `ventes.test.ts` |
| Séparation des tâches sur l'émission de facture | Branchée et son résultat est appliqué | `commercial/actions.ts:372,439` |
| Mouvements jamais supprimés | `annulerMouvement` pose `annuleLe` ; les agrégats excluent les mouvements annulés | `finances/actions.ts:216-230` |

---

## 7. Synthèse de l'axe intégrité financière

**La conservation des données est bonne** : rien ne se supprime, tout s'annule par statut, les
numéros sont conservés, l'arithmétique est juste et testée. Le point que le mandat désignait comme le
risque majeur — le `SetNull` des mouvements — **n'est pas atteignable** par l'application et dispose
d'un contrôle compensatoire effectif.

**En revanche, les deux invariantes financières les plus structurantes — « on n'encaisse pas plus que
le dû » et « on n'avoir pas plus que la facture » — ne sont pas des invariantes.** Elles sont
implémentées comme des validations de formulaire : lues hors transaction, calculées sur le total brut,
non bornées en base, et le dépassement est ensuite **effacé de l'affichage** par la logique de statut.

Les deux étaient déclarées *« Conforme vérifié »* dans `audit/05` §F et portées en preuve de la
condition éliminatoire n°3 du Grade S (« aucun risque avéré de corruption financière »). Le
contre-audit les **infirme par simulation reproductible**. S'y ajoute **CA-04**, perte irréversible de
pièce probante.

**La condition éliminatoire n°3 n'est donc pas levée.**
