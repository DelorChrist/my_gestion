import { formatDate, formatDateHeure, formatFCFA } from '@/lib/format';
import {
  calculerMontantsParEtat,
  DEF_ETATS_UI,
  grouperParEmplacement,
  OPTIONS_FILTRE_ETAT,
  type EtatPeremptionUI,
  type PeremptionEnrichie,
} from './peremptionsUtils';

export function BadgeEtatPeremption({ etat }: { etat: EtatPeremptionUI }) {
  const def = DEF_ETATS_UI[etat];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${def.badgeCls}`}>
      {def.animation === 'ping' && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-85" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
      )}
      {def.animation === 'pulse' && (
        <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
      )}
      <span>{def.libelle}</span>
    </span>
  );
}

interface PrintProps {
  nomStructure: string;
  adresseStructure: string;
  utilisateurNom: string;
  filtreEtat: string;
  emplacementLibelle?: string;
  items: PeremptionEnrichie[];
  nomEmploye: (id?: string) => string;
}

export function EtatPeremptionsPrintSheet({
  nomStructure,
  adresseStructure,
  utilisateurNom,
  filtreEtat,
  emplacementLibelle,
  items,
  nomEmploye,
}: PrintProps) {
  const groupes = grouperParEmplacement(items);
  const synthese = calculerMontantsParEtat(items);
  const libelleFiltre =
    OPTIONS_FILTRE_ETAT.find((o) => o.id === filtreEtat)?.libelle ??
    (filtreEtat === 'traite' ? 'Vendus et Évacués' : filtreEtat);

  return (
    <div className="print-area rounded-card border border-line bg-white p-5 text-slate-900 sm:p-8">
      {/* En-tête officiel A4 */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-4">
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo" className="h-10 w-auto object-contain" />
          <div>
            <div className="font-display text-base font-extrabold text-slate-900">{nomStructure}</div>
            <div className="text-[11px] text-slate-600">{adresseStructure}</div>
          </div>
        </div>
        <div className="text-right text-[11px] text-slate-600">
          <div className="font-bold uppercase text-primary">État des péremptions</div>
          <div>Édité le {formatDateHeure(new Date().toISOString())}</div>
          <div>Par : <strong>{utilisateurNom}</strong></div>
        </div>
      </div>

      {/* Titre & filtres appliqués */}
      <div className="my-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            État des produits par emplacement : {libelleFiltre}
          </h2>
          <p className="text-xs text-slate-600">
            Emplacement : <strong>{emplacementLibelle || 'Tous les emplacements'}</strong> •{' '}
            <strong>{items.length}</strong> ligne{items.length > 1 ? 's' : ''} •{' '}
            <strong>{groupes.length}</strong> emplacement{groupes.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="rounded-lg border border-slate-300 bg-slate-100 px-3.5 py-2 text-right">
          <div className="text-[10px] font-bold uppercase text-slate-500">Montant global sélectionné</div>
          <div className="num font-display text-base font-extrabold text-slate-900">
            {formatFCFA(synthese.total.montant)}
          </div>
        </div>
      </div>

      {/* Récapitulatif financier global par état */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
        {(['expire', 'urgent', 'a_surveiller', 'vendu', 'evacue'] as EtatPeremptionUI[]).map((et) => (
          <div key={et} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-bold text-slate-700">{DEF_ETATS_UI[et].libellePluriel}</div>
            <div className="num mt-0.5 font-display text-sm font-extrabold text-slate-900">
              {formatFCFA(synthese[et].montant)}
            </div>
            <div className="text-[10px] text-slate-500">{synthese[et].count} produit(s)</div>
          </div>
        ))}
      </div>

      {/* Tableaux groupés par emplacement */}
      {groupes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
          Aucun produit ne correspond à cet état.
        </div>
      ) : (
        <div className="space-y-5">
          {groupes.map((g) => (
            <div key={g.emplacementId} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs">
                <div>
                  <span className="font-mono font-bold text-primary">{g.code}</span>{' '}
                  <strong className="text-slate-900">{g.libelle}</strong>{' '}
                  <span className="text-slate-500">({g.site} › {g.zone})</span>
                </div>
                <div className="font-semibold text-slate-800">
                  {g.items.length} produit(s) • Sous-total :{' '}
                  <strong className="num text-primary">{formatFCFA(g.montantTotal)}</strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 text-left text-[11px] text-slate-600">
                      <th className="px-2 py-1.5">Produit</th>
                      <th className="px-2 py-1.5">Lot</th>
                      <th className="px-2 py-1.5">Péremption</th>
                      <th className="px-2 py-1.5">Assistant</th>
                      <th className="px-2 py-1.5">État</th>
                      <th className="px-2 py-1.5 text-right">Prix vente</th>
                      <th className="px-2 py-1.5 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((x) => (
                      <tr key={x.peremption.id} className="border-b border-slate-200">
                        <td className="px-2 py-1.5 font-semibold text-slate-900">
                          {x.produit?.libelle ?? x.peremption.produitId}
                          {x.quantiteValorisee > 1 && (
                            <span className="ml-1 text-[10px] font-normal text-slate-500">
                              (×{x.quantiteValorisee})
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 font-mono text-[11px] text-slate-700">{x.peremption.lot}</td>
                        <td className="px-2 py-1.5 text-slate-800">{formatDate(x.peremption.datePeremption)}</td>
                        <td className="px-2 py-1.5 text-slate-600">{nomEmploye(x.peremption.assistantId)}</td>
                        <td className="px-2 py-1.5 font-bold text-slate-800">{DEF_ETATS_UI[x.etat].libelle}</td>
                        <td className="num px-2 py-1.5 text-right text-slate-700">{formatFCFA(x.prixUnitaire)}</td>
                        <td className="num px-2 py-1.5 text-right font-bold text-slate-900">{formatFCFA(x.montantLigne)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-500">
        <span>MY GESTION • Module de gestion des péremptions</span>
        <span>Format A4</span>
      </div>
    </div>
  );
}
