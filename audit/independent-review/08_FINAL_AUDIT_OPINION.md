# 08 — Opinion finale du contre-audit indépendant

**Objet :** FlowNRG ERP (FlowRun) — vérification indépendante du Grade S conditionnel 95,3/100
**Date :** 30 novembre 2026
**Nature de l'intervention :** contre-audit ciblé, non destructif, *risk-based*, en lecture seule
**Référentiels mobilisés :** ISO/IEC 25010 (qualité produit), OWASP ASVS (contrôles applicatifs),
NIST SSDF (pratiques de développement sûr), ISO 27001 (gouvernance), pratiques d'audit logiciel

---

## 1. Opinion

> ### 🔴 GRADE S REJETÉ
>
> Sur la base des contrôles décrits dans `02` à `06`, le Grade S **ne peut pas être prononcé** :
> **quatre conditions éliminatoires de la grille d'acceptation interne (`audit/09`) ne sont pas
> levées**, et le score indépendant recalculé s'établit à **72,3/100** contre 95,3 déclarés
> (barème et pondérations d'origine conservés).
>
> Le motif de rejet n'est pas une insuffisance de preuve : c'est la **présence de défauts confirmés
> par exécution reproductible**, dont deux atteintes à l'intégrité financière et une divulgation
> effective de données confidentielles et personnelles.

Conformément au mandat, la distinction est faite explicitement :

| Nature du constat | Conséquence |
|---|---|
| **Preuve de non-conformité** — CA-01, CA-02, CA-03 (reproduits par exécution), CA-04 (lecture de code sans ambiguïté) | → **rejet** |
| **Absence de preuve** — « ~95 % de couverture d'audit », build non rejoué, conformité SYSCOHADA, couverture de code | → **non conclu**, ne fonde pas le rejet |

Sans les quatre P1, le verdict aurait été **« Grade S non démontré »** — niveau de preuve
insuffisant. Avec eux, c'est **« Grade S rejeté »**.

---

## 2. Motivation de la décision

### 2.1 Les conditions éliminatoires non levées

| # | Condition (`audit/09`) | État | Fondement |
|---|---|:---:|---|
| 1 | Aucune anomalie P0/P1 ouverte | ❌ | 4 P1 ouvertes (CA-01 à CA-04). Aucune P0. |
| 3 | Aucun risque avéré de corruption financière | ❌ | **400 000 F CFA encaissés sur une facture de 100 000** ; **3 avoirs de 100 000 sur une facture de 100 000**, statut `PAYEE` et reste affiché à 0 |
| 4 | Aucun contrôle RBAC critique contournable | ❌ | Fuite **démontrée en HTTP** des métadonnées C3 et des dossiers RH nominatifs à un profil `document.lire` ; verrou module absent de 9 actions sensibles |
| 6 | Tests probants sur les mécanismes critiques | ❌ | 0 server action sur ~95 exécutée ; les plafonds financiers et les 98 gardes ne sont jamais traversés |
| 7 | Couverture d'audit suffisante | ⚠️ | Méthode des « ~95 % » non reconstituable ; accessibilité 3/88 pages |

Les conditions **2** (aucune vulnérabilité exploitable) et **5** (aucun workflow essentiel non
fonctionnel) sont, elles, **confirmées levées** par le contre-audit.

### 2.2 Le fait le plus déterminant

Trois des quatre P1 sont **des contrôles que l'audit initial déclarait « Conforme vérifié »** :

- *« Trop-perçu : encaissement plafonné au reste dû »* (`audit/05` §F) → **contourné**, 300 000 F CFA
  de trop-perçu enregistrés sans alerte.
- *« Double facturation / annulation : annulation refusée si encaissements imputés »* (`audit/05` §F)
  → le plafond des avoirs n'existe pas de façon cumulative, **sans aucune concurrence requise**.
- *« Documents : contrôle `document.lire` + niveau C3 réservé à `document.administrer` »*
  (`audit/05` §B) → vrai pour le fichier, **faux pour la liste et pour l'export**.

L'écart ne porte donc pas sur des zones que l'audit initial aurait reconnues comme non couvertes : il
porte sur des zones **déclarées vérifiées**. C'est ce qui justifie une opinion de rejet plutôt qu'une
réserve.

### 2.3 Le mécanisme qui a rendu ces défauts invisibles

Un constat unique explique les quatre : **aucun des 191 tests n'exécute une seule server action**.
Les tests d'intégration **réimplémentent** la logique des actions — leur propre docstring l'énonce :
*« on reproduit exactement la logique des server actions »*
(`tests/integration/chaine-commerciale.test.ts:15`). Le code réel — celui qui porte les plafonds, les
gardes, les transactions — n'est jamais traversé.

Les quatre P1 vivent exactement là. Ce n'est pas une coïncidence : c'est la conséquence mécanique de
la méthode de preuve. La maturité **5,00/5 — valeur maximale du barème, « excellence démontrée et
testée »** — attribuée au domaine Tests est, de ce fait, la note la moins soutenable du scorecard
initial.

### 2.4 Et sur le point que le mandat désignait comme le risque majeur

Le mandat demandait un examen particulier du `SetNull` des mouvements financiers. **Le contre-audit
exonère le produit sur ce point.** Aucun chemin applicatif ne supprime une pièce de vente ou d'achat
(`grep` exhaustif sur `src/`), et l'encaissement dénormalise le numéro de facture dans le libellé du
mouvement : même détaché hors application, le mouvement conserve sa référence. Risque résiduel
**acceptable sous condition** de documenter ce contrôle compensatoire et de le couvrir par un test.

Le risque réel ne se trouvait pas où le mandat le supposait — il se trouvait dans les plafonds
déclarés conformes.

---

## 3. Ce que le contre-audit établit en faveur du produit

Une opinion de rejet n'est pas un constat de défaillance. Les éléments suivants sont **confirmés par
réexécution indépendante** et constituent un socle de qualité réel :

- **Qualité du code** — 0 erreur TypeScript sur 227 fichiers et 30 822 lignes ; architecture
  App Router cohérente ; `server-only` appliqué ; commentaires utiles.
- **Dépendances** — les 12 vulnérabilités sont exactes en nombre, et **aucune n'est atteignable au
  runtime applicatif** (vérifié par inspection du cache de modules et de la sortie de build). La
  condition éliminatoire n° 2 est **levée**.
- **Authentification et sessions** — scrypt N=32768 avec comparaison à temps constant, stockage de la
  seule empreinte du jeton avec *pepper* obligatoire hors développement, révocation des sessions,
  anti-bruteforce par IP avec temps de réponse égalisé. Aucune réserve.
- **Surface API** — les 4 routes appliquent le double verrou ; la recherche transverse est filtrée
  famille par famille **sans fuite** ; les refus y sont journalisés.
- **Durcissement** — CSP par nonce vérifiée en HTTP, en-têtes complets, téléversements contrôlés
  (allowlist, 8 Mo, nom UUID, *magic bytes*), stockage hors dossier public.
- **Conservation des données** — aucune suppression physique de pièce, annulation par statut,
  numérotation sans trou avec rollback transactionnel prouvé, pièces émises immuables, mouvements
  jamais supprimés.
- **Arithmétique monétaire** — entiers F CFA, arrondis maîtrisés, TVA par taux ; 22 tests et
  68 assertions.
- **Séparation des tâches** — effectivement branchée sur les 4 actes engageants, y compris l'émission
  de facture, et son résultat est appliqué.
- **Performance** — la conclusion « p95 < 10 ms à 5 000 pièces » **résiste au contre-contrôle**, y
  compris sur des requêtes plus coûteuses que celles du banc (5,3–6,9 ms avec jointures et pagination
  profonde).
- **Isolation des tests** — base jetable créée puis détruite, jamais la base de développement ;
  **aucun test ignoré** sur 191.
- **Accessibilité** — 22 des 25 pages auditées sont propres, administration et listes incluses.

**Lecture d'ensemble.** FlowNRG ERP est un produit **sérieusement construit**, dont la sécurité
périmétrique et la conservation des données sont au-dessus de la moyenne. Ses défauts sont **localisés,
identifiés et corrigeables en une dizaine de journées** (`07_CORRECTIVE_ACTION_PLAN.md`). Le problème
n'est pas la qualité du logiciel : c'est **l'écart entre le niveau de preuve produit et le niveau de
preuve qu'un Grade S exige**.

---

## 4. Niveau de confiance de cette opinion

| Composante | Confiance | Fondement |
|---|:---:|---|
| CA-01, CA-02, CA-03 | **Élevée** | **reproduits par exécution**, journaux complets en `02` et `04` |
| CA-04 | **Élevée** | lecture de code sans ambiguïté (`documents/actions.ts:114-137`) |
| CA-05 à CA-09 | **Élevée** | inventaires exhaustifs et mesures directes |
| Rejet de la condition 3 | **Élevée** | deux défauts indépendants, dont un déterministe |
| Rejet de la condition 4 | **Élevée** | test négatif conduit en **HTTP réel** |
| Score 72,3 | **Moyenne-haute** | le domaine 4 (18 pts, le plus lourd) est à confiance **Moyenne** |
| **Verdict de rejet** | **Élevée** | insensible aux hypothèses : même en portant le domaine 4 au maximum, le score reste à **76,4**, soit 18,6 points sous le seuil — et une seule P1 ouverte suffit, par la règle de `audit/09`, à interdire le Grade S |

---

## 5. Réserves et limites de l'opinion

1. **Couverture du contre-audit : environ 60 %**, ciblée par les risques comme le mandat le prescrit.
   La conformité fonctionnelle module par module n'a **pas** été réauditée de façon exhaustive : les
   constats du domaine 4 sont à confiance **Moyenne**.
2. **Couverture de code inconnue des deux côtés** : aucun instrument n'est configuré dans le projet et
   l'ajout d'une dépendance était hors périmètre.
3. **Build de production non rejoué intégralement** : les artefacts `.next/` sont présents et
   cohérents, mais `rm -rf .next && npm run build` n'a pas été exécuté pour ne pas détruire l'état de
   travail. Déclaration **non conclue**, non contestée.
4. **Conformité fiscale SYSCOHADA non évaluée** : hors compétence d'un audit technique. Réserve déjà
   portée, à juste titre, par l'audit initial.
5. **Aucun test d'intrusion** réseau ou infrastructure : hors périmètre, aucun déploiement n'existe.
6. **Les scénarios de concurrence sont des reproductions fidèles** de la séquence d'opérations des
   server actions, et non des appels aux actions elles-mêmes — celles-ci n'étant pas invocables hors
   contexte de requête Next sans le harnais recommandé en CA-06. Le code de référence est cité ligne
   par ligne pour chaque scénario, et le résultat négatif obtenu dans une variante
   (variante C de CA-01, « plafond tenu ») est **rapporté**, non dissimulé.
7. **Cette opinion porte sur l'état du dépôt au 30 novembre 2026.** Le projet n'étant pas versionné en
   git, aucune empreinte de révision ne peut être citée — ce qui constitue en soi une limite de
   traçabilité de l'audit (CA-08).

---

## 6. Identification de l'auditeur et validations restant nécessaires

**Ce contre-audit a été réalisé intégralement par une intelligence artificielle** (Claude, Anthropic),
sans intervention humaine dans la conduite des contrôles, la rédaction des constats ou la formation de
l'opinion. **Aucune signature, approbation, contreseing ou attestation humaine n'est apposée à ce
document, et aucune ne doit lui être prêtée.**

Le Grade S est une **classification interne de qualité logicielle**. Ce document **n'est ni une
certification ISO, ni un rapport d'audit réglementaire, ni une attestation de conformité**, et ne
saurait être présenté comme tel à un tiers.

**Validations indépendantes restant nécessaires :**

| Validation | Objet | Qualification requise |
|---|---|---|
| Revue humaine de ce contre-audit | Confirmer ou contester les 4 P1 et le score de 72,3 | Auditeur logiciel senior, indépendant de l'équipe de développement |
| Reproduction des scénarios P1 | Rejouer CA-01, CA-02, CA-03 sur base jetable | Développeur ou auditeur technique |
| Conformité fiscale et comptable | SYSCOHADA : TVA, numérotation, avoirs, pièces justificatives | **Expert-comptable** — réserve déjà portée par l'audit initial |
| Test d'intrusion applicatif | Confirmer l'absence d'autres contournements RBAC | Pentesteur applicatif tiers |
| Décision sur le Grade S | Prononciation ou refus | Instance de gouvernance du projet |

**Le contreseing évoqué par `audit/09` §Processus (étape 4) ne peut pas être satisfait par ce
document** : un contre-audit conduit par une IA ne constitue pas le contreseing d'un réviseur
indépendant humain. Il en est l'instruction technique préalable.

---

## 7. Préservation de l'antériorité

Les rapports d'audit précédents — `audit/00_EXECUTIVE_SUMMARY.md` à
`audit/10_CERTIFICATION_GRADE_S.md` — sont **intégralement préservés, dans leur état d'origine**.
Aucun n'a été modifié, déplacé ni supprimé. Le code applicatif, le schéma Prisma, les migrations, les
tests, les dépendances et les données métier sont **inchangés**. Les seuls fichiers créés sont les huit
livrables de `audit/independent-review/`.

---

## 8. Décision finale

| Critère | Audit initial | Contre-audit | Verdict |
|---|---|---|---|
| **Score global** | 95,3/100 | **72,3/100** | ❌ **Écart de −23,0 — sous le seuil de 95** |
| **P0 ouvertes** | 0 déclaré | **0** | ✅ **Confirmé** |
| **P1 ouvertes** | 0 déclaré | **4** (CA-01 à CA-04) | ❌ **Infirmé — condition éliminatoire** |
| **Sécurité** | Conforme déclaré | **Non conforme** — fuite C3/RH démontrée (P1) ; double verrou absent de 9 actions (P2) | ❌ **Partiellement infirmé** |
| **Intégrité financière** | Conforme déclaré | **Non conforme** — plafond de règlement non atomique (P1) ; avoirs cumulés non plafonnés (P1) | ❌ **Infirmé** |
| **RBAC** | Conforme déclaré | **Partiellement conforme** — 4/4 routes API et séparation des tâches conformes ; listes, exports et 9 actions non conformes | ⚠️ **Partiellement confirmé** |
| **Couverture des tests** | 95 % déclaré | **0 %** des server actions · **25 %** des routes API · **2,3 %** des pages en E2E · **0/5** workflows via le produit · couverture de code non mesurée | ❌ **Non démontré** |
| **Conditions éliminatoires** | 0 déclarée | **4 non levées** (n° 1, 3, 4, 6) · **1 non conclue** (n° 7) · 2 confirmées levées (n° 2, 5) | ❌ **Infirmé** |

---

> # 🔴 GRADE S REJETÉ
>
> **Motif :** présence de **conditions éliminatoires confirmées** — quatre anomalies P1 ouvertes,
> dont deux atteintes reproductibles à l'intégrité financière et une divulgation effective de données
> confidentielles et personnelles. Score indépendant **72,3/100**, inférieur au seuil de 95.
>
> **Ce verdict ne constate pas une défaillance du logiciel.** Le socle technique est réel et de bonne
> qualité, les défauts sont localisés et corrigeables en **≈ 13 journées-personne**
> (`07_CORRECTIVE_ACTION_PLAN.md`), et la projection après correction situe le produit à
> **≈ 89–91/100, Grade A solide**.
>
> **Réexamen possible** dès que les quatre P1 seront corrigées **et** couvertes par des tests
> exécutant le code applicatif réel. L'atteinte effective du Grade S exigera, au-delà des
> corrections, un **changement de nature des preuves** — non un ajustement du barème.
>
> *Contre-audit réalisé par IA. Aucune signature humaine. Revue humaine indépendante et validation
> SYSCOHADA par un expert-comptable restent nécessaires.*
