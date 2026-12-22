import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import type { DeclarationSalaires } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA, formatMois } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function SalairesPage() {
  const { salaires, comptes, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);

  const [periode, setPeriode] = useState(aujourdhui().slice(0, 7));
  const [montantTotal, setMontantTotal] = useState('');
  const [datePaiement, setDatePaiement] = useState(aujourdhui());
  const [compteId, setCompteId] = useState(comptes.find((c) => c.type === 'banque')?.id ?? comptes[0]?.id ?? '');
  const [observation, setObservation] = useState('');

  const nomCompte = (id: string) => comptes.find((c) => c.id === id)?.nom ?? id;
  const totalSalaires = salaires.reduce((s, x) => s + x.montantTotal, 0);
  const peutCreer = peut('depenses', 'creer');

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerDeclarationSalaires(
          { periode, montantTotal: Number(montantTotal), datePaiement, compteId, observation: observation || undefined },
          uid,
        ),
      'Déclaration globale des salaires enregistrée.',
    );
    if (ok) {
      setMod(false);
      setMontantTotal('');
      setObservation('');
    }
  };

  const colonnes: Colonne<DeclarationSalaires>[] = [
    { cle: 'per', titre: 'Période', triValeur: (s) => s.periode, rendu: (s) => <strong>{formatMois(s.periode)}</strong> },
    { cle: 'date', titre: 'Date de paiement', triValeur: (s) => s.datePaiement, rendu: (s) => formatDate(s.datePaiement) },
    { cle: 'cpt', titre: 'Compte utilisé', rendu: (s) => nomCompte(s.compteId) },
    { cle: 'obs', titre: 'Observation', rendu: (s) => <span className="text-ink-soft">{s.observation || '-'}</span> },
    { cle: 'mnt', titre: 'Montant global', align: 'right', triValeur: (s) => s.montantTotal, rendu: (s) => <strong className="text-primary">{formatFCFA(s.montantTotal)}</strong> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Déclaration globale des salaires</h1>
          <p className="text-xs text-ink-soft">
            Enregistrement du montant global payé par période (sans bulletins individuels).
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setMod(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Déclarer les salaires
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard3D titre="Total cumulé déclaré" valeur={formatFCFA(totalSalaires)} icone={Users} />
        <KpiCard3D titre="Déclarations enregistrées" valeur={String(salaires.length)} icone={Users} ton="info" />
      </div>

      <div className="card card-pad">
        <DataTable donnees={salaires} colonnes={colonnes} cleLigne={(s) => s.id} />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre="Déclaration globale des salaires">
        <form onSubmit={soumettre} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Période concernée *</label>
              <input type="month" required value={periode} onChange={(e) => setPeriode(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Date de paiement *</label>
              <input type="date" required value={datePaiement} onChange={(e) => setDatePaiement(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant global (FCFA) *</label>
              <input type="number" required min={1} value={montantTotal} onChange={(e) => setMontantTotal(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Compte utilisé *</label>
              <select value={compteId} onChange={(e) => setCompteId(e.target.value)} className="input">
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Observation éventuelle</label>
            <input type="text" value={observation} onChange={(e) => setObservation(e.target.value)} className="input" placeholder="Ex. Masse salariale + primes de garde" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
