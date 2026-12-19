import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import type { ActionId, MatricePermissions, ModuleId, RoleId } from '@/domain';
import { ACTIONS, MATRICE_DEFAUT, MODULES_LIBELLES, ROLES } from '@/lib/permissions';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function RolesPage() {
  const { permissions, peut, executer } = useAppStore();
  const [roleActif, setRoleActif] = useState<RoleId>('tresorier');
  const [brouillon, setBrouillon] = useState<MatricePermissions>(() => structuredClone(permissions));

  const peutModifier = peut('utilisateurs', 'modifier');
  const modules = Object.keys(MODULES_LIBELLES) as ModuleId[];

  const toggle = (mod: ModuleId, act: ActionId) => {
    if (!peutModifier) return;
    setBrouillon((prev) => {
      const next = structuredClone(prev);
      const list = next[roleActif][mod] ?? [];
      next[roleActif][mod] = list.includes(act) ? list.filter((x) => x !== act) : [...list, act];
      return next;
    });
  };

  const enregistrer = () =>
    void executer((uid) => dataSource.enregistrerPermissions(brouillon, uid), 'Matrice des permissions enregistrée.');

  const reinitialiser = () => {
    setBrouillon(structuredClone(MATRICE_DEFAUT));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink">Matrice des rôles et permissions</h1>
          <p className="text-xs text-ink-soft">
            Droits paramétrables par rôle, par module et par action (consulter, créer, modifier, supprimer, valider, clôturer, exporter, imprimer).
          </p>
        </div>
        {peutModifier && (
          <div className="flex gap-2">
            <button type="button" onClick={reinitialiser} className="btn-secondary btn-sm">
              <RotateCcw className="h-3.5 w-3.5" /> Par défaut
            </button>
            <button type="button" onClick={enregistrer} className="btn-primary btn-sm">
              <Save className="h-3.5 w-3.5" /> Enregistrer
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ROLES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRoleActif(r.id)}
            className={`rounded-ctl px-3 py-2 text-xs font-semibold transition ${
              roleActif === r.id ? 'bg-primary text-white shadow-soft' : 'bg-surface border border-line text-ink-soft hover:text-primary'
            }`}
          >
            {r.libelle}
          </button>
        ))}
      </div>

      <div className="card card-pad overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Module</th>
              {ACTIONS.map((a) => (
                <th key={a.id} className="text-center">
                  {a.libelle}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map((mod) => (
              <tr key={mod}>
                <td className="font-semibold text-ink">{MODULES_LIBELLES[mod]}</td>
                {ACTIONS.map((act) => {
                  const coche = brouillon[roleActif]?.[mod]?.includes(act.id) ?? false;
                  return (
                    <td key={act.id} className="text-center">
                      <input
                        type="checkbox"
                        checked={coche}
                        disabled={!peutModifier}
                        onChange={() => toggle(mod, act.id)}
                        aria-label={`${MODULES_LIBELLES[mod]} - ${act.libelle}`}
                        className="h-4 w-4 rounded border-line text-primary cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
