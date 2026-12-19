import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Moon, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { ROLES } from '@/lib/permissions';
import { useAppStore } from '@/store/useAppStore';

export function LoginPage() {
  const { utilisateurs, connecter, theme, basculerTheme } = useAppStore();
  const actifs = utilisateurs.filter((u) => u.actif);
  const [selection, setSelection] = useState<string>(actifs[0]?.id ?? 'usr-admin');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selection) connecter(selection);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        onClick={basculerTheme}
        className="btn-icon fixed right-4 top-4 rounded-full"
        aria-label="Changer le thème"
      >
        {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="card w-full max-w-2xl p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo MY GESTION" className="h-14 w-auto object-contain" />
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink">
            MY GESTION
          </h1>
          <p className="mt-1 text-xs font-medium uppercase tracking-wider text-ink-soft">
            Trésorerie, stocks et contrôle opérationnel
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                Choisir un rôle de démonstration
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" /> Connexion simulée
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {actifs.map((u) => {
                const role = ROLES.find((r) => r.id === u.role);
                const estSel = selection === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelection(u.id)}
                    className={`flex flex-col items-start rounded-ctl border p-3.5 text-left transition ${
                      estSel
                        ? 'border-primary bg-primary/8 shadow-soft ring-2 ring-primary/25'
                        : 'border-line bg-surface hover:border-primary-light'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-ink">{role?.libelle ?? u.role}</span>
                      {estSel && <UserCheck className="h-4 w-4 text-primary" />}
                    </div>
                    <span className="mt-0.5 text-xs font-semibold text-primary">{u.nom}</span>
                    <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-soft">
                      {role?.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3 text-sm">
            Accéder à l&apos;espace de gestion <ArrowRight className="h-4 w-4" />
          </button>

          <p className="text-center text-[11px] text-ink-faint">
            Environnement de démonstration sans backend — les données saisies sont conservées localement dans votre navigateur.
          </p>
        </form>
      </motion.div>
    </div>
  );
}
