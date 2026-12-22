import { useMemo, useState } from 'react';
import { Check, Paperclip, Plus, Receipt } from 'lucide-react';
import type { Depense } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { STATUT_OPERATION } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function DepensesPage() {
  const { depenses, categories, comptes, operations, parametres, peut, executer } = useAppStore();
  const [catFiltre, setCatFiltre] = useState('toutes');
  const [mod, setMod] = useState(false);

  const [date, setDate] = useState(aujourdhui());
  const [montant, setMontant] = useState('');
  const [categorieId, setCategorieId] = useState(categories[0]?.id ?? '');
  const [compteId, setCompteId] = useState(comptes[0]?.id ?? '');
  const [motif, setMotif] = useState('');
  const [justificatif, setJustificatif] = useState('');

  const opsMap = useMemo(() => new Map(operations.map((o) => [o.id, o])), [operations]);
  const nomCat = (id: string) => categories.find((c) => c.id === id)?.libelle ?? '-';
  const nomCompte = (id: string) => comptes.find((c) => c.id === id)?.nom ?? '-';

  const filtrees = useMemo(
    () => depenses.filter((d) => (catFiltre === 'toutes' ? true : d.categorieId === catFiltre)),
    [depenses, catFiltre],
  );

  const totalValide = depenses
    .filter((d) => opsMap.get(d.operationId)?.statut === 'validee')
    .reduce((s, d) => s + d.montant, 0);
  const enAttente = depenses.filter((d) => opsMap.get(d.operationId)?.statut === 'en_attente');

  const peutCreer = peut('depenses', 'creer');
  const peutValider = peut('depenses', 'valider');

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerDepense(
          {
            date,
            montant: Number(montant),
            categorieId: categorieId || categories[0]?.id || '',
            motif,
            compteId: compteId || comptes[0]?.id || '',
            justificatif: justificatif || undefined,
          },
          uid,
        ),
      'Dépense enregistrée.',
    );
    if (ok) {
      setMod(false);
      setMontant('');
      setMotif('');
      setJustificatif('');
    }
  };

  const colonnes: Colonne<Depense>[] = [
    { cle: 'date', titre: 'Date', triValeur: (d) => d.date, rendu: (d) => formatDate(d.date) },
    {
      cle: 'motif',
      titre: 'Motif',
      rendu: (d) => (
        <div>
          <div className="font-semibold text-ink">{d.motif}</div>
          {d.justificatif && (
            <span className="inline-flex items-center gap-1 text-[11px] text-primary">
              <Paperclip className="h-3 w-3" /> {d.justificatif}
            </span>
          )}
        </div>
      ),
    },
    { cle: 'cat', titre: 'Catégorie', rendu: (d) => <Badge ton="primary">{nomCat(d.categorieId)}</Badge> },
    { cle: 'cpt', titre: 'Compte', rendu: (d) => nomCompte(d.compteId) },
    { cle: 'mnt', titre: 'Montant', align: 'right', triValeur: (d) => d.montant, rendu: (d) => <strong>{formatFCFA(d.montant)}</strong> },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (d) => {
        const st = opsMap.get(d.operationId)?.statut ?? 'validee';
        const def = STATUT_OPERATION[st];
        return <Badge ton={def.ton}>{def.libelle}</Badge>;
      },
    },
    {
      cle: 'act',
      titre: 'Validation',
      align: 'right',
      rendu: (d) => {
        const op = opsMap.get(d.operationId);
        if (op?.statut === 'en_attente' && peutValider) {
          return (
            <button
              type="button"
              onClick={() => void executer((uid) => dataSource.validerOperation(op.id, uid), 'Dépense validée.')}
              className="btn-success btn-sm"
            >
              <Check className="h-3.5 w-3.5" /> Valider
            </button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Dépenses par catégorie</h1>
          <p className="text-xs text-ink-soft">
            Toute dépense doit comporter une catégorie paramétrable et un motif explicite.
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setMod(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Déclarer une dépense
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard3D titre="Dépenses validées" valeur={formatFCFA(totalValide)} icone={Receipt} />
        <KpiCard3D
          titre="En attente de validation"
          valeur={formatFCFA(enAttente.reduce((s, d) => s + d.montant, 0))}
          sousTitre={`${enAttente.length} dépense(s) > ${formatFCFA(parametres.seuilValidation)}`}
          icone={Receipt}
          ton="warning"
        />
        <KpiCard3D titre="Nombre de catégories actives" valeur={String(categories.filter((c) => c.actif).length)} icone={Receipt} ton="info" />
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={filtrees}
          colonnes={colonnes}
          cleLigne={(d) => d.id}
          recherche={(d, q) => d.motif.toLowerCase().includes(q) || nomCat(d.categorieId).toLowerCase().includes(q)}
          placeholderRecherche="Rechercher par motif ou catégorie…"
          filtresSlot={
            <select value={catFiltre} onChange={(e) => setCatFiltre(e.target.value)} className="input w-auto">
              <option value="toutes">Toutes les catégories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.libelle}
                </option>
              ))}
            </select>
          }
        />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre="Déclarer une dépense" sousTitre="Catégorie et motif obligatoires.">
        <form onSubmit={soumettre} className="space-y-3.5">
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
              <label className="field-label">Catégorie *</label>
              <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)} className="input">
                {categories.filter((c) => c.actif).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.libelle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Compte utilisé *</label>
              <select value={compteId} onChange={(e) => setCompteId(e.target.value)} className="input">
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Motif explicite *</label>
            <input type="text" required value={motif} onChange={(e) => setMotif(e.target.value)} className="input" placeholder="Ex. Facture CIE ou achat fournitures" />
          </div>
          <div>
            <label className="field-label">Pièce justificative (nom de fichier)</label>
            <input type="text" value={justificatif} onChange={(e) => setJustificatif(e.target.value)} className="input" placeholder="facture_001.pdf" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer la dépense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
