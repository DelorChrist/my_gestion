/**
 * MAPPERS Mediciel -> types métier.
 * Seul endroit à modifier quand les vraies colonnes de l'API seront connues.
 */
import type { DetailMode, Emplacement, Employe, Fournisseur, Produit, Recette } from '@/domain';
import type {
  MedicielEmplacement,
  MedicielFournisseur,
  MedicielOperateur,
  MedicielProduit,
  MedicielStockProduit,
  MedicielVersementRecette,
} from './medicielTypes';

const num = (v: unknown): number => {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const bool = (v: unknown): boolean => v === undefined || v === null ? true : num(v) === 1 || v === true || v === 'true';
/** "2026-12-17 21:05:00.000" -> "2026-12-17" */
export const medicielDateVersIso = (d: string): string => d.slice(0, 10);

/** Clé d'unicité d'une ligne importée : date + référence source. */
export const cleUnicite = (date: string, sourceRef: string) => `${date}#${sourceRef}`;

export function mapRecette(row: MedicielVersementRecette, importedAt: string): Recette {
  const date = medicielDateVersIso(row.DATEJOURNEE);
  const modes: DetailMode[] = [
    { mode: 'especes', montant: num(row.MONTANTESPECE) },
    { mode: 'mobile_money', montant: num(row.MONTANTMOBILEMONEY) },
    { mode: 'carte', montant: num(row.MONTANTCARTE) },
    { mode: 'cheque', montant: num(row.MONTANTCHEQUE) },
    { mode: 'credit', montant: num(row.MONTANTCREDIT) },
  ];
  return {
    id: `rec-${row.IDVERSEMENTRECETTE}`,
    date,
    montant: num(row.MONTANTTOTAL),
    detailModes: modes.filter((m) => m.montant > 0),
    caisse: row.IDCAISSE,
    operateurRef: row.IDOPERATEUR,
    corrections: [],
    source: 'mediciel',
    sourceRef: row.IDVERSEMENTRECETTE,
    importedAt,
  };
}

/**
 * Transforme un lot de lignes en ignorant les doublons (même date + même référence),
 * y compris vis-à-vis des recettes déjà présentes.
 */
export function mapRecettesSansDoublon(
  rows: MedicielVersementRecette[],
  importedAt: string,
  existantes: Recette[] = [],
): { recettes: Recette[]; doublons: number } {
  const vues = new Set(existantes.map((r) => cleUnicite(r.date, r.sourceRef ?? r.id)));
  const recettes: Recette[] = [];
  let doublons = 0;
  for (const row of rows) {
    const r = mapRecette(row, importedAt);
    const cle = cleUnicite(r.date, r.sourceRef!);
    if (vues.has(cle)) {
      doublons++;
      continue;
    }
    vues.add(cle);
    recettes.push(r);
  }
  return { recettes, doublons };
}

export function mapProduit(row: MedicielProduit, stock: MedicielStockProduit | undefined, importedAt: string): Produit {
  return {
    id: `prd-${row.IDPRODUIT}`,
    cip: row.CODECIP,
    codeBarre: row.CODEBARRE,
    libelle: row.LIBELLE.trim(),
    famille: row.LIBELLEFAMILLE ?? 'Non classé',
    laboratoire: row.LIBELLELABORATOIRE,
    prixVente: num(row.PRIXVENTE),
    prixAchat: row.PRIXACHAT !== undefined ? num(row.PRIXACHAT) : undefined,
    tauxTva: row.TAUXTVA !== undefined ? num(row.TAUXTVA) : undefined,
    actif: bool(row.ACTIF),
    emplacementId: stock ? `emp-${stock.IDEMPLACEMENT}` : undefined,
    stock: stock ? num(stock.QUANTITE) : undefined,
    source: 'mediciel',
    sourceRef: row.IDPRODUIT,
    importedAt,
  };
}

export function mapProduits(rows: MedicielProduit[], stocks: MedicielStockProduit[], importedAt: string): Produit[] {
  const parProduit = new Map(stocks.map((s) => [s.IDPRODUIT, s]));
  return rows.map((r) => mapProduit(r, parProduit.get(r.IDPRODUIT), importedAt));
}

export function mapEmplacement(row: MedicielEmplacement, importedAt: string): Emplacement {
  return {
    id: `emp-${row.IDEMPLACEMENT}`,
    code: row.CODEEMPLACEMENT,
    libelle: row.LIBELLE,
    site: row.SITE ?? 'Site principal',
    zone: row.ZONE ?? '—',
    rayon: row.RAYON ?? row.LIBELLE,
    etagere: row.ETAGERE,
    actif: bool(row.ACTIF),
    source: 'mediciel',
    sourceRef: row.IDEMPLACEMENT,
    importedAt,
  };
}

export function mapEmploye(row: MedicielOperateur, importedAt: string): Employe {
  return {
    id: `emp-op-${row.IDOPERATEUR}`,
    matricule: row.MATRICULE ?? row.IDOPERATEUR,
    nom: row.NOM,
    prenom: row.PRENOM ?? '',
    fonction: row.FONCTION ?? '—',
    telephone: row.TELEPHONE,
    actif: bool(row.ACTIF),
    source: 'mediciel',
    sourceRef: row.IDOPERATEUR,
    importedAt,
  };
}

export function mapFournisseur(row: MedicielFournisseur, importedAt: string): Fournisseur {
  return {
    id: `frn-${row.IDFOURNISSEUR}`,
    code: row.CODEFOURNISSEUR ?? row.IDFOURNISSEUR,
    nom: row.RAISONSOCIALE,
    adresse: row.ADRESSE,
    telephone: row.TELEPHONE,
    actif: bool(row.ACTIF),
    source: 'mediciel',
    sourceRef: row.IDFOURNISSEUR,
    importedAt,
  };
}
