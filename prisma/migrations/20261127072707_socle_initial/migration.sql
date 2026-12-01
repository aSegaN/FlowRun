-- CreateTable
CREATE TABLE "utilisateur" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "motDePasseHash" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "telephone" TEXT,
    "fonction" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "derniereConnexion" DATETIME,
    "echecsConnexion" INTEGER NOT NULL DEFAULT 0,
    "bloqueJusqua" DATETIME,
    "doitChangerMdp" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenEmpreinte" TEXT NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "adresseIp" TEXT,
    "agent" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expireLe" DATETIME NOT NULL,
    "revoqueLe" DATETIME,
    CONSTRAINT "session_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateur" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "systeme" BOOLEAN NOT NULL DEFAULT false,
    "rang" INTEGER NOT NULL DEFAULT 100,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "ressource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "moduleCode" TEXT NOT NULL,
    "libelle" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "role_permission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    PRIMARY KEY ("roleId", "permissionId"),
    CONSTRAINT "role_permission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "role_permission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permission" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "utilisateur_role" (
    "utilisateurId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "attribueLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("utilisateurId", "roleId"),
    CONSTRAINT "utilisateur_role_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateur" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "utilisateur_role_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "module" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icone" TEXT NOT NULL,
    "rang" INTEGER NOT NULL DEFAULT 100,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "noyau" BOOLEAN NOT NULL DEFAULT false,
    "dependances" TEXT NOT NULL DEFAULT '',
    "modifieLe" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "module_restriction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "moduleId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "motif" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "module_restriction_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "module" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "module_restriction_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "role" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "societe" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'societe',
    "raisonSociale" TEXT NOT NULL,
    "nomCommercial" TEXT NOT NULL,
    "formeJuridique" TEXT,
    "ninea" TEXT,
    "rccm" TEXT,
    "adresse" TEXT,
    "commune" TEXT,
    "departement" TEXT,
    "region" TEXT,
    "pays" TEXT NOT NULL DEFAULT 'Senegal',
    "telephone" TEXT,
    "email" TEXT,
    "siteWeb" TEXT,
    "logoUrl" TEXT,
    "assujettiTva" BOOLEAN NOT NULL DEFAULT false,
    "tauxTva" REAL NOT NULL DEFAULT 18,
    "mentionFranchise" TEXT NOT NULL DEFAULT 'TVA non applicable — article 361 du CGI (regime CGU)',
    "devise" TEXT NOT NULL DEFAULT 'XOF',
    "delaiPaiementJours" INTEGER NOT NULL DEFAULT 30,
    "conditionsDevis" TEXT,
    "piedDePage" TEXT,
    "modifieLe" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "sequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "typeCode" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "prefixe" TEXT NOT NULL,
    "dernier" INTEGER NOT NULL DEFAULT 0,
    "longueur" INTEGER NOT NULL DEFAULT 4
);

-- CreateTable
CREATE TABLE "tiers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "natures" TEXT NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "sigle" TEXT,
    "formeJuridique" TEXT NOT NULL DEFAULT 'PERSONNE_MORALE',
    "ninea" TEXT,
    "rccm" TEXT,
    "secteur" TEXT,
    "adresse" TEXT,
    "ville" TEXT,
    "region" TEXT,
    "pays" TEXT NOT NULL DEFAULT 'Senegal',
    "telephone" TEXT,
    "email" TEXT,
    "siteWeb" TEXT,
    "delaiPaiementJours" INTEGER,
    "plafondCredit" INTEGER,
    "assujettiTva" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tiersId" TEXT NOT NULL,
    "civilite" TEXT,
    "nom" TEXT NOT NULL,
    "prenom" TEXT,
    "fonction" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "contact_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "tiers" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "site" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'AUTRE',
    "clientId" TEXT,
    "adresse" TEXT,
    "ville" TEXT,
    "region" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "acces" TEXT,
    "notes" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "site_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "prestation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "famille" TEXT NOT NULL DEFAULT 'AUTRE',
    "nature" TEXT NOT NULL DEFAULT 'SERVICE',
    "unite" TEXT NOT NULL DEFAULT 'U',
    "prixUnitaire" INTEGER NOT NULL DEFAULT 0,
    "coutStandard" INTEGER NOT NULL DEFAULT 0,
    "tauxTva" REAL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME
);

