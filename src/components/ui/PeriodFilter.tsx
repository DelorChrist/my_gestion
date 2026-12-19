import { Calendar } from 'lucide-react';
import type { Periode } from '@/domain';
import { LIBELLES_FILTRE, type FiltrePeriode } from '@/lib/dates';

const OPTIONS: FiltrePeriode[] = ['jour', 'semaine', 'mois', 'trimestre', 'annee', 'personnalise'];

interface Props {
  filtre: FiltrePeriode;
  onFiltreChange: (f: FiltrePeriode) => void;
  perso: Periode;
  onPersoChange: (p: Periode) => void;
}

export function PeriodFilter({ filtre, onFiltreChange, perso, onPersoChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap items-center gap-1 rounded-ctl border border-line bg-surface p-1 shadow-soft">
        <Calendar className="mx-1.5 h-3.5 w-3.5 text-primary" />
        {OPTIONS.map((opt) => {
          const actif = filtre === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onFiltreChange(opt)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                actif ? 'bg-primary text-white shadow-soft' : 'text-ink-soft hover:bg-primary/10 hover:text-primary'
              }`}
            >
              {LIBELLES_FILTRE[opt]}
            </button>
          );
        })}
      </div>
      {filtre === 'personnalise' && (
        <div className="flex items-center gap-1.5 rounded-ctl border border-line bg-surface px-2.5 py-1 text-xs shadow-soft">
          <input
            type="date"
            value={perso.debut}
            max={perso.fin}
            onChange={(e) => onPersoChange({ ...perso, debut: e.target.value })}
            className="bg-transparent font-medium text-ink outline-none"
            aria-label="Date de début"
          />
          <span className="text-ink-faint">→</span>
          <input
            type="date"
            value={perso.fin}
            min={perso.debut}
            onChange={(e) => onPersoChange({ ...perso, fin: e.target.value })}
            className="bg-transparent font-medium text-ink outline-none"
            aria-label="Date de fin"
          />
        </div>
      )}
    </div>
  );
}
