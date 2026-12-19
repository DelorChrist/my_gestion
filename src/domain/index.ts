/**
 * TYPES MÉTIER INTERNES — indépendants du format Mediciel.
 * Les écrans ne manipulent QUE ces types. Le format brut de l'API
 * est traduit par les mappers (src/services/mappers).
 *
 * Conventions :
 *  - dates « jour » au format ISO AAAA-MM-JJ ; horodatages en ISO complet ;
 *  - montants en FCFA, entiers (pas de centimes) ;
 *  - identifiants : chaînes.
 */

/* ------------------------------------------------------------------ */
/* Traçabilité                                                         */
/* ------------------------------------------------------------------ */

export type SourceDonnee = 'mediciel' | 'manuel';

/** Toute donnée porte son origine. Clé d'unicité des imports : date + sourceRef. */
export interface Tracabilite {
  source: SourceDonnee;
  /** Référence d'origine (ex. IDVERSEMENTRECETTE) — absente pour une saisie manuelle. */
  sourceRef?: string;
  /** Horodatage de l'import (ISO). */
  importedAt?: string;
}

export interface EntreeHistorique {
  date: string; // ISO
  auteurId: string;
  action: string;
  detail?: string;
}

export interface Periode {
  debut: string; // AAAA-MM-JJ inclus
  fin: string; // AAAA-MM-JJ inclus
}

/* ------------------------------------------------------------------ */
/* Données importées (Mediciel)                                        */
/* ------------------------------------------------------------------ */

export type ModeReglement = 'especes' | 'mobile_money' | 'carte' | 'cheque' | 'credit';

export interface DetailMode {
  mode: ModeReglement;
  montant: number;
}

/** Correction manuelle exceptionnelle : la valeur d'origine n'est jamais écrasée. */
export interface CorrectionManuelle {
  date: string;
  auteurId: string;
  ancienMontant: number;
  nouveauMontant: number;
  justification: string;
}

/** Recette journalière (table Mediciel VERSEMENTRECETTE). */
export interface Recette extends Tracabilite {
  id: string;
  date: string; // journée concernée
  /** Montant d'origine tel qu'importé — jamais modifié. */
  montant: number;
  detailModes: DetailMode[];
  caisse?: string;
  operateurRef?: string;
  corrections: CorrectionManuelle[];
}

export interface Produit extends Tracabilite {
  id: string;
  cip: string;
  codeBarre?: string;
  libelle: string;
  famille: string;
  laboratoire?: string;
  prixVente: number;
  prixAchat?: number;
  tauxTva?: number;
  actif: boolean;
  emplacementId?: string;
  stock?: number;
}

export interface Employe extends Tracabilite {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  fonction: string;
  actif: boolean;
  telephone?: string;
}

/** Référentiel hiérarchique : site > zone > rayon > étagère. */
export interface Emplacement extends Tracabilite {
  id: string;
  code: string;
  site: string;
  zone: string;
  rayon: string;
  etagere?: string;
  libelle: string;
  actif: boolean;
}

export interface Fournisseur extends Tracabilite {
  id: string;
  code: string;
  nom: string;
  telephone?: string;
  adresse?: string;
  actif: boolean;
}

export type TableMediciel =
  | 'VERSEMENTRECETTE'
  | 'PRODUIT'
  | 'STOCKPRODUIT'
  | 'EMPLACEMENT'
  | 'OPERATEUR'
  | 'FOURNISSEUR';

export type StatutImport = 'reussi' | 'en_attente' | 'erreur' | 'a_verifier';

export interface ImportSync {
  id: string;
  table: TableMediciel;
  libelle: string;
  /** Journée ou période concernée */
  periodeDebut: string;
  periodeFin: string;
  dateExecution: string; // ISO
  statut: StatutImport;
  volume: number;
  doublonsIgnores: number;
  message?: string;
  tentatives: number;
  declenchePar: 'automatique' | string; // id utilisateur si relance manuelle
  historique: EntreeHistorique[];
}

/* ------------------------------------------------------------------ */
/* Trésorerie                                                          */
/* ------------------------------------------------------------------ */

