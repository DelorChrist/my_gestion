import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Lock, Play, Plus } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TacheInventaire } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { detecterConflits, statutTache, tauxAvancement } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatDateHeure, formatJourCourt, formatPourcent } from '@/lib/format';
import { STATUT_TACHE } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function InventairesPage() {
  const reduit = useReducedMotion() ?? false;
  const { taches, emplacements, employes, utilisateurs, peut, executer } = useAppStore();
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [mod, setMod] = useState(false);

  const [libelle, setLibelle] = useState('');
  const [date, setDate] = useState(aujourdhui());
  const [hd, setHd] = useState('08:30');
  const [hf, setHf] = useState('10:30');
  const [empIds, setEmpIds] = useState<string[]>(emplacements[0] ? [emplacements[0].id] : []);
  const [opIds, setOpIds] = useState<string[]>(employes[3] ? [employes[3].id] : []);
  const [recurrence, setRecurrence] = useState<TacheInventaire['recurrence']>('ponctuel');
  const [occurrences, setOccurrences] = useState('1');

  const empMap = useMemo(() => new Map(emplacements.map((e) => [e.id, e])), [emplacements]);
  const opMap = useMemo(() => new Map(employes.map((e) => [e.id, e])), [employes]);
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const conflits = useMemo(() => detecterConflits(taches), [taches]);
  const taux = useMemo(() => tauxAvancement(taches), [taches]);

  const enrichies = useMemo(
    () =>
      taches
        .map((t) => ({ tache: t, statut: statutTache(t) }))
        .filter((x) => (statutFiltre === 'tous' ? true : x.statut === statutFiltre)),
    [taches, statutFiltre],
  );

  const kpis = useMemo(() => {
    const all = taches.map((t) => statutTache(t));
    return {
      total: taches.length,
      fait: all.filter((s) => s === 'fait').length,
      enCours: all.filter((s) => s === 'en_cours').length,
      retard: all.filter((s) => s === 'en_retard').length,
      nonAttribuees: taches.filter((t) => t.employeIds.length === 0).length,
    };
  }, [taches]);

  // Données graphique évolution par date
  const serieDates = useMemo(() => {
    const m = new Map<string, { jour: string; faites: number; planifiees: number }>();
    for (const t of [...taches].sort((a, b) => a.date.localeCompare(b.date))) {
      const e = m.get(t.date) ?? { jour: formatJourCourt(t.date), faites: 0, planifiees: 0 };
      e.planifiees += 1;
      if (t.cloture) e.faites += 1;
      m.set(t.date, e);
    }
    return [...m.values()];
  }, [taches]);

  const peutCreer = peut('inventaires', 'creer');
  const peutExec = peut('inventaires', 'modifier');
  const peutCloturer = peut('inventaires', 'cloturer');

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerTaches(
          {
            libelle,
            date,
            heureDebut: hd,
            heureFin: hf,
            emplacementIds: empIds,
            employeIds: opIds,
            recurrence,
            occurrences: Number(occurrences),
          },
          uid,
        ),
      'Tâche(s) d\'inventaire planifiée(s).',
    );
    if (ok) {
      setMod(false);
      setLibelle('');
    }
  };

  const toggleArr = (arr: string[], id: string, set: (v: string[]) => void) =>
    set(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

  const colonnes: Colonne<(typeof enrichies)[number]>[] = [
    {
      cle: 'date',
      titre: 'Date & plage',
      triValeur: (x) => x.tache.date + x.tache.heureDebut,
      rendu: ({ tache }) => (
        <div>
          <strong>{formatDate(tache.date)}</strong>
          <div className="text-[11px] text-ink-soft">
            {tache.heureDebut} – {tache.heureFin}
          </div>
        </div>
      ),
    },
    {
      cle: 'lib',
      titre: 'Inventaire & Emplacements',
      rendu: ({ tache }) => (
        <div>
          <div className="font-semibold text-ink">{tache.libelle}</div>
          <div className="mt-0.5 flex flex-wrap gap-1">
            {tache.emplacementIds.map((id) => (
              <span key={id} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                {empMap.get(id)?.code ?? id}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      cle: 'emps',
      titre: 'Employé(s) affecté(s)',
      rendu: ({ tache }) =>
        tache.employeIds.length === 0 ? (
          <Badge ton="warning">Non attribuée</Badge>
        ) : (
          <div className="text-xs">
            {tache.employeIds.map((id) => {
              const e = opMap.get(id);
              return e ? `${e.prenom} ${e.nom}` : id;
            }).join(', ')}
          </div>
        ),
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: ({ statut, tache }) => {
        const s = STATUT_TACHE[statut];
        return (
          <div>
            <Badge ton={s.ton}>{s.libelle}</Badge>
            {tache.cloture && (
              <div className="mt-0.5 text-[10px] text-ink-faint">
                Clôturé le {formatDateHeure(tache.cloture.date)} par {nomUser(tache.cloture.auteurId)}
              </div>
            )}
          </div>
        );
      },
    },
    {
      cle: 'act',
      titre: 'Actions',
      align: 'right',
      rendu: ({ tache, statut }) => (
        <div className="flex justify-end gap-1.5">
          {!tache.cloture && statut !== 'en_cours' && peutExec && (
            <button
              type="button"
              onClick={() => void executer((uid) => dataSource.demarrerTache(tache.id, uid), 'Inventaire démarré.')}
              className="btn-secondary btn-sm"
            >
              <Play className="h-3.5 w-3.5 text-primary" /> Démarrer
            </button>
          )}
          {!tache.cloture && !tache.executionTerminee && peutExec && (
            <button
              type="button"
              onClick={() => void executer((uid) => dataSource.terminerExecution(tache.id, uid), 'Exécution terminée (en attente de clôture).')}
              className="btn-secondary btn-sm"
            >
              Terminer
            </button>
          )}
          {!tache.cloture && peutCloturer && (
            <button
              type="button"
              onClick={() => void executer((uid) => dataSource.cloturerTache(tache.id, uid), 'Inventaire clôturé (« Fait »).')}
              className="btn-success btn-sm"
            >
              <Lock className="h-3.5 w-3.5" /> Clôturer « Fait »
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Planning & inventaires journaliers</h1>
          <p className="text-xs text-ink-soft">
            Taux d&apos;avancement = tâches clôturées (« Fait ») ÷ tâches planifiées × 100.
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setMod(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Planifier un inventaire
          </button>
        )}
      </div>

      {(conflits.length > 0 || kpis.nonAttribuees > 0) && (
        <div className="rounded-card border border-warning/40 bg-warning/10 p-3.5 text-xs flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0" />
          <div>
            {conflits.length > 0 && (
              <span>
                <strong>{conflits.length} affectation(s) contradictoire(s)</strong> détectée(s) sur des créneaux qui se chevauchent.{' '}
              </span>
            )}
            {kpis.nonAttribuees > 0 && <span>{kpis.nonAttribuees} tâche(s) non attribuée(s).</span>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard3D titre="Taux d'avancement" valeur={formatPourcent(taux)} sousTitre={`${kpis.fait} / ${kpis.total} clôturées`} icone={ClipboardCheck} />
        <KpiCard3D titre="Clôturées (« Fait »)" valeur={String(kpis.fait)} icone={CheckCircle2} ton="success" />
        <KpiCard3D titre="En cours" valeur={String(kpis.enCours)} icone={Play} ton="info" />
        <KpiCard3D titre="En retard" valeur={String(kpis.retard)} icone={AlertTriangle} ton={kpis.retard > 0 ? 'danger' : 'success'} />
      </div>

      <div className="card card-pad">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-ink">Évolution des tâches planifiées vs clôturées</h2>
          <span className="num text-xs font-bold text-primary">{formatPourcent(taux)} global</span>
        </div>
        <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted border border-line">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={reduit ? false : { width: 0 }}
            animate={{ width: `${Math.min(100, taux)}%` }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
          />
        </div>
        <div className="chart-bar-anim h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serieDates}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,111,224,0.12)" />
              <XAxis dataKey="jour" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
              <Tooltip />
              <Bar
                dataKey="planifiees"
                name="Planifiées"
                fill="#93C5FD"
                radius={[5, 5, 0, 0]}
                isAnimationActive={!reduit}
                animationDuration={850}
                animationEasing="ease-out"
              />
              <Bar
                dataKey="faites"
                name="Clôturées"
                fill="#1E6FE0"
                radius={[5, 5, 0, 0]}
                isAnimationActive={!reduit}
                animationBegin={150}
                animationDuration={850}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={enrichies}
          colonnes={colonnes}
          cleLigne={(x) => x.tache.id}
          recherche={(x, q) => x.tache.libelle.toLowerCase().includes(q)}
          placeholderRecherche="Rechercher un inventaire…"
          filtresSlot={
            <select value={statutFiltre} onChange={(e) => setStatutFiltre(e.target.value)} className="input w-auto">
              <option value="tous">Tous les statuts</option>
              <option value="a_faire">À faire</option>
              <option value="en_cours">En cours</option>
              <option value="fait">Fait</option>
              <option value="en_retard">En retard</option>
            </select>
          }
        />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre="Planifier un inventaire" largeur="lg">
        <form onSubmit={soumettre} className="space-y-3.5">
          <div>
            <label className="field-label">Intitulé de la tâche *</label>
            <input type="text" required value={libelle} onChange={(e) => setLibelle(e.target.value)} className="input" placeholder="Ex. Contrôle Rayon A - Antalgiques" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Début *</label>
              <input type="time" required value={hd} onChange={(e) => setHd(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Fin *</label>
              <input type="time" required value={hf} onChange={(e) => setHf(e.target.value)} className="input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Récurrence</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as TacheInventaire['recurrence'])} className="input">
                <option value="ponctuel">Ponctuel</option>
                <option value="quotidien">Quotidien</option>
                <option value="hebdomadaire">Hebdomadaire</option>
                <option value="exceptionnel">Exceptionnel</option>
              </select>
            </div>
            {(recurrence === 'quotidien' || recurrence === 'hebdomadaire') && (
              <div>
                <label className="field-label">Nombre d&apos;occurrences (1–14)</label>
                <input type="number" min={1} max={14} value={occurrences} onChange={(e) => setOccurrences(e.target.value)} className="input" />
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Emplacements à contrôler *</label>
              <div className="max-h-40 overflow-y-auto scroll-thin rounded-ctl border border-line p-2 space-y-1 text-xs">
                {emplacements.map((e) => (
                  <label key={e.id} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={empIds.includes(e.id)} onChange={() => toggleArr(empIds, e.id, setEmpIds)} />
                    <span>{e.code} - {e.rayon}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="field-label">Employés affectés</label>
              <div className="max-h-40 overflow-y-auto scroll-thin rounded-ctl border border-line p-2 space-y-1 text-xs">
                {employes.filter((e) => e.actif).map((e) => (
                  <label key={e.id} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={opIds.includes(e.id)} onChange={() => toggleArr(opIds, e.id, setOpIds)} />
                    <span>{e.prenom} {e.nom}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Planifier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
