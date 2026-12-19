import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, CheckCircle2, Plus, Search, Trash, X } from 'lucide-react';
import type { Peremption } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { estAlerteActive, joursAvantPeremption, quantiteRestante, statutPeremption } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate } from '@/lib/format';
import { MOTIFS_EVACUATION, STATUT_PEREMPTION } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

interface LigneDateLot {
  datePeremption: string;
  lot: string;
}

export function PeremptionsPage() {
  const [searchParams] = useSearchParams();
  const { peremptions, produits, emplacements, employes, parametres, peut, executer } = useAppStore();

  // « tous » par défaut afin que l'utilisateur puisse immédiatement décocher un produit pointé Vendu par erreur
  const [statutFiltre, setStatutFiltre] = useState(searchParams.get('statut') || 'tous');
  const [rechercheMobile, setRechercheMobile] = useState('');
  const [empFiltre, setEmpFiltre] = useState('tous');
  const [asstFiltre, setAsstFiltre] = useState('tous');

  const [modAjout, setModAjout] = useState(false);
  const [rechercheProd, setRechercheProd] = useState('');
  const [produitId, setProduitId] = useState(produits[0]?.id ?? '');
  const [datesLots, setDatesLots] = useState<LigneDateLot[]>([{ datePeremption: aujourdhui(), lot: '' }]);
  const [emplacementId, setEmplacementId] = useState(emplacements[0]?.id ?? '');
  const [assistantId, setAssistantId] = useState(employes[3]?.id ?? '');
  const [obsAjout, setObsAjout] = useState('');

  const [evacCible, setEvacCible] = useState<Peremption | null>(null);
  const [evacDate, setEvacDate] = useState(aujourdhui());
  const [evacMotif, setEvacMotif] = useState(MOTIFS_EVACUATION[0]);
  const [evacObs, setEvacObs] = useState('');

  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const empMap = useMemo(() => new Map(emplacements.map((e) => [e.id, e])), [emplacements]);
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
    () =>
      peremptions
        .map((p) => {
          const aPointageVendu = p.pointages.some((pt) => pt.type === 'vendu');
          const aPointageEvacue = p.pointages.some((pt) => pt.type === 'evacue');
          const statut = statutPeremption(p, parametres);
          const estVendu = aPointageVendu && statut === 'traite';
          const estEvacue = aPointageEvacue && !estVendu && statut === 'traite';
          return {
            peremption: p,
            produit: prodMap.get(p.produitId),
            emplacement: empMap.get(p.emplacementId),
            restante: quantiteRestante(p),
            jours: joursAvantPeremption(p),
            statut,
            estVendu,
            estEvacue,
          };
        })
        .sort((a, b) => {
          // Alertes actives d'abord, puis tri par date de péremption la plus proche
          const oa = a.statut === 'traite' ? 1 : 0;
          const ob = b.statut === 'traite' ? 1 : 0;
          if (oa !== ob) return oa - ob;
          return a.peremption.datePeremption.localeCompare(b.peremption.datePeremption);
        }),
    [peremptions, prodMap, empMap, parametres],
  );

  const filtrees = useMemo(() => {
    const q = rechercheMobile.trim().toLowerCase();
    return enrichies
      .filter((x) => {
        if (statutFiltre === 'actives') return estAlerteActive(x.statut);
        if (statutFiltre === 'tous') return true;
        return x.statut === statutFiltre;
      })
      .filter((x) => (empFiltre === 'tous' ? true : x.peremption.emplacementId === empFiltre))
      .filter((x) => (asstFiltre === 'tous' ? true : x.peremption.assistantId === asstFiltre))
      .filter(
        (x) =>
          !q ||
          (x.produit?.libelle ?? '').toLowerCase().includes(q) ||
          x.peremption.lot.toLowerCase().includes(q) ||
          (x.produit?.cip ?? '').includes(q),
      );
  }, [enrichies, statutFiltre, empFiltre, asstFiltre, rechercheMobile]);

  const kpis = useMemo(
    () => ({
      surveiller: enrichies.filter((x) => x.statut === 'a_surveiller').length,
      urgent: enrichies.filter((x) => x.statut === 'urgent').length,
      expire: enrichies.filter((x) => x.statut === 'expire').length,
      traite: enrichies.filter((x) => x.statut === 'traite').length,
    }),
    [enrichies],
  );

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

  const colonnes: Colonne<(typeof enrichies)[number]>[] = [
    {
      cle: 'vendu',
      titre: 'Vendu',
      align: 'center',
      rendu: ({ peremption, statut, estVendu }) => {
        const bloqueExpire = statut === 'expire' && !peutValiderExpire && !estVendu;
        return (
          <button
            type="button"
            disabled={!peutPointer || bloqueExpire}
            onClick={() => void basculerVendu(peremption, estVendu)}
            title={
              estVendu
                ? 'Décocher pour annuler « Vendu »'
                : bloqueExpire
                  ? 'Lot expiré : validation responsable requise'
                  : 'Cocher « Vendu »'
            }
            aria-label={estVendu ? 'Décocher vendu' : 'Cocher vendu'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 transition ${
              estVendu
                ? 'border-success bg-success text-white shadow-soft hover:bg-success/90'
                : 'border-slate-300 bg-surface text-transparent hover:border-success hover:text-success/40'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Check className="h-4 w-4 stroke-[3]" />
          </button>
        );
      },
    },
    {
      cle: 'prod',
      titre: 'Produit / Lot',
      rendu: ({ peremption, produit, estVendu }) => (
        <div className={estVendu ? 'opacity-65' : undefined}>
          <div className={`font-semibold text-ink ${estVendu ? 'line-through' : ''}`}>
            {produit?.libelle ?? peremption.produitId}
          </div>
          <div className="text-[11px] text-ink-soft">
            Lot <strong className="font-mono text-ink">{peremption.lot}</strong> • CIP {produit?.cip ?? '—'}
          </div>
        </div>
      ),
    },
    {
      cle: 'date',
      titre: 'Péremption',
      triValeur: (x) => x.peremption.datePeremption,
      rendu: ({ peremption, jours }) => (
        <div>
          <div className="font-semibold">{formatDate(peremption.datePeremption)}</div>
          <div className={`text-[11px] ${jours < 0 ? 'text-danger font-bold' : 'text-ink-soft'}`}>
            {jours < 0 ? `Expiré depuis ${Math.abs(jours)} j` : `Dans ${jours} j`}
          </div>
        </div>
      ),
    },
    {
      cle: 'emp',
      titre: 'Emplacement & Assistant',
      rendu: ({ emplacement, peremption }) => (
        <div className="text-xs">
          <div className="font-medium text-ink">{emplacement?.rayon ?? '—'}</div>
          <div className="text-ink-soft">{nomEmploye(peremption.assistantId)}</div>
        </div>
      ),
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: ({ statut, estVendu, estEvacue }) => {
        if (estVendu) return <Badge ton="success">Vendu ✓</Badge>;
        if (estEvacue) return <Badge ton="neutral">Évacué</Badge>;
        const s = STATUT_PEREMPTION[statut];
        return <Badge ton={s.ton}>{s.libelle}</Badge>;
      },
    },
    {
      cle: 'act',
      titre: 'Autre sortie',
      align: 'right',
      rendu: ({ peremption, statut }) => {
        if (statut === 'traite' || !peutPointer) return <span className="text-xs text-ink-faint">—</span>;
        return (
          <button
            type="button"
            onClick={() => ouvrirEvacuation(peremption)}
            className="btn-secondary btn-sm"
            title="Pointer Évacué (destruction, retour…)"
          >
            <Trash className="h-3.5 w-3.5 text-danger" /> Évacué
          </button>
        );
      },
    },
  ];

  const filtresChips = [
    { id: 'tous', label: 'Tous', count: enrichies.length },
    { id: 'actives', label: 'Alertes', count: kpis.surveiller + kpis.urgent + kpis.expire },
    { id: 'expire', label: 'Expirés', count: kpis.expire },
    { id: 'urgent', label: 'Urgents', count: kpis.urgent },
    { id: 'a_surveiller', label: 'À surveiller', count: kpis.surveiller },
    { id: 'traite', label: 'Vendus / Évacués', count: kpis.traite },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Gestion des péremptions</h1>
          <p className="text-xs text-ink-soft">
            Cochez simplement <strong>Vendu</strong> (décochable en cas d&apos;erreur). Un produit ayant plusieurs dates apparaît sur plusieurs lignes.
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setModAjout(true)} className="btn-primary w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Ajouter un produit / date
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard3D
          titre="À surveiller"
          valeur={String(kpis.surveiller)}
          icone={AlertTriangle}
          ton="warning"
          onClick={() => setStatutFiltre('a_surveiller')}
        />
        <KpiCard3D
          titre="Urgents"
          valeur={String(kpis.urgent)}
          icone={AlertTriangle}
          ton="danger"
          onClick={() => setStatutFiltre('urgent')}
        />
        <KpiCard3D
          titre="Expirés"
          valeur={String(kpis.expire)}
          icone={AlertTriangle}
          ton="danger"
          onClick={() => setStatutFiltre('expire')}
        />
        <KpiCard3D
          titre="Vendus / Évacués"
          valeur={String(kpis.traite)}
          icone={CheckCircle2}
          ton="success"
          onClick={() => setStatutFiltre('traite')}
        />
      </div>

      {/* Barre de filtres rapides (très pratique sur téléphone) */}
      <div className="card card-pad space-y-3">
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="relative md:hidden">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              type="search"
              value={rechercheMobile}
              onChange={(e) => setRechercheMobile(e.target.value)}
              placeholder="Rechercher produit, CIP, lot…"
              className="input pl-9"
            />
          </div>
          <select value={empFiltre} onChange={(e) => setEmpFiltre(e.target.value)} className="input">
            <option value="tous">Tous les emplacements</option>
            {emplacements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.libelle}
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

        {/* VUE MOBILE : grandes cartes tactiles faciles à cocher ✅ */}
        <div className="space-y-2.5 md:hidden">
          {filtrees.length === 0 ? (
            <EmptyState
              titre="Aucun produit"
              description="Aucun lot ne correspond à vos filtres."
            />
          ) : (
            filtrees.map(({ peremption, produit, emplacement, jours, statut, estVendu, estEvacue }) => {
              const bloqueExpire = statut === 'expire' && !peutValiderExpire && !estVendu;
              const s = STATUT_PEREMPTION[statut];
              return (
                <div
                  key={peremption.id}
                  className={`rounded-card border p-3.5 transition ${
                    estVendu
                      ? 'border-success/40 bg-success/5'
                      : statut === 'expire' || statut === 'urgent'
                        ? 'border-danger/35 bg-surface'
                        : 'border-line bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className={`font-display text-sm font-bold leading-snug text-ink ${estVendu ? 'line-through opacity-75' : ''}`}>
                        {produit?.libelle ?? peremption.produitId}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                        <strong className="font-semibold text-ink">{formatDate(peremption.datePeremption)}</strong>
                        <span className={jours < 0 ? 'font-bold text-danger' : ''}>
                          ({jours < 0 ? `expiré ${Math.abs(jours)} j` : `J−${jours}`})
                        </span>
                        <span>• Lot {peremption.lot}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-ink-faint">
                        {emplacement?.rayon ?? '—'} • {nomEmploye(peremption.assistantId)}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {estVendu ? (
                        <Badge ton="success">Vendu ✓</Badge>
                      ) : estEvacue ? (
                        <Badge ton="neutral">Évacué</Badge>
                      ) : (
                        <Badge ton={s.ton}>{s.libelle}</Badge>
                      )}
                    </div>
                  </div>

                  {/* Zone d'action tactile large pour le pouce */}
                  {peutPointer && (
                    <div className="mt-3 flex items-center gap-2 border-t border-line/70 pt-3">
                      <button
                        type="button"
                        disabled={bloqueExpire}
                        onClick={() => void basculerVendu(peremption, estVendu)}
                        className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-ctl border-2 text-sm font-bold transition active:scale-[0.98] ${
                          estVendu
                            ? 'border-success bg-success text-white'
                            : 'border-success/40 bg-success/5 text-success hover:bg-success/10'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-md border-2 ${
                            estVendu ? 'border-white bg-white/20' : 'border-success'
                          }`}
                        >
                          {estVendu && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        {estVendu ? 'Vendu — toucher pour décocher' : 'Pointer Vendu'}
                      </button>

                      {statut !== 'traite' && (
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
                </div>
              );
            })
          )}
        </div>

        {/* VUE ORDINATEUR : tableau propre avec case à cocher Vendu */}
        <div className="hidden md:block">
          <DataTable
            donnees={filtrees}
            colonnes={colonnes}
            cleLigne={(x) => x.peremption.id}
            recherche={(x, q) =>
              (x.produit?.libelle ?? '').toLowerCase().includes(q) ||
              x.peremption.lot.toLowerCase().includes(q) ||
              (x.produit?.cip ?? '').includes(q)
            }
            placeholderRecherche="Rechercher produit, CIP ou lot…"
          />
        </div>
      </div>

      {/* Modal Ajout d'un produit avec une ou plusieurs dates de péremption */}
      <Modal
        ouvert={modAjout}
        onFermer={() => setModAjout(false)}
        titre="Ajouter un produit / date de péremption"
        sousTitre="Si un produit a plusieurs dates de péremption, ajoutez-les ici : chacune apparaîtra sur sa propre ligne."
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
                  {p.libelle} — CIP {p.cip}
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
                    {e.libelle}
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