export type TypeCompte = 'caisse' | 'banque' | 'mobile_money' | 'autre';

export interface Compte {
  id: string;
  nom: string;
  type: TypeCompte;
  numero?: string;
  soldeInitial: number;
  dateSoldeInitial: string;
  /** Modes de règlement des recettes encaissés sur ce compte. */
  modesRecette: ModeReglement[];
  actif: boolean;
}

export type TypeOperation = 'entree' | 'sortie' | 'transfert';
export type StatutOperation = 'en_attente' | 'validee' | 'annulee';
export type OrigineOperation = 'manuel' | 'depense' | 'reglement' | 'salaire' | 'versement' | 'cheque' | 'recette';

export interface OperationTresorerie {
  id: string;
  type: TypeOperation;
  date: string;
  montant: number;
  compteId: string;
  /** Uniquement pour un transfert */
  compteDestinationId?: string;
  categorie: string;
  motif: string;
  referencePiece?: string;
  justificatif?: string; // nom du fichier joint (simulé)
  utilisateurId: string;
  statut: StatutOperation;
  origine: OrigineOperation;
  origineId?: string;
  /** Justification si le solde du compte source était insuffisant (dérogation tracée). */
  derogation?: string;
  source: SourceDonnee;
  sourceRef?: string;
  validation?: { date: string; auteurId: string };
  annulation?: { date: string; auteurId: string; motif: string };
  historique: EntreeHistorique[];
}

export interface CategorieDepense {
  id: string;
  libelle: string;
  actif: boolean;
}

export interface Depense {
  id: string;
  date: string;
  montant: number;
  categorieId: string;
  motif: string;
  compteId: string;
  justificatif?: string;
  utilisateurId: string;
  operationId: string;
}

/** Facture / dette fournisseur. */
export interface FactureFournisseur {
  id: string;
  fournisseurId: string;
  reference: string;
  date: string;
  echeance?: string;
  montantDu: number;
  libelle: string;
  justificatif?: string;
  utilisateurId: string;
  creeLe: string;
}

export interface ReglementFournisseur {
  id: string;
  factureId: string;
  fournisseurId: string;
  date: string;
  montant: number;
  compteId: string;
  justificatif?: string;
  observation?: string;
  utilisateurId: string;
  operationId: string;
}

export interface DeclarationSalaires {
  id: string;
  periode: string; // AAAA-MM
  montantTotal: number;
  datePaiement: string;
  compteId: string;
  observation?: string;
  utilisateurId: string;
  operationId: string;
}

export type SensCheque = 'recu' | 'emis';
export type StatutCheque = 'recu' | 'remis' | 'en_attente' | 'encaisse' | 'rejete' | 'annule';

export interface Cheque {
  id: string;
  sens: SensCheque;
  numero: string;
  banque: string;
  /** Titulaire (chèque reçu) ou bénéficiaire (chèque émis) */
  tiers: string;
  montant: number;
  dateEmission: string;
  echeance: string;
  statut: StatutCheque;
  compteId?: string;
  remiseId?: string;
  justificatif?: string;
  operationId?: string;
  utilisateurId: string;
  historique: EntreeHistorique[];
}

export interface RemiseCheques {
  id: string;
  date: string;
  compteId: string;
  bordereau: string;
  chequeIds: string[];
  utilisateurId: string;
}

export interface VersementEspeces {
  id: string;
  date: string;
  montant: number;
  compteSourceId: string;
  compteDestinationId: string;
  bordereau: string;
  deposant: string;
  utilisateurId: string;
  operationId: string;
}

/* ------------------------------------------------------------------ */
/* Péremptions                                                         */
/* ------------------------------------------------------------------ */

export type StatutPeremption = 'hors_seuil' | 'a_surveiller' | 'urgent' | 'expire' | 'traite';

export interface PointagePeremption {
  id: string;
  date: string;
  type: 'vendu' | 'evacue';
  quantite: number;
  motif?: string;
  observation?: string;
  auteurId: string;
  creeLe: string;
  /** Vente d'un lot expiré : contrôle explicite obligatoire */
  controleExpire?: boolean;
}

