# RUNBOOK — Sauvegarde & restauration

Procédure d'exploitation (AUD-008) pour la base SQLite de FlowRun. Objectif :
une sauvegarde cohérente, régulière et **réversible**.

## 1. Où vivent les données

- **Base courante** : `DATABASE_URL` (ex. `~/.flowrun-local/data/flowrun.db`).
- **Pièces jointes** : `FLOWRUN_DOCUMENTS_DIR` (défaut `donnees/documents/`).
- **Sauvegardes** : `FLOWRUN_BACKUP_DIR` (défaut `sauvegardes/`).

> Une sauvegarde **complète** = le fichier `.db` **+** le dossier des pièces
> jointes. Sauvegarder les deux ensemble.

## 2. Sauvegarde

### Manuelle (recommandée avant toute opération sensible)
```bash
npm run sauvegarde            # crée sauvegardes/flowrun_<horodatage>.db
npm run sauvegarde avant-maj  # avec une étiquette
```
Mécanisme : `VACUUM INTO` produit une **copie cohérente sans arrêter
l'application** (lecteurs/écrivains non bloqués grâce au mode WAL). La rétention
conserve les **30 sauvegardes** les plus récentes.

### Depuis l'application
Module *Administration → Sauvegarde et restauration* (permission `sauvegarde.administrer`).

### Planifiée (cron)
Le script est autonome (aucun import `src/`), planifiable même application arrêtée :
```cron
# tous les jours à 02h00
0 2 * * * cd /chemin/vers/FlowRun && /usr/local/bin/npm run sauvegarde >> sauvegardes/cron.log 2>&1
```
Pensez à sauvegarder aussi `donnees/documents/` (ex. `rsync`/`tar` vers un stockage distant).

## 3. Restauration

> ⚠️ Opération sensible : elle remplace la base courante. Elle est **réversible** —
> une copie `flowrun_<horodatage>_avant-restauration.db` est créée automatiquement.

1. Prévenir les utilisateurs (brève interruption conseillée).
2. Lancer la restauration depuis *Administration → Sauvegarde et restauration*
   (permission `sauvegarde.administrer`), en choisissant le fichier voulu.
3. Vérifier la connexion et quelques écrans clés (tableau de bord, factures).
4. En cas d'erreur : restaurer le fichier `_avant-restauration` généré à l'étape 2.
5. Restaurer le dossier des pièces jointes correspondant à la même date si nécessaire.

Restauration manuelle (application arrêtée) : remplacer le fichier pointé par
`DATABASE_URL` par la sauvegarde choisie, après avoir copié l'actuel de côté.

## 4. Vérification d'une sauvegarde

```bash
sqlite3 sauvegardes/flowrun_<horodatage>.db "PRAGMA integrity_check;"   # -> ok
sqlite3 sauvegardes/flowrun_<horodatage>.db "SELECT count(*) FROM utilisateur;"
```

## 5. Reprise après incident (résumé)

| Situation | Action |
|---|---|
| Base corrompue | Restaurer la dernière sauvegarde saine (`integrity_check` = ok) |
| Mauvaise manip de données | Restaurer la sauvegarde antérieure ; comparer avant de rebasculer |
| Restauration ratée | Restaurer le fichier `_avant-restauration` |
| Perte de pièces jointes | Restaurer `donnees/documents/` depuis la copie distante |

## 6. Bonnes pratiques

- Tester une restauration **sur une copie** au moins une fois par trimestre.
- Conserver au moins une copie **hors de la machine** (règle 3-2-1).
- Ne jamais committer de fichier `.db` ni de sauvegarde (déjà dans `.gitignore`).
