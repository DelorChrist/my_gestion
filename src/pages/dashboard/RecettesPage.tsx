import { useState } from 'react';
import { Edit3, History } from 'lucide-react';
import type { Recette } from '@/domain';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { encaissementsRecette, montantRetenu, partCredit } from '@/lib/calculs';
import { formatDate, formatDateHeure, formatFCFA } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function RecettesPage() {
  const { recettes, utilisateurs, peut, executer } = useAppStore();
  const [cible, setCible] = useState<Recette | null>(null);
  const [nouveauMontant, setNouveauMontant] = useState('');
  const [justification, setJustification] = useState('');

  const peutCorriger = peut('parametres', 'modifier');
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const ouvrir = (r: Recette) => {
    setCible(r);
    setNouveauMontant(String(montantRetenu(r)));
    setJustification('');
  };

  const validerCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cible) return;
    const ok = await executer(
      (uid) => dataSource.corrigerRecette(cible.id, Number(nouveauMontant), justification, uid),
      'Correction manuelle tracée enregistrée (la donnée source est conservée).',
    );
    if (ok) setCible(null);
  };

  const colonnes: Colonne<Recette>[] = [
    { cle: 'date', titre: 'Journée', triValeur: (r) => r.date, rendu: (r) => <strong>{formatDate(r.date)}</strong> },
    {
      cle: 'ref',
      titre: 'Référence source',
      rendu: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs">{r.sourceRef ?? '—'}</span>
          <SourceBadge source={r.source} />
        </div>
      ),
    },
    {
      cle: 'brut',
      titre: 'Importé (origine)',
      align: 'right',
      triValeur: (r) => r.montant,
      rendu: (r) => <span className="text-ink-soft">{formatFCFA(r.montant)}</span>,
    },
    {
      cle: 'enc',
      titre: 'Encaissé',
      align: 'right',
      triValeur: (r) => encaissementsRecette(r),
      rendu: (r) => formatFCFA(encaissementsRecette(r)),
    },
    {
      cle: 'cred',
      titre: 'Crédit / TP',
      align: 'right',
      triValeur: (r) => partCredit(r),
      rendu: (r) => <span className="text-ink-soft">{formatFCFA(partCredit(r))}</span>,
    },
    {
      cle: 'retenu',
      titre: 'CA retenu',
      align: 'right',
      triValeur: (r) => montantRetenu(r),
      rendu: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <strong className="text-primary">{formatFCFA(montantRetenu(r))}</strong>
          {r.corrections.length > 0 && <Badge ton="warning">Corrigé</Badge>}
        </div>
      ),
    },
    {
      cle: 'act',
      titre: 'Contrôle',
      align: 'right',
      rendu: (r) =>
        peutCorriger ? (
          <button type="button" onClick={() => ouvrir(r)} className="btn-secondary btn-sm">
            <Edit3 className="h-3.5 w-3.5" /> Contrôle manuel
          </button>
        ) : (
          <span className="text-xs text-ink-faint">Lecture</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">Recettes journalières importées</h1>
        <p className="text-xs text-ink-soft">
          Les données importées de Mediciel ne sont jamais modifiées silencieusement : toute correction exceptionnelle conserve la valeur d&apos;origine et exige une justification.
        </p>
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={recettes}
          colonnes={colonnes}
          cleLigne={(r) => r.id}
          triInitial={{ cle: 'date', sens: 'desc' }}
          recherche={(r, q) => (r.sourceRef ?? '').toLowerCase().includes(q) || formatDate(r.date).includes(q)}
          placeholderRecherche="Filtrer par date (JJ/MM/AAAA) ou référence…"
        />
      </div>

      <Modal
        ouvert={!!cible}
        onFermer={() => setCible(null)}
        titre={`Contrôle manuel — ${cible ? formatDate(cible.date) : ''}`}
        sousTitre="La valeur d'origine importée reste intacte ; la correction est ajoutée à l'historique."
      >
        {cible && (
          <form onSubmit={validerCorrection} className="space-y-4">
            <div className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
              Montant d&apos;origine (Mediciel {cible.sourceRef}) :{' '}
              <strong className="num">{formatFCFA(cible.montant)}</strong>
            </div>
            <div>
              <label className="field-label">Nouveau montant retenu (FCFA)</label>
              <input
                type="number"
                required
                min={1}
                value={nouveauMontant}
                onChange={(e) => setNouveauMontant(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="field-label">Justification obligatoire (10 caractères min.)</label>
              <textarea
                rows={3}
                required
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Ex. Rapprochement ticket Z de caisse n°…"
                className="input"
              />
            </div>

            {cible.corrections.length > 0 && (
              <div className="space-y-1.5 rounded-ctl border border-line p-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-ink">
                  <History className="h-3.5 w-3.5 text-primary" /> Historique des corrections
                </div>
                {cible.corrections.map((c, idx) => (
                  <div key={idx} className="text-ink-soft">
                    {formatDateHeure(c.date)} par <strong>{nomUser(c.auteurId)}</strong> :{' '}
                    {formatFCFA(c.ancienMontant)} → <strong>{formatFCFA(c.nouveauMontant)}</strong> ({c.justification})
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCible(null)} className="btn-secondary">
                Annuler
              </button>
              <button type="submit" className="btn-primary">
                Enregistrer la correction tracée
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
