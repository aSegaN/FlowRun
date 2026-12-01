-- CreateTable
CREATE TABLE "absence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collaborateurId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'CONGE',
    "dateDebut" DATETIME NOT NULL,
    "dateFin" DATETIME NOT NULL,
    "nbJours" REAL NOT NULL DEFAULT 1,
    "motif" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'DEMANDEE',
    "creeParId" TEXT,
    "approuveLe" DATETIME,
    "approuveParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "absence_collaborateurId_fkey" FOREIGN KEY ("collaborateurId") REFERENCES "collaborateur" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "feuille_temps" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collaborateurId" TEXT NOT NULL,
    "projetId" TEXT,
    "date" DATETIME NOT NULL,
    "duree" REAL NOT NULL DEFAULT 1,
    "activite" TEXT,
    "description" TEXT,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "feuille_temps_collaborateurId_fkey" FOREIGN KEY ("collaborateurId") REFERENCES "collaborateur" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "feuille_temps_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "habilitation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "collaborateurId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'HABILITATION',
    "libelle" TEXT NOT NULL,
    "organisme" TEXT,
    "dateObtention" DATETIME,
    "dateExpiration" DATETIME,
    "notes" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "habilitation_collaborateurId_fkey" FOREIGN KEY ("collaborateurId") REFERENCES "collaborateur" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "incident" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nature" TEXT NOT NULL DEFAULT 'PRESQU_ACCIDENT',
    "gravite" TEXT NOT NULL DEFAULT 'MINEURE',
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "mesuresImmediates" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'DECLARE',
    "siteId" TEXT,
    "projetId" TEXT,
    "collaborateurId" TEXT,
    "avecArret" BOOLEAN NOT NULL DEFAULT false,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "risque" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "categorie" TEXT NOT NULL DEFAULT 'SECURITE',
    "probabilite" INTEGER NOT NULL DEFAULT 1,
    "gravite" INTEGER NOT NULL DEFAULT 1,
    "criticite" INTEGER NOT NULL DEFAULT 1,
    "mesures" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'IDENTIFIE',
    "siteId" TEXT,
    "projetId" TEXT,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "action_corrective" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "incidentId" TEXT,
    "risqueId" TEXT,
    "responsableId" TEXT,
    "dateEcheance" DATETIME,
    "statut" TEXT NOT NULL DEFAULT 'A_FAIRE',
    "dateRealisation" DATETIME,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    CONSTRAINT "action_corrective_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "incident" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "action_corrective_risqueId_fkey" FOREIGN KEY ("risqueId") REFERENCES "risque" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "magasin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'DEPOT',
    "adresse" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "article" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "categorie" TEXT NOT NULL DEFAULT 'AUTRE',
    "unite" TEXT NOT NULL DEFAULT 'U',
    "stockMini" REAL NOT NULL DEFAULT 0,
    "prixMoyen" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "mouvement_stock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "magasinId" TEXT NOT NULL,
    "magasinDestId" TEXT,
    "quantite" REAL NOT NULL,
    "prixUnitaire" INTEGER,
    "projetId" TEXT,
    "reference" TEXT,
    "motif" TEXT,
    "creeParId" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mouvement_stock_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "article" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "mouvement_stock_magasinId_fkey" FOREIGN KEY ("magasinId") REFERENCES "magasin" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "mouvement_stock_magasinDestId_fkey" FOREIGN KEY ("magasinDestId") REFERENCES "magasin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "absence_collaborateurId_idx" ON "absence"("collaborateurId");

-- CreateIndex
CREATE INDEX "absence_statut_idx" ON "absence"("statut");

-- CreateIndex
CREATE INDEX "feuille_temps_collaborateurId_idx" ON "feuille_temps"("collaborateurId");

-- CreateIndex
CREATE INDEX "feuille_temps_projetId_idx" ON "feuille_temps"("projetId");

-- CreateIndex
CREATE INDEX "feuille_temps_date_idx" ON "feuille_temps"("date");

-- CreateIndex
CREATE INDEX "habilitation_collaborateurId_idx" ON "habilitation"("collaborateurId");

-- CreateIndex
CREATE INDEX "habilitation_dateExpiration_idx" ON "habilitation"("dateExpiration");

-- CreateIndex
CREATE UNIQUE INDEX "incident_numero_key" ON "incident"("numero");

-- CreateIndex
CREATE INDEX "incident_nature_idx" ON "incident"("nature");

-- CreateIndex
CREATE INDEX "incident_statut_idx" ON "incident"("statut");

-- CreateIndex
CREATE INDEX "incident_date_idx" ON "incident"("date");

-- CreateIndex
CREATE UNIQUE INDEX "risque_numero_key" ON "risque"("numero");

-- CreateIndex
CREATE INDEX "risque_categorie_idx" ON "risque"("categorie");

-- CreateIndex
CREATE INDEX "risque_criticite_idx" ON "risque"("criticite");

-- CreateIndex
CREATE UNIQUE INDEX "action_corrective_numero_key" ON "action_corrective"("numero");

-- CreateIndex
CREATE INDEX "action_corrective_statut_idx" ON "action_corrective"("statut");

-- CreateIndex
CREATE INDEX "action_corrective_incidentId_idx" ON "action_corrective"("incidentId");

-- CreateIndex
CREATE INDEX "action_corrective_risqueId_idx" ON "action_corrective"("risqueId");

-- CreateIndex
CREATE UNIQUE INDEX "magasin_code_key" ON "magasin"("code");

-- CreateIndex
CREATE UNIQUE INDEX "article_code_key" ON "article"("code");

-- CreateIndex
CREATE INDEX "article_categorie_idx" ON "article"("categorie");

-- CreateIndex
CREATE UNIQUE INDEX "mouvement_stock_numero_key" ON "mouvement_stock"("numero");

-- CreateIndex
CREATE INDEX "mouvement_stock_articleId_idx" ON "mouvement_stock"("articleId");

-- CreateIndex
CREATE INDEX "mouvement_stock_magasinId_idx" ON "mouvement_stock"("magasinId");

-- CreateIndex
CREATE INDEX "mouvement_stock_date_idx" ON "mouvement_stock"("date");
