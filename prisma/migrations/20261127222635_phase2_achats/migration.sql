-- CreateTable
CREATE TABLE "piece_achat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "fournisseurId" TEXT,
    "projetId" TEXT,
    "pieceSourceId" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateEcheance" DATETIME,
    "dateReception" DATETIME,
    "objet" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "assujettiTva" BOOLEAN NOT NULL DEFAULT false,
    "tauxTva" REAL NOT NULL DEFAULT 0,
    "totalHT" INTEGER NOT NULL DEFAULT 0,
    "totalTva" INTEGER NOT NULL DEFAULT 0,
    "totalTTC" INTEGER NOT NULL DEFAULT 0,
    "creeParId" TEXT,
    "approuveLe" DATETIME,
    "approuveParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "piece_achat_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "piece_achat_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "piece_achat_pieceSourceId_fkey" FOREIGN KEY ("pieceSourceId") REFERENCES "piece_achat" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ligne_achat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pieceId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "prestationId" TEXT,
    "designation" TEXT NOT NULL,
    "description" TEXT,
    "quantite" REAL NOT NULL DEFAULT 1,
    "unite" TEXT NOT NULL DEFAULT 'U',
    "prixUnitaire" INTEGER NOT NULL DEFAULT 0,
    "tauxTva" REAL NOT NULL DEFAULT 0,
    "totalHT" INTEGER NOT NULL DEFAULT 0,
    "totalTva" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ligne_achat_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "piece_achat" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ligne_achat_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES "prestation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_mouvement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sens" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "compteId" TEXT NOT NULL,
    "nature" TEXT NOT NULL DEFAULT 'AUTRE',
    "modePaiement" TEXT NOT NULL DEFAULT 'VIREMENT',
    "reference" TEXT,
    "pieceVenteId" TEXT,
    "pieceAchatId" TEXT,
    "depenseId" TEXT,
    "tiersId" TEXT,
    "projetId" TEXT,
    "libelle" TEXT NOT NULL,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "annuleLe" DATETIME,
    CONSTRAINT "mouvement_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "compte" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "mouvement_pieceVenteId_fkey" FOREIGN KEY ("pieceVenteId") REFERENCES "piece_vente" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_pieceAchatId_fkey" FOREIGN KEY ("pieceAchatId") REFERENCES "piece_achat" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "depense" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_mouvement" ("annuleLe", "compteId", "creeLe", "creeParId", "date", "depenseId", "id", "libelle", "modePaiement", "modifieLe", "montant", "nature", "numero", "pieceVenteId", "projetId", "reference", "sens", "tiersId") SELECT "annuleLe", "compteId", "creeLe", "creeParId", "date", "depenseId", "id", "libelle", "modePaiement", "modifieLe", "montant", "nature", "numero", "pieceVenteId", "projetId", "reference", "sens", "tiersId" FROM "mouvement";
DROP TABLE "mouvement";
ALTER TABLE "new_mouvement" RENAME TO "mouvement";
CREATE UNIQUE INDEX "mouvement_numero_key" ON "mouvement"("numero");
CREATE UNIQUE INDEX "mouvement_depenseId_key" ON "mouvement"("depenseId");
CREATE INDEX "mouvement_compteId_idx" ON "mouvement"("compteId");
CREATE INDEX "mouvement_date_idx" ON "mouvement"("date");
CREATE INDEX "mouvement_pieceVenteId_idx" ON "mouvement"("pieceVenteId");
CREATE INDEX "mouvement_pieceAchatId_idx" ON "mouvement"("pieceAchatId");
CREATE INDEX "mouvement_nature_idx" ON "mouvement"("nature");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "piece_achat_numero_key" ON "piece_achat"("numero");

-- CreateIndex
CREATE INDEX "piece_achat_type_statut_idx" ON "piece_achat"("type", "statut");

-- CreateIndex
CREATE INDEX "piece_achat_fournisseurId_idx" ON "piece_achat"("fournisseurId");

-- CreateIndex
CREATE INDEX "piece_achat_projetId_idx" ON "piece_achat"("projetId");

-- CreateIndex
CREATE INDEX "piece_achat_date_idx" ON "piece_achat"("date");

-- CreateIndex
CREATE INDEX "ligne_achat_pieceId_idx" ON "ligne_achat"("pieceId");
