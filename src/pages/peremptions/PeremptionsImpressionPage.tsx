import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { formatDate, formatFCFA } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';
import { EtatPeremptionsPrintSheet } from './EtatPeremptionsPrintSheet';
import {
  DEF_ETATS_UI,
  enrichirPeremptions,
  filtrerParEtat,
  OPTIONS_FILTRE_ETAT,
} from './peremptionsUtils';

export function PeremptionsImpressionPage() {
  const [searchParams] = useSearchParams();
  const { peremptions, produits, emplacements, employes, parametres, utilisateur } = useAppStore();

  const [filtreEtat, setFiltreEtat] = useState(searchParams.get('statut') || 'tous');
  const [empFiltre, setEmpFiltre] = useState(searchParams.get('emp') || 'tous');

  const nomEmploye = (id?: string) => {
    const e = employes.find((x) => x.id === id);
    return e ? `${e.prenom} ${e.nom}` : 'Non affecté';
  };

  const enrichies = useMemo(
    () => enrichirPeremptions(peremptions, produits, emplacements, parametres),
    [peremptions, produits, emplacements, parametres],
  );

  const itemsFiltres = useMemo(
    () =>
      enrichies
        .filter((x) => filtrerParEtat(x, filtreEtat))
        .filter((x) => (empFiltre === 'tous' ? true : x.peremption.emplacementId === empFiltre)),
    [enrichies, filtreEtat, empFiltre],
  );

  const empLibelle =
    empFiltre === 'tous'
      ? 'Tous les emplacements'
      : emplacements.find((e) => e.id === empFiltre)?.libelle ?? empFiltre;

  const lancerImpression = () => {
    if (utilisateur) {
      void dataSource.journaliser({
        utilisateurId: utilisateur.id,
        module: 'peremptions',
        action: 'Impression état des péremptions A4',
        cible: filtreEtat,
        detail: empLibelle,
      });
    }
    window.print();
  };

  const exporterCsv = () => {
    const entetes = [
      'Emplacement',
      'Code emplacement',
      'Produit',
      'CIP',
      'Lot',
      'Date péremption',
      'État',
      'Prix de vente (FCFA)',
      'Quantité',
      'Montant global (FCFA)',
      'Assistant',
    ];
    const lignes = itemsFiltres.map((x) => [
      x.emplacement?.libelle ?? '-',
      x.emplacement?.code ?? '-',
      x.produit?.libelle ?? x.peremption.produitId,
      x.produit?.cip ?? '-',
      x.peremption.lot,
      formatDate(x.peremption.datePeremption),
      DEF_ETATS_UI[x.etat].libelle,
      String(x.prixUnitaire),
      String(x.quantiteValorisee),
      String(x.montantLigne),
      nomEmploye(x.peremption.assistantId),
    ]);
    const total = itemsFiltres.reduce((s, x) => s + x.montantLigne, 0);
    lignes.push(['TOTAL GLOBAL', '', '', '', '', '', '', '', '', formatFCFA(total), '']);

    const csv = [entetes, ...lignes]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etat-peremptions_${filtreEtat}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
            Impression des états de péremptions
          </h1>
          <p className="text-xs text-ink-soft">
            Filtrez par état (Périmé, Critique, À surveiller, Vendu, Évacué…) et par emplacement, puis imprimez en A4 ou exportez vers Excel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exporterCsv} className="btn-secondary">
            <Download className="h-4 w-4 text-primary" /> Export CSV / Excel
          </button>
          <button type="button" onClick={lancerImpression} className="btn-primary">
            <Printer className="h-4 w-4" /> Imprimer / PDF A4
          </button>
        </div>
      </div>

      {/* Filtres d'état et d'emplacement */}
      <div className="no-print card card-pad space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {OPTIONS_FILTRE_ETAT.map((opt) => {
            const actif = filtreEtat === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFiltreEtat(opt.id)}
                className={`rounded-ctl px-3 py-1.5 text-xs font-semibold transition ${
                  actif
                    ? 'bg-primary text-white shadow-soft'
                    : 'border border-line bg-surface-muted text-ink-soft hover:text-primary'
                }`}
              >
                {opt.libelle}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-ink-soft">Emplacement :</label>
          <select
            value={empFiltre}
            onChange={(e) => setEmpFiltre(e.target.value)}
            className="input w-auto"
          >
            <option value="tous">Tous les emplacements</option>
            {emplacements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.code} - {e.libelle}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feuille A4 prête à imprimer */}
      <EtatPeremptionsPrintSheet
        nomStructure={parametres.nomStructure}
        adresseStructure={parametres.adresseStructure}
        utilisateurNom={utilisateur?.nom ?? '-'}
        filtreEtat={filtreEtat}
        emplacementLibelle={empLibelle}
        items={itemsFiltres}
        nomEmploye={nomEmploye}
      />
    </div>
  );
}
