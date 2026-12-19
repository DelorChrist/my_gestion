/**
 * CALCULS MÉTIER — fonctions pures, sans effet de bord.
 * Utilisées par les écrans et par la source de données.
 */
import type {
  CategorieDepense,
  Compte,
  DeclarationSalaires,
  Depense,
  FactureFournisseur,
  OperationTresorerie,
  ParametresApp,
  Periode,
  Peremption,
  RapportEcart,
  Recette,
  ReglementFournisseur,
  StatutPeremption,
  StatutTache,
  TacheInventaire,
} from '@/domain';
import { aujourdhui, dansPeriode, ecartJours, heureCourante, joursDePeriode } from './dates';

/* ------------------------------------------------------------------ */
/* Recettes                                                            */
/* ------------------------------------------------------------------ */

/** Montant retenu : dernière correction manuelle tracée, sinon montant importé d'origine. */
export function montantRetenu(r: Recette): number {
  return r.corrections.length ? r.corrections[r.corrections.length - 1].nouveauMontant : r.montant;
}

/** Part non encaissée (crédit / tiers payant) — fait partie du CA mais pas de la trésorerie. */
export function partCredit(r: Recette): number {
  return r.detailModes.find((m) => m.mode === 'credit')?.montant ?? 0;
}

/** Encaissements réels de la journée = montant retenu − crédit / tiers payant. */
export function encaissementsRecette(r: Recette): number {
  return Math.max(0, montantRetenu(r) - partCredit(r));
}

/**
 * Les encaissements des recettes importées alimentent les comptes selon le mode de règlement
 * (paramétré sur chaque compte). On calcule des opérations « virtuelles » non stockées.
 */
export function operationsDesRecettes(recettes: Recette[], comptes: Compte[]): OperationTresorerie[] {
  const ops: OperationTresorerie[] = [];
  for (const r of recettes) {
    const ratio = r.montant > 0 ? montantRetenu(r) / r.montant : 1;
    for (const c of comptes) {
      const montant = Math.round(
        r.detailModes.filter((m) => c.modesRecette.includes(m.mode)).reduce((s, m) => s + m.montant, 0) * ratio,
      );
      if (montant <= 0 || r.date < c.dateSoldeInitial) continue;
      ops.push({
        id: `op-${r.id}-${c.id}`,
        type: 'entree',
        date: r.date,
        montant,
        compteId: c.id,
        categorie: 'Recette journalière',
        motif: `Recette du jour (${c.modesRecette.join(', ').replace('_', ' ')})`,
        referencePiece: r.sourceRef,
        utilisateurId: 'systeme',
        statut: 'validee',
        origine: 'recette',
        origineId: r.id,
        source: 'mediciel',
        sourceRef: r.sourceRef,
        historique: [],
      });
    }
  }
  return ops;
}

/* ------------------------------------------------------------------ */
/* Comptes et soldes                                                   */
/* ------------------------------------------------------------------ */

export interface SituationCompte {
  compte: Compte;
  soldeInitial: number;
  entrees: number;
  sorties: number;
  transfertsEntrants: number;
  transfertsSortants: number;
  /** Solde théorique : opérations validées uniquement */
  solde: number;
  /** Sorties en attente de validation (information) */
  sortiesEnAttente: number;
}

/**
 * Solde théorique = solde initial + entrées − sorties + transferts reçus − transferts émis.
 * Seules les opérations VALIDÉES comptent. Un transfert modifie deux soldes mais n'est jamais une charge.
 */
