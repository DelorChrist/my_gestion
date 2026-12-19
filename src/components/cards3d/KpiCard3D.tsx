import type { LucideIcon } from 'lucide-react';
import { Card3D } from './Card3D';
import type { Ton } from '@/lib/statuts';

interface Props {
  titre: string;
  valeur: string;
  sousTitre?: string;
  icone: LucideIcon;
  ton?: Ton;
  variationPct?: number | null;
  onClick?: () => void;
}

const TONS_VAL: Record<Ton, string> = {
  primary: 'text-ink',
  success: 'text-success',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-danger',
  info: 'text-sky-600 dark:text-sky-400',
  neutral: 'text-ink',
};

export function KpiCard3D({ titre, valeur, sousTitre, icone: Icon, ton = 'primary', variationPct, onClick }: Props) {
  return (
    <Card3D onClick={onClick} tiltMax={4} className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-ink-soft">{titre}</span>
        <div className="icon-3d h-9 w-9 shrink-0 rounded-xl">
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className={`num mt-3 font-display text-xl font-extrabold tracking-tight sm:text-2xl ${TONS_VAL[ton]}`}>
        {valeur}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-soft">
        {variationPct !== undefined && variationPct !== null && (
          <span className={`font-bold ${variationPct >= 0 ? 'text-success' : 'text-danger'}`}>
            {variationPct >= 0 ? '▲' : '▼'} {Math.abs(variationPct).toFixed(1).replace('.', ',')}&nbsp;%
          </span>
        )}
        {sousTitre && <span>{sousTitre}</span>}
      </div>
    </Card3D>
  );
}
