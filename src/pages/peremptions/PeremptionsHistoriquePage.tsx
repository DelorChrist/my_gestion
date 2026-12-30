import { useMemo } from 'react';
import { Printer } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { formatDate, formatFCFA } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

export function PeremptionsHistoriquePage() {
  const { peremptions, produits, emplacements, utilisateurs } = useAppStore();
  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const empMap = useMemo(() => new Map(emplacements.map((e) => [e.id, e])), [emplacements]);
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const lignes = useMemo(
    () =>
      peremptions
        .flatMap((per) => {
          const prod = prodMap.get(per.produitId);
          const emp = empMap.get(per.emplacementId);
          const prix = prod?.prixVente ?? 0;
          return per.pointages.map((pt) => ({
            id: pt.id,
            date: pt.date,
            produit: prod?.libelle ?? per.produitId,
            emplacement: emp ? `${emp.code} - ${emp.libelle}` : '-',
            lot: per.lot,
            type: pt.type,
            quantite: pt.quantite,
            prixVente: prix,
            montant: prix * Math.max(1, pt.quantite),
            motif: pt.motif,
            observation: pt.observation,
            auteur: nomUser(pt.auteurId),
          }));
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [peremptions, prodMap, empMap, utilisateurs],
  );

  const colonnes: Colonne<(typeof lignes)[number]>[] = [
    { cle: 'date', titre: 'Date', triValeur: (r) => r.date, rendu: (r) => formatDate(r.date) },
    {
      cle: 'prod',
      titre: 'Produit & Lot',
      rendu: (r) => (
        <div>
          <strong>{r.produit}</strong>
          <div className="font-mono text-[11px] text-ink-soft">Lot {r.lot}</div>
        </div>
      ),
    },
    { cle: 'emp', titre: 'Emplacement', rendu: (r) => <span className="text-xs text-ink-soft">{r.emplacement}</span> },
    {
      cle: 'type',
      titre: 'État',
      rendu: (r) => (
        <Badge ton={r.type === 'vendu' ? 'success' : 'neutral'}>
          {r.type === 'vendu' ? 'Vendu' : 'Évacué'}
        </Badge>
      ),
    },
    { cle: 'prix', titre: 'Prix vente', align: 'right', triValeur: (r) => r.prixVente, rendu: (r) => formatFCFA(r.prixVente) },
    { cle: 'qte', titre: 'Qté', align: 'right', triValeur: (r) => r.quantite, rendu: (r) => <strong>{r.quantite}</strong> },
    {
      cle: 'mnt',
      titre: 'Montant',
      align: 'right',
      triValeur: (r) => r.montant,
      rendu: (r) => <strong className="num text-primary">{formatFCFA(r.montant)}</strong>,
    },
    {
      cle: 'motif',
      titre: 'Motif / Observation',
      rendu: (r) => <span className="text-xs text-ink-soft">{[r.motif, r.observation].filter(Boolean).join(' - ') || '-'}</span>,
    },
    { cle: 'aut', titre: 'Pointé par', rendu: (r) => <span className="text-xs">{r.auteur}</span> },
  ];

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink">Historique des péremptions traitées</h1>
          <p className="text-xs text-ink-soft">
            Traçabilité complète des produits vendus et évacués avec emplacement, prix de vente et valorisation.
          </p>
        </div>
        <button type="button" onClick={() => window.print()} className="btn-secondary">
          <Printer className="h-4 w-4 text-primary" /> Imprimer l&apos;historique
        </button>
      </div>
      <div className="card card-pad print-area">
        <DataTable
          donnees={lignes}
          colonnes={colonnes}
          cleLigne={(r) => r.id}
          recherche={(r, q) =>
            r.produit.toLowerCase().includes(q) ||
            r.lot.toLowerCase().includes(q) ||
            r.emplacement.toLowerCase().includes(q)
          }
        />
      </div>
    </div>
  );
}
