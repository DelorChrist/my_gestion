import { useState } from 'react';
import { FileCheck, Plus } from 'lucide-react';
import type { Cheque, StatutCheque } from '@/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { STATUT_CHEQUE } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function ChequesPage() {
  const { cheques, remises, comptes, peut, executer } = useAppStore();
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [modChq, setModChq] = useState(false);
  const [modRem, setModRem] = useState(false);
  const [chqAction, setChqAction] = useState<Cheque | null>(null);

  const [sens, setSens] = useState<'recu' | 'emis'>('recu');
  const [numero, setNumero] = useState('');
  const [banque, setBanque] = useState('');
  const [tiers, setTiers] = useState('');
  const [montant, setMontant] = useState('');
  const [dateEmission, setDateEmission] = useState(aujourdhui());
  const [echeance, setEcheance] = useState(aujourdhui());
  const [compteId, setCompteId] = useState(comptes.find((c) => c.type === 'banque')?.id ?? comptes[0]?.id ?? '');

  const [remBordereau, setRemBordereau] = useState('');
  const [remCompte, setRemCompte] = useState(comptes.find((c) => c.type === 'banque')?.id ?? '');
  const [remIds, setRemIds] = useState<string[]>([]);

  const [nvStatut, setNvStatut] = useState<StatutCheque>('encaisse');
  const [commStatut, setCommStatut] = useState('');

  const peutCreer = peut('tresorerie', 'creer');
  const peutValider = peut('tresorerie', 'valider');

  const chequesRemettables = cheques.filter((c) => c.sens === 'recu' && c.statut === 'recu');
  const filtres = cheques.filter((c) => (statutFiltre === 'tous' ? true : c.statut === statutFiltre));

  const creerCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerCheque(
          { sens, numero, banque, tiers, montant: Number(montant), dateEmission, echeance, compteId },
          uid,
        ),
      'Chèque enregistré.',
    );
    if (ok) {
      setModChq(false);
      setNumero('');
      setBanque('');
      setTiers('');
      setMontant('');
    }
  };

  const creerRemise = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerRemise(
          { date: aujourdhui(), compteId: remCompte, bordereau: remBordereau, chequeIds: remIds },
          uid,
        ),
      'Bordereau de remise enregistré.',
    );
    if (ok) {
      setModRem(false);
      setRemBordereau('');
      setRemIds([]);
    }
  };

  const majStatut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chqAction) return;
    const ok = await executer(
      (uid) => dataSource.changerStatutCheque(chqAction.id, nvStatut, commStatut, uid),
      'Statut du chèque mis à jour.',
    );
    if (ok) {
      setChqAction(null);
      setCommStatut('');
    }
  };

  const colonnes: Colonne<Cheque>[] = [
    { cle: 'num', titre: 'N° / Banque', rendu: (c) => <div><strong>{c.numero}</strong><div className="text-[11px] text-ink-soft">{c.banque}</div></div> },
    { cle: 'sens', titre: 'Sens', rendu: (c) => <Badge ton={c.sens === 'recu' ? 'info' : 'neutral'}>{c.sens === 'recu' ? 'Reçu' : 'Émis'}</Badge> },
    { cle: 'tiers', titre: 'Titulaire / Bénéficiaire', rendu: (c) => c.tiers },
    { cle: 'ech', titre: 'Échéance', triValeur: (c) => c.echeance, rendu: (c) => formatDate(c.echeance) },
    { cle: 'mnt', titre: 'Montant', align: 'right', triValeur: (c) => c.montant, rendu: (c) => <strong>{formatFCFA(c.montant)}</strong> },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (c) => {
        const s = STATUT_CHEQUE[c.statut];
        return <Badge ton={s.ton}>{s.libelle}</Badge>;
      },
    },
    {
      cle: 'act',
      titre: 'Suivi',
      align: 'right',
      rendu: (c) =>
        peutValider ? (
          <button
            type="button"
            onClick={() => {
              setChqAction(c);
              setNvStatut(c.statut === 'remis' ? 'encaisse' : 'remis');
            }}
            className="btn-secondary btn-sm"
          >
            Mettre à jour
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink">Chèques & remises en banque</h1>
          <p className="text-xs text-ink-soft">
            Suivi des chèques reçus ou émis, bordereaux de remise et statuts d&apos;encaissement.
          </p>
        </div>
        {peutCreer && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModRem(true)} className="btn-secondary" disabled={!chequesRemettables.length}>
              <FileCheck className="h-4 w-4 text-primary" /> Bordereau de remise ({chequesRemettables.length})
            </button>
            <button type="button" onClick={() => setModChq(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Nouveau chèque
            </button>
          </div>
        )}
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={filtres}
          colonnes={colonnes}
          cleLigne={(c) => c.id}
          recherche={(c, q) => c.numero.toLowerCase().includes(q) || c.tiers.toLowerCase().includes(q) || c.banque.toLowerCase().includes(q)}
          placeholderRecherche="Rechercher par numéro, banque ou tiers…"
          filtresSlot={
            <select value={statutFiltre} onChange={(e) => setStatutFiltre(e.target.value)} className="input w-auto">
              <option value="tous">Tous les statuts</option>
              {Object.entries(STATUT_CHEQUE).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.libelle}
                </option>
              ))}
            </select>
          }
        />
      </div>

      <div className="card card-pad">
        <h2 className="mb-3 font-display text-sm font-bold text-ink">Bordereaux de remise ({remises.length})</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {remises.map((r) => (
            <div key={r.id} className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
              <div className="font-bold text-ink">{r.bordereau}</div>
              <div className="text-ink-soft">
                {formatDate(r.date)} • {r.chequeIds.length} chèque(s)
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal ouvert={modChq} onFermer={() => setModChq(false)} titre="Enregistrer un chèque">
        <form onSubmit={creerCheque} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Sens</label>
              <select value={sens} onChange={(e) => setSens(e.target.value as 'recu' | 'emis')} className="input">
                <option value="recu">Chèque reçu</option>
                <option value="emis">Chèque émis</option>
              </select>
            </div>
            <div>
              <label className="field-label">N° de chèque *</label>
              <input type="text" required value={numero} onChange={(e) => setNumero(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Banque *</label>
              <input type="text" required value={banque} onChange={(e) => setBanque(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant (FCFA) *</label>
              <input type="number" required min={1} value={montant} onChange={(e) => setMontant(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Date d&apos;émission *</label>
              <input type="date" required value={dateEmission} onChange={(e) => setDateEmission(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Échéance *</label>
              <input type="date" required value={echeance} onChange={(e) => setEcheance(e.target.value)} className="input" />
            </div>
          </div>
          <div>
            <label className="field-label">{sens === 'recu' ? 'Titulaire *' : 'Bénéficiaire *'}</label>
            <input type="text" required value={tiers} onChange={(e) => setTiers(e.target.value)} className="input" />
          </div>
          <div>
            <label className="field-label">Compte bancaire associé</label>
            <select value={compteId} onChange={(e) => setCompteId(e.target.value)} className="input">
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModChq(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer</button>
          </div>
        </form>
      </Modal>

      <Modal ouvert={modRem} onFermer={() => setModRem(false)} titre="Nouveau bordereau de remise">
        <form onSubmit={creerRemise} className="space-y-3">
          <div>
            <label className="field-label">Numéro de bordereau *</label>
            <input type="text" required value={remBordereau} onChange={(e) => setRemBordereau(e.target.value)} className="input" placeholder="Ex. REM-2026-12" />
          </div>
          <div>
            <label className="field-label">Compte de destination *</label>
            <select value={remCompte} onChange={(e) => setRemCompte(e.target.value)} className="input">
              {comptes.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Chèques à remettre</label>
            <div className="space-y-1.5 rounded-ctl border border-line p-2.5">
              {chequesRemettables.map((c) => (
                <label key={c.id} className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={remIds.includes(c.id)}
                      onChange={(e) =>
                        setRemIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)))
                      }
                    />
                    <span>{c.numero} — {c.tiers}</span>
                  </span>
                  <strong className="num">{formatFCFA(c.montant)}</strong>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModRem(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Valider la remise</button>
          </div>
        </form>
      </Modal>

      <Modal ouvert={!!chqAction} onFermer={() => setChqAction(null)} titre={`Statut du chèque ${chqAction?.numero ?? ''}`}>
        <form onSubmit={majStatut} className="space-y-3">
          <div>
            <label className="field-label">Nouveau statut</label>
            <select value={nvStatut} onChange={(e) => setNvStatut(e.target.value as StatutCheque)} className="input">
              {Object.entries(STATUT_CHEQUE).map(([k, v]) => (
                <option key={k} value={k}>{v.libelle}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Commentaire / référence</label>
            <input type="text" value={commStatut} onChange={(e) => setCommStatut(e.target.value)} className="input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setChqAction(null)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Mettre à jour</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
