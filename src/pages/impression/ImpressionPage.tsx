import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { PeriodFilter } from '@/components/ui/PeriodFilter';
import {
  calculerIndicateurs,
  montantRetenu,
  quantiteRestante,
  situationFacture,
  situationsComptes,
  statutPeremption,
  statutTache,
} from '@/lib/calculs';
import { aujourdhui, dansPeriode, periodeDepuisFiltre, type FiltrePeriode } from '@/lib/dates';
import { formatDate, formatDateHeure, formatFCFA } from '@/lib/format';
import { libelleRole } from '@/lib/permissions';
import { STATUT_CHEQUE, STATUT_IMPORT, STATUT_RAPPORT, STATUT_TACHE } from '@/lib/statuts';
import {
  calculerMontantsParEtat,
  DEF_ETATS_UI,
  enrichirPeremptions,
  filtrerParEtat,
  libelleFiltreEtat,
} from '@/pages/peremptions/peremptionsUtils';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

type FamilleId = 'tresorerie' | 'finances' | 'cheques' | 'peremptions' | 'inventaires' | 'ecarts' | 'administration';

const FAMILLES: { id: FamilleId; libelle: string; titreEtat: string }[] = [
  { id: 'tresorerie', libelle: 'Trésorerie', titreEtat: 'Situation des comptes & journal des flux' },
  { id: 'finances', libelle: 'Finances', titreEtat: 'Synthèse financière, TVA estimée & résultat' },
  { id: 'cheques', libelle: 'Chèques', titreEtat: 'Registre des chèques et remises' },
  { id: 'peremptions', libelle: 'Péremptions', titreEtat: 'État des péremptions et lots suivis' },
  { id: 'inventaires', libelle: 'Inventaires', titreEtat: 'Planning et avancement des inventaires' },
  { id: 'ecarts', libelle: 'Écarts', titreEtat: 'Rapports d\'écarts et déclarations R.A.S' },
  { id: 'administration', libelle: 'Administration', titreEtat: 'Utilisateurs, audit et journaux de synchronisation' },
];

