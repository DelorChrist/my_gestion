import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface Props {
  ouvert: boolean;
  onFermer: () => void;
  titre: string;
  sousTitre?: string;
  largeur?: 'md' | 'lg' | 'xl';
  children: ReactNode;
}

const TAILLES = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

export function Modal({ ouvert, onFermer, titre, sousTitre, largeur = 'md', children }: Props) {
  useEffect(() => {
    if (!ouvert) return;
    document.body.classList.add('modal-open');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [ouvert, onFermer]);

  return createPortal(
    <AnimatePresence>
      {ouvert && (
        <motion.div
          className="print-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onFermer()}
          role="dialog"
          aria-modal="true"
          aria-label={titre}
        >
          <motion.div
            className={`print-modal-panel card w-full ${TAILLES[largeur]} max-h-[90vh] overflow-y-auto scroll-thin p-5 sm:p-6`}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="no-print mb-4 flex items-start justify-between gap-4 border-b border-line pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">{titre}</h2>
                {sousTitre && <p className="mt-0.5 text-xs text-ink-soft">{sousTitre}</p>}
              </div>
              <button type="button" onClick={onFermer} className="btn-icon h-8 w-8" aria-label="Fermer">
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
