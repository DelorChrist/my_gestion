import { useState } from 'react';
import { Edit2, Plus } from 'lucide-react';
import type { RoleId, Utilisateur } from '@/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { formatDate } from '@/lib/format';
import { libelleRole, ROLES } from '@/lib/permissions';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function UtilisateursPage() {
  const { utilisateurs, employes, peut, executer } = useAppStore();
  const [mod, setMod] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [login, setLogin] = useState('');
  const [nom, setNom] = useState('');
  const [role, setRole] = useState<RoleId>('assistant');
  const [employeId, setEmployeId] = useState('');
  const [email, setEmail] = useState('');
  const [actif, setActif] = useState(true);

  const peutCreer = peut('utilisateurs', 'creer');
  const peutModifier = peut('utilisateurs', 'modifier');

  const ouvrir = (u?: Utilisateur) => {
    if (u) {
      setEditId(u.id);
      setLogin(u.login);
      setNom(u.nom);
      setRole(u.role);
      setEmployeId(u.employeId ?? '');
      setEmail(u.email ?? '');
      setActif(u.actif);
    } else {
      setEditId(undefined);
      setLogin('');
      setNom('');
      setRole('assistant');
      setEmployeId('');
      setEmail('');
      setActif(true);
    }
    setMod(true);
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.enregistrerUtilisateur(
          { id: editId, login, nom, role, employeId: employeId || undefined, email: email || undefined, actif },
          uid,
        ),
      editId ? 'Compte utilisateur mis à jour.' : 'Compte utilisateur créé.',
    );
    if (ok) setMod(false);
  };

  const colonnes: Colonne<Utilisateur>[] = [
    { cle: 'nom', titre: 'Nom & Identifiant', rendu: (u) => <div><strong>{u.nom}</strong><div className="font-mono text-[11px] text-ink-soft">@{u.login}</div></div> },
    { cle: 'role', titre: 'Rôle', rendu: (u) => <Badge ton="primary">{libelleRole(u.role)}</Badge> },
    { cle: 'email', titre: 'Contact', rendu: (u) => <span className="text-xs text-ink-soft">{u.email || '-'}</span> },
    { cle: 'cree', titre: 'Créé le', rendu: (u) => formatDate(u.creeLe) },
    { cle: 'statut', titre: 'Statut', rendu: (u) => <Badge ton={u.actif ? 'success' : 'neutral'}>{u.actif ? 'Actif' : 'Désactivé'}</Badge> },
    {
      cle: 'act',
      titre: 'Actions',
      align: 'right',
      rendu: (u) =>
        peutModifier ? (
          <button type="button" onClick={() => ouvrir(u)} className="btn-secondary btn-sm">
            <Edit2 className="h-3.5 w-3.5" /> Modifier
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Comptes utilisateurs</h1>
          <p className="text-xs text-ink-soft">Gestion des comptes d&apos;accès et rattachement aux employés synchronisés.</p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => ouvrir()} className="btn-primary">
            <Plus className="h-4 w-4" /> Nouvel utilisateur
          </button>
        )}
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={utilisateurs}
          colonnes={colonnes}
          cleLigne={(u) => u.id}
          recherche={(u, q) => u.nom.toLowerCase().includes(q) || u.login.toLowerCase().includes(q)}
        />
      </div>

      <Modal ouvert={mod} onFermer={() => setMod(false)} titre={editId ? 'Modifier un compte' : 'Nouveau compte utilisateur'}>
        <form onSubmit={soumettre} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Identifiant (login) *</label>
              <input type="text" required value={login} onChange={(e) => setLogin(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Rôle *</label>
              <select value={role} onChange={(e) => setRole(e.target.value as RoleId)} className="input">
                {ROLES.map((r) => <option key={r.id} value={r.id}>{r.libelle}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Nom complet *</label>
            <input type="text" required value={nom} onChange={(e) => setNom(e.target.value)} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Employé Mediciel associé</label>
              <select value={employeId} onChange={(e) => setEmployeId(e.target.value)} className="input">
                <option value="">Aucun</option>
                {employes.map((e) => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">E-mail</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={actif} onChange={(e) => setActif(e.target.checked)} />
            Compte actif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMod(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