export function ImpressionPage() {
  const {
    utilisateur,
    parametres,
    comptes,
    operations,
    recettes,
    depenses,
    categories,
    factures,
    reglements,
    salaires,
    cheques,
    peremptions,
    produits,
    emplacements,
    taches,
    rapports,
    utilisateurs,
    imports,
    peut,
  } = useAppStore();

  const ref = aujourdhui();
  const [famille, setFamille] = useState<FamilleId>('tresorerie');
  const [etatPerempFiltre, setEtatPerempFiltre] = useState<string>('tous');
  const [filtre, setFiltre] = useState<FiltrePeriode>('mois');
  const [perso, setPerso] = useState(() => periodeDepuisFiltre('mois', ref));
  const periode = useMemo(() => periodeDepuisFiltre(filtre, ref, perso), [filtre, ref, perso]);

  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const empMap = useMemo(() => new Map(emplacements.map((e) => [e.id, e])), [emplacements]);
  const nomCompte = (id?: string) => comptes.find((c) => c.id === id)?.nom ?? '-';

  const defFamille = FAMILLES.find((f) => f.id === famille)!;

  // Préparation des lignes tabulaires selon la famille choisie
  const tableData = useMemo((): { entetes: string[]; lignes: string[][] } => {
    switch (famille) {
      case 'tresorerie': {
        const sits = situationsComptes(comptes, operations, recettes, periode.fin);
        return {
          entetes: ['Compte', 'Type', 'Solde initial', 'Entrées', 'Sorties', 'Transferts nets', 'Solde théorique'],
          lignes: sits.map((s) => [
            s.compte.nom,
            s.compte.type,
            formatFCFA(s.soldeInitial),
            formatFCFA(s.entrees),
            formatFCFA(s.sorties),
            formatFCFA(s.transfertsEntrants - s.transfertsSortants, { signe: true }),
            formatFCFA(s.solde),
          ]),
        };
      }
      case 'finances': {
        const ind = calculerIndicateurs(
          { recettes, operations, depenses, categories, factures, reglements, salaires },
          periode,
          parametres,
        );
        const recFiltrees = recettes.filter((r) => dansPeriode(r.date, periode));
        return {
          entetes: ['Indicateur financier', 'Détail / Base', 'Montant'],
          lignes: [
            ['Chiffre d\'affaires retenu', `${recFiltrees.length} journée(s) importée(s)`, formatFCFA(ind.ca)],
            ['Encaissements réels', `Hors crédit (${formatFCFA(ind.creditTiersPayant)})`, formatFCFA(ind.encaissements)],
            ['Dépenses opérationnelles', `${ind.depensesParCategorie.length} catégorie(s)`, formatFCFA(ind.depenses)],
            ['Règlements fournisseurs', `${factures.length} facture(s) suivie(s)`, formatFCFA(ind.reglements)],
            ['Salaires déclarés', 'Déclaration globale', formatFCFA(ind.salaires)],
            ['Transferts inter-comptes', 'Non comptés en charge', formatFCFA(ind.transferts)],
            [`TVA ESTIMÉE (${ind.tva.taux} % ${ind.tva.base.toUpperCase()})`, 'Estimation indicative, pas une déclaration officielle', formatFCFA(ind.tva.montant)],
            ['Résultat de gestion', 'CA retenu − charges retenues', formatFCFA(ind.resultat)],
          ],
        };
      }
      case 'cheques':
        return {
          entetes: ['Numéro', 'Sens', 'Banque', 'Titulaire / Bénéficiaire', 'Échéance', 'Montant', 'Statut'],
          lignes: cheques.map((c) => [
            c.numero,
            c.sens === 'recu' ? 'Reçu' : 'Émis',
            c.banque,
            c.tiers,
            formatDate(c.echeance),
            formatFCFA(c.montant),
            STATUT_CHEQUE[c.statut].libelle,
          ]),
        };
      case 'peremptions': {
        const enrichies = enrichirPeremptions(peremptions, produits, emplacements, parametres).filter((x) =>
          filtrerParEtat(x, etatPerempFiltre),
        );
        const syn = calculerMontantsParEtat(enrichies);
        return {
          entetes: ['Emplacement', 'Produit', 'Lot', 'Péremption', 'Prix de vente', 'Montant', 'État'],
          lignes: [
            ...enrichies.map((x) => [
              x.emplacement ? `${x.emplacement.code} - ${x.emplacement.libelle}` : '-',
              x.produit?.libelle ?? x.peremption.produitId,
              x.peremption.lot,
              formatDate(x.peremption.datePeremption),
              formatFCFA(x.prixUnitaire),
              formatFCFA(x.montantLigne),
              DEF_ETATS_UI[x.etat].libelle,
            ]),
            [
              'TOTAL GLOBAL',
              `${syn.total.count} produit(s)`,
              `Filtre : ${libelleFiltreEtat(etatPerempFiltre)}`,
              '-',
              '-',
              formatFCFA(syn.total.montant),
              '-',
            ],
          ],
        };
      }
      case 'inventaires':
        return {
          entetes: ['Date', 'Plage', 'Inventaire', 'Emplacements', 'Statut'],
          lignes: taches.map((t) => [
            formatDate(t.date),
            `${t.heureDebut}–${t.heureFin}`,
            t.libelle,
            t.emplacementIds.map((id) => empMap.get(id)?.code ?? id).join(', '),
            STATUT_TACHE[statutTache(t)].libelle,
          ]),
        };
      case 'ecarts':
        return {
          entetes: ['Date', 'Type', 'Emplacement', 'Observation', 'Statut'],
          lignes: rapports.map((r) => [
            formatDate(r.date),
            r.type === 'ras' ? 'R.A.S' : 'Écart',
            empMap.get(r.emplacementId)?.libelle ?? r.emplacementId,
            r.observation,
            STATUT_RAPPORT[r.statut].libelle,
          ]),
        };
      case 'administration':
        return {
          entetes: ['Table / Utilisateur', 'Type / Rôle', 'Statut / Détail'],
          lignes: [
            ...utilisateurs.map((u) => [u.nom, libelleRole(u.role), u.actif ? 'Actif' : 'Inactif']),
            ...imports.map((i) => [i.table, i.libelle, `${STATUT_IMPORT[i.statut].libelle} (${i.volume} lignes)`]),
          ],
        };
    }
  }, [famille, etatPerempFiltre, comptes, operations, recettes, depenses, categories, factures, reglements, salaires, cheques, peremptions, produits, emplacements, prodMap, empMap, parametres, taches, rapports, utilisateurs, imports, periode]);

  const lancerImpression = () => {
    if (utilisateur) {
      void dataSource.journaliser({
        utilisateurId: utilisateur.id,
        module: 'impression',
        action: 'Impression état A4',
        cible: defFamille.libelle,
        detail: `${formatDate(periode.debut)} - ${formatDate(periode.fin)}`,
      });
    }
    window.print();
  };

  const exporterCsv = () => {
    const csv = [tableData.entetes, ...tableData.lignes]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-gestion_${famille}_${periode.debut}_${periode.fin}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (utilisateur) {
      void dataSource.journaliser({
        utilisateurId: utilisateur.id,
        module: 'impression',
        action: 'Export CSV / Excel',
        cible: defFamille.libelle,
      });
    }
  };

  // Garde pour types non utilisés dans certains switch
  void montantRetenu;
  void quantiteRestante;
  void statutPeremption;
  void prodMap;
  void situationFacture;
  void nomCompte;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Centre d&apos;impression</h1>
          <p className="text-xs text-ink-soft">
            Aperçu A4, impression directe ou PDF navigateur, et export CSV / Excel par famille d&apos;états.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {peut('impression', 'exporter') && (
            <button type="button" onClick={exporterCsv} className="btn-secondary">
              <Download className="h-4 w-4 text-primary" /> Export CSV / Excel
            </button>
          )}
          {peut('impression', 'imprimer') && (
            <button type="button" onClick={lancerImpression} className="btn-primary">
              <Printer className="h-4 w-4" /> Imprimer / PDF A4
            </button>
          )}
        </div>
      </div>

      {/* Sélecteur de famille & période */}
      <div className="no-print card card-pad space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {FAMILLES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFamille(f.id)}
              className={`rounded-ctl px-3 py-1.5 text-xs font-semibold transition ${
                famille === f.id ? 'bg-primary text-white shadow-soft' : 'bg-surface-muted text-ink-soft hover:text-primary'
              }`}
            >
              {f.libelle}
            </button>
          ))}
        </div>
        <PeriodFilter filtre={filtre} onFiltreChange={setFiltre} perso={perso} onPersoChange={setPerso} />
        {famille === 'peremptions' && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
            <span className="mr-1 text-xs font-semibold text-ink-soft">Filtrer par état :</span>
            {[
              { id: 'tous', label: 'Tous les états' },
              { id: 'actives', label: 'Alertes actives' },
              { id: 'expire', label: 'Périmés' },
              { id: 'urgent', label: 'Critiques' },
              { id: 'a_surveiller', label: 'À surveiller' },
              { id: 'vendu', label: 'Vendus' },
              { id: 'evacue', label: 'Évacués' },
            ].map((et) => (
              <button
                key={et.id}
                type="button"
                onClick={() => setEtatPerempFiltre(et.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  etatPerempFiltre === et.id
                    ? 'bg-primary text-white shadow-soft'
                    : 'border border-line bg-surface-muted text-ink-soft hover:text-primary'
                }`}
              >
                {et.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Aperçu A4 (imprimé via .print-area) */}
      <div className="print-area card mx-auto max-w-[920px] bg-white p-6 text-slate-900 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-4">
          <div className="flex items-center gap-3">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo" className="h-10 w-auto object-contain" />
            <div>
              <div className="font-display text-base font-extrabold text-slate-900">{parametres.nomStructure}</div>
              <div className="text-[11px] text-slate-600">{parametres.adresseStructure}</div>
            </div>
          </div>
          <div className="text-right text-[11px] text-slate-600">
            <div className="font-bold uppercase text-primary">{defFamille.libelle}</div>
            <div>Édité le {formatDateHeure(new Date().toISOString())}</div>
            <div>Par : <strong>{utilisateur?.nom ?? '-'}</strong></div>
          </div>
        </div>

        <div className="my-4">
          <h2 className="font-display text-lg font-extrabold text-slate-900">{defFamille.titreEtat}</h2>
          <p className="text-xs text-slate-600">
            Période : <strong>{formatDate(periode.debut)}</strong> au <strong>{formatDate(periode.fin)}</strong> •{' '}
            Filtres appliqués : famille « {defFamille.libelle} »
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-left">
                {tableData.entetes.map((h) => (
                  <th key={h} className="px-2.5 py-2 font-bold text-slate-700">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.lignes.map((row, idx) => (
                <tr key={idx} className="border-b border-slate-200">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-2 text-slate-800">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 border-t border-slate-200 pt-3 text-[10px] text-slate-500 flex justify-between">
          <span>MY GESTION - Document généré depuis la plateforme de pilotage</span>
          <span>Format A4</span>
        </div>
      </div>
    </div>
  );
}
