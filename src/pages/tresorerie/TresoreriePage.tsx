import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Calendar,
  Check,
  Eye,
  Landmark,
  Paperclip,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type { OperationTresorerie } from '@/domain';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { operationsDesRecettes, situationsComptes } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatDateHeure, formatFCFA } from '@/lib/format';
import { STATUT_OPERATION } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

function extraireHeure(op: OperationTresorerie): string {
  const iso = op.historique[0]?.date ?? op.validation?.date;
  if (!iso || !iso.includes('T')) return '-';
  const formatted = formatDateHeure(iso);
  return formatted.split(' à ')[1] ?? '-';
}

export function TresoreriePage() {
  const { comptes, operations, recettes, categories, utilisateurs, parametres, utilisateur, peut, executer } = useAppStore();
  const ref = aujourdhui();
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [compteFiltre, setCompteFiltre] = useState('tous');
  const [rubriqueFiltre, setRubriqueFiltre] = useState('toutes');
  const [statutFiltre, setStatutFiltre] = useState('tous');
  const [inclureRecettes, setInclureRecettes] = useState(true);

  const [modOp, setModOp] = useState(false);
  const [modVir, setModVir] = useState(false);
  const [opVoir, setOpVoir] = useState<OperationTresorerie | null>(null);
  const [opSupprimer, setOpSupprimer] = useState<OperationTresorerie | null>(null);

  // Formulaire unifié : Compte source obligatoire + Compte destination optionnel
  const [opDate, setOpDate] = useState(ref);
  const [opMontant, setOpMontant] = useState('');
  const [opSource, setOpSource] = useState(comptes[0]?.id ?? '');
  const [opDest, setOpDest] = useState('');
  const [opCatId, setOpCatId] = useState(categories[0]?.id ?? '');
  const [opMotif, setOpMotif] = useState('');
  const [opDerog, setOpDerog] = useState('');

  // Formulaire virement reçu (entrée bancaire)
  const [virDate, setVirDate] = useState(ref);
  const [virBanque, setVirBanque] = useState(comptes.find((c) => c.type === 'banque')?.id ?? comptes[0]?.id ?? '');
  const [virEmetteur, setVirEmetteur] = useState('');
  const [virMontant, setVirMontant] = useState('');
  const [virMotif, setVirMotif] = useState('');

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
  const nomUser = (id: string) =>
    id === 'systeme' ? 'Mediciel (auto)' : utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const toutesOperations = useMemo(
    () => (inclureRecettes ? [...operations, ...operationsDesRecettes(recettes, comptes)] : [...operations]),
    [operations, recettes, comptes, inclureRecettes],
  );

  const rubriquesDisponibles = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => set.add(c.libelle));
    toutesOperations.forEach((o) => set.add(o.categorie));
    return [...set].sort((a, b) => a.localeCompare(b, 'fr'));
  }, [categories, toutesOperations]);

  const journal = useMemo(() => {
    return toutesOperations
      .filter((o) => (!dateDebut || o.date >= dateDebut) && (!dateFin || o.date <= dateFin))
      .filter((o) =>
        compteFiltre === 'tous' ? true : o.compteId === compteFiltre || o.compteDestinationId === compteFiltre,
      )
      .filter((o) => (rubriqueFiltre === 'toutes' ? true : o.categorie === rubriqueFiltre))
      .filter((o) => (statutFiltre === 'tous' ? true : o.statut === statutFiltre))
      .sort((a, b) => {
        const cmpDate = b.date.localeCompare(a.date);
        if (cmpDate !== 0) return cmpDate;
        const ha = a.historique[0]?.date ?? '';
        const hb = b.historique[0]?.date ?? '';
        return hb.localeCompare(ha);
      });
  }, [toutesOperations, dateDebut, dateFin, compteFiltre, rubriqueFiltre, statutFiltre]);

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
    setOpDerog('');
    setModOp(true);
  };

  const ouvrirVirement = () => {
    setVirDate(aujourdhui());
    setVirBanque(comptes.find((c) => c.type === 'banque')?.id ?? comptes[0]?.id ?? '');
    setVirEmetteur('');
    setVirMontant('');
    setVirMotif('');
    setModVir(true);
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
              derogation: depassement ? opDerog : undefined,
            },
            uid,
          ),
        'Transfert entre comptes enregistré (référence générée automatiquement).',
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
            },
            uid,
          ),
        'Dépense enregistrée automatiquement (référence générée automatiquement).',
      );
      if (ok) setModOp(false);
    }
  };

  const soumettreVirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerOperation(
          {
            type: 'entree',
            date: virDate,
            montant: Number(virMontant),
            compteId: virBanque,
            categorie: 'Virement reçu',
            motif: `Virement reçu de ${virEmetteur.trim()}${virMotif.trim() ? ' - ' + virMotif.trim() : ''}`,
          },
          uid,
        ),
      'Virement bancaire reçu enregistré (référence générée automatiquement).',
    );
    if (ok) setModVir(false);
  };

  const confirmerSuppression = async () => {
    if (!opSupprimer) return;
    const ok = await executer(
      (uid) => dataSource.supprimerOperation(opSupprimer.id, uid),
      'Opération supprimée.',
    );
    if (ok) setOpSupprimer(null);
  };

  const imprimerOperation = (op: OperationTresorerie) => {
    setOpVoir(op);
    setTimeout(() => window.print(), 350);
  };

  const colonnes: Colonne<OperationTresorerie>[] = [
    {
      cle: 'date',
      titre: 'Date & heure',
      triValeur: (o) => o.date + ' ' + extraireHeure(o),
      rendu: (o) => (
        <div className="whitespace-nowrap">
          <div className="font-semibold text-ink">{formatDate(o.date)}</div>
          <div className="text-[11px] text-ink-soft">{extraireHeure(o)}</div>
        </div>
      ),
    },
    {
      cle: 'motif',
      titre: 'Opération / motif',
      rendu: (o) => (
        <div>
          <div className="font-semibold text-ink">{o.motif}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
            <Badge ton="primary">{o.categorie}</Badge>
            {o.referencePiece && <span className="font-mono">{o.referencePiece}</span>}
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
            {nomCompte(o.compteId)} <span className="font-bold text-primary">→</span> {nomCompte(o.compteDestinationId)}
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
      titre: 'Opérateur',
      rendu: (o) => <span className="text-xs font-medium text-ink">{nomUser(o.utilisateurId)}</span>,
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
      rendu: (o) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setOpVoir(o)}
            className="btn-secondary btn-sm px-2"
            title="Visualiser l'opération"
            aria-label="Visualiser"
          >
            <Eye className="h-3.5 w-3.5 text-primary" />
          </button>
          <button
            type="button"
            onClick={() => imprimerOperation(o)}
            className="btn-secondary btn-sm px-2"
            title="Imprimer le reçu"
            aria-label="Imprimer"
          >
            <Printer className="h-3.5 w-3.5 text-ink-soft" />
          </button>
          {o.statut === 'en_attente' && peutValider && (
            <button
              type="button"
              onClick={() => void executer((uid) => dataSource.validerOperation(o.id, uid), 'Opération validée.')}
              className="btn-success btn-sm px-2"
              title="Valider l'opération"
              aria-label="Valider"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          )}
          {/* Bouton supprimer uniquement sur les opérations NON Mediciel */}
          {o.source !== 'mediciel' && peutSupprimer && (
            <button
              type="button"
              onClick={() => setOpSupprimer(o)}
              className="btn-secondary btn-sm px-2 text-danger"
              title="Supprimer cette opération (non Mediciel)"
              aria-label="Supprimer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Opérations de trésorerie</h1>
          <p className="text-xs text-ink-soft">
            Compte source obligatoire. Sans destination = dépense automatique ; avec destination = transfert interne.
          </p>
        </div>
        {peutCreer && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={ouvrirVirement} className="btn-secondary">
              <ArrowDownLeft className="h-4 w-4 text-success" /> Virement reçu
            </button>
            <button type="button" onClick={() => ouvrirModal(true)} className="btn-secondary">
              <ArrowLeftRight className="h-4 w-4 text-primary" /> Transfert
            </button>
            <button type="button" onClick={() => ouvrirModal(false)} className="btn-primary">
              <Plus className="h-4 w-4" /> Nouvelle opération
            </button>
          </div>
        )}
      </div>

      {/* Résumé compact renvoyant vers Gestion des comptes & Comptes grossistes */}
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
          <span className="text-ink-soft">{comptes.filter((c) => c.actif).length} compte(s) actif(s)</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/tresorerie/grossistes" className="font-semibold text-primary hover:underline">
            Comptes grossistes →
          </Link>
          <Link to="/tresorerie/comptes" className="font-semibold text-primary hover:underline">
            Gérer les comptes →
          </Link>
        </div>
      </div>

      {/* Journal chronologique */}
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Journal chronologique</h2>
            <p className="text-[11px] text-ink-soft">
              {dateDebut || dateFin ? (
                <>
                  Filtré : {dateDebut ? `du ${formatDate(dateDebut)}` : ''} {dateFin ? `au ${formatDate(dateFin)}` : ''}{' '}
                </>
              ) : (
                'Toutes les dates '
              )}
              ({journal.length} opération{journal.length > 1 ? 's' : ''})
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-soft">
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
            nomUser(o.utilisateurId).toLowerCase().includes(q) ||
            (o.referencePiece ?? '').toLowerCase().includes(q)
          }
          placeholderRecherche="Rechercher par motif, rubrique, opérateur, référence..."
          filtresSlot={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-ctl border border-line bg-surface px-2.5 py-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                <input
                  type="date"
                  value={dateDebut}
                  max={dateFin || undefined}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="bg-transparent font-medium text-ink outline-none"
                  aria-label="Date de début"
                />
                <span className="text-ink-faint">→</span>
                <input
                  type="date"
                  value={dateFin}
                  min={dateDebut || undefined}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="bg-transparent font-medium text-ink outline-none"
                  aria-label="Date de fin"
                />
                {(dateDebut || dateFin) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateDebut('');
                      setDateFin('');
                    }}
                    className="ml-0.5 text-ink-faint hover:text-danger"
                    title="Effacer les dates"
                    aria-label="Effacer les dates"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <select value={compteFiltre} onChange={(e) => setCompteFiltre(e.target.value)} className="input w-auto">
                <option value="tous">Tous les comptes</option>
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
              <select value={rubriqueFiltre} onChange={(e) => setRubriqueFiltre(e.target.value)} className="input w-auto">
                <option value="toutes">Toutes les rubriques</option>
                {rubriquesDisponibles.map((r) => (
                  <option key={r} value={r}>
                    {r}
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

      {/* Modal unifiée : Nouvelle opération (dépense auto ou transfert) */}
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
              <select required value={sourceIdEffectif} onChange={(e) => setOpSource(e.target.value)} className="input">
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
              <p className="mt-1 text-[11px] text-ink-faint">Laissez vide pour enregistrer une dépense.</p>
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
            <div className="rounded-ctl border border-danger/40 bg-danger/10 p-2.5 text-xs font-medium text-danger">
              Le compte source et le compte destination doivent être différents.
            </div>
          )}

          {depassement && !memeCompte && (
            <div className="rounded-ctl border border-warning/40 bg-warning/10 p-3 text-xs">
              <strong className="text-amber-700 dark:text-amber-300">Solde source insuffisant :</strong>{' '}
              {parametres.autoriserDerogationSolde
                ? 'saisissez une justification de dérogation tracée pour poursuivre.'
                : "la dérogation n'est pas autorisée dans les paramètres."}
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

      {/* Modal Virement reçu (entrée bancaire) */}
      <Modal
        ouvert={modVir}
        onFermer={() => setModVir(false)}
        titre="Enregistrer un virement reçu"
        sousTitre="Alimente directement le compte bancaire sélectionné (entrée d'argent, référence générée automatiquement)."
      >
        <form onSubmit={soumettreVirement} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Compte bancaire bénéficiaire *</label>
              <select required value={virBanque} onChange={(e) => setVirBanque(e.target.value)} className="input">
                {comptes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Date de réception *</label>
              <input type="date" required value={virDate} onChange={(e) => setVirDate(e.target.value)} className="input" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Émetteur / Donneur d&apos;ordre *</label>
              <input
                type="text"
                required
                value={virEmetteur}
                onChange={(e) => setVirEmetteur(e.target.value)}
                className="input"
                placeholder="Ex. Mutuelle MUGEF-CI"
              />
            </div>
            <div>
              <label className="field-label">Montant reçu (FCFA) *</label>
              <input
                type="number"
                required
                min={1}
                value={virMontant}
                onChange={(e) => setVirMontant(e.target.value)}
                className="input"
                placeholder="Ex. 1250000"
              />
            </div>
          </div>
          <div>
            <label className="field-label">Motif / détail (optionnel)</label>
            <input
              type="text"
              value={virMotif}
              onChange={(e) => setVirMotif(e.target.value)}
              className="input"
              placeholder="Ex. Remboursement tiers payant novembre"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModVir(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-success">
              Enregistrer le virement
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Visualisation & Impression A4 d'une opération */}
      <Modal
        ouvert={!!opVoir}
        onFermer={() => setOpVoir(null)}
        titre="Fiche d'opération de trésorerie"
        largeur="lg"
      >
        {opVoir && (
          <div className="space-y-4">
            <div className="print-area rounded-ctl border border-line bg-white p-6 text-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-3">
                <div className="flex items-center gap-3">
                  <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo" className="h-10 w-auto object-contain" />
                  <div>
                    <div className="font-display text-sm font-extrabold">{parametres.nomStructure}</div>
                    <div className="text-[11px] text-slate-600">{parametres.adresseStructure}</div>
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-600">
                  <div className="font-bold uppercase text-primary">Reçu d&apos;opération</div>
                  <div className="font-mono text-xs font-bold text-slate-900">{opVoir.referencePiece ?? opVoir.id}</div>
                  <div>Édité le {formatDateHeure(new Date().toISOString())}</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Type d&apos;opération :</span>{' '}
                  <strong className="uppercase">
                    {opVoir.type === 'entree' ? 'Entrée' : opVoir.type === 'sortie' ? 'Sortie / Dépense' : 'Transfert interne'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Statut :</span>{' '}
                  <strong>{STATUT_OPERATION[opVoir.statut].libelle}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Date & heure :</span>{' '}
                  <strong>{formatDate(opVoir.date)} à {extraireHeure(opVoir)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Opérateur :</span>{' '}
                  <strong>{nomUser(opVoir.utilisateurId)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Rubrique :</span> <strong>{opVoir.categorie}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Source des données :</span>{' '}
                  <strong>{opVoir.source === 'mediciel' ? 'API Mediciel' : 'Saisie manuelle'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Compte source :</span> <strong>{nomCompte(opVoir.compteId)}</strong>
                </div>
                {opVoir.compteDestinationId && (
                  <div>
                    <span className="text-slate-500">Compte destination :</span>{' '}
                    <strong>{nomCompte(opVoir.compteDestinationId)}</strong>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Motif / libellé :</span> <strong>{opVoir.motif}</strong>
                </div>
                {opVoir.derogation && (
                  <div className="sm:col-span-2 rounded bg-amber-50 p-2 text-amber-800">
                    <strong>Dérogation solde :</strong> {opVoir.derogation}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3">
                <span className="text-xs font-semibold uppercase text-slate-600">Montant de l&apos;opération</span>
                <span
                  className={`num font-display text-xl font-extrabold ${
                    opVoir.type === 'entree' ? 'text-green-600' : opVoir.type === 'sortie' ? 'text-red-600' : 'text-blue-600'
                  }`}
                >
                  {opVoir.type === 'entree' ? '+ ' : opVoir.type === 'sortie' ? '− ' : '⇄ '}
                  {formatFCFA(opVoir.montant)}
                </span>
              </div>

              {opVoir.historique.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-500">Traçabilité</div>
                  <ul className="space-y-1 text-[11px] text-slate-700">
                    {opVoir.historique.map((h, i) => (
                      <li key={i}>
                        {formatDateHeure(h.date)} - <strong>{nomUser(h.auteurId)}</strong> : {h.action}
                        {h.detail ? ` (${h.detail})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 flex justify-between border-t border-slate-200 pt-2 text-[10px] text-slate-500">
                <span>
                  {dateDebut || dateFin
                    ? `Période : ${dateDebut ? formatDate(dateDebut) : '...'} au ${dateFin ? formatDate(dateFin) : '...'}`
                    : 'Journal des opérations'}
                </span>
                <span>Imprimé par : {utilisateur?.nom ?? '-'}</span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button type="button" onClick={() => setOpVoir(null)} className="btn-secondary">
                Fermer
              </button>
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="h-4 w-4" /> Imprimer
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal confirmation suppression (non Mediciel uniquement) */}
      <Modal
        ouvert={!!opSupprimer}
        onFermer={() => setOpSupprimer(null)}
        titre="Supprimer l'opération"
        sousTitre="Seules les opérations saisies manuellement (non Mediciel) peuvent être supprimées."
      >
        <div className="space-y-4">
          <div className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
            <div className="font-bold text-ink">{opSupprimer?.motif}</div>
            <div className="mt-1 text-ink-soft">
              {opSupprimer ? `${formatDate(opSupprimer.date)} • ${formatFCFA(opSupprimer.montant)}` : ''}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpSupprimer(null)} className="btn-secondary">
              Annuler
            </button>
            <button type="button" onClick={() => void confirmerSuppression()} className="btn-danger">
              Confirmer la suppression
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