-- CreateTable
CREATE TABLE "equipement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "categorie" TEXT NOT NULL DEFAULT 'AUTRE',
    "marque" TEXT,
    "modele" TEXT,
    "numeroSerie" TEXT,
    "immatriculation" TEXT,
    "dateAcquisition" DATETIME,
    "valeurAcquisition" INTEGER,
    "etat" TEXT NOT NULL DEFAULT 'DISPONIBLE',
    "siteId" TEXT,
    "prochaineMaintenance" DATETIME,
    "notes" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "equipement_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "projet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "clientId" TEXT,
    "famille" TEXT NOT NULL DEFAULT 'AUTRE',
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "dateDebut" DATETIME,
    "dateFinPrevue" DATETIME,
    "dateFinReelle" DATETIME,
    "budgetVente" INTEGER NOT NULL DEFAULT 0,
    "budgetCout" INTEGER NOT NULL DEFAULT 0,
    "avancement" INTEGER NOT NULL DEFAULT 0,
    "responsableId" TEXT,
    "notes" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "projet_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "projet_site" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projetId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'A_PLANIFIER',
    "notes" TEXT,
    CONSTRAINT "projet_site_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "projet_site_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "collaborateur" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matricule" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "utilisateurId" TEXT,
    "fonction" TEXT,
    "departement" TEXT,
    "typeContrat" TEXT NOT NULL DEFAULT 'CDI',
    "dateEntree" DATETIME,
    "dateSortie" DATETIME,
    "telephone" TEXT,
    "email" TEXT,
    "adresse" TEXT,
    "coutHoraire" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modifieLe" DATETIME NOT NULL,
    "archiveLe" DATETIME,
    CONSTRAINT "collaborateur_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateur" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nom" TEXT NOT NULL,
    "fichier" TEXT NOT NULL,
    "typeMime" TEXT NOT NULL,
    "tailleOctets" INTEGER NOT NULL,
    "categorie" TEXT NOT NULL DEFAULT 'AUTRE',
    "confidentialite" TEXT NOT NULL DEFAULT 'C1',
    "description" TEXT,
    "tiersId" TEXT,
    "siteId" TEXT,
    "projetId" TEXT,
    "collaborateurId" TEXT,
    "televersePar" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archiveLe" DATETIME,
    CONSTRAINT "document_tiersId_fkey" FOREIGN KEY ("tiersId") REFERENCES "tiers" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "document_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "site" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "document_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "projet" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "document_collaborateurId_fkey" FOREIGN KEY ("collaborateurId") REFERENCES "collaborateur" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "journal_audit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "horodatage" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateurId" TEXT,
    "acteur" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" TEXT,
    "resume" TEXT NOT NULL,
    "details" TEXT,
    "adresseIp" TEXT,
    CONSTRAINT "journal_audit_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateur" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "utilisateur_email_key" ON "utilisateur"("email");

-- CreateIndex
CREATE INDEX "utilisateur_actif_idx" ON "utilisateur"("actif");

-- CreateIndex
CREATE UNIQUE INDEX "session_tokenEmpreinte_key" ON "session"("tokenEmpreinte");

-- CreateIndex
CREATE INDEX "session_utilisateurId_idx" ON "session"("utilisateurId");

-- CreateIndex
CREATE INDEX "session_expireLe_idx" ON "session"("expireLe");

-- CreateIndex
CREATE UNIQUE INDEX "role_code_key" ON "role"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permission_code_key" ON "permission"("code");

-- CreateIndex
CREATE INDEX "permission_moduleCode_idx" ON "permission"("moduleCode");

-- CreateIndex
CREATE UNIQUE INDEX "module_code_key" ON "module"("code");

-- CreateIndex
CREATE UNIQUE INDEX "module_restriction_moduleId_roleId_key" ON "module_restriction"("moduleId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "sequence_typeCode_annee_key" ON "sequence"("typeCode", "annee");

-- CreateIndex
CREATE UNIQUE INDEX "tiers_code_key" ON "tiers"("code");

-- CreateIndex
CREATE INDEX "tiers_actif_idx" ON "tiers"("actif");

-- CreateIndex
CREATE INDEX "contact_tiersId_idx" ON "contact"("tiersId");

-- CreateIndex
CREATE UNIQUE INDEX "site_code_key" ON "site"("code");

-- CreateIndex
CREATE INDEX "site_clientId_idx" ON "site"("clientId");

-- CreateIndex
CREATE INDEX "site_actif_idx" ON "site"("actif");

-- CreateIndex
CREATE UNIQUE INDEX "prestation_code_key" ON "prestation"("code");

-- CreateIndex
CREATE INDEX "prestation_famille_idx" ON "prestation"("famille");

-- CreateIndex
CREATE INDEX "prestation_actif_idx" ON "prestation"("actif");

-- CreateIndex
CREATE UNIQUE INDEX "equipement_code_key" ON "equipement"("code");

-- CreateIndex
CREATE INDEX "equipement_etat_idx" ON "equipement"("etat");

-- CreateIndex
CREATE INDEX "equipement_siteId_idx" ON "equipement"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "projet_code_key" ON "projet"("code");

-- CreateIndex
CREATE INDEX "projet_statut_idx" ON "projet"("statut");

-- CreateIndex
CREATE INDEX "projet_clientId_idx" ON "projet"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "projet_site_projetId_siteId_key" ON "projet_site"("projetId", "siteId");

-- CreateIndex
CREATE UNIQUE INDEX "collaborateur_matricule_key" ON "collaborateur"("matricule");

-- CreateIndex
CREATE UNIQUE INDEX "collaborateur_utilisateurId_key" ON "collaborateur"("utilisateurId");

-- CreateIndex
CREATE INDEX "collaborateur_actif_idx" ON "collaborateur"("actif");

-- CreateIndex
CREATE INDEX "document_categorie_idx" ON "document"("categorie");

-- CreateIndex
CREATE INDEX "document_tiersId_idx" ON "document"("tiersId");

-- CreateIndex
CREATE INDEX "document_projetId_idx" ON "document"("projetId");

-- CreateIndex
CREATE INDEX "document_siteId_idx" ON "document"("siteId");

-- CreateIndex
CREATE INDEX "journal_audit_horodatage_idx" ON "journal_audit"("horodatage");

-- CreateIndex
CREATE INDEX "journal_audit_entite_entiteId_idx" ON "journal_audit"("entite", "entiteId");

-- CreateIndex
CREATE INDEX "journal_audit_utilisateurId_idx" ON "journal_audit"("utilisateurId");
