import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  titre = 'Aucune donnée',
  description = 'Aucun élément ne correspond aux critères sélectionnés.',
  action,
}: {
  titre?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line bg-surface-muted/60 px-6 py-10 text-center">
      <div className="icon-3d mb-3 h-12 w-12 rounded-2xl">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="font-display text-sm font-bold text-ink">{titre}</p>
      <p className="mt-1 max-w-md text-xs text-ink-soft">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
