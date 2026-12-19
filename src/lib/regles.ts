/**
 * RÈGLES DE GESTION — contrôles appliqués par la source de données
 * (et réutilisés par les formulaires pour un retour immédiat).
 * Chaque fonction renvoie un message d'erreur ou null.
 */
import type { MotifEcart, OperationTresorerie, StatutPeremption, TypeRapport } from '@/domain';

export class RegleMetierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RegleMetierError';
  }
}

export const exiger = (erreur: string | null) => {
  if (erreur) throw new RegleMetierError(erreur);
};

const vide = (s?: string) => !s || !s.trim();

export function controlerMontant(montant: number): string | null {
  if (!Number.isFinite(montant) || montant <= 0) return 'Le montant doit être supérieur à 0.';
  if (!Number.isInteger(montant)) return 'Le montant en FCFA doit être un nombre entier.';
  return null;
}

/** Toute dépense a une catégorie et un motif explicite. */
export function controlerDepense(i: { montant: number; categorieId?: string; motif?: string; compteId?: string; date?: string }): string | null {
  if (vide(i.date)) return 'La date est obligatoire.';
  if (vide(i.categorieId)) return 'La catégorie est obligatoire.';
  if (vide(i.motif)) return 'Le motif est obligatoire : décrivez explicitement la dépense.';
  if (vide(i.compteId)) return 'Le compte utilisé est obligatoire.';
  return controlerMontant(i.montant);
}

export function controlerOperation(i: { type: string; montant: number; compteId?: string; categorie?: string; motif?: string; date?: string }): string | null {
  if (vide(i.date)) return 'La date est obligatoire.';
  if (vide(i.compteId)) return 'Le compte est obligatoire.';
  if (vide(i.categorie)) return 'La catégorie est obligatoire.';
  if (vide(i.motif)) return 'Le libellé / motif est obligatoire.';
  return controlerMontant(i.montant);
}

/** Transfert : comptes distincts + solde suffisant, sauf dérogation autorisée et justifiée. */
export function controlerTransfert(i: {
  source?: string;
  destination?: string;
  montant: number;
  soldeSource: number;
  derogation?: string;
  derogationAutorisee: boolean;
}): string | null {
  if (vide(i.source) || vide(i.destination)) return 'Sélectionnez le compte source et le compte destination.';
  if (i.source === i.destination) return 'Le compte source et le compte destination doivent être différents.';
  const m = controlerMontant(i.montant);
  if (m) return m;
  if (i.montant > i.soldeSource) {
    if (!i.derogationAutorisee) return 'Solde insuffisant sur le compte source. La dérogation n\'est pas autorisée.';
    if (vide(i.derogation)) return 'Solde insuffisant : une justification de dérogation est obligatoire.';
  }
  return null;
}

/** Une opération financière validée ne peut pas être supprimée : seule une annulation tracée est possible. */
export function controlerSuppression(op: OperationTresorerie): string | null {
  if (op.statut === 'validee') return 'Opération validée : suppression interdite. Utilisez l\'annulation tracée.';
  if (op.source === 'mediciel') return 'Donnée importée : suppression interdite.';
  return null;
}

export function controlerReglement(montant: number, reste: number): string | null {
  const m = controlerMontant(montant);
  if (m) return m;
  if (montant > reste) return `Le règlement dépasse le reste à payer.`;
  return null;
}

/** Pointage Vendu / Évacué : quantité partielle possible ; lot expiré vendu = contrôle explicite. */
export function controlerPointage(i: {
  type: 'vendu' | 'evacue';
  quantite: number;
  restante: number;
  statut: StatutPeremption;
  controleExpire?: boolean;
  peutValiderExpire: boolean;
  motif?: string;
  observation?: string;
}): string | null {
  if (!Number.isInteger(i.quantite) || i.quantite <= 0) return 'La quantité doit être un entier supérieur à 0.';
  if (i.quantite > i.restante) return `Quantité supérieure au reliquat en alerte (${i.restante}).`;
  if (i.type === 'evacue' && vide(i.motif)) return 'Le motif d\'évacuation est obligatoire (destruction, retour, autre sortie…).';
  if (i.type === 'vendu' && i.statut === 'expire') {
    if (!i.peutValiderExpire) return 'Lot expiré : la déclaration « Vendu » est bloquée sans contrôle d\'un responsable habilité.';
    if (!i.controleExpire || vide(i.observation)) return 'Lot expiré : cochez le contrôle et saisissez une observation.';
  }
  return null;
}

/** Tout écart exige une observation ; un R.A.S marque explicitement l'emplacement comme contrôlé. */
export function controlerRapport(i: { type: TypeRapport; emplacementId?: string; produitId?: string; observation?: string; motif?: MotifEcart }): string | null {
  if (vide(i.emplacementId)) return 'Sélectionnez l\'emplacement contrôlé.';
  if (i.type === 'ecart') {
    if (vide(i.produitId)) return 'Sélectionnez le produit concerné.';
    if (!i.motif) return 'Sélectionnez la nature de l\'écart.';
    if (vide(i.observation) || i.observation!.trim().length < 5) return 'Observation obligatoire : expliquez la situation (5 caractères minimum). Déclaration refusée.';
  }
  return null;
}

export function controlerJustification(j?: string): string | null {
  if (vide(j) || j!.trim().length < 10) return 'Une justification d\'au moins 10 caractères est obligatoire.';
  return null;
}
