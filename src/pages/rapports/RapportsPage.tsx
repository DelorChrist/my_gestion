import { useMemo, useState } from 'react';
import { AlertOctagon, Check, FileWarning, Paperclip, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import type { MotifEcart, RapportEcart, StatutRapport } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { inventairesSansRapport } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate } from '@/lib/format';
import { MOTIFS_ECART, STATUT_RAPPORT } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function RapportsPage() {
  const { rapports, taches, emplacements, produits, utilisateurs, peut, executer } = useAppStore();
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [mod, setMod] = useState<'ecart' | 'ras' | null>(null);
  const [rapDecider, setRapDecider] = useState<RapportEcart | null>(null);
  const [commentaire, setCommentaire] = useState('');

  // Formulaire déclaration
  const [tacheId, setTacheId] = useState('');
  const [emplacementId, setEmplacementId] = useState(emplacements[0]?.id ?? '');
  const [rechercheProd, setRechercheProd] = useState('');
  const [produitId, setProduitId] = useState(produits[0]?.id ?? '');
  const [qteTheo, setQteTheo] = useState('20');
  const [qteConst, setQteConst] = useState('19');
  const [motif, setMotif] = useState<MotifEcart>('difference');
  const [observation, setObservation] = useState('');
  const [pieceJointe, setPieceJointe] = useState('');

  const empMap = useMemo(() => new Map(emplacements.map((e) => [e.id, e])), [emplacements]);
  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const sansRapport = useMemo(() => inventairesSansRapport(taches, rapports), [taches, rapports]);

  const produitsFiltres = useMemo(() => {
    const q = rechercheProd.trim().toLowerCase();
    return (q ? produits.filter((p) => p.libelle.toLowerCase().includes(q) || p.cip.includes(q)) : produits).slice(0, 35);
  }, [produits, rechercheProd]);

  const filtrees = useMemo(
    () => rapports.filter((r) => (statutFiltre === 'tous' ? true : r.statut === statutFiltre)),
    [rapports, statutFiltre],
  );

  const kpis = useMemo(
    () => ({
      attente: rapports.filter((r) => r.statut === 'en_attente').length,
      valides: rapports.filter((r) => r.statut === 'valide').length,
      ras: rapports.filter((r) => r.type === 'ras').length,
      oublis: sansRapport.length,
    }),
    [rapports, sansRapport],
  );

  const peutCreer = peut('rapports', 'creer');
  const peutValider = peut('rapports', 'valider');

  const ouvrir = (type: 'ecart' | 'ras') => {
    setMod(type);
    setObservation('');
    setPieceJointe('');
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mod) return;
    const ok = await executer(
      (uid) =>
        dataSource.creerRapport(
          {
            type: mod,
            tacheId: tacheId || undefined,
            emplacementId,
            produitId: mod === 'ecart' ? produitId : undefined,
            quantiteTheorique: mod === 'ecart' ? Number(qteTheo) : undefined,
            quantiteConstatee: mod === 'ecart' ? Number(qteConst) : undefined,
            motif: mod === 'ecart' ? motif : undefined,
            observation,
            pieceJointe: pieceJointe || undefined,
            date: aujourdhui(),
          },
          uid,
        ),
      mod === 'ras' ? 'Emplacement déclaré « R.A.S — Contrôlé ».' : 'Rapport d\'écart enregistré.',
    );
    if (ok) setMod(null);
  };

  const decider = async (statut: StatutRapport) => {
    if (!rapDecider) return;
    const ok = await executer(
      (uid) => dataSource.deciderRapport(rapDecider.id, statut, commentaire, uid),
      statut === 'valide' ? 'Rapport validé.' : 'Rapport renvoyé pour correction.',
    );
    if (ok) {
      setRapDecider(null);
      setCommentaire('');
    }
  };

  const colonnes: Colonne<RapportEcart>[] = [
    { cle: 'date', titre: 'Date', triValeur: (r) => r.date, rendu: (r) => formatDate(r.date) },
    {
      cle: 'type',
      titre: 'Nature',
      rendu: (r) =>
        r.type === 'ras' ? (
          <Badge ton="success">R.A.S — Contrôlé</Badge>
        ) : (
          <Badge ton="warning">{r.motif ? MOTIFS_ECART[r.motif] : 'Écart'}</Badge>
        ),
    },
    {
      cle: 'emp',
      titre: 'Emplacement & Constat',
      rendu: (r) => (
        <div>
          <div className="font-semibold text-ink">{empMap.get(r.emplacementId)?.libelle ?? r.emplacementId}</div>
          {r.produitId && (
            <div className="text-[11px] font-medium text-primary">
              {prodMap.get(r.produitId)?.libelle ?? r.produitId} (théo. {r.quantiteTheorique} / constaté {r.quantiteConstatee})
            </div>
          )}
          <div className="mt-0.5 text-xs text-ink-soft">{r.observation}</div>
          {r.pieceJointe && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-primary">
              <Paperclip className="h-3 w-3" /> {r.pieceJointe}
            </span>
          )}
        </div>
      ),
    },
    { cle: 'aut', titre: 'Déclarant', rendu: (r) => <span className="text-xs">{nomUser(r.auteurId)}</span> },
    {
      cle: 'statut',
      titre: 'Validation',
      rendu: (r) => {
        const s = STATUT_RAPPORT[r.statut];
        return <Badge ton={s.ton}>{s.libelle}</Badge>;
      },
    },
    {
      cle: 'act',
      titre: 'Décision',
      align: 'right',
      rendu: (r) =>
        peutValider && r.statut !== 'valide' ? (
          <button
            type="button"
            onClick={() => {
              setRapDecider(r);
              setCommentaire('');
            }}
            className="btn-secondary btn-sm"
          >
            Examiner
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Rapports d&apos;écarts & R.A.S</h1>
          <p className="text-xs text-ink-soft">
            Tout écart exige une observation explicite ; une déclaration « R.A.S » marque l&apos;emplacement comme contrôlé.
          </p>
        </div>
        {peutCreer && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => ouvrir('ras')} className="btn-secondary">
              <ShieldCheck className="h-4 w-4 text-success" /> Déclarer R.A.S
            </button>
            <button type="button" onClick={() => ouvrir('ecart')} className="btn-primary">
              <Plus className="h-4 w-4" /> Déclarer un écart
            </button>
          </div>
        )}
      </div>

      {sansRapport.length > 0 && (
        <div className="rounded-card border border-danger/40 bg-danger/10 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-danger">
            <AlertOctagon className="h-4 w-4" />
            {sansRapport.length} inventaire(s) clôturé(s) sans rapport d&apos;écart ni déclaration R.A.S :
          </div>
          <ul className="mt-1.5 list-disc pl-6 text-ink">
            {sansRapport.map(({ tache, emplacementsManquants }) => (
              <li key={tache.id}>
                <strong>{tache.libelle}</strong> ({formatDate(tache.date)}) — emplacement(s) manquant(s) :{' '}
                {emplacementsManquants.map((id) => empMap.get(id)?.code ?? id).join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard3D titre="En attente" valeur={String(kpis.attente)} icone={FileWarning} ton="warning" />
        <KpiCard3D titre="Validés" valeur={String(kpis.valides)} icone={Check} ton="success" />
        <KpiCard3D titre="Emplacements R.A.S" valeur={String(kpis.ras)} icone={ShieldCheck} ton="info" />
        <KpiCard3D titre="Clôturés sans rapport" valeur={String(kpis.oublis)} icone={AlertOctagon} ton={kpis.oublis > 0 ? 'danger' : 'success'} />
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={filtrees}
          colonnes={colonnes}
          cleLigne={(r) => r.id}
          recherche={(r, q) =>
            r.observation.toLowerCase().includes(q) ||
            (empMap.get(r.emplacementId)?.libelle ?? '').toLowerCase().includes(q)
          }
          placeholderRecherche="Rechercher par observation ou emplacement…"
          filtresSlot={
            <select value={statutFiltre} onChange={(e) => setStatutFiltre(e.target.value)} className="input w-auto">
              <option value="tous">Tous les statuts</option>
              <option value="en_attente">En attente</option>
              <option value="valide">Validés</option>
              <option value="a_corriger">À corriger</option>
            </select>
          }
        />
      </div>

      {/* Modal Déclaration Écart / R.A.S */}
      <Modal
        ouvert={!!mod}
        onFermer={() => setMod(null)}
        titre={mod === 'ras' ? 'Déclaration « R.A.S — Rien à signaler »' : 'Déclarer un écart de stock'}
        sousTitre={
          mod === 'ras'
            ? 'Marque explicitement cet emplacement comme contrôlé sans anomalie.'
            : 'Observation obligatoire (minimum 5 caractères) : tout écart sans observation est refusé.'
        }
        largeur="lg"
      >
        <form onSubmit={soumettre} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Emplacement contrôlé *</label>
              <select value={emplacementId} onChange={(e) => setEmplacementId(e.target.value)} className="input" required>
                {emplacements.map((e) => <option key={e.id} value={e.id}>{e.code} — {e.rayon}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">Tâche d&apos;inventaire associée</label>
              <select value={tacheId} onChange={(e) => setTacheId(e.target.value)} className="input">
                <option value="">Aucune / hors planning</option>
                {taches.map((t) => <option key={t.id} value={t.id}>{t.libelle} ({formatDate(t.date)})</option>)}
              </select>
            </div>
          </div>

          {mod === 'ecart' && (
            <>
              <div>
                <label className="field-label">Produit concerné *</label>
                <input
                  type="search"
                  value={rechercheProd}
                  onChange={(e) => setRechercheProd(e.target.value)}
                  placeholder="Filtrer le catalogue…"
                  className="input mb-2"
                />
                <select value={produitId} onChange={(e) => setProduitId(e.target.value)} className="input" required>
                  {produitsFiltres.map((p) => <option key={p.id} value={p.id}>{p.libelle}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="field-label">Nature de l&apos;écart *</label>
                  <select value={motif} onChange={(e) => setMotif(e.target.value as MotifEcart)} className="input">
                    {Object.entries(MOTIFS_ECART).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Quantité théorique</label>
                  <input type="number" value={qteTheo} onChange={(e) => setQteTheo(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="field-label">Quantité constatée</label>
                  <input type="number" value={qteConst} onChange={(e) => setQteConst(e.target.value)} className="input" />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="field-label">
              {mod === 'ecart' ? 'Observation obligatoire *' : 'Note de contrôle (optionnelle)'}
            </label>
            <textarea
              rows={3}
              required={mod === 'ecart'}
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              placeholder={
                mod === 'ecart'
                  ? 'Expliquez précisément l\'anomalie constatée (casse, perte, erreur de rangement…)…'
                  : 'Ex. Rayon vérifié intégralement, aucune anomalie.'
              }
              className="input"
            />
          </div>

          {mod === 'ecart' && (
            <div>
              <label className="field-label">Pièce jointe / photo (optionnel)</label>
              <input type="text" value={pieceJointe} onChange={(e) => setPieceJointe(e.target.value)} className="input" placeholder="photo_ecart.jpg" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(null)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer</button>
          </div>
        </form>
      </Modal>

      {/* Modal Décision responsable */}
      <Modal
        ouvert={!!rapDecider}
        onFermer={() => setRapDecider(null)}
        titre="Validation du rapport"
        sousTitre={rapDecider ? empMap.get(rapDecider.emplacementId)?.libelle : undefined}
      >
        {rapDecider && (
          <div className="space-y-4">
            <div className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
              <div className="font-bold text-ink">Observation initiale ({nomUser(rapDecider.auteurId)}) :</div>
              <p className="mt-1 text-ink-soft">{rapDecider.observation}</p>
            </div>
            <div>
              <label className="field-label">Commentaire / décision (obligatoire si « À corriger »)</label>
              <textarea rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} className="input" />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setRapDecider(null)} className="btn-secondary">Annuler</button>
              <button type="button" onClick={() => void decider('a_corriger')} className="btn-danger">
                <RotateCcw className="h-4 w-4" /> À corriger
              </button>
              <button type="button" onClick={() => void decider('valide')} className="btn-success">
                <Check className="h-4 w-4" /> Valider
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
