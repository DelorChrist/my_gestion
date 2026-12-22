import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Ban, Check, Landmark, Paperclip, Plus, Trash2 } from 'lucide-react';
import type { OperationTresorerie } from '@/domain';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { operationsDesRecettes, situationsComptes } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { STATUT_OPERATION } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function TresoreriePage() {
  const { comptes, operations, recettes, categories, utilisateurs, parametres, peut, executer } = useAppStore();
  const [compteFiltre, setCompteFiltre] = useState('tous');
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [inclureRecettes, setInclureRecettes] = useState(true);

  const [modOp, setModOp] = useState(false);
  const [opAnnuler, setOpAnnuler] = useState<OperationTresorerie | null>(null);
  const [motifAnnul, setMotifAnnul] = useState('');

  // Formulaire unifié : Compte source obligatoire + Compte destination optionnel
  // (destination vide = Dépense automatique ; destination renseignée = Transfert interne)
  const [opDate, setOpDate] = useState(aujourdhui());
  const [opMontant, setOpMontant] = useState('');
  const [opSource, setOpSource] = useState(comptes[0]?.id ?? '');
  const [opDest, setOpDest] = useState('');
  const [opCatId, setOpCatId] = useState(categories[0]?.id ?? '');
  const [opMotif, setOpMotif] = useState('');
  const [opRef, setOpRef] = useState('');
  const [opJustif, setOpJustif] = useState('');
  const [opDerog, setOpDerog] = useState('');

  const situations = useMemo(
    () => situationsComptes(comptes, operations, recettes),
    [comptes, operations, recettes],
  );

  const estTransfert = Boolean(opDest);
  const sourceIdEffectif = opSource || comptes[0]?.id || '';
  const soldeSource = situations.find((s) => s.compte.id === sourceIdEffectif)?.solde ?? 0;
  const depassement = estTransfert && Number(opMontant) > soldeSource;
  const memeCompte = estTransfert && opDest === sourceIdEffectif;

  const nomCompte = (id?: string) => comptes.find((c) => c.id === id)?.nom ?? '-';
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

  const ouvrirModal = (avecTransfert: boolean) => {
    const src = comptes[0]?.id ?? '';
    setOpDate(aujourdhui());
    setOpMontant('');
    setOpSource(src);
    setOpDest(avecTransfert ? comptes.find((c) => c.id !== src)?.id ?? '' : '');
    setOpCatId(categories.find((c) => c.actif)?.id ?? categories[0]?.id ?? '');
    setOpMotif('');
    setOpRef('');
    setOpJustif('');
    setOpDerog('');
    setModOp(true);
  };

  const soumettreOp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceIdEffectif) return;

    if (estTransfert) {
      const ok = await executer(
        (uid) =>
          dataSource.creerTransfert(
            {
              date: opDate,
              montant: Number(opMontant),
              compteSourceId: sourceIdEffectif,
              compteDestinationId: opDest,
              motif: opMotif,
              referencePiece: opRef || undefined,
              derogation: depassement ? opDerog : undefined,
            },
            uid,
          ),
        'Transfert entre comptes enregistré (non compté en charge).',
      );
      if (ok) setModOp(false);
    } else {
      const ok = await executer(
        (uid) =>
          dataSource.creerDepense(
            {
              date: opDate,
              montant: Number(opMontant),
              categorieId: opCatId || categories[0]?.id || '',
              motif: opMotif,
              compteId: sourceIdEffectif,
              justificatif: opJustif || undefined,
            },
            uid,
          ),
        'Dépense enregistrée automatiquement (journal & dépenses mis à jour).',
      );
      if (ok) setModOp(false);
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
      titre: 'Source → Destination',
      rendu: (o) =>
        o.type === 'transfert' ? (
          <span className="text-xs font-medium">
            {nomCompte(o.compteId)} <span className="text-primary font-bold">→</span> {nomCompte(o.compteDestinationId)}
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
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Opérations de trésorerie</h1>
          <p className="text-xs text-ink-soft">
            Compte source obligatoire. Sans compte destination, l&apos;opération devient automatiquement une dépense ; avec un compte destination, c&apos;est un transfert interne.
          </p>
        </div>
        {peutCreer && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => ouvrirModal(true)} className="btn-secondary">
              <ArrowLeftRight className="h-4 w-4 text-primary" /> Transfert
            </button>
            <button type="button" onClick={() => ouvrirModal(false)} className="btn-primary">
              <Plus className="h-4 w-4" /> Nouvelle opération
            </button>
          </div>
        )}
      </div>

      {/* Résumé compact renvoyant vers la sous-page « Gestion des comptes » */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface-muted px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <Landmark className="h-4 w-4 text-primary" />
            Solde consolidé :{' '}
            <strong className="num text-sm text-primary">
              {formatFCFA(situations.reduce((s, x) => s + x.solde, 0))}
            </strong>
          </span>
          <span className="text-ink-faint">•</span>
          <span className="text-ink-soft">
            {comptes.filter((c) => c.actif).length} compte(s) actif(s)
          </span>
        </div>
        <Link to="/tresorerie/comptes" className="font-semibold text-primary hover:underline">
          Gérer les comptes →
        </Link>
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

      {/* Modal unifiée : Compte source obligatoire + Compte destination optionnel */}
      <Modal
        ouvert={modOp}
        onFermer={() => setModOp(false)}
        titre="Nouvelle opération de trésorerie"
        sousTitre={
          estTransfert
            ? 'Transfert interne entre deux comptes (non compté dans les charges).'
            : `Sans compte destination, cette opération sera enregistrée automatiquement comme une dépense (validation requise > ${formatFCFA(parametres.seuilValidation)}).`
        }
      >
        <form onSubmit={soumettreOp} className="space-y-3.5">
          {/* Indicateur automatique du type d'opération */}
          <div className="flex items-center justify-between rounded-ctl border border-line bg-surface-muted px-3 py-2 text-xs">
            <span className="font-medium text-ink-soft">Nature détectée automatiquement :</span>
            {estTransfert ? (
              <Badge ton="primary">
                <ArrowLeftRight className="h-3 w-3" /> Transfert interne
              </Badge>
            ) : (
              <Badge ton="warning">Dépense / sortie</Badge>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Compte source *</label>
              <select
                required
                value={sourceIdEffectif}
                onChange={(e) => setOpSource(e.target.value)}
                className="input"
              >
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
              <label className="field-label">Compte destination (optionnel)</label>
              <select value={opDest} onChange={(e) => setOpDest(e.target.value)} className="input">
                <option value="">Aucune - Dépense automatique</option>
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-ink-faint">
                Laissez vide pour enregistrer une dépense.
              </p>
            </div>

            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={opDate} onChange={(e) => setOpDate(e.target.value)} className="input" />
            </div>

            <div>
              <label className="field-label">Montant (FCFA) *</label>
              <input
                type="number"
                required
                min={1}
                value={opMontant}
                onChange={(e) => setOpMontant(e.target.value)}
                className="input"
                placeholder="Ex. 75000"
              />
            </div>
          </div>

          {memeCompte && (
            <div className="rounded-ctl border border-danger/40 bg-danger/10 p-2.5 text-xs text-danger font-medium">
              Le compte source et le compte destination doivent être différents.
            </div>
          )}

          {depassement && !memeCompte && (
            <div className="rounded-ctl border border-warning/40 bg-warning/10 p-3 text-xs">
              <strong className="text-amber-700 dark:text-amber-300">Solde source insuffisant :</strong>{' '}
              {parametres.autoriserDerogationSolde
                ? 'saisissez une justification de dérogation tracée pour poursuivre.'
                : 'la dérogation n\'est pas autorisée dans les paramètres.'}
              {parametres.autoriserDerogationSolde && (
                <input
                  type="text"
                  required
                  value={opDerog}
                  onChange={(e) => setOpDerog(e.target.value)}
                  placeholder="Justification de dérogation obligatoire"
                  className="input mt-2"
                />
              )}
            </div>
          )}

          {!estTransfert && (
            <div>
              <label className="field-label">Rubrique / catégorie de dépense *</label>
              <select required value={opCatId} onChange={(e) => setOpCatId(e.target.value)} className="input">
                {categories
                  .filter((c) => c.actif)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.libelle}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="field-label">Libellé / motif explicite *</label>
            <input
              type="text"
              required
              value={opMotif}
              onChange={(e) => setOpMotif(e.target.value)}
              className="input"
              placeholder={
                estTransfert
                  ? 'Ex. Versement caisse vers banque SGBCI'
                  : 'Ex. Achat fournitures ou paiement facture'
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Référence pièce / bordereau</label>
              <input type="text" value={opRef} onChange={(e) => setOpRef(e.target.value)} className="input" placeholder="Ex. FAC-042" />
            </div>
            {!estTransfert && (
              <div>
                <label className="field-label">Justificatif (nom de fichier)</label>
                <input type="text" value={opJustif} onChange={(e) => setOpJustif(e.target.value)} className="input" placeholder="recu_042.pdf" />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModOp(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" disabled={memeCompte} className="btn-primary">
              {estTransfert ? 'Valider le transfert' : 'Enregistrer la dépense'}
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
            <strong>{opAnnuler?.motif}</strong> - {opAnnuler ? formatFCFA(opAnnuler.montant) : ''}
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
