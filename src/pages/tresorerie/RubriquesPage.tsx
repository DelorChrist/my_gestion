import { useMemo, useState } from 'react';
import { Edit2, Plus, Tag } from 'lucide-react';
import type { CategorieDepense } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function RubriquesPage() {
  const { categories, depenses, operations, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [libelle, setLibelle] = useState('');
  const [actif, setActif] = useState(true);

  const peutCreer = peut('tresorerie', 'creer');
  const peutModifier = peut('tresorerie', 'modifier');

  const enrichies = useMemo(() => {
    const opsParCat = new Map<string, number>();
    operations.forEach((o) => {
      opsParCat.set(o.categorie, (opsParCat.get(o.categorie) ?? 0) + 1);
    });
    return categories.map((c) => {
      const deps = depenses.filter((d) => d.categorieId === c.id);
      const totalDepenses = deps.reduce((s, d) => s + d.montant, 0);
      return {
        categorie: c,
        nbOperations: opsParCat.get(c.libelle) ?? 0,
        nbDepenses: deps.length,
        totalDepenses,
      };
    });
  }, [categories, depenses, operations]);

  const ouvrir = (c?: CategorieDepense) => {
    if (c) {
      setEditId(c.id);
      setLibelle(c.libelle);
      setActif(c.actif);
    } else {
      setEditId(undefined);
      setLibelle('');
      setActif(true);
    }
    setMod(true);
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) => dataSource.enregistrerCategorie({ id: editId, libelle: libelle.trim(), actif }, uid),
      editId ? 'Rubrique mise à jour.' : 'Rubrique d\'opération créée.',
    );
    if (ok) setMod(false);
  };

  const colonnes: Colonne<(typeof enrichies)[number]>[] = [
    {
      cle: 'libelle',
      titre: 'Rubrique d\'opération',
      triValeur: (x) => x.categorie.libelle,
      rendu: (x) => <strong className="text-ink">{x.categorie.libelle}</strong>,
    },
    {
      cle: 'ops',
      titre: 'Opérations liées',
      align: 'right',
      triValeur: (x) => x.nbOperations,
      rendu: (x) => x.nbOperations,
    },
    {
      cle: 'deps',
      titre: 'Dépenses associées',
      align: 'right',
      triValeur: (x) => x.nbDepenses,
      rendu: (x) => x.nbDepenses,
    },
    {
      cle: 'total',
      titre: 'Cumul dépenses',
      align: 'right',
      triValeur: (x) => x.totalDepenses,
      rendu: (x) => <span className="font-semibold text-primary">{formatFCFA(x.totalDepenses)}</span>,
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (x) => (
        <Badge ton={x.categorie.actif ? 'success' : 'neutral'}>
          {x.categorie.actif ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      cle: 'act',
      titre: 'Actions',
      align: 'right',
      rendu: (x) =>
        peutModifier ? (
          <button type="button" onClick={() => ouvrir(x.categorie)} className="btn-secondary btn-sm">
            <Edit2 className="h-3.5 w-3.5" /> Modifier
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Rubriques d&apos;opérations</h1>
          <p className="text-xs text-ink-soft">
            Catégories utilisées pour ventiler les opérations de trésorerie et les dépenses.
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => ouvrir()} className="btn-primary">
            <Plus className="h-4 w-4" /> Nouvelle rubrique
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard3D
          titre="Rubriques actives"
          valeur={String(categories.filter((c) => c.actif).length)}
          sousTitre={`${categories.length} au total`}
          icone={Tag}
        />
        <KpiCard3D
          titre="Rubriques utilisées"
          valeur={String(enrichies.filter((x) => x.nbOperations > 0 || x.nbDepenses > 0).length)}
          icone={Tag}
          ton="info"
        />
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={enrichies}
          colonnes={colonnes}
          cleLigne={(x) => x.categorie.id}
          recherche={(x, q) => x.categorie.libelle.toLowerCase().includes(q)}
          placeholderRecherche="Rechercher une rubrique…"
        />
      </div>

      <Modal
        ouvert={mod}
        onFermer={() => setMod(false)}
        titre={editId ? 'Modifier la rubrique' : 'Nouvelle rubrique d\'opération'}
      >
        <form onSubmit={soumettre} className="space-y-3.5">
          <div>
            <label className="field-label">Libellé de la rubrique *</label>
            <input
              type="text"
              required
              value={libelle}
              onChange={(e) => setLibelle(e.target.value)}
              placeholder="Ex. Loyers & charges locatives"
              className="input"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} />
            Rubrique active (visible dans les formulaires)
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
