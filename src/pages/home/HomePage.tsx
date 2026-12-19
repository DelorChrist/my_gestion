import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  ClipboardCheck,
  FileWarning,
  RefreshCw,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { ModuleCard3D } from '@/components/cards3d/ModuleCard3D';
import { Badge } from '@/components/ui/Badge';
import { estAlerteActive, inventairesSansRapport, statutPeremption, statutTache } from '@/lib/calculs';
import { MODULES } from '@/lib/navigation';
import { useAppStore } from '@/store/useAppStore';

export function HomePage() {
  const navigate = useNavigate();
  const { peut, peremptions, taches, rapports, imports, parametres, operations, reinitialiserDemo } = useAppStore();

  const stats = useMemo(() => {
    const perExpire = peremptions.filter((p) => statutPeremption(p, parametres) === 'expire').length;
    const perUrgent = peremptions.filter((p) => statutPeremption(p, parametres) === 'urgent').length;
    const perSurveiller = peremptions.filter((p) => statutPeremption(p, parametres) === 'a_surveiller').length;
    const alertesPeremp = peremptions.filter((p) => estAlerteActive(statutPeremption(p, parametres))).length;

    const tachesRetard = taches.filter((t) => statutTache(t) === 'en_retard').length;
    const sansRapport = inventairesSansRapport(taches, rapports).length;
    const rapportsAttente = rapports.filter((r) => r.statut === 'en_attente').length;
    const opsAttente = operations.filter((o) => o.statut === 'en_attente').length;
    const syncErr = imports.filter((i) => i.statut === 'erreur' || i.statut === 'a_verifier').length;

    return {
      perExpire,
      perUrgent,
      perSurveiller,
      alertesPeremp,
      tachesRetard,
      sansRapport,
      rapportsAttente,
      opsAttente,
      syncErr,
    };
  }, [peremptions, taches, rapports, imports, parametres, operations]);

  const badges = useMemo(
    () =>
      ({
        tresorerie: stats.opsAttente > 0 ? `${stats.opsAttente} à valider` : undefined,
        peremptions: stats.alertesPeremp > 0 ? `${stats.alertesPeremp} alertes` : undefined,
        inventaires: stats.tachesRetard > 0 ? `${stats.tachesRetard} en retard` : undefined,
        rapports:
          stats.rapportsAttente + stats.sansRapport > 0
            ? `${stats.rapportsAttente + stats.sansRapport} à suivre`
            : undefined,
        parametres: stats.syncErr > 0 ? `${stats.syncErr} sync` : undefined,
      }) as Record<string, string | undefined>,
    [stats],
  );

  const alertesAccueil = useMemo(() => {
    const items: {
      id: string;
      titre: string;
      detail: string;
      count: number;
      ton: 'danger' | 'warning' | 'info';
      lien: string;
      icone: typeof AlertTriangle;
    }[] = [];

    if (peut('peremptions', 'consulter') && stats.perExpire > 0) {
      items.push({
        id: 'per-exp',
        titre: 'Produits expirés',
        detail: 'À retirer ou contrôler immédiatement',
        count: stats.perExpire,
        ton: 'danger',
        lien: '/peremptions?statut=expire',
        icone: AlertTriangle,
      });
    }
    if (peut('peremptions', 'consulter') && stats.perUrgent > 0) {
      items.push({
        id: 'per-urg',
        titre: 'Péremptions urgentes',
        detail: `Échéance ≤ ${parametres.seuilUrgentJours} jours`,
        count: stats.perUrgent,
        ton: 'danger',
        lien: '/peremptions?statut=urgent',
        icone: AlertTriangle,
      });
    }
    if (peut('peremptions', 'consulter') && stats.perSurveiller > 0) {
      items.push({
        id: 'per-surv',
        titre: 'À surveiller',
        detail: `Échéance ≤ ${parametres.seuilSurveillerJours} jours`,
        count: stats.perSurveiller,
        ton: 'warning',
        lien: '/peremptions?statut=a_surveiller',
        icone: AlertTriangle,
      });
    }
    if (peut('inventaires', 'consulter') && stats.tachesRetard > 0) {
      items.push({
        id: 'inv-ret',
        titre: 'Inventaires en retard',
        detail: 'Tâches dépassant leur créneau',
        count: stats.tachesRetard,
        ton: 'danger',
        lien: '/inventaires',
        icone: ClipboardCheck,
      });
    }
    if (peut('rapports', 'consulter') && stats.rapportsAttente + stats.sansRapport > 0) {
      items.push({
        id: 'rap-att',
        titre: 'Rapports & écarts à traiter',
        detail: `${stats.rapportsAttente} en attente • ${stats.sansRapport} sans rapport`,
        count: stats.rapportsAttente + stats.sansRapport,
        ton: 'warning',
        lien: '/rapports',
        icone: FileWarning,
      });
    }
    if (peut('tresorerie', 'consulter') && stats.opsAttente > 0) {
      items.push({
        id: 'ops-att',
        titre: 'Opérations à valider',
        detail: 'Sorties au-dessus du seuil',
        count: stats.opsAttente,
        ton: 'info',
        lien: '/tresorerie',
        icone: Wallet,
      });
    }
    if (peut('parametres', 'consulter') && stats.syncErr > 0) {
      items.push({
        id: 'sync-err',
        titre: 'Synchronisation Mediciel',
        detail: 'Import(s) en erreur ou à vérifier',
        count: stats.syncErr,
        ton: 'warning',
        lien: '/parametres/synchronisation',
        icone: RefreshCw,
      });
    }
    return items;
  }, [peut, stats, parametres]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            Modules de pilotage
          </h1>
          <p className="mt-0.5 text-xs text-ink-soft sm:text-sm">
            Sélectionnez un espace pour consulter les indicateurs ou saisir vos opérations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void reinitialiserDemo()}
          className="btn-secondary btn-sm"
          title="Restaurer les données initiales de démonstration"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Réinitialiser la démo
        </button>
      </div>

      {/* Bandeau défilant d'alertes actives sur la page d'accueil */}
      {alertesAccueil.length > 0 && (
        <section className="card p-3 sm:p-4 space-y-2.5" aria-label="Alertes en cours">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
              <Bell className="h-4 w-4 text-primary" />
              Alertes actives à traiter
            </h2>
            <Badge ton="danger">{alertesAccueil.length} type{alertesAccueil.length > 1 ? 's' : ''}</Badge>
          </div>

          <div className="alert-marquee overflow-hidden py-0.5">
            <div className="alert-marquee-track flex w-max flex-nowrap items-stretch gap-2.5 sm:gap-3">
              {[...alertesAccueil, ...alertesAccueil].map((a, idx) => {
                const Icon = a.icone;
                const borderTon =
                  a.ton === 'danger'
                    ? 'border-danger/30 hover:border-danger'
                    : a.ton === 'warning'
                      ? 'border-warning/35 hover:border-warning'
                      : 'border-info/35 hover:border-info';
                const iconTon =
                  a.ton === 'danger'
                    ? 'bg-danger/10 text-danger'
                    : a.ton === 'warning'
                      ? 'bg-warning/15 text-amber-600'
                      : 'bg-info/15 text-sky-600';
                return (
                  <Link
                    key={`${a.id}-${idx}`}
                    to={a.lien}
                    aria-hidden={idx >= alertesAccueil.length ? true : undefined}
                    tabIndex={idx >= alertesAccueil.length ? -1 : undefined}
                    className={`flex w-[240px] sm:w-[275px] shrink-0 items-center gap-2.5 sm:gap-3 rounded-ctl border bg-surface px-3 py-2 sm:py-2.5 transition ${borderTon}`}
                  >
                    <span className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${iconTon}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-bold text-ink">{a.titre}</span>
                        <Badge ton={a.ton}>{a.count}</Badge>
                      </div>
                      <div className="truncate text-[11px] text-ink-soft">{a.detail}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Grille des 9 modules */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => (
          <ModuleCard3D
            key={m.id}
            titre={m.titre}
            description={m.description}
            icone={m.icone}
            badge={badges[m.id]}
            autorise={peut(m.id, 'consulter')}
            onClick={() => navigate(m.chemin)}
          />
        ))}
      </div>
    </div>
  );
}

export function AccessDenied() {
  const navigate = useNavigate();
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <div className="icon-3d mx-auto mb-4 h-12 w-12 rounded-2xl">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="font-display text-lg font-bold text-ink">Accès non autorisé</h2>
      <p className="mt-1 text-xs text-ink-soft">
        Votre rôle actuel ne dispose pas des droits de consultation pour ce module.
      </p>
      <button type="button" onClick={() => navigate('/')} className="btn-primary btn-sm mt-5">
        Retour à l&apos;accueil
      </button>
    </div>
  );
}
