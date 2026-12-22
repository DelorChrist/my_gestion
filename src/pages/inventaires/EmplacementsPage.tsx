import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import type { Emplacement } from '@/domain';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function EmplacementsPage() {
  const { emplacements, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);
  const [code, setCode] = useState('');
  const [site, setSite] = useState('Officine principale');
  const [zone, setZone] = useState('Comptoir');
  const [rayon, setRayon] = useState('');
  const [etagere, setEtagere] = useState('1');

  const peutCreer = peut('inventaires', 'creer');

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.enregistrerEmplacement(
          {
            code,
            site,
            zone,
            rayon,
            etagere,
            libelle: `${rayon} - étagère ${etagere}`,
            actif: true,
          },
          uid,
        ),
      'Emplacement enregistré.',
    );
    if (ok) {
      setMod(false);
      setCode('');
      setRayon('');
    }
  };

  const colonnes: Colonne<Emplacement>[] = [
    { cle: 'code', titre: 'Code', rendu: (e) => <strong className="font-mono text-xs text-primary">{e.code}</strong> },
    { cle: 'hier', titre: 'Site > Zone > Rayon > Étagère', rendu: (e) => <span>{e.site} › {e.zone} › <strong>{e.rayon}</strong> {e.etagere ? `› Étagère ${e.etagere}` : ''}</span> },
    { cle: 'src', titre: 'Origine', rendu: (e) => <SourceBadge source={e.source} /> },
    { cle: 'act', titre: 'État', rendu: (e) => <Badge ton={e.actif ? 'success' : 'neutral'}>{e.actif ? 'Actif' : 'Inactif'}</Badge> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink">Référentiel des emplacements</h1>
          <p className="text-xs text-ink-soft">Structure hiérarchique : site › zone › rayon › étagère.</p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setMod(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Ajouter un emplacement
          </button>
        )}
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={emplacements}
          colonnes={colonnes}
          cleLigne={(e) => e.id}
          recherche={(e, q) => e.code.toLowerCase().includes(q) || e.rayon.toLowerCase().includes(q) || e.zone.toLowerCase().includes(q)}
        />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre="Nouvel emplacement">
        <form onSubmit={soumettre} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Code *</label>
              <input type="text" required value={code} onChange={(e) => setCode(e.target.value)} className="input" placeholder="Ex. OFF-G1" />
            </div>
            <div>
              <label className="field-label">Site *</label>
              <input type="text" required value={site} onChange={(e) => setSite(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Zone *</label>
              <input type="text" required value={zone} onChange={(e) => setZone(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Étagère</label>
              <input type="text" value={etagere} onChange={(e) => setEtagere(e.target.value)} className="input" />
            </div>
          </div>
          <div>
            <label className="field-label">Rayon *</label>
            <input type="text" required value={rayon} onChange={(e) => setRayon(e.target.value)} className="input" placeholder="Ex. G - Homéopathie" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary"><MapPin className="h-4 w-4" /> Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
