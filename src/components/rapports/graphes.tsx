"use client";

import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
  PieChart, Pie, LineChart, Line,
} from "recharts";
import { formatMontant, formatMontantCompact } from "@/lib/utils";

/**
 * Graphiques du rapport Projets (recharts). Composants client : recharts a
 * besoin du DOM. Les données arrivent déjà agrégées côté serveur ; ici, on ne
 * fait que dessiner. Couleurs choisies pour rester lisibles en clair comme en
 * sombre (pas de navy plein qui disparaîtrait sur fond foncé).
 */

const COULEUR_PREVU = "#64748b"; // ardoise, neutre
const COULEUR_REEL = "#0CB5EB"; // bleu « onde » FLOW NRG
const COULEUR_GRILLE = "var(--bordure)";
const COULEUR_AXE = "var(--texte-faible)";

// Palette catégorielle (8 teintes distinctes, lisibles sur les deux thèmes).
const PALETTE = ["#0CB5EB", "#0F6CA8", "#5B8DEF", "#9b5de5", "#f15bb5", "#f4a259", "#2a9d8f", "#8d99ae"];

const styleInfobulle = {
  background: "var(--surface)",
  border: "1px solid var(--bordure)",
  borderRadius: 8,
  color: "var(--texte)",
  fontSize: 12.5,
  boxShadow: "var(--shadow-flottant)",
};

