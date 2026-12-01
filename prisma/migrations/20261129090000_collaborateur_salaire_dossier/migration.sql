-- Remuneration : passage du cout horaire au salaire mensuel brut (XOF).
-- RENAME preserve les valeurs existantes (10 collaborateurs).
ALTER TABLE "collaborateur" RENAME COLUMN "coutHoraire" TO "salaire";

-- Dossier administratif de l'employe.
ALTER TABLE "collaborateur" ADD COLUMN "dateNaissance" DATETIME;
ALTER TABLE "collaborateur" ADD COLUMN "lieuNaissance" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "nationalite" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "numeroCni" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "situationFamiliale" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "nombreEnfants" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "collaborateur" ADD COLUMN "numeroSecuriteSociale" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "banque" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "numeroCompte" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "contactUrgenceNom" TEXT;
ALTER TABLE "collaborateur" ADD COLUMN "contactUrgenceTelephone" TEXT;
