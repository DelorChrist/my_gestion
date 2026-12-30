import type { Emplacement, ParametresApp, Peremption, Produit } from '@/domain';
import { joursAvantPeremption, quantiteRestante, quantiteTraitee, statutPeremption } from '@/lib/calculs';

export type EtatPeremptionUI = 'expire' | 'urgent' | 'a_surveiller' | 'vendu' | 'evacue' | 'hors_seuil';

export interface DefEtatUI {
  id: EtatPeremptionUI;
  libelle: string;
  libellePluriel: string;
  badgeCls: string;
  carteCls: string;
  ligneCls: string;
  pastilleCls: string;
  texteMontantCls: string;
  animation: 'ping' | 'pulse' | 'none';
}

export const DEF_ETATS_UI: Record<EtatPeremptionUI, DefEtatUI> = {
  expire: {
    id: 'expire',
    libelle: 'Périmé',
    libellePluriel: 'Périmés (Expirés)',
    badgeCls: 'bg-red-600 text-white border border-red-700',
    carteCls: 'border-l-4 border-l-red-600 border-red-300 bg-red-50/75 dark:bg-red-950/25',
    ligneCls: 'border-l-4 border-l-red-600 bg-red-50/55 hover:bg-red-50/90 dark:bg-red-950/20',
    pastilleCls: 'bg-red-600',
    texteMontantCls: 'text-red-600 dark:text-red-400',
    animation: 'ping',
  },
  urgent: {
    id: 'urgent',
    libelle: 'Critique',
    libellePluriel: 'Critiques (Urgents)',
    badgeCls: 'bg-orange-500 text-white border border-orange-600',
    carteCls: 'border-l-4 border-l-orange-500 border-orange-300 bg-orange-50/75 dark:bg-orange-950/25',
    ligneCls: 'border-l-4 border-l-orange-500 bg-orange-50/55 hover:bg-orange-50/90 dark:bg-orange-950/20',
    pastilleCls: 'bg-orange-500',
    texteMontantCls: 'text-orange-600 dark:text-orange-400',
    animation: 'pulse',
  },
  a_surveiller: {
    id: 'a_surveiller',
    libelle: 'À surveiller',
    libellePluriel: 'À surveiller',
    badgeCls: 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-200',
    carteCls: 'border-l-4 border-l-amber-400 border-amber-200 bg-amber-50/60 dark:bg-amber-950/15',
    ligneCls: 'border-l-4 border-l-amber-400 bg-amber-50/40 hover:bg-amber-50/75 dark:bg-amber-950/15',
    pastilleCls: 'bg-amber-400',
    texteMontantCls: 'text-amber-700 dark:text-amber-300',
    animation: 'none',
  },
  vendu: {
    id: 'vendu',
    libelle: 'Vendu',
    libellePluriel: 'Vendus',
    badgeCls: 'bg-emerald-600 text-white border border-emerald-700',
    carteCls: 'border-l-4 border-l-emerald-500 border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20',
    ligneCls: 'border-l-4 border-l-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/75 dark:bg-emerald-950/15',
    pastilleCls: 'bg-emerald-500',
    texteMontantCls: 'text-emerald-700 dark:text-emerald-400',
    animation: 'none',
  },
  evacue: {
    id: 'evacue',
    libelle: 'Évacué',
    libellePluriel: 'Évacués',
    badgeCls: 'bg-slate-600 text-white border border-slate-700',
    carteCls: 'border-l-4 border-l-slate-500 border-slate-200 bg-slate-100/70 dark:bg-slate-900/40',
    ligneCls: 'border-l-4 border-l-slate-500 bg-slate-100/50 hover:bg-slate-100/80 dark:bg-slate-900/30',
    pastilleCls: 'bg-slate-500',
    texteMontantCls: 'text-slate-600 dark:text-slate-300',
    animation: 'none',
  },
  hors_seuil: {
    id: 'hors_seuil',
    libelle: 'Conforme',
    libellePluriel: 'Conformes (Hors seuil)',
    badgeCls: 'bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-900/40 dark:text-sky-200',
    carteCls: 'border-l-4 border-l-sky-400 border-sky-200 bg-sky-50/40 dark:bg-sky-950/15',
    ligneCls: 'border-l-4 border-l-sky-400 bg-sky-50/25 hover:bg-sky-50/55 dark:bg-sky-950/10',
    pastilleCls: 'bg-sky-400',
    texteMontantCls: 'text-sky-700 dark:text-sky-300',
    animation: 'none',
  },
};

