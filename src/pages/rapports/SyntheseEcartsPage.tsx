import { useMemo } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { formatDate } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

export function SyntheseEcartsPage() {
  const { emplacements, rapports } = useAppStore();

  const lignes = useMemo(
    () =>
      emplacements.map((e) => {
        const rs = rapports.filter((r) => r.emplacementId === e.id);
        const ecarts = rs.filter((r) => r.type === 'ecart').length;
        const ras = rs.filter((r) => r.type === 'ras').length;
        const dernier = [...rs].sort((a, b) => b.date.localeCompare(a.date))[0];
        return { emplacement: e, ecarts, ras, dernier };
      }),
    [emplacements, rapports],
  );

  const colonnes: Colonne<(typeof lignes)[number]>[] = [
    { cle: 'code', titre: 'Code', rendu: (x) => <strong className="font-mono text-xs text-primary">{x.emplacement.code}</strong> },
    { cle: 'emp', titre: 'Emplacement', rendu: (x) => x.emplacement.libelle },
    { cle: 'ec', titre: 'Écarts déclarés', align: 'right', triValeur: (x) => x.ecarts, rendu: (x) => <strong>{x.ecarts}</strong> },
    { cle: 'ras', titre: 'Déclarations R.A.S', align: 'right', triValeur: (x) => x.ras, rendu: (x) => <strong>{x.ras}</strong> },
    {
      cle: 'etat',
      titre: 'Dernier contrôle',
      rendu: (x) =>
        x.dernier ? (
          <div className="flex items-center gap-2">
            <span className="text-xs">{formatDate(x.dernier.date)}</span>
            <Badge ton={x.dernier.type === 'ras' ? 'success' : 'warning'}>
              {x.dernier.type === 'ras' ? 'R.A.S' : 'Écart'}
            </Badge>
          </div>
        ) : (
          <Badge ton="neutral">Non contrôlé</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">Synthèse par emplacement</h1>
        <p className="text-xs text-ink-soft">
          Distinction claire entre un emplacement contrôlé (« R.A.S » ou « Écart ») et un emplacement « Non contrôlé ».
        </p>
      </div>
      <div className="card card-pad">
        <DataTable
          donnees={lignes}
          colonnes={colonnes}
          cleLigne={(x) => x.emplacement.id}
          recherche={(x, q) => x.emplacement.libelle.toLowerCase().includes(q) || x.emplacement.code.toLowerCase().includes(q)}
        />
      </div>
    </div>
  );
}
