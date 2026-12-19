import { useMemo } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { ImportSync } from '@/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { aujourdhui, ajouterJours } from '@/lib/dates';
import { formatDate, formatDateHeure } from '@/lib/format';
import { STATUT_IMPORT } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function SynchronisationPage() {
  const { imports, recettes, peut, executer } = useAppStore();
  const peutRelancer = peut('parametres', 'modifier');

  // Détection des recettes journalières manquantes sur les 14 derniers jours
  const joursManquants = useMemo(() => {
    const ref = aujourdhui();
    const datesRec = new Set(recettes.map((r) => r.date));
    const manquants: string[] = [];
    for (let i = 1; i <= 14; i++) {
      const d = ajouterJours(ref, -i);
      if (!datesRec.has(d)) manquants.push(d);
    }
    return manquants;
  }, [recettes]);

  const colonnes: Colonne<ImportSync>[] = [
    { cle: 'date', titre: 'Exécution', triValeur: (i) => i.dateExecution, rendu: (i) => <span className="text-xs">{formatDateHeure(i.dateExecution)}</span> },
    {
      cle: 'table',
      titre: 'Table Mediciel & Libellé',
      rendu: (i) => (
        <div>
          <span className="font-mono text-xs font-bold text-primary">{i.table}</span>
          <div className="font-semibold text-ink">{i.libelle}</div>
          {i.message && <div className="mt-0.5 text-[11px] text-ink-soft">{i.message}</div>}
        </div>
      ),
    },
    {
      cle: 'vol',
      titre: 'Volume / Doublons',
      align: 'right',
      rendu: (i) => (
        <div className="text-xs">
          <strong>{i.volume}</strong> ligne(s)
          {i.doublonsIgnores > 0 && <div className="text-[10px] text-ink-faint">{i.doublonsIgnores} doublon(s) ignoré(s)</div>}
        </div>
      ),
    },
    { cle: 'tent', titre: 'Tentatives', align: 'center', rendu: (i) => i.tentatives },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (i) => {
        const s = STATUT_IMPORT[i.statut];
        return <Badge ton={s.ton}>{s.libelle}</Badge>;
      },
    },
    {
      cle: 'act',
      titre: 'Action',
      align: 'right',
      rendu: (i) =>
        peutRelancer && (i.statut === 'erreur' || i.statut === 'a_verifier') ? (
          <button
            type="button"
            onClick={() => void executer((uid) => dataSource.relancerImport(i.id, uid), `Import ${i.table} relancé avec succès.`)}
            className="btn-primary btn-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Relancer
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Synchronisation Mediciel</h1>
        <p className="text-xs text-ink-soft">
          Journal des imports simulés, contrôle d&apos;unicité (date + sourceRef) et relance contrôlée.
        </p>
      </div>

      {joursManquants.length > 0 && (
        <div className="rounded-card border border-warning/40 bg-warning/10 p-3.5 text-xs flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div>
            <strong>Alerte recette manquante :</strong> aucune recette importée pour le(s){' '}
            {joursManquants.map(formatDate).join(', ')}. Relancez l&apos;import correspondant ci-dessous.
          </div>
        </div>
      )}

      <div className="card card-pad">
        <DataTable donnees={imports} colonnes={colonnes} cleLigne={(i) => i.id} />
      </div>
    </div>
  );
}