export interface Peremption {
  id: string;
  produitId: string;
  lot: string;
  datePeremption: string;
  quantiteInitiale: number;
  emplacementId: string;
  observation?: string;
  assistantId?: string; // employé responsable
  creePar: string;
  creeLe: string;
  pointages: PointagePeremption[];
}

/* ------------------------------------------------------------------ */
/* Inventaires                                                          */
/* ------------------------------------------------------------------ */

export type StatutTache = 'a_faire' | 'en_cours' | 'fait' | 'en_retard';
export type RecurrenceTache = 'ponctuel' | 'quotidien' | 'hebdomadaire' | 'exceptionnel';

export interface TacheInventaire {
  id: string;
  libelle: string;
  date: string;
  heureDebut: string; // HH:MM
  heureFin: string;
  emplacementIds: string[];
  employeIds: string[];
  /** Statut saisi : 'a_faire' | 'en_cours'. « Fait » n'existe qu'après clôture, « En retard » est calculé. */
  statutSaisi: 'a_faire' | 'en_cours';
  recurrence: RecurrenceTache;
  /** L'agent déclare l'exécution terminée ; la clôture reste à confirmer. */
  executionTerminee?: { date: string; auteurId: string };
  cloture?: { date: string; auteurId: string };
  creePar: string;
  creeLe: string;
  historique: EntreeHistorique[];
}

/* ------------------------------------------------------------------ */
/* Rapports et écarts                                                   */
/* ------------------------------------------------------------------ */

export type TypeRapport = 'ecart' | 'ras';
export type StatutRapport = 'en_attente' | 'valide' | 'a_corriger';
export type MotifEcart = 'difference' | 'casse' | 'perte' | 'rangement' | 'saisie' | 'autre';

export interface RapportEcart {
  id: string;
  type: TypeRapport;
  tacheId?: string;
  emplacementId: string;
  produitId?: string;
  quantiteTheorique?: number;
  quantiteConstatee?: number;
  motif?: MotifEcart;
  /** Obligatoire pour un écart */
  observation: string;
  pieceJointe?: string;
  date: string;
  auteurId: string;
  creeLe: string;
  statut: StatutRapport;
  decisions: { date: string; auteurId: string; statut: StatutRapport; commentaire?: string }[];
}

/* ------------------------------------------------------------------ */
/* Utilisateurs, rôles, audit, paramètres                               */
/* ------------------------------------------------------------------ */

export type RoleId = 'admin' | 'direction' | 'tresorier' | 'resp_stock' | 'assistant' | 'auditeur';

export type ModuleId =
  | 'dashboard'
  | 'tresorerie'
  | 'depenses'
  | 'peremptions'
  | 'inventaires'
  | 'rapports'
  | 'impression'
  | 'utilisateurs'
  | 'parametres';

export type ActionId = 'consulter' | 'creer' | 'modifier' | 'supprimer' | 'valider' | 'cloturer' | 'exporter' | 'imprimer';

export type MatricePermissions = Record<RoleId, Record<ModuleId, ActionId[]>>;

export interface Utilisateur {
  id: string;
  login: string;
  nom: string;
  role: RoleId;
  employeId?: string;
  email?: string;
  actif: boolean;
  creeLe: string;
}

export interface EntreeAudit {
  id: string;
  date: string;
  utilisateurId: string;
  module: ModuleId | 'systeme';
  action: string;
  cible: string;
  detail?: string;
}

export type MethodeChargesFournisseurs = 'decaissement' | 'engagement';

export interface ParametresApp {
  nomStructure: string;
  adresseStructure: string;
  seuilSurveillerJours: number;
  seuilUrgentJours: number;
  tauxTva: number; // en %
  baseTva: 'ttc' | 'ht';
  /** Part du chiffre d'affaires soumise à TVA (%), le reste étant exonéré. */
  partCaSoumise: number;
  /** Règle de rattachement des charges fournisseurs (anti double comptage). */
  methodeChargesFournisseurs: MethodeChargesFournisseurs;
  /** Au-delà de ce montant, une opération financière doit être validée. */
  seuilValidation: number;
  autoriserDerogationSolde: boolean;
  dureeSessionMinutes: number;
  idmedicielClient: number;
}
