/**
 * INTERFACE DataSource — contrat unique entre l'interface et les données.
 *
 * Implémentation actuelle : MockDataSource (fixtures + localStorage).
 * Implémentation future   : MedicielDataSource (backend proxy -> API Mediciel + base MY GESTION).
 * Les écrans n'importent JAMAIS les fichiers mock : ils passent par le store, qui utilise ce contrat.
 *
 * Les méthodes de saisie reçoivent l'identifiant de l'utilisateur pour la traçabilité
 * (auteur, horodatage, historique, journal d'audit). Les règles de gestion sont contrôlées
 * ici (et non uniquement dans les formulaires) : une erreur métier lève une RegleMetierError.
 */
import type {
  CategorieDepense,
  Cheque,
  Compte,
  DeclarationSalaires,
  Depense,
  Emplacement,
  Employe,
  EntreeAudit,
  FactureFournisseur,
  Fournisseur,
  ImportSync,
  MatricePermissions,
  MotifEcart,
  OperationTresorerie,
  ParametresApp,
  Periode,
  Peremption,
  Produit,
  RapportEcart,
  Recette,
  ReglementFournisseur,
  RemiseCheques,
  StatutCheque,
  StatutRapport,
  TacheInventaire,
  Utilisateur,
  VersementEspeces,
} from '@/domain';

export interface NouvelleOperation {
  type: 'entree' | 'sortie';
  date: string;
  montant: number;
  compteId: string;
  categorie: string;
  motif: string;
  referencePiece?: string;
  justificatif?: string;
}

export interface NouveauTransfert {
  date: string;
  montant: number;
  compteSourceId: string;
  compteDestinationId: string;
  motif: string;
  referencePiece?: string;
  derogation?: string;
}

export interface NouvelleDepense {
  date: string;
  montant: number;
  categorieId: string;
  motif: string;
  compteId: string;
  justificatif?: string;
}

export interface NouvelleFacture {
  fournisseurId: string;
  reference: string;
  date: string;
  echeance?: string;
  montantDu: number;
  libelle: string;
  justificatif?: string;
}

export interface NouveauReglement {
  factureId: string;
  date: string;
  montant: number;
  compteId: string;
  justificatif?: string;
  observation?: string;
}

export interface NouvelleDeclarationSalaires {
  periode: string;
  montantTotal: number;
  datePaiement: string;
  compteId: string;
  observation?: string;
}

export interface NouveauCheque {
  sens: 'recu' | 'emis';
  numero: string;
  banque: string;
  tiers: string;
  montant: number;
  dateEmission: string;
  echeance: string;
  compteId?: string;
  justificatif?: string;
}

export interface NouvelleRemise {
  date: string;
  compteId: string;
  bordereau: string;
  chequeIds: string[];
}

export interface NouveauVersement {
  date: string;
  montant: number;
  compteSourceId: string;
  compteDestinationId: string;
  bordereau: string;
  deposant: string;
  derogation?: string;
}

export interface NouvellePeremption {
  produitId: string;
  lot: string;
  datePeremption: string;
  quantiteInitiale: number;
  emplacementId: string;
  observation?: string;
  assistantId?: string;
}

export interface NouveauPointage {
  peremptionId: string;
  type: 'vendu' | 'evacue';
  date: string;
  quantite: number;
  motif?: string;
  observation?: string;
  controleExpire?: boolean;
}

export interface NouvelleTache {
  libelle: string;
  date: string;
  heureDebut: string;
  heureFin: string;
  emplacementIds: string[];
  employeIds: string[];
  recurrence: TacheInventaire['recurrence'];
  /** Pour une récurrence : nombre d'occurrences à générer */
  occurrences?: number;
}

export interface NouveauRapport {
  type: 'ecart' | 'ras';
  tacheId?: string;
  emplacementId: string;
  produitId?: string;
  quantiteTheorique?: number;
  quantiteConstatee?: number;
  motif?: MotifEcart;
  observation: string;
  pieceJointe?: string;
  date: string;
}

export interface DataSource {
  /* ---------- Données importées (Mediciel) ---------- */
  getRecettes(periode?: Periode): Promise<Recette[]>;
  getProduits(): Promise<Produit[]>;
  getEmployes(): Promise<Employe[]>;
  getEmplacements(): Promise<Emplacement[]>;
  getFournisseurs(): Promise<Fournisseur[]>;
  getImports(): Promise<ImportSync[]>;
  relancerImport(importId: string, userId: string): Promise<ImportSync>;
  /** Correction exceptionnelle : la valeur d'origine est conservée, la correction est tracée. */
  corrigerRecette(recetteId: string, nouveauMontant: number, justification: string, userId: string): Promise<Recette>;

