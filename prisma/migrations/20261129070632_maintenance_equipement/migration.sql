-- CreateTable
CREATE TABLE "maintenance_equipement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "equipementId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PREVENTIVE',
    "datePrevue" DATETIME,
    "dateRealisation" DATETIME,
    "intervenant" TEXT,
    "compteRendu" TEXT,
    "resultat" TEXT,
    "cout" INTEGER,
    "prochaineEcheance" DATETIME,
    "etatAvant" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'PLANIFIEE',
    "creeParId" TEXT,
    "valideParId" TEXT,
    "valideLe" DATETIME,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    CONSTRAINT "maintenance_equipement_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipement" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "maintenance_equipement_numero_key" ON "maintenance_equipement"("numero");

-- CreateIndex
CREATE INDEX "maintenance_equipement_equipementId_idx" ON "maintenance_equipement"("equipementId");

-- CreateIndex
CREATE INDEX "maintenance_equipement_statut_idx" ON "maintenance_equipement"("statut");
