import { useMemo, useState } from 'react';
import { Edit2, Landmark, Plus, Wallet } from 'lucide-react';
import type { Compte, ModeReglement, TypeCompte } from '@/domain';
import { Card3D } from '@/components/cards3d/Card3D';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { situationsComptes } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { MODES_REGLEMENT, TYPES_COMPTE } from '@/lib/statuts';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

const MODES: ModeReglement[] = ['especes', 'mobile_money', 'carte', 'cheque'];

export function ComptesPage() {
  const { comptes, operations, recettes, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [nom, setNom] = useState('');
  const [type, setType] = useState<TypeCompte>('caisse');
  const [numero, setNumero] = useState('');
  const [soldeInitial, setSoldeInitial] = useState('0');
  const [dateSoldeInitial, setDateSoldeInitial] = useState(aujourdhui());
  const [modesRecette, setModesRecette] = useState<ModeReglement[]>([]);
  const [actif, setActif] = useState(true);

  const situations = useMemo(
    () => situationsComptes(comptes, operations, recettes),
    [comptes, operations, recettes],
  );

  const soldeConsolide = useMemo(() => situations.reduce((s, x) => s + x.solde, 0), [situations]);
  const totalEntrees = useMemo(() => situations.reduce((s, x) => s + x.entrees, 0), [situations]);
  const totalSorties = useMemo(() => situations.reduce((s, x) => s + x.sorties, 0), [situations]);

  const peutCreer = peut('tresorerie', 'creer');
  const peutModifier = peut('tresorerie', 'modifier');

  const ouvrir = (c?: Compte) => {
    if (c) {
      setEditId(c.id);
      setNom(c.nom);
      setType(c.type);
      setNumero(c.numero ?? '');
      setSoldeInitial(String(c.soldeInitial));
      setDateSoldeInitial(c.dateSoldeInitial);
      setModesRecette([...c.modesRecette]);
      setActif(c.actif);
    } else {
      setEditId(undefined);
      setNom('');
      setType('banque');
      setNumero('');
      setSoldeInitial('0');
      setDateSoldeInitial(aujourdhui());
      setModesRecette([]);
      setActif(true);
    }
    setMod(true);
  };

  const toggleMode = (m: ModeReglement) => {
    setModesRecette((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.enregistrerCompte(
          {
            id: editId,
            nom: nom.trim(),
            type,
            numero: numero.trim() || undefined,
            soldeInitial: Number(soldeInitial) || 0,
            dateSoldeInitial,
            modesRecette,
            actif,
          },
          uid,
        ),
      editId ? 'Compte mis à jour.' : 'Nouveau compte créé.',
    );
    if (ok) setMod(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Gestion des comptes</h1>
          <p className="text-xs text-ink-soft">
            Création, paramétrage et solde théorique des comptes de caisse, banque et mobile money.
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => ouvrir()} className="btn-primary">
            <Plus className="h-4 w-4" /> Nouveau compte
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard3D
          titre="Solde consolidé"
          valeur={formatFCFA(soldeConsolide)}
          sousTitre={`${comptes.filter((c) => c.actif).length} compte(s) actif(s)`}
          icone={Landmark}
          ton="primary"
        />
        <KpiCard3D titre="Total des entrées" valeur={formatFCFA(totalEntrees)} icone={Wallet} ton="success" />
        <KpiCard3D titre="Total des sorties" valeur={formatFCFA(totalSorties)} icone={Wallet} ton="danger" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {situations.map((s) => (
          <Card3D key={s.compte.id} tiltMax={4} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge ton="primary">{TYPES_COMPTE[s.compte.type]}</Badge>
                  <Badge ton={s.compte.actif ? 'success' : 'neutral'}>
                    {s.compte.actif ? 'Actif' : 'Inactif'}
                  </Badge>
                </div>
                <h2 className="mt-2 truncate font-display text-base font-bold text-ink">{s.compte.nom}</h2>
                {s.compte.numero && <div className="font-mono text-[11px] text-ink-faint">{s.compte.numero}</div>}
              </div>
              <div className="icon-3d h-10 w-10 shrink-0 rounded-xl">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            <div className="num mt-3 font-display text-2xl font-extrabold text-ink">{formatFCFA(s.solde)}</div>

            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[11px] text-ink-soft">
              <span>Solde initial ({formatDate(s.compte.dateSoldeInitial)}) :</span>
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

            {s.compte.modesRecette.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1 border-t border-line/70 pt-2">
                {s.compte.modesRecette.map((m) => (
                  <span key={m} className="rounded bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-ink-soft">
                    Recette : {MODES_REGLEMENT[m] ?? m}
                  </span>
                ))}
              </div>
            )}

            {peutModifier && (
              <div className="mt-3 flex justify-end">
                <button type="button" onClick={() => ouvrir(s.compte)} className="btn-secondary btn-sm">
                  <Edit2 className="h-3.5 w-3.5" /> Modifier
                </button>
              </div>
            )}
          </Card3D>
        ))}
      </div>

      <Modal
        ouvert={mod}
        onFermer={() => setMod(false)}
        titre={editId ? 'Modifier le compte' : 'Nouveau compte de trésorerie'}
        sousTitre="Paramétrez le type, le solde initial et les modes de règlement des recettes rattachés."
      >
        <form onSubmit={soumettre} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Nom du compte *</label>
              <input type="text" required value={nom} onChange={(e) => setNom(e.target.value)} className="input" placeholder="Ex. Banque BOA" />
            </div>
            <div>
              <label className="field-label">Type *</label>
              <select value={type} onChange={(e) => setType(e.target.value as TypeCompte)} className="input">
                {Object.entries(TYPES_COMPTE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Numéro / RIB / Téléphone</label>
              <input type="text" value={numero} onChange={(e) => setNumero(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Date du solde initial *</label>
              <input type="date" required value={dateSoldeInitial} onChange={(e) => setDateSoldeInitial(e.target.value)} className="input" />
            </div>
          </div>

          <div>
            <label className="field-label">Solde initial (FCFA) *</label>
            <input type="number" required value={soldeInitial} onChange={(e) => setSoldeInitial(e.target.value)} className="input" />
          </div>

          <div>
            <label className="field-label">Modes de règlement des recettes encaissés sur ce compte</label>
            <div className="grid grid-cols-2 gap-2 rounded-ctl border border-line bg-surface-muted p-3 text-xs">
              {MODES.map((m) => (
                <label key={m} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={modesRecette.includes(m)} onChange={() => toggleMode(m)} />
                  <span>{MODES_REGLEMENT[m] ?? m}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} />
            Compte actif
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