  /* ---------- Trésorerie ---------- */
  getComptes(): Promise<Compte[]>;
  enregistrerCompte(c: Omit<Compte, 'id'> & { id?: string }, userId: string): Promise<Compte>;
  getOperations(): Promise<OperationTresorerie[]>;
  creerOperation(o: NouvelleOperation, userId: string): Promise<OperationTresorerie>;
  creerTransfert(t: NouveauTransfert, userId: string): Promise<OperationTresorerie>;
  validerOperation(id: string, userId: string): Promise<OperationTresorerie>;
  annulerOperation(id: string, motif: string, userId: string): Promise<OperationTresorerie>;
  supprimerOperation(id: string, userId: string): Promise<void>;
  getCheques(): Promise<Cheque[]>;
  creerCheque(c: NouveauCheque, userId: string): Promise<Cheque>;
  changerStatutCheque(id: string, statut: StatutCheque, commentaire: string, userId: string): Promise<Cheque>;
  getRemises(): Promise<RemiseCheques[]>;
  creerRemise(r: NouvelleRemise, userId: string): Promise<RemiseCheques>;
  getVersements(): Promise<VersementEspeces[]>;
  creerVersement(v: NouveauVersement, userId: string): Promise<VersementEspeces>;

  /* ---------- Dépenses et fournisseurs ---------- */
  getCategories(): Promise<CategorieDepense[]>;
  enregistrerCategorie(c: Omit<CategorieDepense, 'id'> & { id?: string }, userId: string): Promise<CategorieDepense>;
  getDepenses(): Promise<Depense[]>;
  creerDepense(d: NouvelleDepense, userId: string): Promise<Depense>;
  getFactures(): Promise<FactureFournisseur[]>;
  creerFacture(f: NouvelleFacture, userId: string): Promise<FactureFournisseur>;
  getReglements(): Promise<ReglementFournisseur[]>;
  creerReglement(r: NouveauReglement, userId: string): Promise<ReglementFournisseur>;
  getSalaires(): Promise<DeclarationSalaires[]>;
  creerDeclarationSalaires(s: NouvelleDeclarationSalaires, userId: string): Promise<DeclarationSalaires>;

  /* ---------- Péremptions ---------- */
  getPeremptions(): Promise<Peremption[]>;
  creerPeremption(p: NouvellePeremption, userId: string): Promise<Peremption>;
  pointerPeremption(p: NouveauPointage, userId: string): Promise<Peremption>;
  /** Pointage rapide « Vendu » par simple case à cocher (sans quantité) ; décochable en cas d'erreur. */
  basculerVenduPeremption(peremptionId: string, vendu: boolean, userId: string): Promise<Peremption>;

  /* ---------- Inventaires ---------- */
  getTaches(): Promise<TacheInventaire[]>;
  creerTaches(t: NouvelleTache, userId: string): Promise<TacheInventaire[]>;
  demarrerTache(id: string, userId: string): Promise<TacheInventaire>;
  terminerExecution(id: string, userId: string): Promise<TacheInventaire>;
  cloturerTache(id: string, userId: string): Promise<TacheInventaire>;
  enregistrerEmplacement(e: Omit<Emplacement, 'id' | 'source'> & { id?: string }, userId: string): Promise<Emplacement>;

  /* ---------- Rapports et écarts ---------- */
  getRapports(): Promise<RapportEcart[]>;
  creerRapport(r: NouveauRapport, userId: string): Promise<RapportEcart>;
  deciderRapport(id: string, statut: StatutRapport, commentaire: string, userId: string): Promise<RapportEcart>;

  /* ---------- Administration ---------- */
  getUtilisateurs(): Promise<Utilisateur[]>;
  enregistrerUtilisateur(u: Omit<Utilisateur, 'id' | 'creeLe'> & { id?: string }, userId: string): Promise<Utilisateur>;
  getPermissions(): Promise<MatricePermissions>;
  enregistrerPermissions(m: MatricePermissions, userId: string): Promise<MatricePermissions>;
  getAudit(): Promise<EntreeAudit[]>;
  journaliser(e: Omit<EntreeAudit, 'id' | 'date'>): Promise<void>;
  getParametres(): Promise<ParametresApp>;
  enregistrerParametres(p: ParametresApp, userId: string): Promise<ParametresApp>;

  /** Démonstration uniquement : réinitialise les saisies locales. */
  reinitialiser(): Promise<void>;
}
