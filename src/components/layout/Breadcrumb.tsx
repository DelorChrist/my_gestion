import { ArrowLeft, ChevronRight, Home } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { trouverModuleParChemin } from '@/lib/navigation';

export function Breadcrumb() {
  const { pathname } = useLocation();
  const mod = trouverModuleParChemin(pathname);
  if (!mod) return null;
  const sp = mod.sousPages.find((x) => x.chemin === pathname);

  return (
    <div className="no-print mb-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" aria-label="Fil d'Ariane">
          <Link to="/" className="inline-flex items-center gap-1 font-semibold hover:text-primary">
            <Home className="h-3.5 w-3.5" /> Accueil
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-ink-faint" />
          <Link
            to={mod.chemin}
            className={`font-semibold hover:text-primary ${!sp || sp.chemin === mod.chemin ? 'text-primary' : ''}`}
          >
            {mod.titre}
          </Link>
          {sp && sp.chemin !== mod.chemin && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-ink-faint" />
              <span className="font-semibold text-primary">{sp.libelle}</span>
            </>
          )}
        </nav>

        <Link to="/" className="btn-secondary btn-sm rounded-full">
          <ArrowLeft className="h-3.5 w-3.5" /> Accueil
        </Link>
      </div>

      {/* Onglets horizontaux des sous-pages du module (remplace la barre latérale) */}
      {mod.sousPages.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-2.5">
          {mod.sousPages.map((page) => (
            <NavLink
              key={page.chemin}
              to={page.chemin}
              end
              className={({ isActive }) =>
                `rounded-ctl px-3.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-primary text-white shadow-soft'
                    : 'bg-surface border border-line text-ink-soft hover:border-primary-light hover:text-primary'
                }`
              }
            >
              {page.libelle}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