export function situationsComptes(
  comptes: Compte[],
  operations: OperationTresorerie[],
  recettes: Recette[],
  jusquA: string = '9999-12-31',
): SituationCompte[] {
  const toutes = [...operations, ...operationsDesRecettes(recettes, comptes)];
  return comptes.map((c) => {
    const s: SituationCompte = {
      compte: c,
      soldeInitial: c.soldeInitial,
      entrees: 0,
      sorties: 0,
      transfertsEntrants: 0,
      transfertsSortants: 0,
      solde: 0,
      sortiesEnAttente: 0,
    };
    for (const op of toutes) {
      if (op.date > jusquA || op.date < c.dateSoldeInitial) continue;
      if (op.statut === 'en_attente' && op.compteId === c.id && op.type !== 'entree') s.sortiesEnAttente += op.montant;
      if (op.statut !== 'validee') continue;
      if (op.type === 'entree' && op.compteId === c.id) s.entrees += op.montant;
      if (op.type === 'sortie' && op.compteId === c.id) s.sorties += op.montant;
      if (op.type === 'transfert') {
        if (op.compteId === c.id) s.transfertsSortants += op.montant;
        if (op.compteDestinationId === c.id) s.transfertsEntrants += op.montant;
      }
    }
    s.solde = s.soldeInitial + s.entrees - s.sorties + s.transfertsEntrants - s.transfertsSortants;
    return s;
  });
}

/* ------------------------------------------------------------------ */
/* Indicateurs financiers                                              */
/* ------------------------------------------------------------------ */

export interface DonneesFinancieres {
  recettes: Recette[];
  operations: OperationTresorerie[];
  depenses: Depense[];
  categories: CategorieDepense[];
  factures: FactureFournisseur[];
  reglements: ReglementFournisseur[];
  salaires: DeclarationSalaires[];
}

export interface Indicateurs {
  ca: number;
  encaissements: number;
  creditTiersPayant: number;
  nbJoursRecette: number;
  depenses: number;
  depensesParCategorie: { categorie: string; montant: number }[];
  reglements: number;
  facturesFournisseurs: number;
  salaires: number;
  transferts: number;
  chargesEngagees: number;
  chargesPayees: number;
  chargesRetenues: number;
  tva: { caSoumis: number; montant: number; taux: number; base: 'ttc' | 'ht' };
  resultat: number;
}

const opValidee = (ops: Map<string, OperationTresorerie>, id?: string) => !id || ops.get(id)?.statut === 'validee';

/**
 * RÈGLE ANTI DOUBLE COMPTAGE (paramétrable) :
 *  - méthode « décaissement » : charges fournisseurs = règlements de la période ; les factures ne sont pas déduites ;
 *  - méthode « engagement » : charges fournisseurs = factures de la période ; les règlements ne sont pas déduits.
 * Une même charge n'est donc jamais déduite deux fois. Les transferts ne sont jamais des charges.
 * Résultat de gestion = CA retenu − charges retenues de la période.
 */
export function calculerIndicateurs(d: DonneesFinancieres, p: Periode, params: ParametresApp): Indicateurs {
  const ops = new Map(d.operations.map((o) => [o.id, o]));
  const rec = d.recettes.filter((r) => dansPeriode(r.date, p));
  const ca = rec.reduce((s, r) => s + montantRetenu(r), 0);
  const creditTiersPayant = rec.reduce((s, r) => s + partCredit(r), 0);
  const encaissements = rec.reduce((s, r) => s + encaissementsRecette(r), 0);

  const dep = d.depenses.filter((x) => dansPeriode(x.date, p) && opValidee(ops, x.operationId));
  const depenses = dep.reduce((s, x) => s + x.montant, 0);
  const parCat = new Map<string, number>();
  for (const x of dep) {
    const lib = d.categories.find((c) => c.id === x.categorieId)?.libelle ?? 'Autres';
    parCat.set(lib, (parCat.get(lib) ?? 0) + x.montant);
  }
  const reglements = d.reglements
    .filter((x) => dansPeriode(x.date, p) && opValidee(ops, x.operationId))
    .reduce((s, x) => s + x.montant, 0);
  const facturesFournisseurs = d.factures.filter((x) => dansPeriode(x.date, p)).reduce((s, x) => s + x.montantDu, 0);
  const salaires = d.salaires
    .filter((x) => dansPeriode(x.datePaiement, p) && opValidee(ops, x.operationId))
    .reduce((s, x) => s + x.montantTotal, 0);
  const transferts = d.operations
    .filter((o) => o.type === 'transfert' && o.statut === 'validee' && dansPeriode(o.date, p))
    .reduce((s, o) => s + o.montant, 0);

  const chargesEngagees = depenses + salaires + facturesFournisseurs;
  const chargesPayees = depenses + salaires + reglements;
  const chargesRetenues = params.methodeChargesFournisseurs === 'engagement' ? chargesEngagees : chargesPayees;

  const caSoumis = (ca * params.partCaSoumise) / 100;
  const t = params.tauxTva;
  const tva = params.baseTva === 'ttc' ? (caSoumis * t) / (100 + t) : (caSoumis * t) / 100;

  return {
    ca,
    encaissements,
    creditTiersPayant,
    nbJoursRecette: rec.length,
    depenses,
    depensesParCategorie: [...parCat.entries()].map(([categorie, montant]) => ({ categorie, montant })).sort((a, b) => b.montant - a.montant),
    reglements,
    facturesFournisseurs,
    salaires,
    transferts,
    chargesEngagees,
    chargesPayees,
    chargesRetenues,
    tva: { caSoumis, montant: Math.round(tva), taux: t, base: params.baseTva },
    resultat: ca - chargesRetenues,
  };
}

