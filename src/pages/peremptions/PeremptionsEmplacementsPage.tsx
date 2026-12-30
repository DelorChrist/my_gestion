import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, MapPin, Printer } from 'lucide-react';
import { Card3D } from '@/components/cards3d/Card3D';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { EtatPeremptionsPrintSheet } from './EtatPeremptionsPrintSheet';
import { enrichirPeremptions, grouperParEmplacement } from './peremptionsUtils';

export function PeremptionsEmplacementsPage() {
  const navigate = useNavigate();
  const { peremptions, produits, emplacements, employes, parametres, utilisateur, peut } = useAppStore();
  const [empImprimer, setEmpImprimer] = useState<string | null>(null);

  const nomEmploye = (id?: string) => {
    const e = employes.find((x) => x.id === id);
    return e ? `${e.prenom} ${e.nom}` : 'Non affecté';
  };

  const enrichies = useMemo(
    () => enrichirPeremptions(peremptions, produits, emplacements, parametres),
    [peremptions, produits, emplacements, parametres],
  );

  const groupes = useMemo(() => grouperParEmplacement(enrichies), [enrichies]);
  const groupeCible = groupes.find((g) => g.emplacementId === empImprimer);

  const peutImprimer = peut('impression', 'imprimer') || peut('peremptions', 'consulter');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
            Péremptions par emplacement
          </h1>
          <p className="text-xs text-ink-soft">
            Synthèse des produits suivis, niveaux d&apos;alerte et valorisation en FCFA par rayon / étagère.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/peremptions/impression')}
          className="btn-primary btn-sm"
        >
          <Printer className="h-4 w-4" /> Centre d&apos;états des péremptions
        </button>
      </div>

      {groupes.length === 0 ? (
        <EmptyState titre="Aucun emplacement suivi" description="Aucune fiche de péremption enregistrée." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groupes.map((g) => {
            const aExpire = g.nbExpire > 0;
            const aUrgent = g.nbUrgent > 0;
            return (
              <Card3D
                key={g.emplacementId}
                tiltMax={4}
                className={`p-4 sm:p-5 ${
                  aExpire
                    ? 'border-l-4 border-l-red-600'
                    : aUrgent
                      ? 'border-l-4 border-l-orange-500'
                      : 'border-l-4 border-l-primary'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                        {g.code}
                      </span>
                      {aExpire && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-85" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                          </span>
                          {g.nbExpire} périmé{g.nbExpire > 1 ? 's' : ''}
                        </span>
                      )}
                      {!aExpire && aUrgent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          <AlertTriangle className="h-3 w-3 animate-pulse" />
                          {g.nbUrgent} critique{g.nbUrgent > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 truncate font-display text-base font-bold text-ink">{g.libelle}</h2>
                    <p className="text-[11px] text-ink-soft">
                      {g.site} › {g.zone} • {g.items.length} produit{g.items.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="icon-3d h-9 w-9 shrink-0 rounded-xl">
                    <MapPin className="h-4 w-4" />
                  </div>
                </div>

                <div className="mt-3 rounded-ctl border border-line bg-surface-muted px-3 py-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-ink-soft">Valeur globale (prix de vente)</span>
                  <strong className="num font-display text-sm font-extrabold text-ink">
                    {formatFCFA(g.montantTotal)}
                  </strong>
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1.5 text-center text-[10px]">
                  <div className="rounded-lg bg-red-50 p-1.5 text-red-700 dark:bg-red-950/30 dark:text-red-300">
                    <div className="font-extrabold text-xs">{g.nbExpire}</div>
                    <div>Périmés</div>
                  </div>
                  <div className="rounded-lg bg-orange-50 p-1.5 text-orange-700 dark:bg-orange-950/30 dark:text-orange-300">
                    <div className="font-extrabold text-xs">{g.nbUrgent}</div>
                    <div>Critiques</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-1.5 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                    <div className="font-extrabold text-xs">{g.nbSurveiller}</div>
                    <div>Surveiller</div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <div className="font-extrabold text-xs">{g.nbVendu}</div>
                    <div>Vendus</div>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-1.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <div className="font-extrabold text-xs">{g.nbEvacue}</div>
                    <div>Évacués</div>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line pt-3">
                  {peutImprimer && (
                    <button
                      type="button"
                      onClick={() => setEmpImprimer(g.emplacementId)}
                      className="btn-secondary btn-sm"
                    >
                      <Printer className="h-3.5 w-3.5" /> Imprimer
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/peremptions?emp=${encodeURIComponent(g.emplacementId)}`)}
                    className="btn-primary btn-sm ml-auto"
                  >
                    Ouvrir le rayon <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card3D>
            );
          })}
        </div>
      )}

      <Modal
        ouvert={!!groupeCible}
        onFermer={() => setEmpImprimer(null)}
        titre={`Aperçu A4 - ${groupeCible?.libelle ?? ''}`}
        largeur="xl"
      >
        {groupeCible && (
          <div className="space-y-4">
            <EtatPeremptionsPrintSheet
              nomStructure={parametres.nomStructure}
              adresseStructure={parametres.adresseStructure}
              utilisateurNom={utilisateur?.nom ?? '-'}
              filtreEtat="tous"
              emplacementLibelle={groupeCible.libelle}
              items={groupeCible.items}
              nomEmploye={nomEmploye}
            />
            <div className="no-print flex justify-end gap-2">
              <button type="button" onClick={() => setEmpImprimer(null)} className="btn-secondary">
                Fermer
              </button>
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="h-4 w-4" /> Imprimer / PDF A4
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
