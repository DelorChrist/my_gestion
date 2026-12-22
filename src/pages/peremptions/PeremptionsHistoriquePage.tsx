import { useMemo } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { formatDate } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

export function PeremptionsHistoriquePage() {
  const { peremptions, produits, utilisateurs } = useAppStore();
  const prodMap = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const lignes = useMemo(
    () =>
      peremptions
        .flatMap((per) =>
          per.pointages.map((pt) => ({
            id: pt.id,
            date: pt.date,
            produit: prodMap.get(per.produitId)?.libelle ?? per.produitId,
            lot: per.lot,
            type: pt.type,
            quantite: pt.quantite,
            motif: pt.motif,
            observation: pt.observation,
            auteur: nomUser(pt.auteurId),
          })),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [peremptions, prodMap, utilisateurs],
  );

  const colonnes: Colonne<(typeof lignes)[number]>[] = [
    { cle: 'date', titre: 'Date', triValeur: (r) => r.date, rendu: (r) => formatDate(r.date) },
    { cle: 'prod', titre: 'Produit & Lot', rendu: (r) => <div><strong>{r.produit}</strong><div className="font-mono text-[11px] text-ink-soft">{r.lot}</div></div> },
    { cle: 'type', titre: 'Action', rendu: (r) => <Badge ton={r.type === 'vendu' ? 'success' : 'warning'}>{r.type === 'vendu' ? 'Vendu' : 'Évacué'}</Badge> },
    { cle: 'qte', titre: 'Quantité', align: 'right', triValeur: (r) => r.quantite, rendu: (r) => <strong>{r.quantite}</strong> },
    { cle: 'motif', titre: 'Motif / Observation', rendu: (r) => <span className="text-xs text-ink-soft">{[r.motif, r.observation].filter(Boolean).join(' - ') || '-'}</span> },
    { cle: 'aut', titre: 'Pointé par', rendu: (r) => <span className="text-xs">{r.auteur}</span> },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">Historique des péremptions traitées</h1>
        <p className="text-xs text-ink-soft">Traçabilité complète des quantités vendues et évacuées.</p>
      </div>
      <div className="card card-pad">
        <DataTable
          donnees={lignes}
          colonnes={colonnes}
          cleLigne={(r) => r.id}
          recherche={(r, q) => r.produit.toLowerCase().includes(q) || r.lot.toLowerCase().includes(q)}
        />
      </div>
    </div>
  );
}