export function GrapheMargesProjets({
  data,
}: {
  data: { nom: string; prevue: number; reelle: number }[];
}) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-[13px] text-[var(--texte-faible)]">Aucune donnée à afficher.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 46)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }} barGap={2}>
        <CartesianGrid horizontal={false} stroke={COULEUR_GRILLE} />
        <XAxis
          type="number"
          tickFormatter={(v) => formatMontantCompact(v)}
          tick={{ fontSize: 11, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
        />
        <YAxis
          type="category"
          dataKey="nom"
          width={150}
          tick={{ fontSize: 11.5, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
          tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)}
        />
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number, nom) => [formatMontant(v), nom === "prevue" ? "Marge prévue" : "Marge réelle"]}
          cursor={{ fill: "var(--surface-survol)" }}
        />
        <Legend
          formatter={(v) => (v === "prevue" ? "Marge prévue" : "Marge réelle")}
          wrapperStyle={{ fontSize: 12 }}
        />
        <Bar dataKey="prevue" fill={COULEUR_PREVU} radius={[0, 3, 3, 0]} />
        <Bar dataKey="reelle" fill={COULEUR_REEL} radius={[0, 3, 3, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GrapheRepartition({
  data,
  suffixe,
}: {
  data: { libelle: string; valeur: number }[];
  /** Si fourni, l'infobulle montre « valeur + suffixe » ; sinon un montant. */
  suffixe?: string;
}) {
  if (data.length === 0 || data.every((d) => d.valeur === 0)) {
    return <p className="py-10 text-center text-[13px] text-[var(--texte-faible)]">Rien à répartir.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="valeur"
          nameKey="libelle"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={2}
          stroke="var(--surface)"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number) => (suffixe ? `${v}${suffixe}` : formatMontant(v))}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

const COULEUR_CA = "#0F6CA8"; // facturé
const COULEUR_ENCAISSE = "#2a9d8f"; // encaissé (vert sémantique)
const COULEUR_DECAISSE = "#e36414"; // décaissé (orange)

// Ancienneté : du vert (non échu) au rouge (vieux).
const COULEUR_AGING: Record<string, string> = {
  NON_ECHU: "#2a9d8f",
  T0_30: "#8ab17d",
  T31_60: "#e9c46a",
  T61_90: "#f4a259",
  T90: "#e76f51",
};

export function GrapheFluxMensuels({
  data,
}: {
  data: { mois: string; caFacture: number; encaisse: number; decaisse: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
        <CartesianGrid stroke={COULEUR_GRILLE} vertical={false} />
        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: COULEUR_AXE }} stroke={COULEUR_GRILLE} />
        <YAxis
          tickFormatter={(v) => formatMontantCompact(v)}
          tick={{ fontSize: 11, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
          width={52}
        />
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number, nom) => [
            formatMontant(v),
            nom === "caFacture" ? "CA facturé" : nom === "encaisse" ? "Encaissé" : "Décaissé",
          ]}
          cursor={{ stroke: "var(--bordure-forte)" }}
        />
        <Legend
          formatter={(v) => (v === "caFacture" ? "CA facturé" : v === "encaisse" ? "Encaissé" : "Décaissé")}
          wrapperStyle={{ fontSize: 12 }}
        />
        <Line type="monotone" dataKey="caFacture" stroke={COULEUR_CA} strokeWidth={2} dot={{ r: 2.5 }} />
        <Line type="monotone" dataKey="encaisse" stroke={COULEUR_ENCAISSE} strokeWidth={2} dot={{ r: 2.5 }} />
        <Line type="monotone" dataKey="decaisse" stroke={COULEUR_DECAISSE} strokeWidth={2} dot={{ r: 2.5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function GrapheAnciennete({
  data,
}: {
  data: { cle: string; libelle: string; montant: number }[];
}) {
  if (data.every((d) => d.montant === 0)) {
    return <p className="py-10 text-center text-[13px] text-[var(--texte-faible)]">Aucune créance en cours.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
        <CartesianGrid stroke={COULEUR_GRILLE} vertical={false} />
        <XAxis dataKey="libelle" tick={{ fontSize: 11, fill: COULEUR_AXE }} stroke={COULEUR_GRILLE} />
        <YAxis
          tickFormatter={(v) => formatMontantCompact(v)}
          tick={{ fontSize: 11, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
          width={52}
        />
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number) => [formatMontant(v), "Reste à payer"]}
          cursor={{ fill: "var(--surface-survol)" }}
        />
        <Bar dataKey="montant" radius={[3, 3, 0, 0]}>
          {data.map((d) => (
            <Cell key={d.cle} fill={COULEUR_AGING[d.cle] ?? COULEUR_PREVU} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Entonnoir commercial : du plus large (devis) au plus étroit (factures).
const COULEUR_ENTONNOIR = ["#5B8DEF", "#0F6CA8", "#0b5a8f", "#083f66"];

export function GrapheEntonnoir({
  data,
}: {
  data: { cle: string; libelle: string; montant: number; nb: number }[];
}) {
  if (data.every((d) => d.nb === 0)) {
    return <p className="py-10 text-center text-[13px] text-[var(--texte-faible)]">Aucune pièce sur la période.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
        <CartesianGrid horizontal={false} stroke={COULEUR_GRILLE} />
        <XAxis
          type="number"
          tickFormatter={(v) => formatMontantCompact(v)}
          tick={{ fontSize: 11, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
        />
        <YAxis
          type="category"
          dataKey="libelle"
          width={110}
          tick={{ fontSize: 11.5, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
        />
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number, _n, p) => [`${formatMontant(v)} · ${p?.payload?.nb ?? 0} pièce(s)`, "Montant HT"]}
          cursor={{ fill: "var(--surface-survol)" }}
        />
        <Bar dataKey="montant" radius={[0, 3, 3, 0]}>
          {data.map((d, i) => (
            <Cell key={d.cle} fill={COULEUR_ENTONNOIR[i % COULEUR_ENTONNOIR.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraphePipeline({
  data,
}: {
  data: { mois: string; devis: number; commandes: number; factures: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
        <CartesianGrid stroke={COULEUR_GRILLE} vertical={false} />
        <XAxis dataKey="mois" tick={{ fontSize: 11, fill: COULEUR_AXE }} stroke={COULEUR_GRILLE} />
        <YAxis
          tickFormatter={(v) => formatMontantCompact(v)}
          tick={{ fontSize: 11, fill: COULEUR_AXE }}
          stroke={COULEUR_GRILLE}
          width={52}
        />
        <Tooltip
          contentStyle={styleInfobulle}
          formatter={(v: number, nom) => [
            formatMontant(v),
            nom === "devis" ? "Devis émis" : nom === "commandes" ? "Commandes" : "Factures",
          ]}
          cursor={{ stroke: "var(--bordure-forte)" }}
        />
        <Legend
          formatter={(v) => (v === "devis" ? "Devis émis" : v === "commandes" ? "Commandes" : "Factures")}
          wrapperStyle={{ fontSize: 12 }}
        />
        <Line type="monotone" dataKey="devis" stroke="#5B8DEF" strokeWidth={2} dot={{ r: 2.5 }} />
        <Line type="monotone" dataKey="commandes" stroke="#0CB5EB" strokeWidth={2} dot={{ r: 2.5 }} />
        <Line type="monotone" dataKey="factures" stroke="#2a9d8f" strokeWidth={2} dot={{ r: 2.5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
