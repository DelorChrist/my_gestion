import { Calendar, LogOut, Moon, Sun, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateLongue } from '@/lib/format';
import { libelleRole } from '@/lib/permissions';
import { useAppStore } from '@/store/useAppStore';

export function Header() {
  const { utilisateur, theme, basculerTheme, deconnecter } = useAppStore();
  const dateJour = formatDateLongue(new Date()).toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-surface shadow-header">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Gauche : logo + titre */}
        <Link to="/" className="flex items-center gap-3 min-w-0 group">
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt="Logo MY GESTION"
            className="h-10 w-auto shrink-0 object-contain transition-transform group-hover:scale-105"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-extrabold tracking-tight text-ink sm:text-lg leading-tight truncate">
              MY GESTION
            </div>
            <div className="hidden text-[11px] font-medium uppercase tracking-wider text-ink-soft sm:block truncate">
              Trésorerie, stocks et contrôle
            </div>
          </div>
        </Link>

        {/* Centre : date du jour en pilule */}
        <div className="hidden md:flex items-center gap-2 rounded-full border border-line bg-surface-muted px-4 py-1.5 text-xs font-bold tracking-wide text-ink shadow-soft">
          <Calendar className="h-3.5 w-3.5 text-primary" />
          <span>{dateJour}</span>
        </div>

        {/* Droite : utilisateur + rôle, thème, déconnexion */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {utilisateur && (
            <div
              className="flex items-center gap-2 rounded-full border border-line bg-surface-muted px-2.5 py-1.5 text-xs shadow-soft"
              title={`${utilisateur.nom} — ${libelleRole(utilisateur.role)}`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-primary">
                <User className="h-3.5 w-3.5" />
              </span>
              <div className="hidden sm:block leading-tight">
                <span className="block font-bold text-ink max-w-[140px] truncate">{utilisateur.nom}</span>
                <span className="block text-[10px] font-semibold text-primary">{libelleRole(utilisateur.role)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={basculerTheme}
            className="btn-icon rounded-full"
            title={theme === 'light' ? 'Activer le mode sombre' : 'Activer le mode clair'}
            aria-label="Changer le thème"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={deconnecter}
            className="btn-danger btn-sm rounded-full px-3.5 py-2 font-semibold"
            title="Déconnexion"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </div>
    </header>
  );
}