export interface PeremptionEnrichie {
  peremption: Peremption;
  produit?: Produit;
  emplacement?: Emplacement;
  jours: number;
  restante: number;
  qteVendue: number;
  qteEvacuee: number;
  prixUnitaire: number;
  /** Quantité retenue pour valoriser la ligne selon son état */
  quantiteValorisee: number;
  /** Montant total FCFA de la ligne (prix de vente × quantité concernée) */
  montantLigne: number;
  etat: EtatPeremptionUI;
  estVendu: boolean;
  estEvacue: boolean;
}

export function enrichirPeremptions(
  peremptions: Peremption[],
  produits: Produit[],
  emplacements: Emplacement[],
  parametres: Pick<ParametresApp, 'seuilSurveillerJours' | 'seuilUrgentJours'>,
): PeremptionEnrichie[] {
  const prodMap = new Map(produits.map((p) => [p.id, p]));
  const empMap = new Map(emplacements.map((e) => [e.id, e]));

  return peremptions
    .map((p) => {
      const produit = prodMap.get(p.produitId);
      const emplacement = empMap.get(p.emplacementId);
      const statutBase = statutPeremption(p, parametres);
      const restante = quantiteRestante(p);
      const qteVendue = quantiteTraitee(p, 'vendu');
      const qteEvacuee = quantiteTraitee(p, 'evacue');
      const jours = joursAvantPeremption(p);

      let etat: EtatPeremptionUI;
      if (statutBase === 'traite') {
        etat = qteVendue >= qteEvacuee && qteVendue > 0 ? 'vendu' : 'evacue';
      } else {
        etat = statutBase;
      }

      const estVendu = etat === 'vendu';
      const estEvacue = etat === 'evacue';
      const prixUnitaire = produit?.prixVente ?? 0;
      const quantiteValorisee =
        etat === 'vendu'
          ? Math.max(1, qteVendue)
          : etat === 'evacue'
            ? Math.max(1, qteEvacuee)
            : Math.max(1, restante);
      const montantLigne = prixUnitaire * quantiteValorisee;

      return {
        peremption: p,
        produit,
        emplacement,
        jours,
        restante,
        qteVendue,
        qteEvacuee,
        prixUnitaire,
        quantiteValorisee,
        montantLigne,
        etat,
        estVendu,
        estEvacue,
      };
    })
    .sort((a, b) => {
      const ordre: Record<EtatPeremptionUI, number> = {
        expire: 0,
        urgent: 1,
        a_surveiller: 2,
        hors_seuil: 3,
        vendu: 4,
        evacue: 5,
      };
      if (ordre[a.etat] !== ordre[b.etat]) return ordre[a.etat] - ordre[b.etat];
      return a.peremption.datePeremption.localeCompare(b.peremption.datePeremption);
    });
}

export type FiltreEtatPeremption = 'tous' | 'actives' | EtatPeremptionUI;

export const OPTIONS_FILTRE_ETAT: { id: FiltreEtatPeremption; libelle: string }[] = [
  { id: 'tous', libelle: 'Tous les états' },
  { id: 'actives', libelle: 'Alertes actives (Périmés + Critiques + À surveiller)' },
  { id: 'expire', libelle: 'Périmés (Expirés)' },
  { id: 'urgent', libelle: 'Critiques (Urgents)' },
  { id: 'a_surveiller', libelle: 'À surveiller' },
  { id: 'vendu', libelle: 'Vendus' },
  { id: 'evacue', libelle: 'Évacués' },
  { id: 'hors_seuil', libelle: 'Conformes (Hors seuil)' },
];

