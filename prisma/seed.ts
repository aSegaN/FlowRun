/**
 * Initialisation de la base FlowRun.
 *
 * Deux etages, nettement separes :
 *
 *  1. SOCLE (toujours applique, idempotent) — modules, permissions, roles,
 *     parametres de la societe issus des documents officiels FLOW NRG, et le
 *     compte super administrateur. C'est la base d'une installation reelle.
 *
 *  2. DEMONSTRATION (seulement avec --demo) — jeu de donnees coherent pour
 *     explorer l'application. Toutes les lignes creees portent le marqueur
 *     [DEMO] dans leurs notes et un code dedie, afin de pouvoir etre
 *     identifiees et retirees sans ambiguite (`npm run db:seed -- --purge-demo`).
 *
 * Le seed ne supprime jamais de donnees reelles.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  mdp: string,
  sel: Buffer,
  longueur: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const prisma = new PrismaClient();

// --- Parametres scrypt, identiques a src/lib/mdp.ts ------------------------
const N = 32768;
const R = 8;
const P = 1;

async function hacher(mdp: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await scrypt(mdp.normalize("NFKC"), sel, 64, {
    N, r: R, p: P, maxmem: 128 * N * R * 2,
  });
  return ["scrypt", N, R, P, sel.toString("base64"), cle.toString("base64")].join("$");
}

const MARQUEUR_DEMO = "[DEMO]";

// ===========================================================================
// Catalogue — SOURCE UNIQUE (AUD-009) : importe depuis src/lib/catalogue.ts via
// un chemin relatif (tsx n'a pas l'alias @/). Plus aucune copie locale : toute
// evolution du RBAC se fait a un seul endroit.
// ===========================================================================

import {
  MODULES as MODULES_CATALOGUE,
  RESSOURCES,
  ROLES,
  toutesLesPermissions,
  resoudrePermissions,
} from "../src/lib/catalogue";

// Projection des modules du catalogue vers la forme stockee en base :
// `dependances` y est une chaine separee par des virgules.
const MODULES = MODULES_CATALOGUE.map((m) => ({
  code: m.code,
  libelle: m.libelle,
  description: m.description,
  icone: m.icone,
  rang: m.rang,
  noyau: m.noyau ?? false,
  dependances: (m.dependances ?? []).join(","),
}));

// ===========================================================================
// 1. SOCLE
// ===========================================================================

async function semerSocle() {
  console.log("\n— Socle —");

  // --- Modules ---
  for (const m of MODULES) {
    await prisma.module.upsert({
      where: { code: m.code },
      // Mise a jour non destructive : on ne force PAS `actif`, pour ne pas
      // rallumer un module que l'administrateur a volontairement eteint.
      update: {
        libelle: m.libelle, description: m.description, icone: m.icone,
        rang: m.rang, noyau: m.noyau, dependances: m.dependances,
      },
      create: { ...m, actif: true },
    });
  }
  console.log(`  modules : ${MODULES.length}`);

  // --- Permissions ---
  const permissions = toutesLesPermissions();
  for (const p of permissions) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { ressource: p.ressource, action: p.action, moduleCode: p.moduleCode, libelle: p.libelle },
      create: p,
    });
  }
  // Retire les permissions qui ne sont plus au catalogue.
  const codes = permissions.map((p) => p.code);
  const obsoletes = await prisma.permission.deleteMany({ where: { code: { notIn: codes } } });
  console.log(`  permissions : ${permissions.length}${obsoletes.count ? ` (${obsoletes.count} obsolete(s) retiree(s))` : ""}`);

  // --- Roles ---
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { libelle: r.libelle, description: r.description, rang: r.rang, systeme: true },
      create: { code: r.code, libelle: r.libelle, description: r.description, rang: r.rang, systeme: true },
    });

    const codesVoulus = resoudrePermissions(r.permissions);
    const lignes = await prisma.permission.findMany({ where: { code: { in: codesVoulus } } });

    // Les roles systeme sont realignes sur le catalogue a chaque seed : c'est
    // ce qui garantit que les permissions des nouveaux modules leur arrivent.
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: lignes.map((p) => ({ roleId: role.id, permissionId: p.id })),
    });
  }
  console.log(`  roles : ${ROLES.length}`);

  // --- Societe (donnees officielles FLOW NRG) ---
  const societe = {
    raisonSociale: "NDIAYE ABDOULAYE SEGA",
    nomCommercial: "FLOW NRG",
    formeJuridique: "Entreprise individuelle",
    ninea: "013563590",
    rccm: "SN.DKR.2026.A.46350",
    adresse: "Malika, Quartier Sam 1",
    commune: "Ville de Pikine",
    departement: "Pikine",
    region: "Dakar",
    pays: "Senegal",
    telephone: "77 615 34 24",
    assujettiTva: false,
    tauxTva: 18,
    mentionFranchise: "TVA non applicable — regime de la Contribution Globale Unique (CGU).",
    delaiPaiementJours: 30,
    conditionsDevis:
      "Offre valable 30 jours. Reglement a 30 jours date de facture. Delai d'execution confirme a la commande. Toute prestation hors perimetre fait l'objet d'un avenant.",
    piedDePage:
      "FLOW NRG — NINEA 013563590 — RCCM SN.DKR.2026.A.46350 — Malika Sam 1, Pikine, Dakar — Tel. 77 615 34 24",
  };
  await prisma.societe.upsert({
    where: { id: "societe" },
    // Les parametres societe se modifient depuis l'application : on ne les
    // ecrase pas s'ils existent deja.
    update: {},
    create: { id: "societe", ...societe },
  });
  console.log("  societe : FLOW NRG (NINEA 013563590, RCCM SN.DKR.2026.A.46350)");

  // --- Compte super administrateur ---
  const emailAdmin = process.env.FLOWRUN_ADMIN_EMAIL ?? "admin@flownrg.sn";
  const mdpAdmin = process.env.FLOWRUN_ADMIN_PASSWORD ?? "FlowRun-2026!Admin";

  const roleAdmin = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
  const existant = await prisma.utilisateur.findUnique({ where: { email: emailAdmin } });

  if (!existant) {
    const admin = await prisma.utilisateur.create({
      data: {
        email: emailAdmin,
        motDePasseHash: await hacher(mdpAdmin),
        nom: "NDIAYE",
        prenom: "Abdoulaye Sega",
        fonction: "Gerant",
        telephone: "77 615 34 24",
        actif: true,
        doitChangerMdp: true,
        roles: { create: { roleId: roleAdmin.id } },
      },
    });
    await prisma.journalAudit.create({
      data: {
        acteur: "systeme (seed)",
        action: "PARAMETRAGE",
        entite: "Utilisateur",
        entiteId: admin.id,
        resume: `Creation du compte super administrateur ${emailAdmin} par l'initialisation.`,
      },
    });
    console.log(`  compte administrateur : ${emailAdmin} / ${mdpAdmin}`);
    console.log("    ↳ a changer a la premiere connexion.");
  } else {
    // Le compte existe : on garantit seulement qu'il garde le role, sans
    // jamais toucher au mot de passe.
    await prisma.utilisateurRole.upsert({
      where: { utilisateurId_roleId: { utilisateurId: existant.id, roleId: roleAdmin.id } },
      update: {},
      create: { utilisateurId: existant.id, roleId: roleAdmin.id },
    });
    console.log(`  compte administrateur : ${emailAdmin} (deja present, inchange)`);
  }
}

// ===========================================================================
// 2. DEMONSTRATION
// ===========================================================================

function joursDepuis(n: number): Date {
  return new Date(Date.now() - n * 86400000);
}
function joursDans(n: number): Date {
  return new Date(Date.now() + n * 86400000);
}
/** Jours ouvres (lun-ven) entre deux dates incluses — pour les absences de demo. */
function joursOuvresSeed(debut: Date, fin: Date): number {
  let j = 0;
  const d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate()));
  const borne = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth(), fin.getUTCDate()));
  while (d <= borne) {
    const jour = d.getUTCDay();
    if (jour !== 0 && jour !== 6) j++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return j;
}

/** Attribue un numero via la table Sequence, comme le fait l'application. */
async function numero(
  tx: Prisma.TransactionClient,
  typeCode: string,
  prefixe: string,
  annualise: boolean,
  longueur = 4,
): Promise<string> {
  const annee = annualise ? new Date().getUTCFullYear() : 0;
  const sequence = await tx.sequence.upsert({
    where: { typeCode_annee: { typeCode, annee } },
    create: { typeCode, annee, prefixe, dernier: 1, longueur },
    update: { dernier: { increment: 1 } },
  });
  const corps = String(sequence.dernier).padStart(sequence.longueur, "0");
  return annee === 0 ? `${prefixe}-${corps}` : `${prefixe}-${annee}-${corps}`;
}

