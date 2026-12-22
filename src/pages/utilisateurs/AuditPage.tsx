import type { EntreeAudit } from '@/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { formatDateHeure } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

export function AuditPage() {
  const { audit, utilisateurs } = useAppStore();
  const nomUser = (id: string) => utilisateurs.find((u) => u.id === id)?.nom ?? id;

  const colonnes: Colonne<EntreeAudit>[] = [
    { cle: 'date', titre: 'Horodatage', triValeur: (a) => a.date, rendu: (a) => <span className="text-xs">{formatDateHeure(a.date)}</span> },
    { cle: 'user', titre: 'Utilisateur', rendu: (a) => <strong>{nomUser(a.utilisateurId)}</strong> },
    { cle: 'mod', titre: 'Module', rendu: (a) => <Badge ton="primary">{a.module}</Badge> },
    { cle: 'act', titre: 'Action', rendu: (a) => a.action },
    { cle: 'cible', titre: 'Cible / Détail', rendu: (a) => <span className="text-xs text-ink-soft">{a.cible}{a.detail ? ` - ${a.detail}` : ''}</span> },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink">Journal d&apos;audit</h1>
        <p className="text-xs text-ink-soft">Traçabilité des créations, validations, annulations, clôtures et exports sensibles.</p>
      </div>
      <div className="card card-pad">
        <DataTable
          donnees={audit}
          colonnes={colonnes}
          cleLigne={(a) => a.id}
          recherche={(a, q) =>
            a.action.toLowerCase().includes(q) ||
            a.cible.toLowerCase().includes(q) ||
            (a.detail ?? '').toLowerCase().includes(q) ||
            nomUser(a.utilisateurId).toLowerCase().includes(q)
          }
        />
      </div>
    </div>
  );
}