/** Série quotidienne (ou mensuelle si la période dépasse 92 jours) du CA et des charges payées. */
export function serieEvolution(d: DonneesFinancieres, p: Periode) {
  const ops = new Map(d.operations.map((o) => [o.id, o]));
  const jours = joursDePeriode(p);
  const mensuel = jours.length > 92;
  const cle = (iso: string) => (mensuel ? iso.slice(0, 7) : iso);
  const map = new Map<string, { cle: string; ca: number; charges: number; encaissements: number }>();
  for (const j of jours) if (!map.has(cle(j))) map.set(cle(j), { cle: cle(j), ca: 0, charges: 0, encaissements: 0 });
  for (const r of d.recettes) {
    const e = map.get(cle(r.date));
    if (e && dansPeriode(r.date, p)) {
      e.ca += montantRetenu(r);
      e.encaissements += encaissementsRecette(r);
    }
  }
  const ajout = (date: string, m: number) => {
    const e = map.get(cle(date));
    if (e && dansPeriode(date, p)) e.charges += m;
  };
  d.depenses.forEach((x) => opValidee(ops, x.operationId) && ajout(x.date, x.montant));
  d.reglements.forEach((x) => opValidee(ops, x.operationId) && ajout(x.date, x.montant));
  d.salaires.forEach((x) => opValidee(ops, x.operationId) && ajout(x.datePaiement, x.montantTotal));
  return { mensuel, points: [...map.values()] };
}

/** Variation en % entre deux valeurs (null si base nulle). */
export function variation(actuel: number, precedent: number): number | null {
  if (!precedent) return null;
  return ((actuel - precedent) / Math.abs(precedent)) * 100;
}

/* ------------------------------------------------------------------ */
/* Fournisseurs                                                        */
/* ------------------------------------------------------------------ */

export function situationFacture(f: FactureFournisseur, reglements: ReglementFournisseur[], operations: OperationTresorerie[]) {
  const ops = new Map(operations.map((o) => [o.id, o]));
  const regs = reglements.filter((r) => r.factureId === f.id && ops.get(r.operationId)?.statut !== 'annulee');
  const regle = regs.filter((r) => opValidee(ops, r.operationId)).reduce((s, r) => s + r.montant, 0);
  const enAttente = regs.filter((r) => ops.get(r.operationId)?.statut === 'en_attente').reduce((s, r) => s + r.montant, 0);
  const reste = Math.max(0, f.montantDu - regle);
  const statut: 'soldee' | 'partielle' | 'non_reglee' = reste === 0 ? 'soldee' : regle > 0 ? 'partielle' : 'non_reglee';
  return { regle, enAttente, reste, statut, reglements: regs };
}

