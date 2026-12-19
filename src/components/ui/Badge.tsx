import type { ReactNode } from 'react';
import type { Ton } from '@/lib/statuts';

const TONS: Record<Ton, string> = {
  success: 'bg-success/12 text-success border border-success/25',
  warning: 'bg-warning/15 text-amber-700 dark:text-amber-300 border border-warning/30',
  danger: 'bg-danger/12 text-danger border border-danger/25',
  info: 'bg-info/12 text-sky-700 dark:text-sky-300 border border-info/25',
  primary: 'bg-primary/12 text-primary border border-primary/25',
  neutral: 'bg-ink/8 text-ink-soft border border-line',
};

export function Badge({ ton = 'neutral', children, className = '' }: { ton?: Ton; children: ReactNode; className?: string }) {
  return <span className={`badge ${TONS[ton]} ${className}`}>{children}</span>;
}

export function SourceBadge({ source }: { source: 'mediciel' | 'manuel' }) {
  return source === 'mediciel' ? (
    <Badge ton="info">Mediciel</Badge>
  ) : (
    <Badge ton="neutral">Saisie manuelle</Badge>
  );
}
