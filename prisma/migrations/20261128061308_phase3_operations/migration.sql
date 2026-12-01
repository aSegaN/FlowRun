-- CreateTable
CREATE TABLE "activite" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projetId" TEXT NOT NULL,
    "siteId" TEXT,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'TACHE',
    "statut" TEXT NOT NULL DEFAULT 'A_FAIRE',
    "responsableId" TEXT,
    "dateDebutPrevue" DATETIME,
    "dateFinPrevue" DATETIME,
    "dateFinReelle" DATETIME,
    "avancement" INTEGER NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    CONSTRAINT "activite_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "activite_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ordre_travail" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "projetId" TEXT NOT NULL,
    "siteId" TEXT,
    "objet" TEXT NOT NULL,
    "description" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'PLANIFIE',
    "responsableId" TEXT,
    "datePlanifiee" DATETIME,
    "dateRealisation" DATETIME,
    "compteRendu" TEXT,
    "heuresPassees" REAL,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    CONSTRAINT "ordre_travail_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ordre_travail_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pv_reception" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "projetId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "objet" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "signataireClient" TEXT,
    "signataireEntreprise" TEXT,
    "observations" TEXT,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    CONSTRAINT "pv_reception_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pv_reception_site" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pvId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "avis" TEXT NOT NULL DEFAULT 'ACCEPTE',
    CONSTRAINT "pv_reception_site_pvId_fkey" FOREIGN KEY ("pvId") REFERENCES "pv_reception" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "pv_reception_site_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pv_reserve" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pvId" TEXT NOT NULL,
    "siteId" TEXT,
    "libelle" TEXT NOT NULL,
    "gravite" TEXT NOT NULL DEFAULT 'MINEURE',
    "statut" TEXT NOT NULL DEFAULT 'OUVERTE',
    "dateLevee" DATETIME,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pv_reserve_pvId_fkey" FOREIGN KEY ("pvId") REFERENCES "pv_reception" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "pv_reserve_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "activite_projetId_idx" ON "activite"("projetId");

-- CreateIndex
CREATE INDEX "activite_statut_idx" ON "activite"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "ordre_travail_numero_key" ON "ordre_travail"("numero");

-- CreateIndex
CREATE INDEX "ordre_travail_projetId_idx" ON "ordre_travail"("projetId");

-- CreateIndex
CREATE INDEX "ordre_travail_siteId_idx" ON "ordre_travail"("siteId");

-- CreateIndex
CREATE INDEX "ordre_travail_statut_idx" ON "ordre_travail"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "pv_reception_numero_key" ON "pv_reception"("numero");

-- CreateIndex
CREATE INDEX "pv_reception_projetId_idx" ON "pv_reception"("projetId");

-- CreateIndex
CREATE UNIQUE INDEX "pv_reception_site_pvId_siteId_key" ON "pv_reception_site"("pvId", "siteId");

-- CreateIndex
CREATE INDEX "pv_reserve_pvId_idx" ON "pv_reserve"("pvId");
