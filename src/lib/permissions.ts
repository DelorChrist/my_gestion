/** RÔLES, MODULES, ACTIONS et matrice de permissions par défaut. */
import type { ActionId, MatricePermissions, ModuleId, RoleId } from '@/domain';

export const ROLES: { id: RoleId; libelle: string; description: string }[] = [
  { id: 'admin', libelle: 'Administrateur', description: 'Paramétrage général, comptes utilisateurs, rôles, catégories, emplacements, seuils et configuration API.' },
  { id: 'direction', libelle: 'Direction', description: 'Consultation globale des tableaux de bord, états financiers, rapports et indicateurs.' },
  { id: 'tresorier', libelle: 'Trésorier / Comptable', description: 'Saisie et validation des recettes importées, dépenses, règlements, transferts, chèques et salaires.' },
  { id: 'resp_stock', libelle: 'Responsable de stock', description: 'Gestion des péremptions, planning des inventaires, consultation et validation des rapports de stock.' },
  { id: 'assistant', libelle: 'Assistant / Agent', description: 'Consultation des alertes attribuées, pointage des produits traités et réalisation des inventaires affectés.' },
  { id: 'auditeur', libelle: 'Auditeur', description: 'Accès en lecture seule aux informations et états autorisés.' },
];

export const libelleRole = (r: RoleId) => ROLES.find((x) => x.id === r)?.libelle ?? r;

export const MODULES_LIBELLES: Record<ModuleId, string> = {
  dashboard: 'Tableau de bord',
  tresorerie: 'Trésorerie',
  depenses: 'Dépenses et fournisseurs',
  peremptions: 'Péremptions',
  inventaires: 'Inventaires',
  rapports: 'Rapports et écarts',
  impression: "Centre d'impression",
  utilisateurs: 'Utilisateurs et rôles',
  parametres: 'Paramètres',
};

export const ACTIONS: { id: ActionId; libelle: string }[] = [
  { id: 'consulter', libelle: 'Consulter' },
  { id: 'creer', libelle: 'Créer' },
  { id: 'modifier', libelle: 'Modifier' },
  { id: 'supprimer', libelle: 'Supprimer' },
  { id: 'valider', libelle: 'Valider' },
  { id: 'cloturer', libelle: 'Clôturer' },
  { id: 'exporter', libelle: 'Exporter' },
  { id: 'imprimer', libelle: 'Imprimer' },
];

const TOUT: ActionId[] = ['consulter', 'creer', 'modifier', 'supprimer', 'valider', 'cloturer', 'exporter', 'imprimer'];
const LECTURE: ActionId[] = ['consulter', 'exporter', 'imprimer'];
const AUCUN: ActionId[] = [];

const toutModule = (a: ActionId[]): Record<ModuleId, ActionId[]> => ({
  dashboard: a,
  tresorerie: a,
  depenses: a,
  peremptions: a,
  inventaires: a,
  rapports: a,
  impression: a,
  utilisateurs: a,
  parametres: a,
});

/**
 * Matrice par défaut (modifiable par l'administrateur dans « Utilisateurs et rôles »).
 * Remarques :
 *  - « modifier » sur Péremptions = pointer Vendu / Évacué ; « valider » = autoriser la vente d'un lot expiré après contrôle.
 *  - « modifier » sur Inventaires = exécuter une tâche affectée ; « cloturer » = pointer « Fait ».
 */
export const MATRICE_DEFAUT: MatricePermissions = {
  admin: toutModule(TOUT),
  direction: {
    ...toutModule(LECTURE),
    tresorerie: [...LECTURE, 'valider'],
    depenses: [...LECTURE, 'valider'],
    rapports: [...LECTURE, 'valider'],
    utilisateurs: ['consulter'],
    parametres: ['consulter'],
  },
  tresorier: {
    ...toutModule(AUCUN),
    dashboard: LECTURE,
    tresorerie: ['consulter', 'creer', 'modifier', 'supprimer', 'valider', 'exporter', 'imprimer'],
    depenses: ['consulter', 'creer', 'modifier', 'supprimer', 'valider', 'exporter', 'imprimer'],
    impression: LECTURE,
    parametres: ['consulter'],
  },
  resp_stock: {
    ...toutModule(AUCUN),
    dashboard: LECTURE,
    peremptions: TOUT,
    inventaires: TOUT,
    rapports: ['consulter', 'creer', 'modifier', 'valider', 'exporter', 'imprimer'],
    impression: LECTURE,
    parametres: ['consulter'],
  },
  assistant: {
    ...toutModule(AUCUN),
    peremptions: ['consulter', 'creer', 'modifier'],
    inventaires: ['consulter', 'modifier'],
    rapports: ['consulter', 'creer'],
  },
  auditeur: { ...toutModule(LECTURE), utilisateurs: LECTURE, parametres: ['consulter'] },
};

export function peut(matrice: MatricePermissions, role: RoleId | undefined, module: ModuleId, action: ActionId): boolean {
  if (!role) return false;
  return matrice[role]?.[module]?.includes(action) ?? false;
}