export function libelleFiltreEtat(filtre: string): string {
  return OPTIONS_FILTRE_ETAT.find((o) => o.id === filtre)?.libelle ?? filtre;
}

export function filtrerParEtat(item: PeremptionEnrichie, filtre: string): boolean {
  if (filtre === 'tous') return true;
  if (filtre === 'actives') return item.etat === 'expire' || item.etat === 'urgent' || item.etat === 'a_surveiller';
  if (filtre === 'traite') return item.etat === 'vendu' || item.etat === 'evacue';
  return item.etat === filtre;
}

export interface GroupeEmplacement {
  emplacementId: string;
  code: string;
  libelle: string;
  zone: string;
  site: string;
  items: PeremptionEnrichie[];
  montantTotal: number;
  nbExpire: number;
  nbUrgent: number;
  nbSurveiller: number;
  nbVendu: number;
  nbEvacue: number;
}

export function grouperParEmplacement(items: PeremptionEnrichie[]): GroupeEmplacement[] {
  const map = new Map<string, GroupeEmplacement>();
  for (const x of items) {
    const id = x.emplacement?.id ?? x.peremption.emplacementId ?? 'sans-emp';
    let g = map.get(id);
    if (!g) {
      g = {
        emplacementId: id,
        code: x.emplacement?.code ?? '-',
        libelle: x.emplacement?.libelle ?? 'Emplacement non renseigné',
        zone: x.emplacement?.zone ?? '-',
        site: x.emplacement?.site ?? '-',
        items: [],
        montantTotal: 0,
        nbExpire: 0,
        nbUrgent: 0,
        nbSurveiller: 0,
        nbVendu: 0,
        nbEvacue: 0,
      };
      map.set(id, g);
    }
    g.items.push(x);
    g.montantTotal += x.montantLigne;
    if (x.etat === 'expire') g.nbExpire++;
    else if (x.etat === 'urgent') g.nbUrgent++;
    else if (x.etat === 'a_surveiller') g.nbSurveiller++;
    else if (x.etat === 'vendu') g.nbVendu++;
    else if (x.etat === 'evacue') g.nbEvacue++;
  }
  return [...map.values()].sort((a, b) => {
    // Emplacements avec périmés/critiques en premier, puis tri alphabétique
    const prioA = a.nbExpire * 100 + a.nbUrgent * 10;
    const prioB = b.nbExpire * 100 + b.nbUrgent * 10;
    if (prioA !== prioB) return prioB - prioA;
    return a.libelle.localeCompare(b.libelle, 'fr');
  });
}

export interface SyntheseMontantsEtats {
  count: number;
  montant: number;
}

export function calculerMontantsParEtat(items: PeremptionEnrichie[]): Record<EtatPeremptionUI | 'total' | 'actives', SyntheseMontantsEtats> {
  const init = (): SyntheseMontantsEtats => ({ count: 0, montant: 0 });
  const res: Record<EtatPeremptionUI | 'total' | 'actives', SyntheseMontantsEtats> = {
    expire: init(),
    urgent: init(),
    a_surveiller: init(),
    vendu: init(),
    evacue: init(),
    hors_seuil: init(),
    actives: init(),
    total: init(),
  };
  for (const x of items) {
    res[x.etat].count += 1;
    res[x.etat].montant += x.montantLigne;
    res.total.count += 1;
    res.total.montant += x.montantLigne;
    if (x.etat === 'expire' || x.etat === 'urgent' || x.etat === 'a_surveiller') {
      res.actives.count += 1;
      res.actives.montant += x.montantLigne;
    }
  }
  return res;
}
