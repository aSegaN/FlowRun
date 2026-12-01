-- CreateTable
CREATE TABLE "piece_vente" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "clientId" TEXT NOT NULL,
    "projetId" TEXT,
    "contactNom" TEXT,
    "pieceSourceId" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateValidite" DATETIME,
    "dateEcheance" DATETIME,
    "objet" TEXT,
    "conditions" TEXT,
    "notes" TEXT,
    "assujettiTva" BOOLEAN NOT NULL DEFAULT false,
    "tauxTva" REAL NOT NULL DEFAULT 18,
    "totalBrutHT" INTEGER NOT NULL DEFAULT 0,
    "totalRemise" INTEGER NOT NULL DEFAULT 0,
    "totalHT" INTEGER NOT NULL DEFAULT 0,
    "totalTva" INTEGER NOT NULL DEFAULT 0,
    "totalTTC" INTEGER NOT NULL DEFAULT 0,
    "estAcompte" BOOLEAN NOT NULL DEFAULT false,
    "creeParId" TEXT,
    "valideLe" DATETIME,
    "valideParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "piece_vente_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "tiers" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "piece_vente_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "piece_vente_pieceSourceId_fkey" FOREIGN KEY ("pieceSourceId") REFERENCES "piece_vente" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ligne_vente" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pieceId" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "prestationId" TEXT,
    "designation" TEXT NOT NULL,
    "description" TEXT,
    "quantite" REAL NOT NULL DEFAULT 1,
    "unite" TEXT NOT NULL DEFAULT 'U',
    "prixUnitaire" INTEGER NOT NULL DEFAULT 0,
    "remisePct" REAL NOT NULL DEFAULT 0,
    "tauxTva" REAL NOT NULL DEFAULT 0,
    "totalHT" INTEGER NOT NULL DEFAULT 0,
    "totalTva" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ligne_vente_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "piece_vente" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ligne_vente_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES "prestation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "compte" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'BANQUE',
    "banque" TEXT,
    "numeroCompte" TEXT,
    "soldeInitial" INTEGER NOT NULL DEFAULT 0,
    "devise" TEXT NOT NULL DEFAULT 'XOF',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "mouvement" (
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
    CONSTRAINT "mouvement_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "depense" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "mouvement_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "depense" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL DEFAULT 'DEPENSE',
    "objet" TEXT NOT NULL,
    "categorie" TEXT NOT NULL DEFAULT 'AUTRE',
    "tiersId" TEXT,
    "projetId" TEXT,
    "collaborateurId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "assujettiTva" BOOLEAN NOT NULL DEFAULT false,
    "tauxTva" REAL NOT NULL DEFAULT 0,
    "montantHT" INTEGER NOT NULL DEFAULT 0,
    "montantTva" INTEGER NOT NULL DEFAULT 0,
    "montantTTC" INTEGER NOT NULL DEFAULT 0,
    "justificatif" TEXT,
    "creeParId" TEXT,
    "approuveLe" DATETIME,
    "approuveParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "depense_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "depense_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "depense_collaborateurId_fkey" FOREIGN KEY ("collaborateurId") REFERENCES "collaborateur" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "piece_vente_numero_key" ON "piece_vente"("numero");

-- CreateIndex
CREATE INDEX "piece_vente_type_statut_idx" ON "piece_vente"("type", "statut");

-- CreateIndex
CREATE INDEX "piece_vente_clientId_idx" ON "piece_vente"("clientId");

-- CreateIndex
CREATE INDEX "piece_vente_projetId_idx" ON "piece_vente"("projetId");

-- CreateIndex
CREATE INDEX "piece_vente_date_idx" ON "piece_vente"("date");

-- CreateIndex
CREATE INDEX "ligne_vente_pieceId_idx" ON "ligne_vente"("pieceId");

-- CreateIndex
CREATE UNIQUE INDEX "compte_code_key" ON "compte"("code");

-- CreateIndex
CREATE INDEX "compte_actif_idx" ON "compte"("actif");

-- CreateIndex
CREATE UNIQUE INDEX "mouvement_numero_key" ON "mouvement"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "mouvement_depenseId_key" ON "mouvement"("depenseId");

-- CreateIndex
CREATE INDEX "mouvement_compteId_idx" ON "mouvement"("compteId");

-- CreateIndex
CREATE INDEX "mouvement_date_idx" ON "mouvement"("date");

-- CreateIndex
CREATE INDEX "mouvement_pieceVenteId_idx" ON "mouvement"("pieceVenteId");

-- CreateIndex
CREATE INDEX "mouvement_nature_idx" ON "mouvement"("nature");

-- CreateIndex
CREATE UNIQUE INDEX "depense_numero_key" ON "depense"("numero");

-- CreateIndex
CREATE INDEX "depense_statut_idx" ON "depense"("statut");

-- CreateIndex
CREATE INDEX "depense_type_idx" ON "depense"("type");

-- CreateIndex
CREATE INDEX "depense_projetId_idx" ON "depense"("projetId");

-- CreateIndex
CREATE INDEX "depense_date_idx" ON "depense"("date");
