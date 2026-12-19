import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

const STYLES = {
  success: { cls: 'border-success/40 bg-surface text-ink', ico: CheckCircle2, color: 'text-success' },
  error: { cls: 'border-danger/40 bg-surface text-ink', ico: XCircle, color: 'text-danger' },
  warning: { cls: 'border-warning/40 bg-surface text-ink', ico: AlertTriangle, color: 'text-warning' },
  info: { cls: 'border-primary/40 bg-surface text-ink', ico: Info, color: 'text-primary' },
};

export function ToastContainer() {
  const { toasts, retirerToast } = useAppStore();
  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const s = STYLES[t.type];
          const Icon = s.ico;
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`flex items-start gap-2.5 rounded-ctl border px-3.5 py-3 shadow-lift ${s.cls}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.color}`} />
              <p className="flex-1 text-xs font-medium leading-relaxed">{t.message}</p>
              <button
                type="button"
                onClick={() => retirerToast(t.id)}
                className="text-ink-faint hover:text-ink"
                aria-label="Fermer la notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
