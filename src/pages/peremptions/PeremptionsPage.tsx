import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Layers,
  List,
  MapPin,
  Plus,
  Printer,
  Search,
  Trash,
  X,
} from 'lucide-react';
import type { Peremption } from '@/domain';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { quantiteRestante } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { MOTIFS_EVACUATION } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { BadgeEtatPeremption, EtatPeremptionsPrintSheet } from './EtatPeremptionsPrintSheet';
import {
  calculerMontantsParEtat,
  DEF_ETATS_UI,
  enrichirPeremptions,
  filtrerParEtat,
  grouperParEmplacement,
  type EtatPeremptionUI,
  type PeremptionEnrichie,
} from './peremptionsUtils';

interface LigneDateLot {
  datePeremption: string;
  lot: string;
}

export function PeremptionsPage() {
  const [searchParams] = useSearchParams();
  const reduit = useReducedMotion() ?? false;
  const { peremptions, produits, emplacements, employes, parametres, utilisateur, peut, executer } = useAppStore();

  const [statutFiltre, setStatutFiltre] = useState(searchParams.get('statut') || 'tous');
  const [empFiltre, setEmpFiltre] = useState(searchParams.get('emp') || 'tous');
  const [asstFiltre, setAsstFiltre] = useState('tous');
  const [termeRecherche, setTermeRecherche] = useState('');
  const [vueMode, setVueMode] = useState<'emplacement' | 'liste'>('emplacement');

  // Aperçu d'impression A4 de l'état filtré (ou d'un emplacement précis)
  const [apercuImpression, setApercuImpression] = useState<{
    ouvert: boolean;
    empId?: string;
  }>({ ouvert: false });

  // Modal ajout lot / date
  const [modAjout, setModAjout] = useState(false);
  const [rechercheProd, setRechercheProd] = useState('');
  const [produitId, setProduitId] = useState(produits[0]?.id ?? '');
  const [datesLots, setDatesLots] = useState<LigneDateLot[]>([{ datePeremption: aujourdhui(), lot: '' }]);
  const [emplacementId, setEmplacementId] = useState(emplacements[0]?.id ?? '');
  const [assistantId, setAssistantId] = useState(employes[3]?.id ?? '');
  const [obsAjout, setObsAjout] = useState('');

  // Modal évacuation
  const [evacCible, setEvacCible] = useState<Peremption | null>(null);
  const [evacDate, setEvacDate] = useState(aujourdhui());
  const [evacMotif, setEvacMotif] = useState(MOTIFS_EVACUATION[0]);
  const [evacObs, setEvacObs] = useState('');

  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const nomEmploye = (id?: string) => {
    const e = employes.find((x) => x.id === id);
    return e ? `${e.prenom} ${e.nom}` : 'Non affecté';
  };

  const produitsFiltres = useMemo(() => {
    const q = rechercheProd.trim().toLowerCase();
    return (q
      ? produits.filter((p) => p.libelle.toLowerCase().includes(q) || p.cip.includes(q))
      : produits
    ).slice(0, 40);
  }, [produits, rechercheProd]);

  const enrichies = useMemo(
    () => enrichirPeremptions(peremptions, produits, emplacements, parametres),
    [peremptions, produits, emplacements, parametres],
  );

  // Synthèse globale (montant FCFA + nombre) par état
  const syntheseGlobale = useMemo(() => calculerMontantsParEtat(enrichies), [enrichies]);

  const filtrees = useMemo(() => {
    const q = termeRecherche.trim().toLowerCase();
    return enrichies
      .filter((x) => filtrerParEtat(x, statutFiltre))
      .filter((x) => (empFiltre === 'tous' ? true : x.peremption.emplacementId === empFiltre))
      .filter((x) => (asstFiltre === 'tous' ? true : x.peremption.assistantId === asstFiltre))
      .filter(
        (x) =>
          !q ||
          (x.produit?.libelle ?? '').toLowerCase().includes(q) ||
          x.peremption.lot.toLowerCase().includes(q) ||
          (x.produit?.cip ?? '').includes(q) ||
          (x.emplacement?.libelle ?? '').toLowerCase().includes(q),
      );
  }, [enrichies, statutFiltre, empFiltre, asstFiltre, termeRecherche]);

  const groupesEmplacements = useMemo(() => grouperParEmplacement(filtrees), [filtrees]);
  const montantFiltre = useMemo(() => filtrees.reduce((s, x) => s + x.montantLigne, 0), [filtrees]);

  const peutCreer = peut('peremptions', 'creer');
  const peutPointer = peut('peremptions', 'modifier');
  const peutValiderExpire = peut('peremptions', 'valider');

  const basculerVendu = async (peremption: Peremption, actuelVendu: boolean) => {
    const prochain = !actuelVendu;
    await executer(
      (uid) => dataSource.basculerVenduPeremption(peremption.id, prochain, uid),
      prochain ? 'Produit marqué « Vendu ».' : 'Pointage « Vendu » annulé (décoché).',
    );
  };

  const ajouterLigneDate = () => {
    setDatesLots((prev) => [...prev, { datePeremption: aujourdhui(), lot: '' }]);
  };

  const retirerLigneDate = (idx: number) => {
    setDatesLots((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const majLigneDate = (idx: number, champ: keyof LigneDateLot, val: string) => {
    setDatesLots((prev) => prev.map((l, i) => (i === idx ? { ...l, [champ]: val } : l)));
  };

  const soumettreAjout = async (e: React.FormEvent) => {
    e.preventDefault();
    const valides = datesLots.filter((l) => l.datePeremption);
    if (!valides.length) return;
    const ok = await executer(async (uid) => {
      for (let i = 0; i < valides.length; i++) {
        const l = valides[i];
        await dataSource.creerPeremption(
          {
            produitId,
            lot: l.lot.trim() || `LOT-${l.datePeremption.replace(/-/g, '').slice(2)}${valides.length > 1 ? `-${i + 1}` : ''}`,
            datePeremption: l.datePeremption,
            quantiteInitiale: 1,
            emplacementId,
            assistantId: assistantId || undefined,
            observation: obsAjout || undefined,
          },
          uid,
        );
      }
      return true;
    }, valides.length > 1 ? `${valides.length} dates de péremption ajoutées.` : 'Date de péremption ajoutée.');
    if (ok) {
      setModAjout(false);
      setDatesLots([{ datePeremption: aujourdhui(), lot: '' }]);
      setObsAjout('');
    }
  };

  const ouvrirEvacuation = (peremption: Peremption) => {
    setEvacCible(peremption);
    setEvacDate(aujourdhui());
    setEvacMotif(MOTIFS_EVACUATION[0]);
    setEvacObs('');
  };

  const soumettreEvacuation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evacCible) return;
    const ok = await executer(
      (uid) =>
        dataSource.pointerPeremption(
          {
            peremptionId: evacCible.id,
            type: 'evacue',
            date: evacDate,
            quantite: Math.max(1, quantiteRestante(evacCible)),
            motif: evacMotif,
            observation: evacObs || undefined,
          },
          uid,
        ),
      'Produit marqué « Évacué ».',
    );
    if (ok) setEvacCible(null);
  };

  const ouvrirImpression = (empId?: string, imprimerDirect = false) => {
    setApercuImpression({ ouvert: true, empId });
    if (imprimerDirect) {
      setTimeout(() => window.print(), 350);
    }
  };

  const itemsAImprimer = useMemo(
    () =>
      apercuImpression.empId
        ? filtrees.filter((x) => x.peremption.emplacementId === apercuImpression.empId)
        : filtrees,
    [filtrees, apercuImpression.empId],
  );

  const empLibelleImpression = useMemo(() => {
    const cible = apercuImpression.empId ?? (empFiltre !== 'tous' ? empFiltre : undefined);
    if (!cible) return 'Tous les emplacements';
    return emplacements.find((e) => e.id === cible)?.libelle ?? cible;
  }, [apercuImpression.empId, empFiltre, emplacements]);

  const cartesEtats: {
    id: EtatPeremptionUI;
    titre: string;
    bordure: string;
    fond: string;
    texte: string;
    icone: typeof AlertTriangle;
  }[] = [
    {
      id: 'expire',
      titre: 'Périmés (Expirés)',
      bordure: 'border-red-300 hover:border-red-500 border-l-4 border-l-red-600',
      fond: 'bg-red-50/70 dark:bg-red-950/25',
      texte: 'text-red-700 dark:text-red-300',
      icone: AlertOctagon,
    },
    {
      id: 'urgent',
      titre: `Critiques (≤ ${parametres.seuilUrgentJours} j)`,
      bordure: 'border-orange-300 hover:border-orange-500 border-l-4 border-l-orange-500',
      fond: 'bg-orange-50/70 dark:bg-orange-950/25',
      texte: 'text-orange-700 dark:text-orange-300',
      icone: AlertTriangle,
    },
    {
      id: 'a_surveiller',
      titre: `À surveiller (≤ ${parametres.seuilSurveillerJours} j)`,
      bordure: 'border-amber-300 hover:border-amber-500 border-l-4 border-l-amber-400',
      fond: 'bg-amber-50/60 dark:bg-amber-950/20',
      texte: 'text-amber-800 dark:text-amber-200',
      icone: AlertTriangle,
    },
    {
      id: 'vendu',
      titre: 'Vendus',
      bordure: 'border-emerald-300 hover:border-emerald-500 border-l-4 border-l-emerald-500',
      fond: 'bg-emerald-50/60 dark:bg-emerald-950/20',
      texte: 'text-emerald-700 dark:text-emerald-300',
      icone: CheckCircle2,
    },
    {
      id: 'evacue',
      titre: 'Évacués',
      bordure: 'border-slate-300 hover:border-slate-500 border-l-4 border-l-slate-500',
      fond: 'bg-slate-100/70 dark:bg-slate-900/40',
      texte: 'text-slate-700 dark:text-slate-300',
      icone: Trash,
    },
  ];

  const filtresChips = [
    { id: 'tous', label: 'Tous', count: syntheseGlobale.total.count },
    { id: 'actives', label: 'Alertes actives', count: syntheseGlobale.actives.count },
    { id: 'expire', label: 'Périmés', count: syntheseGlobale.expire.count },
    { id: 'urgent', label: 'Critiques', count: syntheseGlobale.urgent.count },
    { id: 'a_surveiller', label: 'À surveiller', count: syntheseGlobale.a_surveiller.count },
    { id: 'vendu', label: 'Vendus', count: syntheseGlobale.vendu.count },
    { id: 'evacue', label: 'Évacués', count: syntheseGlobale.evacue.count },
  ];

  const renduCarteMobile = (x: PeremptionEnrichie) => {
    const { peremption, produit, emplacement, jours, etat, estVendu, prixUnitaire, montantLigne, quantiteValorisee } = x;
    const def = DEF_ETATS_UI[etat];
    const bloqueExpire = etat === 'expire' && !peutValiderExpire && !estVendu;
    return (
      <motion.div
        key={peremption.id}
        layout={!reduit}
        initial={reduit ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-card border p-3.5 transition ${def.carteCls}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className={`font-display text-sm font-bold leading-snug text-ink ${estVendu ? 'line-through opacity-75' : ''}`}>
              {produit?.libelle ?? peremption.produitId}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
              <strong className="font-semibold text-ink">{formatDate(peremption.datePeremption)}</strong>
              <span className={jours < 0 ? 'font-bold text-red-600' : etat === 'urgent' ? 'font-bold text-orange-600' : ''}>
                ({jours < 0 ? `périmé ${Math.abs(jours)} j` : `J−${jours}`})
              </span>
              <span>• Lot {peremption.lot}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-soft">
                Prix vente : <strong className="num text-ink">{formatFCFA(prixUnitaire)}</strong>
              </span>
              {quantiteValorisee > 1 && (
                <span className="text-ink-soft">
                  • Total (×{quantiteValorisee}) :{' '}
                  <strong className={`num ${def.texteMontantCls}`}>{formatFCFA(montantLigne)}</strong>
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-faint">
              {emplacement?.libelle ?? '-'} • {nomEmploye(peremption.assistantId)}
            </div>
          </div>

          <div className="shrink-0">
            <BadgeEtatPeremption etat={etat} />
          </div>
        </div>

        {peutPointer && (
          <div className="mt-3 flex items-center gap-2 border-t border-black/10 pt-3 dark:border-white/10">
            <button
              type="button"
              disabled={bloqueExpire}
              onClick={() => void basculerVendu(peremption, estVendu)}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-ctl border-2 text-sm font-bold transition active:scale-[0.98] ${
                estVendu
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-emerald-600/50 bg-white/85 text-emerald-700 hover:bg-emerald-50 dark:bg-slate-900/60 dark:text-emerald-300'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md border-2 ${
                  estVendu ? 'border-white bg-white/20' : 'border-emerald-600'
                }`}
              >
                {estVendu && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </span>
              {estVendu ? 'Vendu - toucher pour décocher' : 'Pointer Vendu'}
            </button>

            {etat !== 'vendu' && etat !== 'evacue' && (
              <button
                type="button"
                onClick={() => ouvrirEvacuation(peremption)}
                className="btn-secondary min-h-[44px] px-3.5"
                title="Évacuer"
                aria-label="Pointer évacué"
              >
                <Trash className="h-4 w-4 text-danger" />
              </button>
            )}
          </div>
        )}
      </motion.div>
    );
  };

  const renduTableauLignes = (lignes: PeremptionEnrichie[], afficherColonneEmplacement: boolean) => (
    <div className="overflow-x-auto rounded-ctl border border-line bg-surface">
      <table className="table">
        <thead>
          <tr>
            <th className="w-14 text-center">Vendu</th>
            <th>Produit / Lot</th>
            {afficherColonneEmplacement && <th>Emplacement</th>}
            <th>Péremption</th>
            <th className="text-right">Prix de vente</th>
            <th className="text-right">Montant</th>
            <th>Assistant</th>
            <th>État</th>
            <th className="text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((x) => {
            const { peremption, produit, emplacement, jours, etat, estVendu, prixUnitaire, montantLigne, quantiteValorisee } = x;
            const def = DEF_ETATS_UI[etat];
            const bloqueExpire = etat === 'expire' && !peutValiderExpire && !estVendu;
            return (
              <tr key={peremption.id} className={`transition ${def.ligneCls}`}>
                <td className="text-center">
                  <button
                    type="button"
                    disabled={!peutPointer || bloqueExpire}
                    onClick={() => void basculerVendu(peremption, estVendu)}
                    title={
                      estVendu
                        ? 'Décocher pour annuler « Vendu »'
                        : bloqueExpire
                          ? 'Lot périmé : validation responsable requise'
                          : 'Cocher « Vendu »'
                    }
                    aria-label={estVendu ? 'Décocher vendu' : 'Cocher vendu'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 transition ${
                      estVendu
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-soft hover:bg-emerald-700'
                        : 'border-slate-300 bg-white text-transparent hover:border-emerald-600 hover:text-emerald-600/40'
                    } disabled:cursor-not-allowed disabled:opacity-45`}
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </button>
                </td>
                <td>
                  <div className={estVendu ? 'opacity-70' : undefined}>
                    <div className={`font-semibold text-ink ${estVendu ? 'line-through' : ''}`}>
                      {produit?.libelle ?? peremption.produitId}
                      {quantiteValorisee > 1 && (
                        <span className="ml-1.5 rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-bold text-ink-soft">
                          ×{quantiteValorisee}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-ink-soft">
                      Lot <strong className="font-mono text-ink">{peremption.lot}</strong> • CIP {produit?.cip ?? '-'}
                    </div>
                  </div>
                </td>
                {afficherColonneEmplacement && (
                  <td className="text-xs">
                    <span className="font-mono font-bold text-primary">{emplacement?.code ?? '-'}</span>
                    <div className="text-ink-soft">{emplacement?.rayon ?? '-'}</div>
                  </td>
                )}
                <td>
                  <div className="font-semibold text-ink">{formatDate(peremption.datePeremption)}</div>
                  <div
                    className={`text-[11px] ${
                      jours < 0
                        ? 'font-bold text-red-600'
                        : etat === 'urgent'
                          ? 'font-bold text-orange-600'
                          : 'text-ink-soft'
                    }`}
                  >
                    {jours < 0 ? `Périmé depuis ${Math.abs(jours)} j` : `Dans ${jours} j`}
                  </div>
                </td>
                <td className="td-num font-medium text-ink">{formatFCFA(prixUnitaire)}</td>
                <td className={`td-num font-bold ${def.texteMontantCls}`}>{formatFCFA(montantLigne)}</td>
                <td className="text-xs text-ink-soft">{nomEmploye(peremption.assistantId)}</td>
                <td>
                  <BadgeEtatPeremption etat={etat} />
                </td>
                <td className="text-right">
                  {etat !== 'vendu' && etat !== 'evacue' && peutPointer ? (
                    <button
                      type="button"
                      onClick={() => ouvrirEvacuation(peremption)}
                      className="btn-secondary btn-sm bg-white/90"
                      title="Pointer Évacué (destruction, retour…)"
                    >
                      <Trash className="h-3.5 w-3.5 text-danger" /> Évacué
                    </button>
                  ) : (
                    <span className="text-xs text-ink-faint">-</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* En-tête + actions principales (Impression directe + Ajout) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
            Gestion des péremptions par emplacement
          </h1>
          <p className="text-xs text-ink-soft">
            Produits rangés par emplacement avec prix de vente, code couleur par état, montants globaux et impression A4.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => ouvrirImpression(undefined, false)}
            className="btn-secondary flex-1 sm:flex-none"
          >
            <Printer className="h-4 w-4 text-primary" /> Imprimer l&apos;état ({filtrees.length})
          </button>
          {peutCreer && (
            <button
              type="button"
              onClick={() => setModAjout(true)}
              className="btn-primary flex-1 sm:flex-none"
            >
              <Plus className="h-4 w-4" /> Ajouter produit / date
            </button>
          )}
        </div>
      </div>

      {/* Bandeaux d'alertes animées selon l'état (Périmés & Critiques) */}
      {(syntheseGlobale.expire.count > 0 || syntheseGlobale.urgent.count > 0) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {syntheseGlobale.expire.count > 0 && (
            <motion.button
              type="button"
              onClick={() => setStatutFiltre(statutFiltre === 'expire' ? 'tous' : 'expire')}
              animate={reduit ? undefined : { scale: [1, 1.008, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="flex items-center justify-between gap-3 rounded-card border-2 border-red-500 bg-red-50 px-4 py-3 text-left shadow-soft dark:bg-red-950/35"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white">
                  {!reduit && (
                    <span className="absolute inset-0 animate-ping rounded-xl bg-red-500 opacity-35" />
                  )}
                  <AlertOctagon className="relative h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-xs font-extrabold uppercase tracking-wide text-red-700 dark:text-red-300">
                    Alerte produits périmés ({syntheseGlobale.expire.count})
                  </div>
                  <div className="truncate text-xs text-red-900/80 dark:text-red-200">
                    Montant global périmé :{' '}
                    <strong className="num font-extrabold">{formatFCFA(syntheseGlobale.expire.montant)}</strong>
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">
                {statutFiltre === 'expire' ? 'Tout voir' : 'Filtrer'}
              </span>
            </motion.button>
          )}

          {syntheseGlobale.urgent.count > 0 && (
            <button
              type="button"
              onClick={() => setStatutFiltre(statutFiltre === 'urgent' ? 'tous' : 'urgent')}
              className="flex items-center justify-between gap-3 rounded-card border-2 border-orange-400 bg-orange-50 px-4 py-3 text-left shadow-soft transition hover:border-orange-500 dark:bg-orange-950/35"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
                  <AlertTriangle className={!reduit ? 'h-5 w-5 animate-pulse' : 'h-5 w-5'} />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-xs font-extrabold uppercase tracking-wide text-orange-700 dark:text-orange-300">
                    Seuil critique ≤ {parametres.seuilUrgentJours} j ({syntheseGlobale.urgent.count})
                  </div>
                  <div className="truncate text-xs text-orange-900/80 dark:text-orange-200">
                    Montant global critique :{' '}
                    <strong className="num font-extrabold">{formatFCFA(syntheseGlobale.urgent.montant)}</strong>
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-orange-500 px-2.5 py-1 text-[11px] font-bold text-white">
                {statutFiltre === 'urgent' ? 'Tout voir' : 'Filtrer'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Cartes des MONTANTS GLOBAUX par état (cliquables pour filtrer & imprimer) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cartesEtats.map((c) => {
          const Icon = c.icone;
          const data = syntheseGlobale[c.id];
          const actif = statutFiltre === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setStatutFiltre(actif ? 'tous' : c.id)}
              className={`rounded-card border p-3.5 text-left transition shadow-soft ${c.bordure} ${c.fond} ${
                actif ? 'ring-2 ring-primary' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-bold ${c.texte}`}>{c.titre}</span>
                <Icon
                  className={`h-4 w-4 shrink-0 ${c.texte} ${
                    !reduit && (c.id === 'expire' || c.id === 'urgent') ? 'animate-pulse' : ''
                  }`}
                />
              </div>
              <div className={`num mt-2 font-display text-lg font-extrabold tracking-tight ${c.texte}`}>
                {formatFCFA(data.montant)}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] text-ink-soft">
                <span>
                  <strong>{data.count}</strong> produit{data.count > 1 ? 's' : ''}
                </span>
                <span className="font-semibold underline">
                  {actif ? 'Filtre actif' : 'Voir état'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Barre de filtres, mode d'affichage (Par emplacement / Liste) et impression rapide */}
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-thin">
            {filtresChips.map((chip) => {
              const actif = statutFiltre === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatutFiltre(chip.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    actif
                      ? 'bg-primary text-white shadow-soft'
                      : 'border border-line bg-surface-muted text-ink-soft hover:text-primary'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      actif ? 'bg-white/25 text-white' : 'bg-surface text-ink'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-ctl border border-line bg-surface-muted p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setVueMode('emplacement')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition ${
                vueMode === 'emplacement' ? 'bg-primary text-white shadow-soft' : 'text-ink-soft hover:text-primary'
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Par emplacement
            </button>
            <button
              type="button"
              onClick={() => setVueMode('liste')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition ${
                vueMode === 'liste' ? 'bg-primary text-white shadow-soft' : 'text-ink-soft hover:text-primary'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Liste globale
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              type="search"
              value={termeRecherche}
              onChange={(e) => setTermeRecherche(e.target.value)}
              placeholder="Rechercher produit, CIP, lot, rayon…"
              className="input pl-9"
            />
          </div>
          <select value={empFiltre} onChange={(e) => setEmpFiltre(e.target.value)} className="input">
            <option value="tous">Tous les emplacements</option>
            {emplacements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.code} - {e.libelle}
              </option>
            ))}
          </select>
          <select value={asstFiltre} onChange={(e) => setAsstFiltre(e.target.value)} className="input">
            <option value="tous">Tous les assistants</option>
            {employes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.prenom} {e.nom}
              </option>
            ))}
          </select>
        </div>

        {/* Barre récapitulative de la sélection courante + bouton Imprimer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-ctl border border-line bg-surface-muted px-3.5 py-2 text-xs">
          <div className="text-ink-soft">
            Sélection : <strong className="text-ink">{filtrees.length}</strong> produit(s) dans{' '}
            <strong className="text-ink">{groupesEmplacements.length}</strong> emplacement(s) • Montant global :{' '}
            <strong className="num text-sm font-extrabold text-primary">{formatFCFA(montantFiltre)}</strong>
          </div>
          <button
            type="button"
            onClick={() => ouvrirImpression(undefined, true)}
            className="btn-secondary btn-sm"
          >
            <Printer className="h-3.5 w-3.5 text-primary" /> Imprimer cet état A4
          </button>
        </div>

        {/* CONTENU : RANGÉ PAR EMPLACEMENT (défaut) OU LISTE GLOBALE */}
        {filtrees.length === 0 ? (
          <EmptyState titre="Aucun produit" description="Aucun lot ne correspond à vos critères actuels." />
        ) : vueMode === 'emplacement' ? (
          <div className="space-y-5 pt-1">
            {groupesEmplacements.map((g) => (
              <section
                key={g.emplacementId}
                className="overflow-hidden rounded-card border border-line bg-surface shadow-soft"
              >
                {/* En-tête de l'emplacement */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-primary/12 px-2.5 py-1 font-mono text-xs font-bold text-primary">
                      <MapPin className="h-3.5 w-3.5" /> {g.code}
                    </span>
                    <div>
                      <h2 className="font-display text-sm font-extrabold text-ink">{g.libelle}</h2>
                      <p className="text-[11px] text-ink-soft">
                        {g.site} › {g.zone} • {g.items.length} produit{g.items.length > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {g.nbExpire > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                        {g.nbExpire} périmé{g.nbExpire > 1 ? 's' : ''}
                      </span>
                    )}
                    {g.nbUrgent > 0 && (
                      <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        {g.nbUrgent} critique{g.nbUrgent > 1 ? 's' : ''}
                      </span>
                    )}
                    {g.nbSurveiller > 0 && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        {g.nbSurveiller} à surveiller
                      </span>
                    )}
                    <div className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs">
                      Total rayon : <strong className="num font-extrabold text-primary">{formatFCFA(g.montantTotal)}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => ouvrirImpression(g.emplacementId, false)}
                      className="btn-secondary btn-sm"
                      title="Aperçu et impression de cet emplacement"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Mobile : cartes tactiles colorées */}
                <div className="space-y-2.5 p-3 md:hidden">
                  {g.items.map(renduCarteMobile)}
                </div>

                {/* Bureau : tableau coloré avec prix de vente */}
                <div className="hidden p-3 md:block">
                  {renduTableauLignes(g.items, false)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div>
            <div className="space-y-2.5 md:hidden">{filtrees.map(renduCarteMobile)}</div>
            <div className="hidden md:block">{renduTableauLignes(filtrees, true)}</div>
          </div>
        )}
      </div>

      {/* Modal Aperçu & Impression A4 de l'état sélectionné */}
      <Modal
        ouvert={apercuImpression.ouvert}
        onFermer={() => setApercuImpression({ ouvert: false })}
        titre="Aperçu avant impression A4"
        sousTitre="État des produits rangés par emplacement avec prix de vente et montants globaux."
        largeur="xl"
      >
        <div className="space-y-4">
          <EtatPeremptionsPrintSheet
            nomStructure={parametres.nomStructure}
            adresseStructure={parametres.adresseStructure}
            utilisateurNom={utilisateur?.nom ?? '-'}
            filtreEtat={statutFiltre}
            emplacementLibelle={empLibelleImpression}
            items={itemsAImprimer}
            nomEmploye={nomEmploye}
          />
          <div className="no-print flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApercuImpression({ ouvert: false })}
              className="btn-secondary"
            >
              Fermer
            </button>
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" /> Imprimer / PDF A4
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Ajout d'un produit avec une ou plusieurs dates de péremption */}
      <Modal
        ouvert={modAjout}
        onFermer={() => setModAjout(false)}
        titre="Ajouter un produit / date de péremption"
        sousTitre="Si un produit a plusieurs dates de péremption, ajoutez-les ici : chacune apparaîtra dans son emplacement avec son prix de vente."
        largeur="lg"
      >
        <form onSubmit={soumettreAjout} className="space-y-4">
          <div>
            <label className="field-label">Rechercher dans le catalogue Mediciel ({produits.length} produits)</label>
            <input
              type="search"
              value={rechercheProd}
              onChange={(e) => setRechercheProd(e.target.value)}
              placeholder="Tapez un nom de médicament ou CIP…"
              className="input mb-2"
            />
            <select value={produitId} onChange={(e) => setProduitId(e.target.value)} className="input" required>
              {produitsFiltres.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.libelle} - {formatFCFA(p.prixVente)} (CIP {p.cip})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="field-label mb-0">Date(s) de péremption *</label>
              <button type="button" onClick={ajouterLigneDate} className="text-xs font-semibold text-primary hover:underline">
                + Ajouter une autre date
              </button>
            </div>
            {datesLots.map((ligne, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="date"
                  required
                  value={ligne.datePeremption}
                  onChange={(e) => majLigneDate(idx, 'datePeremption', e.target.value)}
                  className="input flex-1"
                  aria-label={`Date de péremption ${idx + 1}`}
                />
                <input
                  type="text"
                  value={ligne.lot}
                  onChange={(e) => majLigneDate(idx, 'lot', e.target.value)}
                  placeholder="N° de lot (optionnel)"
                  className="input flex-1"
                />
                {datesLots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => retirerLigneDate(idx)}
                    className="btn-icon h-10 w-10 shrink-0 text-danger"
                    aria-label="Retirer cette date"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Emplacement *</label>
              <select value={emplacementId} onChange={(e) => setEmplacementId(e.target.value)} className="input">
                {emplacements.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.code} - {e.libelle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Assistant responsable</label>
              <select value={assistantId} onChange={(e) => setAssistantId(e.target.value)} className="input">
                {employes
                  .filter((e) => e.actif)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.prenom} {e.nom}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="field-label">Observation</label>
            <input type="text" value={obsAjout} onChange={(e) => setObsAjout(e.target.value)} className="input" />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setModAjout(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer ({datesLots.length})
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Évacué (destruction, retour, autre sortie) */}
      <Modal
        ouvert={!!evacCible}
        onFermer={() => setEvacCible(null)}
        titre="Pointer « Évacué »"
        sousTitre={
          evacCible
            ? `${prodMap.get(evacCible.produitId)?.libelle ?? ''} • Lot ${evacCible.lot}`
            : undefined
        }
      >
        {evacCible && (
          <form onSubmit={soumettreEvacuation} className="space-y-3.5">
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={evacDate} onChange={(e) => setEvacDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Motif d&apos;évacuation *</label>
              <select value={evacMotif} onChange={(e) => setEvacMotif(e.target.value)} className="input">
                {MOTIFS_EVACUATION.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Observation</label>
              <input type="text" value={evacObs} onChange={(e) => setEvacObs(e.target.value)} className="input" />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setEvacCible(null)} className="btn-secondary">
                Annuler
              </button>
              <button type="submit" className="btn-danger">
                Confirmer l&apos;évacuation
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
