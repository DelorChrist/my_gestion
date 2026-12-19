/** Libellés et tonalités des statuts (les couleurs d'état sont réservées à ces usages). */
import type {
  MotifEcart,
  StatutCheque,
  StatutImport,
  StatutOperation,
  StatutPeremption,
  StatutRapport,
  StatutTache,
  TypeCompte,
} from '@/domain';

export type Ton = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export interface DefStatut {
  libelle: string;
  ton: Ton;
}

export const STATUT_OPERATION: Record<StatutOperation, DefStatut> = {
  en_attente: { libelle: 'En attente de validation', ton: 'warning' },
  validee: { libelle: 'Validée', ton: 'success' },
  annulee: { libelle: 'Annulée', ton: 'neutral' },
};

export const STATUT_CHEQUE: Record<StatutCheque, DefStatut> = {
  recu: { libelle: 'Reçu', ton: 'info' },
  remis: { libelle: 'Remis', ton: 'primary' },
  en_attente: { libelle: 'En attente', ton: 'warning' },
  encaisse: { libelle: 'Encaissé', ton: 'success' },
  rejete: { libelle: 'Rejeté', ton: 'danger' },
  annule: { libelle: 'Annulé', ton: 'neutral' },
};

export const STATUT_PEREMPTION: Record<StatutPeremption, DefStatut> = {
  hors_seuil: { libelle: 'Hors seuil', ton: 'neutral' },
  a_surveiller: { libelle: 'À surveiller', ton: 'warning' },
  urgent: { libelle: 'Urgent', ton: 'danger' },
  expire: { libelle: 'Expiré', ton: 'danger' },
  traite: { libelle: 'Vendu / Évacué', ton: 'success' },
};

export const STATUT_TACHE: Record<StatutTache, DefStatut> = {
  a_faire: { libelle: 'À faire', ton: 'info' },
  en_cours: { libelle: 'En cours', ton: 'primary' },
  fait: { libelle: 'Fait', ton: 'success' },
  en_retard: { libelle: 'En retard', ton: 'danger' },
};

export const STATUT_RAPPORT: Record<StatutRapport, DefStatut> = {
  en_attente: { libelle: 'En attente', ton: 'warning' },
  valide: { libelle: 'Validé', ton: 'success' },
  a_corriger: { libelle: 'À corriger', ton: 'danger' },
};

export const STATUT_IMPORT: Record<StatutImport, DefStatut> = {
  reussi: { libelle: 'Réussi', ton: 'success' },
  en_attente: { libelle: 'En attente', ton: 'info' },
  erreur: { libelle: 'Erreur', ton: 'danger' },
  a_verifier: { libelle: 'À vérifier', ton: 'warning' },
};

export const MOTIFS_ECART: Record<MotifEcart, string> = {
  difference: 'Différence de quantité',
  casse: 'Casse',
  perte: 'Perte',
  rangement: 'Erreur de rangement',
  saisie: 'Erreur de saisie',
  autre: 'Autre motif',
};

export const TYPES_COMPTE: Record<TypeCompte, string> = {
  caisse: 'Caisse',
  banque: 'Banque',
  mobile_money: 'Mobile money',
  autre: 'Autre',
};

export const MODES_REGLEMENT: Record<string, string> = {
  especes: 'Espèces',
  mobile_money: 'Mobile money',
  carte: 'Carte bancaire',
  cheque: 'Chèque',
  credit: 'Crédit / tiers payant',
};

export const MOTIFS_EVACUATION = ['Destruction', 'Retour fournisseur', 'Don / cession', 'Transfert vers un autre site', 'Autre sortie'];
