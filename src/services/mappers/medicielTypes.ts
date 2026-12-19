/**
 * Forme BRUTE des lignes renvoyées par l'API Mediciel.
 * ⚠️ Noms de colonnes = HYPOTHÈSES — À CONFIRMER avec la vraie API
 * (voir src/mocks/mediciel/COLONNES_A_CONFIRMER.md).
 */

/** Enveloppe de réponse supposée. */
export interface MedicielReponse<T> {
  success: boolean;
  table: string;
  count: number;
  data: T[];
}

/** Valeurs numériques parfois renvoyées sous forme de chaîne : on accepte les deux. */
type Num = number | string;

export interface MedicielVersementRecette {
  IDVERSEMENTRECETTE: string;
  NUMEROVERSEMENT?: string;
  DATEJOURNEE: string; // "YYYY-MM-DD HH:MM:SS.000"
  DATEVERSEMENT?: string;
  IDCAISSE?: string;
  IDOPERATEUR?: string;
  MONTANTTOTAL: Num;
  MONTANTESPECE?: Num;
  MONTANTMOBILEMONEY?: Num;
  MONTANTCARTE?: Num;
  MONTANTCHEQUE?: Num;
  MONTANTCREDIT?: Num;
}

export interface MedicielProduit {
  IDPRODUIT: string;
  CODECIP: string;
  CODEBARRE?: string;
  LIBELLE: string;
  LIBELLEFAMILLE?: string;
  LIBELLELABORATOIRE?: string;
  PRIXVENTE: Num;
  PRIXACHAT?: Num;
  TAUXTVA?: Num;
  ACTIF: Num;
  DATEMAJ?: string;
}

export interface MedicielStockProduit {
  IDSTOCKPRODUIT: string;
  IDPRODUIT: string;
  IDEMPLACEMENT: string;
  QUANTITE: Num;
  DATEMAJ?: string;
}

export interface MedicielEmplacement {
  IDEMPLACEMENT: string;
  CODEEMPLACEMENT: string;
  LIBELLE: string;
  SITE?: string;
  ZONE?: string;
  RAYON?: string;
  ETAGERE?: string;
  ACTIF?: Num;
}

export interface MedicielOperateur {
  IDOPERATEUR: string;
  MATRICULE?: string;
  NOM: string;
  PRENOM?: string;
  FONCTION?: string;
  TELEPHONE?: string;
  ACTIF?: Num;
}

export interface MedicielFournisseur {
  IDFOURNISSEUR: string;
  CODEFOURNISSEUR?: string;
  RAISONSOCIALE: string;
  ADRESSE?: string;
  TELEPHONE?: string;
  ACTIF?: Num;
}
