import { ArrowRight, Lock, type LucideIcon } from 'lucide-react';
import { Card3D } from './Card3D';

interface Props {
  titre: string;
  description: string;
  icone: LucideIcon;
  badge?: string;
  autorise: boolean;
  onClick: () => void;
}

/**
 * Grande carte de module :
 * fond blanc au repos ; au survol, un voile bleu très léger couvre toute la carte.
 */
export function ModuleCard3D({ titre, description, icone: Icon, badge, autorise, onClick }: Props) {
  return (
    <Card3D
      onClick={autorise ? onClick : undefined}
      className={`group flex min-h-[178px] flex-col justify-between p-5 sm:p-6 ${
        autorise ? '' : 'opacity-65'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className="icon-3d h-14 w-14 rounded-2xl transition-transform duration-200 group-hover:scale-105"
          style={{ transform: 'translateZ(20px)' }}
        >
          <Icon className="h-7 w-7" />
        </div>

        <div className="flex items-center gap-2">
          {badge && (
            <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
              {badge}
            </span>
          )}
          {autorise ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="btn-primary btn-sm rounded-full px-3.5 py-1.5 text-[11px] font-bold tracking-wide"
            >
              ACCÉDER <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-muted px-3 py-1 text-[11px] font-semibold text-ink-faint">
              <Lock className="h-3 w-3" /> Restreint
            </span>
          )}
        </div>
      </div>

      <div className="mt-6" style={{ transform: 'translateZ(12px)' }}>
        <h2 className="font-display text-base font-extrabold uppercase tracking-tight text-ink sm:text-[17px]">
          {titre}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{description}</p>
      </div>
    </Card3D>
  );
}
