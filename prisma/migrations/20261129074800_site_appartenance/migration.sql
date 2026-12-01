-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_site" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'AUTRE',
    "appartenance" TEXT NOT NULL DEFAULT 'CLIENT',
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
INSERT INTO "new_site" ("acces", "actif", "adresse", "archiveLe", "clientId", "code", "creeLe", "id", "latitude", "longitude", "modifieLe", "nom", "notes", "region", "type", "ville") SELECT "acces", "actif", "adresse", "archiveLe", "clientId", "code", "creeLe", "id", "latitude", "longitude", "modifieLe", "nom", "notes", "region", "type", "ville" FROM "site";
DROP TABLE "site";
ALTER TABLE "new_site" RENAME TO "site";
CREATE UNIQUE INDEX "site_code_key" ON "site"("code");
CREATE INDEX "site_clientId_idx" ON "site"("clientId");
CREATE INDEX "site_actif_idx" ON "site"("actif");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Backfill : un site sans client rattache est considere comme un site propre FLOW NRG.
UPDATE "site" SET "appartenance" = 'PROPRE' WHERE "clientId" IS NULL;