async function purgerDemo() {
  console.log("\n— Purge des donnees de demonstration —");

  // Ordre imperatif : les pieces de vente et mouvements d'ABORD, car ils
  // referencent les tiers et comptes avec onDelete: Restrict. Supprimer un
  // tiers encore reference par une facture echouerait sinon.
  const usersDemo = await prisma.utilisateur.findMany({
    where: { email: { endsWith: "@demo.flownrg.sn" } },
    select: { id: true },
  });
  const idsUsersDemo = usersDemo.map((u) => u.id);
  const comptesDemoIds = (
    await prisma.compte.findMany({ where: { code: { in: ["CPT-001", "CPT-002", "CPT-003"] } }, select: { id: true } })
  ).map((c) => c.id);
  const piecesDemo = await prisma.pieceVente.findMany({
    where: { notes: { contains: MARQUEUR_DEMO } },
    select: { id: true },
  });
  const idsPieces = piecesDemo.map((p) => p.id);
  const piecesAchatDemo = await prisma.pieceAchat.findMany({
    where: { notes: { contains: MARQUEUR_DEMO } },
    select: { id: true },
  });
  const idsPiecesAchat = piecesAchatDemo.map((p) => p.id);

  // Mouvements liés aux pièces/comptes/depenses de démo, puis les pièces, dépenses, comptes.
  const rm = await prisma.mouvement.deleteMany({
    where: {
      OR: [
        { pieceVenteId: { in: idsPieces } },
        { pieceAchatId: { in: idsPiecesAchat } },
        { compteId: { in: comptesDemoIds } },
        { creeParId: { in: idsUsersDemo } },
      ],
    },
  });
  // Les pieces filles (avoirs, commandes, factures) referencent leur source :
  // on vide d'abord les filles.
  await prisma.pieceVente.deleteMany({ where: { pieceSourceId: { in: idsPieces } } });
  const rp = await prisma.pieceVente.deleteMany({ where: { id: { in: idsPieces } } });
  await prisma.pieceAchat.deleteMany({ where: { pieceSourceId: { in: idsPiecesAchat } } });
  const rpa = await prisma.pieceAchat.deleteMany({ where: { id: { in: idsPiecesAchat } } });
  const rdep = await prisma.depense.deleteMany({ where: { creeParId: { in: idsUsersDemo } } });
  const rc = await prisma.compte.deleteMany({ where: { id: { in: comptesDemoIds } } });

  // Phase 4 — QHSE (indépendant des projets/collaborateurs) : incidents et
  // risques créés par les comptes de démo ; leurs actions cascadent.
  await prisma.incident.deleteMany({ where: { creeParId: { in: idsUsersDemo } } });
  await prisma.risque.deleteMany({ where: { creeParId: { in: idsUsersDemo } } });
  await prisma.actionCorrective.deleteMany({ where: { creeParId: { in: idsUsersDemo } } });
  // Phase 4 — Stocks : on vide tous les mouvements des articles/magasins de
  // démo (FK Restrict), quel que soit leur auteur, avant de les supprimer.
  const articlesDemoIds = (await prisma.article.findMany({ where: { code: { startsWith: "ART-000" } }, select: { id: true } })).map((a) => a.id);
  const magasinsDemoIds = (await prisma.magasin.findMany({ where: { code: { startsWith: "MAG-00" } }, select: { id: true } })).map((m) => m.id);
  await prisma.mouvementStock.deleteMany({
    where: { OR: [{ articleId: { in: articlesDemoIds } }, { magasinId: { in: magasinsDemoIds } }, { creeParId: { in: idsUsersDemo } }] },
  });
  await prisma.article.deleteMany({ where: { id: { in: articlesDemoIds } } });
  await prisma.magasin.deleteMany({ where: { id: { in: magasinsDemoIds } } });
  // RH : absences, feuilles de temps, habilitations cascadent avec les
  // collaborateurs de démo (supprimés plus bas).

  const projets = await prisma.projet.findMany({
    where: { notes: { contains: MARQUEUR_DEMO } },
    select: { id: true },
  });
  const idsProjets = projets.map((p) => p.id);

  const r1 = await prisma.projetSite.deleteMany({ where: { projetId: { in: idsProjets } } });
  const r2 = await prisma.projet.deleteMany({ where: { id: { in: idsProjets } } });
  const r3 = await prisma.contact.deleteMany({ where: { notes: { contains: MARQUEUR_DEMO } } });
  const r4 = await prisma.equipement.deleteMany({ where: { notes: { contains: MARQUEUR_DEMO } } });
  const r5 = await prisma.site.deleteMany({ where: { notes: { contains: MARQUEUR_DEMO } } });
  const r6 = await prisma.prestation.deleteMany({ where: { description: { contains: MARQUEUR_DEMO } } });
  const r7 = await prisma.collaborateur.deleteMany({ where: { matricule: { startsWith: "DEMO-" } } });
  const r8 = await prisma.tiers.deleteMany({ where: { notes: { contains: MARQUEUR_DEMO } } });
  const r9 = await prisma.utilisateur.deleteMany({ where: { email: { endsWith: "@demo.flownrg.sn" } } });

  console.log(
    `  supprimes : ${rp.count} pieces de vente, ${rpa.count} pieces d'achat, ${rm.count} mouvements, ${rdep.count} depenses, ${rc.count} comptes, ` +
      `${r2.count} projets (${r1.count} liens sites), ${r8.count} tiers, ${r3.count} contacts, ` +
      `${r5.count} sites, ${r6.count} prestations, ${r4.count} equipements, ${r7.count} collaborateurs, ${r9.count} utilisateurs.`,
  );
}

