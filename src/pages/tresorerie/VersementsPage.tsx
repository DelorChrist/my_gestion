import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { VersementEspeces } from '@/domain';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function VersementsPage() {
  const { versements, comptes, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);
  const [date, setDate] = useState(aujourdhui());
  const [montant, setMontant] = useState('');
  const [src, setSrc] = useState(comptes.find((c) => c.type === 'caisse')?.id ?? comptes[0]?.id ?? '');
  const [dst, setDst] = useState(comptes.find((c) => c.type === 'banque')?.id ?? comptes[1]?.id ?? '');
  const [bordereau, setBordereau] = useState('');
  const [deposant, setDeposant] = useState('');

  const nomCompte = (id: string) => comptes.find((c) => c.id === id)?.nom ?? id;
  const peutCreer = peut('tresorerie', 'creer');

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerVersement(
          { date, montant: Number(montant), compteSourceId: src, compteDestinationId: dst, bordereau, deposant },
          uid,
        ),
      'Versement d\'espèces enregistré (comptes mis à jour).',
    );
    if (ok) {
      setMod(false);
      setMontant('');
      setBordereau('');
      setDeposant('');
    }
  };

  const colonnes: Colonne<VersementEspeces>[] = [
    { cle: 'date', titre: 'Date', triValeur: (v) => v.date, rendu: (v) => formatDate(v.date) },
    { cle: 'bord', titre: 'Bordereau', rendu: (v) => <strong className="font-mono text-xs">{v.bordereau}</strong> },
    { cle: 'dep', titre: 'Déposant', rendu: (v) => v.deposant },
    { cle: 'trajet', titre: 'De → Vers', rendu: (v) => `${nomCompte(v.compteSourceId)} → ${nomCompte(v.compteDestinationId)}` },
    { cle: 'mnt', titre: 'Montant', align: 'right', triValeur: (v) => v.montant, rendu: (v) => <strong className="text-primary">{formatFCFA(v.montant)}</strong> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink">Versements d&apos;espèces</h1>
          <p className="text-xs text-ink-soft">Dépôts de caisse vers les comptes bancaires ou mobile money.</p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setMod(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Nouveau versement
          </button>
        )}
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={versements}
          colonnes={colonnes}
          cleLigne={(v) => v.id}
          recherche={(v, q) => v.bordereau.toLowerCase().includes(q) || v.deposant.toLowerCase().includes(q)}
        />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre="Enregistrer un versement d'espèces">
        <form onSubmit={soumettre} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant (FCFA) *</label>
              <input type="number" required min={1} value={montant} onChange={(e) => setMontant(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Compte source *</label>
              <select value={src} onChange={(e) => setSrc(e.target.value)} className="input">
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">Compte destination *</label>
              <select value={dst} onChange={(e) => setDst(e.target.value)} className="input">
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">N° de bordereau *</label>
            <input type="text" required value={bordereau} onChange={(e) => setBordereau(e.target.value)} className="input" placeholder="Ex. BORD-SGBCI-910" />
          </div>
          <div>
            <label className="field-label">Déposant *</label>
            <input type="text" required value={deposant} onChange={(e) => setDeposant(e.target.value)} className="input" />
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
