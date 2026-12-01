-- Journal des activites realisees par les equipes sur un ordre de travail.
CREATE TABLE "activite_intervention" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ordreTravailId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL DEFAULT 'AUTRE',
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "intervenantId" TEXT,
    "duree" REAL,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activite_intervention_ordreTravailId_fkey" FOREIGN KEY ("ordreTravailId") REFERENCES "ordre_travail" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "activite_intervention_ordreTravailId_idx" ON "activite_intervention"("ordreTravailId");