async function semerDemo() {
  const dejaSeme = await prisma.tiers.findFirst({ where: { notes: { contains: MARQUEUR_DEMO } } });
  if (dejaSeme) {
    console.log("\n— Demonstration deja en place (rien a faire). Utilisez --purge-demo pour repartir a zero. —");
    return;
  }

  console.log("\n— Jeu de demonstration —");

  const roles = await prisma.role.findMany();
  const parCode = new Map(roles.map((r) => [r.code, r.id]));

  // --- Comptes de demonstration, un par profil ---
  const mdpDemo = "Demo-FlowRun-2026";
  const empreinteDemo = await hacher(mdpDemo);
  const comptes = [
    { email: "direction@demo.flownrg.sn", prenom: "Aminata", nom: "DIOP", fonction: "Directrice generale", role: "DIRECTION" },
    { email: "finance@demo.flownrg.sn", prenom: "Mamadou", nom: "FALL", fonction: "Responsable financier", role: "FINANCE" },
    { email: "commercial@demo.flownrg.sn", prenom: "Fatou", nom: "SOW", fonction: "Chargee d'affaires", role: "COMMERCIAL" },
    { email: "projet@demo.flownrg.sn", prenom: "Ousmane", nom: "BA", fonction: "Chef de projet", role: "CHEF_PROJET" },
    { email: "terrain@demo.flownrg.sn", prenom: "Ibrahima", nom: "SARR", fonction: "Technicien energie", role: "OPERATIONS" },
    { email: "qhse@demo.flownrg.sn", prenom: "Awa", nom: "NDOYE", fonction: "Responsable QHSE", role: "QHSE" },
  ];

  const idsComptes = new Map<string, string>();
  for (const c of comptes) {
    const roleId = parCode.get(c.role);
    if (!roleId) continue;
    const u = await prisma.utilisateur.create({
      data: {
        email: c.email,
        motDePasseHash: empreinteDemo,
        nom: c.nom,
        prenom: c.prenom,
        fonction: c.fonction,
        actif: true,
        roles: { create: { roleId } },
      },
    });
    idsComptes.set(c.role, u.id);
  }
  console.log(`  comptes : ${comptes.length} (mot de passe commun : ${mdpDemo})`);

  // --- Tiers ---
  const tiersDemo = [
    { natures: "CLIENT", raisonSociale: "Sonatel Mobile Services", sigle: "SMS", secteur: "Operateur telecom", ville: "Dakar", region: "Dakar", telephone: "33 839 10 00", email: "achats@exemple-sonatel.sn", delai: 45, plafond: 50_000_000 },
    { natures: "CLIENT", raisonSociale: "Towerco Afrique de l'Ouest", sigle: "TAO", secteur: "Gestionnaire d'infrastructures passives", ville: "Dakar", region: "Dakar", telephone: "33 869 42 10", email: "operations@exemple-tao.sn", delai: 60, plafond: 35_000_000 },
    { natures: "CLIENT", raisonSociale: "Commune de Pikine", secteur: "Collectivite territoriale", ville: "Pikine", region: "Dakar", telephone: "33 834 20 15", delai: 90, plafond: 15_000_000 },
    { natures: "CLIENT,PARTENAIRE", raisonSociale: "Agro-Industrie du Delta", sigle: "AID", secteur: "Agro-industrie", ville: "Saint-Louis", region: "Saint-Louis", telephone: "33 961 30 40", delai: 30, plafond: 20_000_000 },
    { natures: "FOURNISSEUR", raisonSociale: "Energie Equipements Dakar", sigle: "EED", secteur: "Materiel electrique et solaire", ville: "Dakar", region: "Dakar", telephone: "33 825 77 12", delai: 30 },
    { natures: "FOURNISSEUR", raisonSociale: "Materiaux et Construction Sahel", sigle: "MCS", secteur: "Materiaux de construction", ville: "Thies", region: "Thies", telephone: "33 951 18 20", delai: 15 },
    { natures: "FOURNISSEUR,SOUS_TRAITANT", raisonSociale: "Genie Civil Niayes", sigle: "GCN", secteur: "Terrassement et genie civil", ville: "Rufisque", region: "Dakar", telephone: "33 836 55 90", delai: 30 },
    { natures: "PARTENAIRE", raisonSociale: "Bureau d'Etudes Teranga", sigle: "BET", secteur: "Ingenierie et controle technique", ville: "Dakar", region: "Dakar", telephone: "33 842 61 05" },
  ];

  const idsTiers = new Map<string, string>();
  for (const t of tiersDemo) {
    const code = await prisma.$transaction((tx) => {
      const type = t.natures.includes("CLIENT")
        ? { c: "CLIENT", p: "CLI" }
        : t.natures.startsWith("FOURNISSEUR")
          ? { c: "FOURNISSEUR", p: "FRN" }
          : { c: "PARTENAIRE", p: "PRT" };
      return numero(tx, type.c, type.p, false);
    });

    const cree = await prisma.tiers.create({
      data: {
        code,
        natures: t.natures,
        raisonSociale: t.raisonSociale,
        sigle: t.sigle ?? null,
        secteur: t.secteur ?? null,
        ville: t.ville,
        region: t.region,
        pays: "Senegal",
        telephone: t.telephone ?? null,
        email: t.email ?? null,
        delaiPaiementJours: t.delai ?? null,
        plafondCredit: t.plafond ?? null,
        assujettiTva: true,
        notes: `${MARQUEUR_DEMO} Tiers de demonstration, a supprimer avant la mise en service reelle.`,
      },
    });
    idsTiers.set(t.raisonSociale, cree.id);
  }
  console.log(`  tiers : ${tiersDemo.length}`);

  // --- Contacts ---
  const contactsDemo = [
    { tiers: "Sonatel Mobile Services", civilite: "Mme", prenom: "Khady", nom: "GUEYE", fonction: "Responsable achats infrastructures", telephone: "77 512 40 11", email: "k.gueye@exemple-sonatel.sn", principal: true },
    { tiers: "Sonatel Mobile Services", civilite: "M.", prenom: "Serigne", nom: "MBAYE", fonction: "Coordinateur energie", telephone: "76 330 25 88", principal: false },
    { tiers: "Towerco Afrique de l'Ouest", civilite: "M.", prenom: "Cheikh", nom: "DIAGNE", fonction: "Directeur des operations", telephone: "78 221 90 45", email: "c.diagne@exemple-tao.sn", principal: true },
    { tiers: "Commune de Pikine", civilite: "M.", prenom: "Alioune", nom: "THIAM", fonction: "Directeur des services techniques", telephone: "77 640 12 30", principal: true },
    { tiers: "Agro-Industrie du Delta", civilite: "Mme", prenom: "Ndeye", nom: "SECK", fonction: "Responsable maintenance", telephone: "77 905 44 20", principal: true },
    { tiers: "Energie Equipements Dakar", civilite: "M.", prenom: "Babacar", nom: "DIALLO", fonction: "Commercial grands comptes", telephone: "77 188 65 02", principal: true },
  ];
  for (const c of contactsDemo) {
    const tiersId = idsTiers.get(c.tiers);
    if (!tiersId) continue;
    await prisma.contact.create({
      data: {
        tiersId,
        civilite: c.civilite,
        prenom: c.prenom,
        nom: c.nom,
        fonction: c.fonction,
        telephone: c.telephone,
        email: c.email ?? null,
        principal: c.principal,
        notes: `${MARQUEUR_DEMO}`,
      },
    });
  }
  console.log(`  contacts : ${contactsDemo.length}`);

  // --- Sites ---
  const sitesDemo = [
    { code: "DKR-0142", nom: "Pylone Malika Sam 1", type: "TELECOM", client: "Sonatel Mobile Services", ville: "Pikine", region: "Dakar", lat: 14.7892, lon: -17.3214, acces: "Gardien sur place 24/7. Prevenir 24 h avant. Badge obligatoire." },
    { code: "DKR-0187", nom: "Pylone Keur Massar Nord", type: "TELECOM", client: "Sonatel Mobile Services", ville: "Keur Massar", region: "Dakar", lat: 14.7781, lon: -17.3156, acces: "Cle au bureau d'exploitation. Chemin impraticable en saison des pluies." },
    { code: "DKR-0203", nom: "Pylone Rufisque Est", type: "TELECOM", client: "Towerco Afrique de l'Ouest", ville: "Rufisque", region: "Dakar", lat: 14.7167, lon: -17.2667, acces: "Acces libre, portail a cadenas. Combinaison aupres du coordinateur." },
    { code: "THS-0051", nom: "Pylone Thies Centre", type: "TELECOM", client: "Towerco Afrique de l'Ouest", ville: "Thies", region: "Thies", lat: 14.7886, lon: -16.9256, acces: "Site urbain, stationnement limite." },
    { code: "SL-0012", nom: "Centrale solaire Richard-Toll", type: "CENTRALE", client: "Agro-Industrie du Delta", ville: "Richard-Toll", region: "Saint-Louis", lat: 16.4625, lon: -15.7006, acces: "Entree par le poste de garde de l'usine. Equipement de protection obligatoire." },
    { code: "DKR-0310", nom: "Marche central de Pikine — eclairage", type: "BATIMENT", client: "Commune de Pikine", ville: "Pikine", region: "Dakar", lat: 14.7547, lon: -17.3903, acces: "Travaux de nuit uniquement, entre 22 h et 5 h." },
    { code: "DKR-0001", nom: "Atelier et depot FLOW NRG", type: "DEPOT", client: null, ville: "Pikine", region: "Dakar", lat: 14.7905, lon: -17.3228, acces: "Siege de l'entreprise." },
  ];

  const idsSites = new Map<string, string>();
  for (const s of sitesDemo) {
    const cree = await prisma.site.create({
      data: {
        code: s.code,
        nom: s.nom,
        type: s.type,
        clientId: s.client ? (idsTiers.get(s.client) ?? null) : null,
        ville: s.ville,
        region: s.region,
        latitude: s.lat,
        longitude: s.lon,
        acces: s.acces,
        notes: `${MARQUEUR_DEMO} Site de demonstration.`,
      },
    });
    idsSites.set(s.code, cree.id);
  }
  console.log(`  sites : ${sitesDemo.length}`);

  // --- Prestations ---
  const prestationsDemo = [
    { libelle: "Maintenance preventive groupe électrogène", famille: "ENERGIE", nature: "SERVICE", unite: "U", prix: 185_000, cout: 95_000 },
    { libelle: "Maintenance corrective sur site télécom", famille: "TELECOM", nature: "SERVICE", unite: "U", prix: 145_000, cout: 72_000 },
    { libelle: "Installation atelier d'énergie 60 kVA", famille: "ENERGIE", nature: "FORFAIT", unite: "forfait", prix: 8_500_000, cout: 6_100_000 },
    { libelle: "Fourniture et pose de panneaux solaires", famille: "ENERGIE", nature: "FOURNITURE", unite: "U", prix: 215_000, cout: 158_000 },
    { libelle: "Génie civil — massif beton pour pylone", famille: "GENIE_CIVIL", nature: "FORFAIT", unite: "forfait", prix: 2_400_000, cout: 1_680_000 },
    { libelle: "Tranchee et pose de fourreaux", famille: "GENIE_CIVIL", nature: "SERVICE", unite: "ml", prix: 18_500, cout: 11_200 },
    { libelle: "Rehabilitation de local technique", famille: "BTP", nature: "FORFAIT", unite: "forfait", prix: 3_200_000, cout: 2_350_000 },
    { libelle: "Eclairage public LED — point lumineux", famille: "BTP", nature: "FOURNITURE", unite: "U", prix: 425_000, cout: 298_000 },
    { libelle: "Transport de matériel — Dakar / regions", famille: "TRANSPORT", nature: "SERVICE", unite: "km", prix: 1_250, cout: 780 },
    { libelle: "Location groupe électrogène 100 kVA", famille: "ENERGIE", nature: "LOCATION", unite: "jour", prix: 95_000, cout: 42_000 },
    { libelle: "Audit énergétique de site", famille: "CONSEIL", nature: "SERVICE", unite: "jour", prix: 350_000, cout: 180_000 },
    { libelle: "Assistance a maitrise d'ouvrage", famille: "CONSEIL", nature: "SERVICE", unite: "jour", prix: 285_000, cout: 150_000 },
  ];
  for (const p of prestationsDemo) {
    const code = await prisma.$transaction((tx) => numero(tx, "PRESTATION", "PRS", false));
    await prisma.prestation.create({
      data: {
        code,
        libelle: p.libelle,
        famille: p.famille,
        nature: p.nature,
        unite: p.unite,
        prixUnitaire: p.prix,
        coutStandard: p.cout,
        description: `${MARQUEUR_DEMO} Ligne de catalogue de demonstration. Prix a reviser avant usage reel.`,
      },
    });
  }
  console.log(`  prestations : ${prestationsDemo.length}`);

  // --- Equipements ---
  const equipementsDemo = [
    { libelle: "Pick-up Toyota Hilux", categorie: "VEHICULE", marque: "Toyota", modele: "Hilux 2.4 D-4D", immat: "DK-4521-AB", etat: "AFFECTE", site: "DKR-0001", valeur: 18_500_000, acquisition: joursDepuis(420), maintenance: joursDans(18) },
    { libelle: "Camionnette Mitsubishi L200", categorie: "VEHICULE", marque: "Mitsubishi", modele: "L200", immat: "DK-7812-CD", etat: "AFFECTE", site: "DKR-0001", valeur: 14_200_000, acquisition: joursDepuis(300), maintenance: joursDepuis(6) },
    { libelle: "Groupe électrogène 100 kVA", categorie: "GROUPE_ELECTROGENE", marque: "Perkins", modele: "P110-3", serie: "PK110-55213", etat: "AFFECTE", site: "SL-0012", valeur: 22_000_000, acquisition: joursDepuis(540), maintenance: joursDans(24) },
    { libelle: "Groupe électrogène 60 kVA", categorie: "GROUPE_ELECTROGENE", marque: "Cummins", modele: "C60D5", serie: "CM60-88104", etat: "DISPONIBLE", site: "DKR-0001", valeur: 15_800_000, acquisition: joursDepuis(200), maintenance: joursDans(95) },
    { libelle: "Analyseur de reseau électrique", categorie: "MESURE", marque: "Fluke", modele: "435-II", serie: "FL435-20931", etat: "DISPONIBLE", site: "DKR-0001", valeur: 4_900_000, acquisition: joursDepuis(150), maintenance: joursDans(60) },
    { libelle: "Camera thermique", categorie: "MESURE", marque: "Flir", modele: "E8-XT", serie: "FLE8-11274", etat: "AFFECTE", site: "DKR-0142", valeur: 3_600_000, acquisition: joursDepuis(110) },
    { libelle: "Groupe de soudage portatif", categorie: "OUTILLAGE", marque: "Lincoln", modele: "Invertec 170S", etat: "MAINTENANCE", site: "DKR-0001", valeur: 1_250_000, acquisition: joursDepuis(600), maintenance: joursDepuis(14) },
    { libelle: "Nacelle elevatrice 12 m", categorie: "OUTILLAGE", marque: "Haulotte", modele: "Compact 12", serie: "HC12-40188", etat: "DISPONIBLE", site: "DKR-0001", valeur: 28_000_000, acquisition: joursDepuis(90), maintenance: joursDans(120) },
    { libelle: "Ordinateur portable chantier", categorie: "INFORMATIQUE", marque: "Dell", modele: "Latitude 5440 Rugged", serie: "DL5440-77201", etat: "AFFECTE", site: "DKR-0001", valeur: 980_000, acquisition: joursDepuis(75) },
  ];
  for (const e of equipementsDemo) {
    const code = await prisma.$transaction((tx) => numero(tx, "EQUIPEMENT", "EQP", false));
    await prisma.equipement.create({
      data: {
        code,
        libelle: e.libelle,
        categorie: e.categorie,
        marque: e.marque,
        modele: e.modele,
        numeroSerie: e.serie ?? null,
        immatriculation: e.immat ?? null,
        etat: e.etat,
        siteId: e.site ? (idsSites.get(e.site) ?? null) : null,
        valeurAcquisition: e.valeur,
        dateAcquisition: e.acquisition,
        prochaineMaintenance: e.maintenance ?? null,
        notes: `${MARQUEUR_DEMO} Equipement de demonstration.`,
      },
    });
  }
  console.log(`  equipements : ${equipementsDemo.length}`);

  // --- Collaborateurs ---
  const collaborateursDemo = [
    { matricule: "DEMO-0001", prenom: "Aminata", nom: "DIOP", fonction: "Directrice generale", departement: "Direction", contrat: "CDI", entree: joursDepuis(700), salaire: 1_500_000, tel: "77 100 00 01", compte: "DIRECTION" },
    { matricule: "DEMO-0002", prenom: "Mamadou", nom: "FALL", fonction: "Responsable financier", departement: "Finances", contrat: "CDI", entree: joursDepuis(540), salaire: 900_000, tel: "77 100 00 02", compte: "FINANCE" },
    { matricule: "DEMO-0003", prenom: "Fatou", nom: "SOW", fonction: "Chargee d'affaires", departement: "Commercial", contrat: "CDI", entree: joursDepuis(420), salaire: 650_000, tel: "77 100 00 03", compte: "COMMERCIAL" },
    { matricule: "DEMO-0004", prenom: "Ousmane", nom: "BA", fonction: "Chef de projet", departement: "Operations", contrat: "CDI", entree: joursDepuis(380), salaire: 800_000, tel: "77 100 00 04", compte: "CHEF_PROJET" },
    { matricule: "DEMO-0005", prenom: "Ibrahima", nom: "SARR", fonction: "Technicien energie", departement: "Operations", contrat: "CDI", entree: joursDepuis(300), salaire: 350_000, tel: "77 100 00 05", compte: "OPERATIONS" },
    { matricule: "DEMO-0006", prenom: "Awa", nom: "NDOYE", fonction: "Responsable QHSE", departement: "QHSE", contrat: "CDI", entree: joursDepuis(260), salaire: 700_000, tel: "77 100 00 06", compte: "QHSE" },
    { matricule: "DEMO-0007", prenom: "Moussa", nom: "CISSE", fonction: "Technicien telecom", departement: "Operations", contrat: "CDD", entree: joursDepuis(120), salaire: 300_000, tel: "77 100 00 07" },
    { matricule: "DEMO-0008", prenom: "Seynabou", nom: "KANE", fonction: "Assistante administrative", departement: "Administration", contrat: "CDI", entree: joursDepuis(180), salaire: 280_000, tel: "77 100 00 08" },
    { matricule: "DEMO-0009", prenom: "Lamine", nom: "DIATTA", fonction: "Chauffeur poids lourd", departement: "Logistique", contrat: "CDI", entree: joursDepuis(240), salaire: 220_000, tel: "77 100 00 09" },
    { matricule: "DEMO-0010", prenom: "Rama", nom: "TOURE", fonction: "Technicienne solaire", departement: "Operations", contrat: "PRESTATAIRE", entree: joursDepuis(60), salaire: 450_000, tel: "77 100 00 10" },
  ];
  for (const c of collaborateursDemo) {
    await prisma.collaborateur.create({
      data: {
        matricule: c.matricule,
        prenom: c.prenom,
        nom: c.nom,
        fonction: c.fonction,
        departement: c.departement,
        typeContrat: c.contrat,
        dateEntree: c.entree,
        salaire: c.salaire,
        telephone: c.tel,
        email: `${c.prenom}.${c.nom}@flownrg.sn`.toLowerCase(),
        adresse: "Dakar, Senegal",
        nationalite: "Senegalaise",
        utilisateurId: c.compte ? (idsComptes.get(c.compte) ?? null) : null,
      },
    });
  }
  console.log(`  collaborateurs : ${collaborateursDemo.length}`);

  // --- Projets ---
  const idChefProjet = idsComptes.get("CHEF_PROJET") ?? null;
  const idDirection = idsComptes.get("DIRECTION") ?? null;

  const projetsDemo = [
    {
      nom: "Maintenance preventive parc energie Sonatel 2026",
      client: "Sonatel Mobile Services",
      famille: "ENERGIE",
      statut: "EN_COURS",
      debut: joursDepuis(75),
      finPrevue: joursDans(120),
      vente: 18_600_000,
      cout: 11_900_000,
      avancement: 45,
      responsable: idChefProjet,
      sites: [
        { code: "DKR-0142", statut: "REALISE" },
        { code: "DKR-0187", statut: "EN_COURS" },
      ],
      description:
        "Contrat annuel de maintenance preventive et corrective sur les ateliers d'énergie des sites télécom. Deux visites preventives par site et par an, interventions correctives sous 24 h.",
    },
    {
      nom: "Centrale solaire 120 kWc — Agro-Industrie du Delta",
      client: "Agro-Industrie du Delta",
      famille: "ENERGIE",
      statut: "EN_COURS",
      debut: joursDepuis(40),
      finPrevue: joursDans(55),
      vente: 46_200_000,
      cout: 33_800_000,
      avancement: 35,
      responsable: idChefProjet,
      sites: [{ code: "SL-0012", statut: "EN_COURS" }],
      description:
        "Conception, fourniture et installation d'une centrale photovoltaique de 120 kWc en autoconsommation, avec couplage au groupe électrogène existant.",
    },
    {
      nom: "Genie civil — massifs pylones Towerco lot 3",
      client: "Towerco Afrique de l'Ouest",
      famille: "GENIE_CIVIL",
      statut: "EN_COURS",
      debut: joursDepuis(95),
      finPrevue: joursDepuis(10),
      vente: 12_800_000,
      cout: 9_450_000,
      avancement: 80,
      responsable: idChefProjet,
      sites: [
        { code: "DKR-0203", statut: "RECEPTIONNE" },
        { code: "THS-0051", statut: "RESERVE" },
      ],
      description:
        "Réalisation des massifs beton et des cloturages pour deux nouveaux pylones. Lot 3 du marche cadre.",
    },
    {
      nom: "Eclairage public LED — marche central de Pikine",
      client: "Commune de Pikine",
      famille: "BTP",
      statut: "EN_PREPARATION",
      debut: joursDans(20),
      finPrevue: joursDans(110),
      vente: 21_250_000,
      cout: 15_600_000,
      avancement: 5,
      responsable: idDirection,
      sites: [{ code: "DKR-0310", statut: "A_PLANIFIER" }],
      description:
        "Fourniture et pose de 50 points lumineux LED solaires, avec reprise du reseau d'alimentation. Travaux de nuit imposes par la commune.",
    },
    {
      nom: "Audit energetique multi-sites Towerco",
      client: "Towerco Afrique de l'Ouest",
      famille: "CONSEIL",
      statut: "LIVRE",
      debut: joursDepuis(170),
      finPrevue: joursDepuis(130),
      finReelle: joursDepuis(128),
      vente: 5_600_000,
      cout: 2_900_000,
      avancement: 100,
      responsable: idDirection,
      sites: [
        { code: "DKR-0203", statut: "RECEPTIONNE" },
        { code: "THS-0051", statut: "RECEPTIONNE" },
      ],
      description:
        "Audit de la consommation énergétique de deux sites pilotes, avec plan de reduction chiffre. Rapport remis et accepte.",
    },
    {
      nom: "Rehabilitation local technique Keur Massar",
      client: "Sonatel Mobile Services",
      famille: "BTP",
      statut: "BROUILLON",
      vente: 4_100_000,
      cout: 3_050_000,
      avancement: 0,
      responsable: idChefProjet,
      sites: [{ code: "DKR-0187", statut: "A_PLANIFIER" }],
      description:
        "Reprise de l'etancheite, de la ventilation et du cablage du local technique. Chiffrage en cours, non engage.",
    },
  ];

  for (const p of projetsDemo) {
    const code = await prisma.$transaction((tx) => numero(tx, "PROJET", "PRJ", true));
    await prisma.projet.create({
      data: {
        code,
        nom: p.nom,
        description: p.description,
        clientId: idsTiers.get(p.client) ?? null,
        famille: p.famille,
        statut: p.statut,
        dateDebut: p.debut ?? null,
        dateFinPrevue: p.finPrevue ?? null,
        dateFinReelle: p.finReelle ?? null,
        budgetVente: p.vente,
        budgetCout: p.cout,
        avancement: p.avancement,
        responsableId: p.responsable,
        notes: `${MARQUEUR_DEMO} Projet de demonstration.`,
        sites: {
          create: p.sites
            .map((s) => ({ siteId: idsSites.get(s.code), statut: s.statut }))
            .filter((s): s is { siteId: string; statut: string } => Boolean(s.siteId)),
        },
      },
    });
  }
  console.log(`  projets : ${projetsDemo.length}`);

  // --- Comptes de tresorerie ---
  const comptesDemo = [
    { code: "CPT-001", libelle: "Compte courant CBAO", type: "BANQUE", banque: "CBAO", soldeInitial: 4_500_000 },
    { code: "CPT-002", libelle: "Caisse espèces", type: "CAISSE", soldeInitial: 350_000 },
    { code: "CPT-003", libelle: "Orange Money", type: "MOBILE_MONEY", banque: "Orange Money", soldeInitial: 180_000 },
  ];
  const idsComptes2 = new Map<string, string>();
  for (const c of comptesDemo) {
    const cree = await prisma.compte.create({
      data: { code: c.code, libelle: c.libelle, type: c.type, banque: c.banque ?? null, soldeInitial: c.soldeInitial },
    });
    idsComptes2.set(c.code, cree.id);
  }
  console.log(`  comptes de tresorerie : ${comptesDemo.length}`);

  // --- Une chaine commerciale complete : devis -> commande -> facture -> encaissement ---
  const clientSonatel = idsTiers.get("Sonatel Mobile Services")!;
  const idCommercial = idsComptes.get("COMMERCIAL") ?? null;
  const idDirection2 = idsComptes.get("DIRECTION") ?? null;
  const assujetti = false; // regime CGU par defaut

  // Devis accepte -> commande -> facture totale soldee
  const devis1 = await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "DEVIS", "DEV", true);
    return tx.pieceVente.create({
      data: {
        numero: num, type: "DEVIS", statut: "TRANSFORME", clientId: clientSonatel,
        date: joursDepuis(60), dateValidite: joursDepuis(30),
        objet: "Maintenance preventive annuelle - parc energie",
        assujettiTva: assujetti, tauxTva: 18,
        totalBrutHT: 3_330_000, totalRemise: 0, totalHT: 3_330_000, totalTva: 0, totalTTC: 3_330_000,
        creeParId: idCommercial, valideLe: joursDepuis(50), valideParId: idDirection2,
        notes: `${MARQUEUR_DEMO} Devis de demonstration.`,
        lignes: {
          create: [
            { ordre: 0, designation: "Maintenance preventive groupe electrogene", quantite: 6, unite: "U", prixUnitaire: 185_000, tauxTva: 0, totalHT: 1_110_000, totalTva: 0 },
            { ordre: 1, designation: "Maintenance corrective sur site telecom", quantite: 12, unite: "U", prixUnitaire: 145_000, tauxTva: 0, totalHT: 1_740_000, totalTva: 0 },
            { ordre: 2, designation: "Audit energetique de site", quantite: 1, unite: "jour", prixUnitaire: 480_000, tauxTva: 0, totalHT: 480_000, totalTva: 0 },
          ],
        },
      },
    });
  });

  const commande1 = await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "COMMANDE_CLIENT", "BCC", true);
    return tx.pieceVente.create({
      data: {
        numero: num, type: "COMMANDE", statut: "FACTUREE", clientId: clientSonatel, pieceSourceId: devis1.id,
        date: joursDepuis(48), objet: devis1.objet, assujettiTva: assujetti, tauxTva: 18,
        totalBrutHT: 3_330_000, totalRemise: 0, totalHT: 3_330_000, totalTva: 0, totalTTC: 3_330_000,
        creeParId: idCommercial, notes: `${MARQUEUR_DEMO}`,
        lignes: {
          create: [
            { ordre: 0, designation: "Maintenance preventive groupe electrogene", quantite: 6, unite: "U", prixUnitaire: 185_000, tauxTva: 0, totalHT: 1_110_000, totalTva: 0 },
            { ordre: 1, designation: "Maintenance corrective sur site telecom", quantite: 12, unite: "U", prixUnitaire: 145_000, tauxTva: 0, totalHT: 1_740_000, totalTva: 0 },
            { ordre: 2, designation: "Audit energetique de site", quantite: 1, unite: "jour", prixUnitaire: 480_000, tauxTva: 0, totalHT: 480_000, totalTva: 0 },
          ],
        },
      },
    });
  });

  const facture1 = await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "FACTURE", "FAC", true);
    return tx.pieceVente.create({
      data: {
        numero: num, type: "FACTURE", statut: "PAYEE", clientId: clientSonatel, pieceSourceId: commande1.id,
        date: joursDepuis(45), dateEcheance: joursDepuis(15), objet: commande1.objet,
        assujettiTva: assujetti, tauxTva: 18,
        totalBrutHT: 3_330_000, totalRemise: 0, totalHT: 3_330_000, totalTva: 0, totalTTC: 3_330_000,
        creeParId: idCommercial, notes: `${MARQUEUR_DEMO}`,
        lignes: {
          create: [
            { ordre: 0, designation: "Maintenance preventive groupe electrogene", quantite: 6, unite: "U", prixUnitaire: 185_000, tauxTva: 0, totalHT: 1_110_000, totalTva: 0 },
            { ordre: 1, designation: "Maintenance corrective sur site telecom", quantite: 12, unite: "U", prixUnitaire: 145_000, tauxTva: 0, totalHT: 1_740_000, totalTva: 0 },
            { ordre: 2, designation: "Audit energetique de site", quantite: 1, unite: "jour", prixUnitaire: 480_000, tauxTva: 0, totalHT: 480_000, totalTva: 0 },
          ],
        },
      },
    });
  });
  // Encaissement total de la facture 1
  await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "MOUVEMENT", "MVT", true, 5);
    await tx.mouvement.create({
      data: {
        numero: num, date: joursDepuis(12), sens: "ENTREE", montant: 3_330_000,
        compteId: idsComptes2.get("CPT-001")!, nature: "ENCAISSEMENT_CLIENT", modePaiement: "VIREMENT",
        reference: "VIR-CBAO-88213", pieceVenteId: facture1.id, tiersId: clientSonatel,
        libelle: `Encaissement facture ${facture1.numero}`, creeParId: idsComptes.get("FINANCE") ?? null,
      },
    });
  });

  // Un devis envoye en attente, une facture partiellement reglee, une en retard
  const clientTowerco = idsTiers.get("Towerco Afrique de l'Ouest")!;
  await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "DEVIS", "DEV", true);
    await tx.pieceVente.create({
      data: {
        numero: num, type: "DEVIS", statut: "ENVOYE", clientId: clientTowerco,
        date: joursDepuis(8), dateValidite: joursDans(22),
        objet: "Genie civil - massifs pylones lot 4", assujettiTva: assujetti, tauxTva: 18,
        totalBrutHT: 7_200_000, totalRemise: 0, totalHT: 7_200_000, totalTva: 0, totalTTC: 7_200_000,
        creeParId: idCommercial, notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [{ ordre: 0, designation: "Genie civil - massif beton pour pylone", quantite: 3, unite: "forfait", prixUnitaire: 2_400_000, tauxTva: 0, totalHT: 7_200_000, totalTva: 0 }] },
      },
    });
  });

  const factureTowerco = await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "FACTURE", "FAC", true);
    return tx.pieceVente.create({
      data: {
        numero: num, type: "FACTURE", statut: "PARTIELLE", clientId: clientTowerco,
        date: joursDepuis(40), dateEcheance: joursDepuis(10), objet: "Audit energetique multi-sites",
        assujettiTva: assujetti, tauxTva: 18,
        totalBrutHT: 5_600_000, totalRemise: 0, totalHT: 5_600_000, totalTva: 0, totalTTC: 5_600_000,
        creeParId: idCommercial, notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [{ ordre: 0, designation: "Audit energetique de site", quantite: 16, unite: "jour", prixUnitaire: 350_000, tauxTva: 0, totalHT: 5_600_000, totalTva: 0 }] },
      },
    });
  });
  await prisma.$transaction(async (tx) => {
    const num = await numero(tx, "MOUVEMENT", "MVT", true, 5);
    await tx.mouvement.create({
      data: {
        numero: num, date: joursDepuis(20), sens: "ENTREE", montant: 2_600_000,
        compteId: idsComptes2.get("CPT-001")!, nature: "ENCAISSEMENT_CLIENT", modePaiement: "CHEQUE",
        reference: "CHQ-004512", pieceVenteId: factureTowerco.id, tiersId: clientTowerco,
        libelle: `Encaissement partiel facture ${factureTowerco.numero}`, creeParId: idsComptes.get("FINANCE") ?? null,
      },
    });
  });

  console.log("  pieces commerciales : 2 devis, 1 commande, 2 factures, 2 encaissements");

  // --- Depenses ---
  const depensesDemo = [
    { type: "DEPENSE", objet: "Carburant interventions semaine 45", categorie: "CARBURANT", montantHT: 185_000, statut: "PAYEE", tiers: "Energie Equipements Dakar" },
    { type: "DEPENSE", objet: "Pieces detachees groupe electrogene", categorie: "FOURNITURE", montantHT: 420_000, statut: "APPROUVEE", tiers: "Energie Equipements Dakar" },
    { type: "NOTE_FRAIS", objet: "Deplacement Richard-Toll (mission solaire)", categorie: "DEPLACEMENT", montantHT: 95_000, statut: "SOUMISE", collaborateur: "DEMO-0005" },
    { type: "DEPENSE", objet: "Sous-traitance terrassement lot 3", categorie: "SOUS_TRAITANCE", montantHT: 1_250_000, statut: "SOUMISE", tiers: "Genie Civil Niayes" },
  ];
  let nbDep = 0;
  for (const d of depensesDemo) {
    const collab = d.collaborateur
      ? await prisma.collaborateur.findUnique({ where: { matricule: d.collaborateur } })
      : null;
    await prisma.$transaction(async (tx) => {
      const num = await numero(tx, d.type === "NOTE_FRAIS" ? "NOTE_FRAIS" : "DEPENSE", d.type === "NOTE_FRAIS" ? "NDF" : "DEP", true);
      await tx.depense.create({
        data: {
          numero: num, type: d.type, date: joursDepuis(15 + nbDep * 3), objet: d.objet, categorie: d.categorie,
          tiersId: d.tiers ? (idsTiers.get(d.tiers) ?? null) : null,
          collaborateurId: collab?.id ?? null,
          statut: d.statut, assujettiTva: false, tauxTva: 0,
          montantHT: d.montantHT, montantTva: 0, montantTTC: d.montantHT,
          creeParId: idsComptes.get("FINANCE") ?? null,
          approuveLe: ["APPROUVEE", "PAYEE"].includes(d.statut) ? joursDepuis(10) : null,
          approuveParId: ["APPROUVEE", "PAYEE"].includes(d.statut) ? idDirection2 : null,
        },
      });
    });
    nbDep++;
  }
  console.log(`  depenses : ${depensesDemo.length}`);

  // --- Chaine d'achat : demande -> commande -> reception -> facture fournisseur -> paiement ---
  const fournisseurEED = idsTiers.get("Energie Equipements Dakar")!;
  const idFinance = idsComptes.get("FINANCE") ?? null;
  const projetSolaire = await prisma.projet.findFirst({ where: { notes: { contains: MARQUEUR_DEMO }, famille: "ENERGIE", statut: "EN_COURS" }, select: { id: true } });

  // Demande approuvee -> transformee
  const demande1 = await prisma.$transaction(async (tx) => {
    const n = await numero(tx, "DEMANDE_ACHAT", "DA", true);
    return tx.pieceAchat.create({
      data: {
        numero: n, type: "DEMANDE_ACHAT", statut: "TRANSFORMEE", fournisseurId: fournisseurEED,
        projetId: projetSolaire?.id ?? null, date: joursDepuis(30),
        objet: "Onduleurs et cablage - centrale solaire Richard-Toll",
        assujettiTva: false, tauxTva: 0,
        totalHT: 4_300_000, totalTva: 0, totalTTC: 4_300_000,
        creeParId: idsComptes.get("CHEF_PROJET") ?? null,
        approuveLe: joursDepuis(28), approuveParId: idDirection2,
        notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [
          { ordre: 0, designation: "Onduleur solaire 50 kW", quantite: 2, unite: "U", prixUnitaire: 1_650_000, tauxTva: 0, totalHT: 3_300_000, totalTva: 0 },
          { ordre: 1, designation: "Cablage et protections DC/AC", quantite: 1, unite: "forfait", prixUnitaire: 1_000_000, tauxTva: 0, totalHT: 1_000_000, totalTva: 0 },
        ] },
      },
    });
  });

  const commandeF1 = await prisma.$transaction(async (tx) => {
    const n = await numero(tx, "COMMANDE_FOURNISSEUR", "BCF", true);
    return tx.pieceAchat.create({
      data: {
        numero: n, type: "COMMANDE_FOURNISSEUR", statut: "FACTUREE", fournisseurId: fournisseurEED,
        projetId: projetSolaire?.id ?? null, pieceSourceId: demande1.id, date: joursDepuis(26),
        dateReception: joursDepuis(18), objet: demande1.objet, reference: "DEVIS-EED-2026-0338",
        assujettiTva: false, tauxTva: 0, totalHT: 4_300_000, totalTva: 0, totalTTC: 4_300_000,
        creeParId: idsComptes.get("CHEF_PROJET") ?? null, notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [
          { ordre: 0, designation: "Onduleur solaire 50 kW", quantite: 2, unite: "U", prixUnitaire: 1_650_000, tauxTva: 0, totalHT: 3_300_000, totalTva: 0 },
          { ordre: 1, designation: "Cablage et protections DC/AC", quantite: 1, unite: "forfait", prixUnitaire: 1_000_000, tauxTva: 0, totalHT: 1_000_000, totalTva: 0 },
        ] },
      },
    });
  });

  const factureF1 = await prisma.$transaction(async (tx) => {
    const n = await numero(tx, "FACTURE_FOURNISSEUR", "FF", true);
    return tx.pieceAchat.create({
      data: {
        numero: n, type: "FACTURE_FOURNISSEUR", statut: "PARTIELLE", fournisseurId: fournisseurEED,
        projetId: projetSolaire?.id ?? null, pieceSourceId: commandeF1.id, date: joursDepuis(16),
        dateEcheance: joursDans(14), objet: commandeF1.objet, reference: "FACT-EED-2026-0441",
        assujettiTva: false, tauxTva: 0, totalHT: 4_300_000, totalTva: 0, totalTTC: 4_300_000,
        creeParId: idFinance, notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [
          { ordre: 0, designation: "Onduleur solaire 50 kW", quantite: 2, unite: "U", prixUnitaire: 1_650_000, tauxTva: 0, totalHT: 3_300_000, totalTva: 0 },
          { ordre: 1, designation: "Cablage et protections DC/AC", quantite: 1, unite: "forfait", prixUnitaire: 1_000_000, tauxTva: 0, totalHT: 1_000_000, totalTva: 0 },
        ] },
      },
    });
  });
  // Acompte de paiement de 2 000 000 sur la facture fournisseur
  await prisma.$transaction(async (tx) => {
    const n = await numero(tx, "MOUVEMENT", "MVT", true, 5);
    await tx.mouvement.create({
      data: {
        numero: n, date: joursDepuis(10), sens: "SORTIE", montant: 2_000_000,
        compteId: idsComptes2.get("CPT-001")!, nature: "PAIEMENT_FOURNISSEUR", modePaiement: "VIREMENT",
        reference: "VIR-EED-00912", pieceAchatId: factureF1.id, tiersId: fournisseurEED,
        projetId: projetSolaire?.id ?? null,
        libelle: `Paiement partiel facture fournisseur ${factureF1.numero}`, creeParId: idFinance,
      },
    });
  });

  // Une demande encore a approuver
  await prisma.$transaction(async (tx) => {
    const n = await numero(tx, "DEMANDE_ACHAT", "DA", true);
    await tx.pieceAchat.create({
      data: {
        numero: n, type: "DEMANDE_ACHAT", statut: "SOUMISE", fournisseurId: idsTiers.get("Materiaux et Construction Sahel") ?? null,
        date: joursDepuis(3), objet: "Ciment et ferraillage - massifs pylones lot 4",
        assujettiTva: false, tauxTva: 0, totalHT: 1_850_000, totalTva: 0, totalTTC: 1_850_000,
        creeParId: idsComptes.get("OPERATIONS") ?? null, notes: `${MARQUEUR_DEMO}`,
        lignes: { create: [{ ordre: 0, designation: "Ciment CPA 42.5 - sacs 50 kg", quantite: 200, unite: "U", prixUnitaire: 4_500, tauxTva: 0, totalHT: 900_000, totalTva: 0 },
          { ordre: 1, designation: "Fer a beton HA12", quantite: 1, unite: "forfait", prixUnitaire: 950_000, tauxTva: 0, totalHT: 950_000, totalTva: 0 }] },
      },
    });
  });

  console.log("  pieces d'achat : 2 demandes, 1 commande, 1 facture fournisseur, 1 paiement");

  // --- Operations : activites, ordres de travail, PV de reception (phase 3) ---
  // On s'appuie sur le projet genie civil Towerco (2 sites) deja seme.
  const projetGC = await prisma.projet.findFirst({
    where: { notes: { contains: MARQUEUR_DEMO }, famille: "GENIE_CIVIL" },
    include: { sites: { include: { site: { select: { id: true, nom: true } } } } },
  });
  const idTech = (await prisma.collaborateur.findUnique({ where: { matricule: "DEMO-0005" } }))?.id ?? null;
  const idChefP = (await prisma.collaborateur.findUnique({ where: { matricule: "DEMO-0004" } }))?.id ?? null;

  if (projetGC) {
    const site1 = projetGC.sites[0]?.site;
    const site2 = projetGC.sites[1]?.site;

    // Activites (jalons + taches)
    const activites = [
      { libelle: "Etudes et dimensionnement", type: "JALON", statut: "FAIT", avancement: 100, ordre: 1 },
      { libelle: "Terrassement et fondations", type: "TACHE", statut: "FAIT", avancement: 100, ordre: 2, siteId: site1?.id, responsableId: idTech },
      { libelle: "Coulage des massifs beton", type: "TACHE", statut: "EN_COURS", avancement: 60, ordre: 3, siteId: site2?.id, responsableId: idTech },
      { libelle: "Réception provisoire", type: "JALON", statut: "A_FAIRE", avancement: 0, ordre: 4 },
    ];
    for (const a of activites) {
      await prisma.activite.create({
        data: {
          projetId: projetGC.id, libelle: a.libelle, type: a.type, statut: a.statut,
          avancement: a.avancement, ordre: a.ordre, siteId: a.siteId ?? null, responsableId: a.responsableId ?? null,
          dateFinPrevue: joursDans(a.ordre * 7), dateFinReelle: a.statut === "FAIT" ? joursDepuis(10) : null,
        },
      });
    }

    // Ordres de travail
    await prisma.$transaction(async (tx) => {
      const n1 = await numero(tx, "ORDRE_TRAVAIL", "OT", true);
      await tx.ordreTravail.create({
        data: {
          numero: n1, projetId: projetGC.id, siteId: site1?.id ?? null,
          objet: "Coffrage et ferraillage du massif", statut: "REALISE",
          responsableId: idTech, datePlanifiee: joursDepuis(20), dateRealisation: joursDepuis(14),
          compteRendu: "Coffrage réalisé selon plan, ferraillage HA12 posé et controlé. Coulage effectué en une passe. RAS.",
          heuresPassees: 16, creeParId: idChefP,
        },
      });
      const n2 = await numero(tx, "ORDRE_TRAVAIL", "OT", true);
      await tx.ordreTravail.create({
        data: {
          numero: n2, projetId: projetGC.id, siteId: site2?.id ?? null,
          objet: "Mise en place du second massif", statut: "EN_COURS",
          responsableId: idTech, datePlanifiee: joursDepuis(2), creeParId: idChefP,
          description: "Terrassement fait ; coffrage en cours. Prévoir livraison beton mercredi.",
        },
      });
      const n3 = await numero(tx, "ORDRE_TRAVAIL", "OT", true);
      await tx.ordreTravail.create({
        data: {
          numero: n3, projetId: projetGC.id, siteId: site1?.id ?? null,
          objet: "Pose de la cloture peripherique", statut: "PLANIFIE",
          responsableId: idTech, datePlanifiee: joursDans(5), creeParId: idChefP,
        },
      });
    });

    // PV de reception : site1 accepte, site2 accepte avec reserve
    if (site1 && site2) {
      const pv = await prisma.$transaction(async (tx) => {
        const n = await numero(tx, "PV_RECEPTION", "PV", true);
        return tx.pvReception.create({
          data: {
            numero: n, projetId: projetGC.id, date: joursDepuis(8),
            objet: "Reception des massifs - lot 3", statut: "RESERVE",
            signataireClient: "C. Diagne, Directeur des operations",
            signataireEntreprise: "O. Ba, Chef de projet",
            observations: "Reception prononcee avec une reserve mineure sur le site de Thies.",
            sites: { create: [
              { siteId: site1.id, avis: "ACCEPTE" },
              { siteId: site2.id, avis: "ACCEPTE_RESERVE" },
            ] },
            reserves: { create: [
              { siteId: site2.id, libelle: "Reprise de l'enduit de protection sur la face nord du massif", gravite: "MINEURE", statut: "OUVERTE" },
            ] },
          },
        });
      });
      // Repercussion sur les statuts de site du projet
      await prisma.projetSite.updateMany({ where: { projetId: projetGC.id, siteId: site1.id }, data: { statut: "RECEPTIONNE" } });
      await prisma.projetSite.updateMany({ where: { projetId: projetGC.id, siteId: site2.id }, data: { statut: "RESERVE" } });
      void pv;
    }

    console.log("  operations : 4 activites, 3 ordres de travail, 1 PV de reception (1 reserve)");
  }

  // ---------------------------------------------------------------------------
  // Phase 4 : RH, QHSE, stocks
  // ---------------------------------------------------------------------------
  const collabsDemo = await prisma.collaborateur.findMany({ where: { matricule: { startsWith: "DEMO-" } }, select: { id: true, matricule: true, nom: true } });
  const idParMatricule = new Map(collabsDemo.map((c) => [c.matricule, c.id]));

  // --- RH : absences, feuilles de temps, habilitations ---
  const absences = [
    { mat: "DEMO-0005", type: "CONGE", debut: joursDepuis(5), fin: joursDepuis(1), statut: "APPROUVEE" },
    { mat: "DEMO-0007", type: "MALADIE", debut: joursDepuis(2), fin: joursDans(1), statut: "DEMANDEE" },
    { mat: "DEMO-0003", type: "CONGE", debut: joursDans(20), fin: joursDans(31), statut: "DEMANDEE" },
  ];
  for (const a of absences) {
    const id = idParMatricule.get(a.mat);
    if (!id) continue;
    const nbJours = joursOuvresSeed(a.debut, a.fin);
    await prisma.absence.create({
      data: {
        collaborateurId: id, type: a.type, dateDebut: a.debut, dateFin: a.fin, nbJours,
        statut: a.statut, approuveLe: a.statut === "APPROUVEE" ? joursDepuis(7) : null,
        approuveParId: a.statut === "APPROUVEE" ? (idsComptes.get("RH") ?? null) : null,
      },
    });
  }

  const projetsPourTemps = await prisma.projet.findMany({ where: { notes: { contains: MARQUEUR_DEMO } }, select: { id: true }, take: 3 });
  let nbTemps = 0;
  for (const mat of ["DEMO-0005", "DEMO-0007", "DEMO-0010"]) {
    const id = idParMatricule.get(mat);
    if (!id) continue;
    for (let j = 1; j <= 5; j++) {
      await prisma.feuilleTemps.create({
        data: {
          collaborateurId: id,
          projetId: projetsPourTemps[j % projetsPourTemps.length]?.id ?? null,
          date: joursDepuis(j), duree: j % 4 === 0 ? 0.5 : 1,
          activite: ["Installation", "Maintenance", "Génie civil", "Étude"][j % 4],
        },
      });
      nbTemps++;
    }
  }

  const habilitations = [
    { mat: "DEMO-0005", type: "HABILITATION", libelle: "Habilitation électrique B1V-BR", organisme: "APAVE", exp: joursDans(40) },
    { mat: "DEMO-0005", type: "FORMATION", libelle: "Travail en hauteur", organisme: "Bureau Veritas", exp: joursDans(400) },
    { mat: "DEMO-0007", type: "HABILITATION", libelle: "CACES nacelle R486", organisme: "APAVE", exp: joursDepuis(10) },
    { mat: "DEMO-0010", type: "COMPETENCE", libelle: "Pose panneaux photovoltaïques", organisme: null, exp: null },
    { mat: "DEMO-0009", type: "HABILITATION", libelle: "Permis poids lourd C", organisme: "Préfecture", exp: joursDans(300) },
  ];
  for (const h of habilitations) {
    const id = idParMatricule.get(h.mat);
    if (!id) continue;
    await prisma.habilitation.create({
      data: { collaborateurId: id, type: h.type, libelle: h.libelle, organisme: h.organisme, dateObtention: joursDepuis(300), dateExpiration: h.exp },
    });
  }
  console.log(`  RH : ${absences.length} absences, ${nbTemps} lignes de temps, ${habilitations.length} habilitations`);

  // --- QHSE : incidents, risques, actions ---
  const siteDemo = await prisma.site.findFirst({ where: { notes: { contains: MARQUEUR_DEMO } }, select: { id: true } });
  const incidentsData = [
    { nature: "PRESQU_ACCIDENT", gravite: "MODEREE", titre: "Chute d'un outil depuis le pylône", statut: "EN_ANALYSE", avecArret: false },
    { nature: "ACCIDENT", gravite: "GRAVE", titre: "Coupure à la main lors de la pose de câble", statut: "TRAITE", avecArret: true },
    { nature: "SITUATION_DANGEREUSE", gravite: "MINEURE", titre: "Absence de balisage sur la zone de travaux", statut: "DECLARE", avecArret: false },
    { nature: "NON_CONFORMITE", gravite: "MINEURE", titre: "Serrage non conforme sur le massif", statut: "CLOTURE", avecArret: false },
  ];
  const idsIncidents: string[] = [];
  for (const inc of incidentsData) {
    const cree = await prisma.$transaction(async (tx) => {
      const n = await numero(tx, "INCIDENT", "INC", true);
      return tx.incident.create({
        data: {
          numero: n, date: joursDepuis(idsIncidents.length * 6 + 3), nature: inc.nature, gravite: inc.gravite,
          titre: inc.titre, description: `${inc.titre}. Constat effectué sur site, circonstances documentées.`,
          mesuresImmediates: "Zone sécurisée, personnel informé.", statut: inc.statut,
          siteId: siteDemo?.id ?? null, collaborateurId: idParMatricule.get("DEMO-0005") ?? null,
          avecArret: inc.avecArret, creeParId: idsComptes.get("QHSE") ?? null,
        },
      });
    });
    idsIncidents.push(cree.id);
  }
  // Actions correctives sur les deux premiers incidents
  for (let i = 0; i < 2; i++) {
    await prisma.$transaction(async (tx) => {
      const n = await numero(tx, "ACTION", "ACT", true);
      await tx.actionCorrective.create({
        data: {
          numero: n, libelle: i === 0 ? "Installer une longe porte-outils obligatoire" : "Renforcer la dotation en gants anti-coupure",
          incidentId: idsIncidents[i]!, responsableId: idParMatricule.get("DEMO-0004") ?? null,
          dateEcheance: i === 0 ? joursDepuis(2) : joursDans(10), statut: i === 0 ? "EN_COURS" : "A_FAIRE",
          creeParId: idsComptes.get("QHSE") ?? null,
        },
      });
    });
  }

  const risquesData = [
    { libelle: "Chute de hauteur (travaux sur pylône)", categorie: "SECURITE", p: 3, g: 5, statut: "SURVEILLE", mesures: "Harnais, ligne de vie, formation travail en hauteur." },
    { libelle: "Électrisation lors des interventions énergie", categorie: "SECURITE", p: 2, g: 5, statut: "MAITRISE", mesures: "Consignation, habilitation électrique, EPI isolants." },
    { libelle: "Troubles musculo-squelettiques (manutention)", categorie: "SANTE", p: 3, g: 2, statut: "IDENTIFIE", mesures: "Aides à la manutention, rotation des postes." },
    { libelle: "Déversement d'hydrocarbures (groupes électrogènes)", categorie: "ENVIRONNEMENT", p: 2, g: 3, statut: "MAITRISE", mesures: "Bacs de rétention, kit anti-pollution." },
  ];
  for (const r of risquesData) {
    await prisma.$transaction(async (tx) => {
      const n = await numero(tx, "RISQUE", "RSQ", false);
      await tx.risque.create({
        data: {
          numero: n, libelle: r.libelle, categorie: r.categorie, probabilite: r.p, gravite: r.g,
          criticite: r.p * r.g, statut: r.statut, mesures: r.mesures, creeParId: idsComptes.get("QHSE") ?? null,
        },
      });
    });
  }
  console.log(`  QHSE : ${incidentsData.length} incidents, 2 actions, ${risquesData.length} risques`);

  // --- Stocks : magasins, articles, mouvements ---
  const magasinsData = [
    { code: "MAG-001", libelle: "Dépôt central Malika", type: "DEPOT" },
    { code: "MAG-002", libelle: "Camion atelier DK-4521", type: "VEHICULE" },
  ];
  const idsMagasins = new Map<string, string>();
  for (const m of magasinsData) {
    const cree = await prisma.magasin.create({ data: m });
    idsMagasins.set(m.code, cree.id);
  }

  const articlesData = [
    { code: "ART-0001", libelle: "Câble électrique 3G2.5 (couronne 100 m)", categorie: "CONSOMMABLE", unite: "couronne", mini: 5, prix: 45000, stockInitial: 12 },
    { code: "ART-0002", libelle: "Disjoncteur 16A", categorie: "PIECE", unite: "U", mini: 20, prix: 3500, stockInitial: 8 },
    { code: "ART-0003", libelle: "Gants anti-coupure (paire)", categorie: "EPI", unite: "paire", mini: 10, prix: 2500, stockInitial: 40 },
    { code: "ART-0004", libelle: "Gasoil", categorie: "CARBURANT", unite: "L", mini: 100, prix: 755, stockInitial: 300 },
    { code: "ART-0005", libelle: "Panneau solaire 450 Wc", categorie: "PIECE", unite: "U", mini: 4, prix: 185000, stockInitial: 6 },
  ];
  let nbMvt = 0;
  for (const a of articlesData) {
    const art = await prisma.article.create({
      data: { code: a.code, libelle: a.libelle, categorie: a.categorie, unite: a.unite, stockMini: a.mini, prixMoyen: a.prix },
    });
    // Entrée initiale dans le dépôt central
    await prisma.$transaction(async (tx) => {
      const n = await numero(tx, "MOUVEMENT_STOCK", "MVS", true, 5);
      await tx.mouvementStock.create({
        data: {
          numero: n, type: "ENTREE", articleId: art.id, magasinId: idsMagasins.get("MAG-001")!,
          date: joursDepuis(30), quantite: a.stockInitial, prixUnitaire: a.prix, motif: "Stock initial",
          creeParId: idsComptes.get("FINANCE") ?? null,
        },
      });
      nbMvt++;
    });
  }
  // Quelques sorties pour créer des niveaux bas
  const artDisj = await prisma.article.findUnique({ where: { code: "ART-0002" } });
  if (artDisj) {
    await prisma.$transaction(async (tx) => {
      const n = await numero(tx, "MOUVEMENT_STOCK", "MVS", true, 5);
      await tx.mouvementStock.create({
        data: { numero: n, type: "SORTIE", articleId: artDisj.id, magasinId: idsMagasins.get("MAG-001")!, date: joursDepuis(5), quantite: 5, motif: "Intervention site", projetId: projetsPourTemps[0]?.id ?? null, creeParId: idsComptes.get("OPERATIONS") ?? null },
      });
      nbMvt++;
    });
  }
  console.log(`  Stocks : ${magasinsData.length} magasins, ${articlesData.length} articles, ${nbMvt} mouvements`);

  // --- Quelques entrees de journal, pour que le fil d'activite ne soit pas vide ---
  await prisma.journalAudit.create({
    data: {
      acteur: "systeme (seed)",
      action: "PARAMETRAGE",
      entite: "Societe",
      entiteId: "societe",
      resume: "Jeu de demonstration installe : tiers, sites, prestations, equipements, collaborateurs et projets.",
    },
  });

  console.log("\n  Les lignes de demonstration portent le marqueur [DEMO] et des comptes");
  console.log("  en @demo.flownrg.sn. Retrait : npm run db:seed -- --purge-demo");
}

// ===========================================================================

async function principal() {
  const args = process.argv.slice(2);
  const avecDemo = args.includes("--demo");
  const purge = args.includes("--purge-demo");

  console.log("FlowRun — initialisation de la base");

  await semerSocle();

  if (purge) await purgerDemo();
  else if (avecDemo) await semerDemo();
  else console.log("\n(Jeu de demonstration non installe. Ajoutez --demo pour l'inclure.)");

  console.log("\nTermine.\n");
}

principal()
  .catch((e) => {
    console.error("\nEchec de l'initialisation :", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
