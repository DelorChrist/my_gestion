import {
  AlertTriangle,
  ClipboardCheck,
  FileWarning,
  LayoutDashboard,
  Printer,
  Receipt,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleId } from '@/domain';

export interface DefModule {
  id: ModuleId;
  titre: string;
  description: string;
  chemin: string;
  icone: LucideIcon;
  sousPages: { libelle: string; chemin: string }[];
}

export const MODULES: DefModule[] = [
  {
    id: 'dashboard',
    titre: 'Tableau de bord',
    description: 'Synthèse financière et opérationnelle, indicateurs clés et évolution par période.',
    chemin: '/tableau-de-bord',
    icone: LayoutDashboard,
    sousPages: [
      { libelle: 'Synthèse globale', chemin: '/tableau-de-bord' },
      { libelle: 'Recettes importées', chemin: '/tableau-de-bord/recettes' },
    ],
  },
  {
    id: 'tresorerie',
    titre: 'Trésorerie',
    description: 'Opérations, gestion des comptes, chèques et remises, recettes et rubriques.',
    chemin: '/tresorerie',
    icone: Wallet,
    sousPages: [
      { libelle: 'Opérations de trésorerie', chemin: '/tresorerie' },
      { libelle: 'Gestion des comptes', chemin: '/tresorerie/comptes' },
      { libelle: 'Chèques et remises', chemin: '/tresorerie/cheques' },
      { libelle: 'Recettes', chemin: '/tresorerie/recettes' },
      { libelle: 'Comptes grossistes', chemin: '/tresorerie/grossistes' },
      { libelle: 'Rubriques d\'opérations', chemin: '/tresorerie/rubriques' },
      { libelle: 'Versements d\'espèces', chemin: '/tresorerie/versements' },
    ],
  },
  {
    id: 'depenses',
    titre: 'Dépenses et fournisseurs',
    description: 'Dépenses par catégorie, factures et règlements fournisseurs, déclaration des salaires.',
    chemin: '/depenses',
    icone: Receipt,
    sousPages: [
      { libelle: 'Dépenses par catégorie', chemin: '/depenses' },
      { libelle: 'Règlements fournisseurs', chemin: '/depenses/fournisseurs' },
      { libelle: 'Déclaration des salaires', chemin: '/depenses/salaires' },
    ],
  },
  {
    id: 'peremptions',
    titre: 'Péremptions',
    description: 'Produits rangés par emplacement avec prix de vente, montants globaux par état et impression A4.',
    chemin: '/peremptions',
    icone: AlertTriangle,
    sousPages: [
      { libelle: 'Par emplacement & pointage', chemin: '/peremptions' },
      { libelle: 'Synthèse par emplacement', chemin: '/peremptions/emplacements' },
      { libelle: 'Impression des états', chemin: '/peremptions/impression' },
      { libelle: 'Historique des traitements', chemin: '/peremptions/historique' },
    ],
  },
  {
    id: 'inventaires',
    titre: 'Inventaires',
    description: 'Référentiel d\'emplacements, planning, affectations, taux d\'avancement et clôture.',
    chemin: '/inventaires',
    icone: ClipboardCheck,
    sousPages: [
      { libelle: 'Planning et exécution', chemin: '/inventaires' },
      { libelle: 'Référentiel des emplacements', chemin: '/inventaires/emplacements' },
    ],
  },
  {
    id: 'rapports',
    titre: 'Rapports et écarts',
    description: 'Déclarations d\'écart avec observation obligatoire, mentions R.A.S et validation.',
    chemin: '/rapports',
    icone: FileWarning,
    sousPages: [
      { libelle: 'Déclarations et validation', chemin: '/rapports' },
      { libelle: 'Synthèse par emplacement', chemin: '/rapports/synthese' },
    ],
  },
  {
    id: 'impression',
    titre: 'Centre d\'impression',
    description: 'États A4 par famille, filtres, aperçu avant impression et export CSV / PDF.',
    chemin: '/impression',
    icone: Printer,
    sousPages: [{ libelle: 'Générateur d\'états A4', chemin: '/impression' }],
  },
  {
    id: 'utilisateurs',
    titre: 'Utilisateurs et rôles',
    description: 'Comptes d\'accès, rôles, matrice de permissions et journal d\'audit.',
    chemin: '/utilisateurs',
    icone: Users,
    sousPages: [
      { libelle: 'Comptes utilisateurs', chemin: '/utilisateurs' },
      { libelle: 'Matrice des rôles', chemin: '/utilisateurs/roles' },
      { libelle: 'Journal d\'audit', chemin: '/utilisateurs/audit' },
    ],
  },
  {
    id: 'parametres',
    titre: 'Paramètres',
    description: 'Catégories, emplacements, seuils de péremption, fiscalité et synchronisation Mediciel.',
    chemin: '/parametres',
    icone: Settings,
    sousPages: [
      { libelle: 'Paramètres généraux & fiscalité', chemin: '/parametres' },
      { libelle: 'Synchronisation Mediciel', chemin: '/parametres/synchronisation' },
    ],
  },
];

export function trouverModuleParChemin(pathname: string): DefModule | undefined {
  return MODULES.find((m) => pathname === m.chemin || pathname.startsWith(m.chemin + '/'));
}