/* ------------------------------------------------------------------ */
/* Péremptions                                                          */
/* ------------------------------------------------------------------ */

export function quantiteTraitee(p: Peremption, type?: 'vendu' | 'evacue'): number {
  return p.pointages.filter((x) => !type || x.type === type).reduce((s, x) => s + x.quantite, 0);
}

/** Seule la quantité effectivement traitée quitte les alertes : le reliquat reste en alerte. */
export function quantiteRestante(p: Peremption): number {
  return Math.max(0, p.quantiteInitiale - quantiteTraitee(p));
}

export function joursAvantPeremption(p: Peremption, ref = aujourdhui()): number {
  return ecartJours(ref, p.datePeremption);
}

export function statutPeremption(p: Peremption, params: Pick<ParametresApp, 'seuilSurveillerJours' | 'seuilUrgentJours'>, ref = aujourdhui()): StatutPeremption {
  if (quantiteRestante(p) === 0) return 'traite';
  const j = joursAvantPeremption(p, ref);
  if (j < 0) return 'expire';
  if (j <= params.seuilUrgentJours) return 'urgent';
  if (j <= params.seuilSurveillerJours) return 'a_surveiller';
  return 'hors_seuil';
}

export const estAlerteActive = (s: StatutPeremption) => s === 'a_surveiller' || s === 'urgent' || s === 'expire';

/* ------------------------------------------------------------------ */
/* Inventaires                                                          */
/* ------------------------------------------------------------------ */

/** « Fait » uniquement après clôture ; « En retard » si l'échéance est dépassée sans clôture. */
export function statutTache(t: TacheInventaire, ref = aujourdhui(), heure = heureCourante()): StatutTache {
  if (t.cloture) return 'fait';
  if (t.date < ref || (t.date === ref && t.heureFin < heure)) return 'en_retard';
  return t.statutSaisi;
}

/** Taux d'avancement = tâches terminées ÷ tâches planifiées × 100 */
export function tauxAvancement(taches: TacheInventaire[]): number {
  if (!taches.length) return 0;
  return (taches.filter((t) => !!t.cloture).length / taches.length) * 100;
}

export interface ConflitAffectation {
  type: 'employe' | 'emplacement';
  ressourceId: string;
  tacheA: string;
  tacheB: string;
}

const chevauche = (a: TacheInventaire, b: TacheInventaire) => a.date === b.date && a.heureDebut < b.heureFin && b.heureDebut < a.heureFin;

/** Affectations contradictoires : même employé ou même emplacement sur deux créneaux qui se chevauchent. */
export function detecterConflits(taches: TacheInventaire[]): ConflitAffectation[] {
  const res: ConflitAffectation[] = [];
  const actives = taches.filter((t) => !t.cloture);
  for (let i = 0; i < actives.length; i++) {
    for (let j = i + 1; j < actives.length; j++) {
      const a = actives[i];
      const b = actives[j];
      if (!chevauche(a, b)) continue;
      a.employeIds.filter((e) => b.employeIds.includes(e)).forEach((e) => res.push({ type: 'employe', ressourceId: e, tacheA: a.id, tacheB: b.id }));
      a.emplacementIds.filter((e) => b.emplacementIds.includes(e)).forEach((e) => res.push({ type: 'emplacement', ressourceId: e, tacheA: a.id, tacheB: b.id }));
    }
  }
  return res;
}

/** Inventaires clôturés dont au moins un emplacement n'a ni rapport d'écart ni déclaration R.A.S. */
export function inventairesSansRapport(taches: TacheInventaire[], rapports: RapportEcart[]) {
  return taches
    .filter((t) => t.cloture)
    .map((t) => ({
      tache: t,
      emplacementsManquants: t.emplacementIds.filter((e) => !rapports.some((r) => r.tacheId === t.id && r.emplacementId === e)),
    }))
    .filter((x) => x.emplacementsManquants.length > 0);
}
