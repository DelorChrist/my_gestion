import { useMemo, useState } from 'react';
import { ArrowLeftRight, Ban, Check, Paperclip, Plus, Trash2, Wallet } from 'lucide-react';
import type { OperationTresorerie } from '@/domain';
import { Card3D } from '@/components/cards3d/Card3D';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { operationsDesRecettes, situationsComptes } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { STATUT_OPERATION, TYPES_COMPTE } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function TresoreriePage() {
  const { comptes, operations, recettes, categories, utilisateurs, parametres, peut, executer } = useAppStore();
  const [compteFiltre, setCompteFiltre] = useState('tous');
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [inclureRecettes, setInclureRecettes] = useState(true);

  const [modOp, setModOp] = useState(false);
  const [modTrf, setModTrf] = useState(false);
  const [opAnnuler, setOpAnnuler] = useState<OperationTresorerie | null>(null);
  const [motifAnnul, setMotifAnnul] = useState('');

  // Formulaire opération
  const [opType, setOpType] = useState<'entree' | 'sortie'>('sortie');
  const [opDate, setOpDate] = useState(aujourdhui());
  const [opMontant, setOpMontant] = useState('');
  const [opCompte, setOpCompte] = useState(comptes[0]?.id ?? '');
  const [opCat, setOpCat] = useState(categories[0]?.libelle ?? 'Fonctionnement général');
  const [opMotif, setOpMotif] = useState('');
  const [opRef, setOpRef] = useState('');
  const [opJustif, setOpJustif] = useState('');

  // Formulaire transfert
  const [trDate, setTrDate] = useState(aujourdhui());
  const [trSource, setTrSource] = useState(comptes[0]?.id ?? '');
  const [trDest, setTrDest] = useState(comptes[1]?.id ?? '');
  const [trMontant, setTrMontant] = useState('');
  const [trMotif, setTrMotif] = useState('');
  const [trRef, setTrRef] = useState('');
  const [trDerog, setTrDerog] = useState('');

  const situations = useMemo(
    () => situationsComptes(comptes, operations, recettes),
    [comptes, operations, recettes],
  );
  const soldeSource = situations.find((s) => s.compte.id === trSource)?.solde ?? 0;
  const depassement = Number(trMontant) > soldeSource;

  const nomCompte = (id?: string) => comptes.find((c) => c.id === id)?.nom ?? '—';
  const nomUser = (id: string) => (id === 'systeme' ? 'Mediciel (auto)' : utilisateurs.find((u) => u.id === id)?.nom ?? id);

  const journal = useMemo(() => {
    const base = inclureRecettes ? [...operations, ...operationsDesRecettes(recettes, comptes)] : [...operations];
    return base
      .filter((o) => (compteFiltre === 'tous' ? true : o.compteId === compteFiltre || o.compteDestinationId === compteFiltre))
      .filter((o) => (statutFiltre === 'tous' ? true : o.statut === statutFiltre))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [operations, recettes, comptes, inclureRecettes, compteFiltre, statutFiltre]);

  const peutCreer = peut('tresorerie', 'creer');
  const peutValider = peut('tresorerie', 'valider');
  const peutSupprimer = peut('tresorerie', 'supprimer');

  const soumettreOp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerOperation(
          {
            type: opType,
            date: opDate,
            montant: Number(opMontant),
            compteId: opCompte || comptes[0]?.id || '',
            categorie: opCat,
            motif: opMotif,
            referencePiece: opRef,
            justificatif: opJustif || undefined,
          },
          uid,
        ),
      'Opération enregistrée dans le journal.',
    );
    if (ok) {
      setModOp(false);
      setOpMontant('');
      setOpMotif('');
      setOpRef('');
      setOpJustif('');
    }
  };

  const soumettreTransfert = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerTransfert(
          {
            date: trDate,
            montant: Number(trMontant),
            compteSourceId: trSource,
            compteDestinationId: trDest,
            motif: trMotif,
            referencePiece: trRef,
            derogation: depassement ? trDerog : undefined,
          },
          uid,
        ),
      'Transfert effectué (non compté dans les charges).',
    );
    if (ok) {
      setModTrf(false);
      setTrMontant('');
      setTrMotif('');
      setTrRef('');
      setTrDerog('');
    }
  };

  const confirmerAnnulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opAnnuler) return;
    const ok = await executer(
      (uid) => dataSource.annulerOperation(opAnnuler.id, motifAnnul, uid),
      'Annulation tracée enregistrée.',
    );
    if (ok) {
      setOpAnnuler(null);
      setMotifAnnul('');
    }
  };

  const colonnes: Colonne<OperationTresorerie>[] = [
    { cle: 'date', titre: 'Date', triValeur: (o) => o.date, rendu: (o) => formatDate(o.date) },
    {
      cle: 'motif',
      titre: 'Opération / motif',
      rendu: (o) => (
        <div>
          <div className="font-semibold text-ink">{o.motif}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
            <span>{o.categorie}</span>
            {o.referencePiece && <span className="font-mono">• {o.referencePiece}</span>}
            {o.justificatif && (
              <span className="inline-flex items-center gap-0.5 text-primary">
                <Paperclip className="h-3 w-3" /> {o.justificatif}
              </span>
            )}
            <SourceBadge source={o.source} />
          </div>
        </div>
      ),
    },
    {
      cle: 'compte',
      titre: 'Compte',
      rendu: (o) =>
        o.type === 'transfert' ? (
          <span className="text-xs font-medium">
            {nomCompte(o.compteId)} <span className="text-primary">→</span> {nomCompte(o.compteDestinationId)}
          </span>
        ) : (
          <span className="text-xs font-medium">{nomCompte(o.compteId)}</span>
        ),
    },
    {
      cle: 'montant',
      titre: 'Montant',
      align: 'right',
      triValeur: (o) => o.montant,
      rendu: (o) => (
        <span
          className={`font-bold ${
            o.statut === 'annulee'
              ? 'line-through text-ink-faint'
              : o.type === 'entree'
                ? 'text-success'
                : o.type === 'sortie'
                  ? 'text-danger'
                  : 'text-primary'
          }`}
        >
          {o.type === 'entree' ? '+ ' : o.type === 'sortie' ? '− ' : '⇄ '}
          {formatFCFA(o.montant)}
        </span>
      ),
    },
    {
      cle: 'auteur',
      titre: 'Auteur',
      rendu: (o) => <span className="text-xs text-ink-soft">{nomUser(o.utilisateurId)}</span>,
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (o) => {
        const s = STATUT_OPERATION[o.statut];
        return <Badge ton={s.ton}>{s.libelle}</Badge>;
      },
    },
    {
      cle: 'actions',
      titre: 'Actions',
      align: 'right',
      rendu: (o) => {
        if (o.origine === 'recette') return <span className="text-[11px] text-ink-faint">Auto</span>;
        return (
          <div className="flex justify-end gap-1">
            {o.statut === 'en_attente' && peutValider && (
              <button
                type="button"
                onClick={() => void executer((uid) => dataSource.validerOperation(o.id, uid), 'Opération validée.')}
                className="btn-success btn-sm px-2"
                title="Valider l'opération"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            )}
            {o.statut === 'validee' && peutValider && (
              <button
                type="button"
                onClick={() => {
                  setOpAnnuler(o);
                  setMotifAnnul('');
                }}
                className="btn-secondary btn-sm px-2 text-danger"
                title="Annulation tracée (suppression interdite)"
              >
                <Ban className="h-3.5 w-3.5" />
              </button>
            )}
            {o.statut === 'en_attente' && peutSupprimer && (
              <button
                type="button"
                onClick={() => void executer((uid) => dataSource.supprimerOperation(o.id, uid), 'Opération supprimée.')}
                className="btn-secondary btn-sm px-2 text-danger"
                title="Supprimer (brouillon non validé)"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Trésorerie & comptes</h1>
          <p className="text-xs text-ink-soft">
            Soldes théoriques par compte, entrées/sorties et transferts inter-comptes (jamais comptés en charge).
          </p>
        </div>
        {peutCreer && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModTrf(true)} className="btn-secondary">
              <ArrowLeftRight className="h-4 w-4 text-primary" /> Transfert entre comptes
            </button>
            <button type="button" onClick={() => setModOp(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Nouvelle opération
            </button>
          </div>
        )}
      </div>

      {/* Cartes des comptes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {situations.map((s) => (
          <Card3D key={s.compte.id} tiltMax={4} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge ton="primary">{TYPES_COMPTE[s.compte.type]}</Badge>
                <h2 className="mt-1.5 font-display text-base font-bold text-ink">{s.compte.nom}</h2>
                {s.compte.numero && <div className="font-mono text-[11px] text-ink-faint">{s.compte.numero}</div>}
              </div>
              <div className="icon-3d h-10 w-10 rounded-xl">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            <div className="num mt-3 font-display text-2xl font-extrabold text-ink">{formatFCFA(s.solde)}</div>

            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[11px] text-ink-soft">
              <span>Initial :</span>
              <span className="num text-right font-semibold text-ink">{formatFCFA(s.soldeInitial)}</span>
              <span>Entrées :</span>
              <span className="num text-right font-semibold text-success">+ {formatFCFA(s.entrees)}</span>
              <span>Sorties :</span>
              <span className="num text-right font-semibold text-danger">− {formatFCFA(s.sorties)}</span>
              <span>Transferts nets :</span>
              <span className="num text-right font-semibold text-primary">
                {formatFCFA(s.transfertsEntrants - s.transfertsSortants, { signe: true })}
              </span>
            </div>
          </Card3D>
        ))}
      </div>

      {/* Journal chronologique */}
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">Journal chronologique</h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-soft cursor-pointer">
            <input
              type="checkbox"
              checked={inclureRecettes}
              onChange={(e) => setInclureRecettes(e.target.checked)}
              className="rounded border-line text-primary"
            />
            Inclure les encaissements de recettes Mediciel
          </label>
        </div>

        <DataTable
          donnees={journal}
          colonnes={colonnes}
          cleLigne={(o) => o.id}
          recherche={(o, q) =>
            o.motif.toLowerCase().includes(q) ||
            o.categorie.toLowerCase().includes(q) ||
            (o.referencePiece ?? '').toLowerCase().includes(q)
          }
          placeholderRecherche="Rechercher par motif, catégorie, pièce…"
          filtresSlot={
            <div className="flex flex-wrap gap-2">
              <select value={compteFiltre} onChange={(e) => setCompteFiltre(e.target.value)} className="input w-auto">
                <option value="tous">Tous les comptes</option>
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
              <select value={statutFiltre} onChange={(e) => setStatutFiltre(e.target.value)} className="input w-auto">
                <option value="tous">Tous les statuts</option>
                <option value="validee">Validée</option>
                <option value="en_attente">En attente</option>
                <option value="annulee">Annulée</option>
              </select>
            </div>
          }
        />
      </div>

      {/* Modal Nouvelle opération */}
      <Modal
        ouvert={modOp}
        onFermer={() => setModOp(false)}
        titre="Nouvelle opération de trésorerie"
        sousTitre={`Au-delà de ${formatFCFA(parametres.seuilValidation)}, une sortie passe en attente de validation.`}
      >
        <form onSubmit={soumettreOp} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Type d&apos;opération *</label>
              <select value={opType} onChange={(e) => setOpType(e.target.value as 'entree' | 'sortie')} className="input">
                <option value="sortie">Sortie d&apos;argent</option>
                <option value="entree">Entrée d&apos;argent</option>
              </select>
            </div>
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={opDate} onChange={(e) => setOpDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant (FCFA) *</label>
              <input type="number" required min={1} value={opMontant} onChange={(e) => setOpMontant(e.target.value)} className="input" placeholder="Ex. 75000" />
            </div>
            <div>
              <label className="field-label">Compte concerné *</label>
              <select value={opCompte} onChange={(e) => setOpCompte(e.target.value)} className="input">
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Catégorie *</label>
            <select value={opCat} onChange={(e) => setOpCat(e.target.value)} className="input">
              {categories.map((c) => (
                <option key={c.id} value={c.libelle}>
                  {c.libelle}
                </option>
              ))}
              <option value="Ristourne fournisseur">Ristourne fournisseur</option>
              <option value="Apport / régularisation">Apport / régularisation</option>
            </select>
          </div>
          <div>
            <label className="field-label">Libellé / motif explicite *</label>
            <input type="text" required value={opMotif} onChange={(e) => setOpMotif(e.target.value)} className="input" placeholder="Motif détaillé de l'opération" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Référence pièce</label>
              <input type="text" value={opRef} onChange={(e) => setOpRef(e.target.value)} className="input" placeholder="Ex. FAC-042" />
            </div>
            <div>
              <label className="field-label">Justificatif (nom de fichier)</label>
              <input type="text" value={opJustif} onChange={(e) => setOpJustif(e.target.value)} className="input" placeholder="recu_042.pdf" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModOp(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Transfert */}
      <Modal
        ouvert={modTrf}
        onFermer={() => setModTrf(false)}
        titre="Transfert / ravitaillement entre comptes"
        sousTitre="Modifie les soldes des deux comptes sans être compté comme une charge."
      >
        <form onSubmit={soumettreTransfert} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Compte source *</label>
              <select value={trSource} onChange={(e) => setTrSource(e.target.value)} className="input">
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-ink-soft">
                Solde disponible : <strong className="num text-ink">{formatFCFA(soldeSource)}</strong>
              </p>
            </div>
            <div>
              <label className="field-label">Compte destination *</label>
              <select value={trDest} onChange={(e) => setTrDest(e.target.value)} className="input">
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={trDate} onChange={(e) => setTrDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant transféré (FCFA) *</label>
              <input type="number" required min={1} value={trMontant} onChange={(e) => setTrMontant(e.target.value)} className="input" />
            </div>
          </div>

          {depassement && (
            <div className="rounded-ctl border border-warning/40 bg-warning/10 p-3 text-xs">
              <strong className="text-amber-700 dark:text-amber-300">Solde source insuffisant :</strong>{' '}
              {parametres.autoriserDerogationSolde
                ? 'saisissez une justification de dérogation tracée pour poursuivre.'
                : 'la dérogation n\'est pas autorisée dans les paramètres.'}
              {parametres.autoriserDerogationSolde && (
                <input
                  type="text"
                  required
                  value={trDerog}
                  onChange={(e) => setTrDerog(e.target.value)}
                  placeholder="Justification de dérogation obligatoire"
                  className="input mt-2"
                />
              )}
            </div>
          )}

          <div>
            <label className="field-label">Motif *</label>
            <input type="text" required value={trMotif} onChange={(e) => setTrMotif(e.target.value)} className="input" placeholder="Ex. Ravitaillement caisse ou versement banque" />
          </div>
          <div>
            <label className="field-label">Référence pièce / bordereau</label>
            <input type="text" value={trRef} onChange={(e) => setTrRef(e.target.value)} className="input" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModTrf(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Valider le transfert
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Annulation tracée */}
      <Modal
        ouvert={!!opAnnuler}
        onFermer={() => setOpAnnuler(null)}
        titre="Annulation tracée d'une opération validée"
        sousTitre="Une opération validée ne peut pas être supprimée ; son annulation est conservée dans l'historique."
      >
        <form onSubmit={confirmerAnnulation} className="space-y-4">
          <div className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
            <strong>{opAnnuler?.motif}</strong> — {opAnnuler ? formatFCFA(opAnnuler.montant) : ''}
          </div>
          <div>
            <label className="field-label">Motif d&apos;annulation obligatoire (10 caractères min.)</label>
            <textarea rows={3} required value={motifAnnul} onChange={(e) => setMotifAnnul(e.target.value)} className="input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpAnnuler(null)} className="btn-secondary">
              Retour
            </button>
            <button type="submit" className="btn-danger">
              Confirmer l&apos;annulation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
