"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { exigerPermissionAction, ErreurAutorisation } from "@/lib/autorisation";
import { schemaArticle, schemaMagasin, schemaMouvementStock } from "@/lib/validation-phase4";
import { erreursDeChamps } from "@/lib/validation";
import { attribuerNumero } from "@/lib/numerotation";
import { prixMoyenPondere } from "@/lib/stocks";
import { stockArticle } from "@/lib/niveaux-stock";
import { tracer } from "@/lib/audit";

export type EtatAction = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// --- Articles ---------------------------------------------------------------

export async function creerArticle(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("article.creer");
    const analyse = schemaArticle.safeParse({
      code: donnees.get("code"),
      libelle: donnees.get("libelle"),
      categorie: donnees.get("categorie"),
      unite: donnees.get("unite"),
      stockMini: donnees.get("stockMini") || 0,
      prixMoyen: donnees.get("prixMoyen") || 0,
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;
    if (v.code && (await prisma.article.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code article est déjà utilisé." } };
    }

    const cree = await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "ARTICLE"));
      return tx.article.create({
        data: { code, libelle: v.libelle, categorie: v.categorie, unite: v.unite, stockMini: v.stockMini, prixMoyen: v.prixMoyen },
      });
    });
    await tracer({ action: "CREATION", entite: "Article", entiteId: cree.id, session, resume: `Article ${cree.code} — ${cree.libelle} créé.` });
    revalidatePath("/stocks/articles");
    return { ok: true, message: "Article créé." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// --- Magasins ---------------------------------------------------------------

export async function creerMagasin(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("article.creer");
    const analyse = schemaMagasin.safeParse({
      code: donnees.get("code"),
      libelle: donnees.get("libelle"),
      type: donnees.get("type"),
      adresse: donnees.get("adresse"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;
    if (v.code && (await prisma.magasin.findUnique({ where: { code: v.code } }))) {
      return { erreurs: { code: "Ce code magasin est déjà utilisé." } };
    }

    await prisma.$transaction(async (tx) => {
      const code = v.code ?? (await attribuerNumero(tx, "MAGASIN"));
      await tx.magasin.create({ data: { code, libelle: v.libelle, type: v.type, adresse: v.adresse ?? null } });
    });
    await tracer({ action: "CREATION", entite: "Magasin", session, resume: `Magasin ${v.libelle} créé.` });
    revalidatePath("/stocks/magasins");
    return { ok: true, message: "Magasin créé." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}

// --- Mouvements de stock ----------------------------------------------------

export async function creerMouvementStock(_etat: EtatAction, donnees: FormData): Promise<EtatAction> {
  try {
    const session = await exigerPermissionAction("mouvement_stock.creer");
    const analyse = schemaMouvementStock.safeParse({
      type: donnees.get("type"),
      articleId: donnees.get("articleId"),
      magasinId: donnees.get("magasinId"),
      magasinDestId: donnees.get("magasinDestId"),
      date: donnees.get("date") || new Date(),
      quantite: donnees.get("quantite"),
      prixUnitaire: donnees.get("prixUnitaire") || undefined,
      projetId: donnees.get("projetId"),
      reference: donnees.get("reference"),
      motif: donnees.get("motif"),
    });
    if (!analyse.success) return { erreurs: erreursDeChamps(analyse.error) };
    const v = analyse.data;

    const article = await prisma.article.findUnique({ where: { id: v.articleId } });
    if (!article) return { message: "Article introuvable." };

    // Stock AVANT ce mouvement (lu avant l'écriture, donc cohérent pour le
    // contrôle de disponibilité comme pour le prix moyen pondéré).
    const parMagasin = await stockArticle(v.articleId);
    const stockAvantTotal = [...parMagasin.values()].reduce((s, q) => s + q, 0);

    // Contrôle de stock pour une sortie / un transfert : pas de stock négatif.
    if (v.type === "SORTIE" || v.type === "TRANSFERT") {
      const dispo = parMagasin.get(v.magasinId) ?? 0;
      if (Math.abs(v.quantite) > dispo) {
        return { erreurs: { quantite: `Stock insuffisant : ${dispo} ${article.unite} disponible(s) dans ce magasin.` } };
      }
    }

    // Prix moyen pondéré calculé sur le stock d'avant l'entrée.
    const nouveauPmp =
      v.type === "ENTREE" && v.prixUnitaire && v.prixUnitaire > 0
        ? prixMoyenPondere(stockAvantTotal, article.prixMoyen, v.quantite, v.prixUnitaire)
        : null;

    await prisma.$transaction(async (tx) => {
      const numero = await attribuerNumero(tx, "MOUVEMENT_STOCK", v.date);
      await tx.mouvementStock.create({
        data: {
          numero, type: v.type, articleId: v.articleId, magasinId: v.magasinId,
          magasinDestId: v.type === "TRANSFERT" ? (v.magasinDestId ?? null) : null,
          date: v.date, quantite: v.quantite, prixUnitaire: v.prixUnitaire ?? null,
          projetId: v.projetId ?? null, reference: v.reference ?? null, motif: v.motif ?? null,
          creeParId: session.id,
        },
      });
      if (nouveauPmp !== null) {
        await tx.article.update({ where: { id: v.articleId }, data: { prixMoyen: nouveauPmp } });
      }
    });

    await tracer({ action: "CREATION", entite: "MouvementStock", entiteId: v.articleId, session, resume: `Mouvement de stock ${v.type.toLowerCase()} — ${article.libelle} (${v.quantite} ${article.unite}).` });
    revalidatePath("/stocks/mouvements");
    revalidatePath("/stocks/articles");
    revalidatePath("/stocks");
    return { ok: true, message: "Mouvement enregistré." };
  } catch (e) {
    if (e instanceof ErreurAutorisation) return { message: e.message };
    throw e;
  }
}
