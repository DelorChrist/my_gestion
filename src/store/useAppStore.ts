/**
 * STORE ZUSTAND GLOBAL — état de session, thème, notifications, et données métier
 * chargées via l'interface DataSource (jamais depuis les mocks directement).
 */
import { create } from 'zustand';
import type {
  ActionId,
  CategorieDepense,
  Cheque,
  Compte,
  DeclarationSalaires,
  Depense,
  Emplacement,
  Employe,
  EntreeAudit,
  FactureFournisseur,
  Fournisseur,
  ImportSync,
  MatricePermissions,
  ModuleId,
  OperationTresorerie,
  ParametresApp,
  Peremption,
  Produit,
  RapportEcart,
  Recette,
  ReglementFournisseur,
  RemiseCheques,
  TacheInventaire,
  Utilisateur,
  VersementEspeces,
} from '@/domain';
import { MATRICE_DEFAUT, peut } from '@/lib/permissions';
import { dataSource } from '@/services';

export interface ToastMsg {
  id: number;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

const THEME_KEY = 'my_gestion_theme';
const USER_KEY = 'my_gestion_user_id';

function chargerThemeInitial(): 'light' | 'dark' {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'dark') return 'dark';
  } catch {
    /* ignore */
  }
  return 'light';
}

function appliquerTheme(t: 'light' | 'dark') {
  document.documentElement.classList.toggle('dark', t === 'dark');
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* ignore */
  }
}
appliquerTheme(chargerThemeInitial());

export interface AppState {
  pret: boolean;
  chargement: boolean;
  theme: 'light' | 'dark';
  utilisateur: Utilisateur | null;
  toasts: ToastMsg[];

  recettes: Recette[];
  produits: Produit[];
  employes: Employe[];
  emplacements: Emplacement[];
  fournisseurs: Fournisseur[];
  imports: ImportSync[];
  comptes: Compte[];
  operations: OperationTresorerie[];
  categories: CategorieDepense[];
  depenses: Depense[];
  factures: FactureFournisseur[];
  reglements: ReglementFournisseur[];
  salaires: DeclarationSalaires[];
  cheques: Cheque[];
  remises: RemiseCheques[];
  versements: VersementEspeces[];
  peremptions: Peremption[];
  taches: TacheInventaire[];
  rapports: RapportEcart[];
  utilisateurs: Utilisateur[];
  permissions: MatricePermissions;
  audit: EntreeAudit[];
  parametres: ParametresApp;

  chargerTout: () => Promise<void>;
  basculerTheme: () => void;
  connecter: (userId: string) => void;
  deconnecter: () => void;
  notifier: (message: string, type?: ToastMsg['type']) => void;
  retirerToast: (id: number) => void;
  peut: (module: ModuleId, action: ActionId) => boolean;
  executer: <T>(fn: (userId: string) => Promise<T>, msgSucces?: string) => Promise<T | null>;
  reinitialiserDemo: () => Promise<void>;
}

const PARAMS_VIDE: ParametresApp = {
  nomStructure: 'PHARMACIE DE LA LAGUNE',
  adresseStructure: '',
  seuilSurveillerJours: 90,
  seuilUrgentJours: 30,
  tauxTva: 18,
  baseTva: 'ttc',
  partCaSoumise: 22,
  methodeChargesFournisseurs: 'decaissement',
  seuilValidation: 200_000,
  autoriserDerogationSolde: true,
  dureeSessionMinutes: 60,
  idmedicielClient: 345,
};

let toastSeq = 0;

export const useAppStore = create<AppState>((set, get) => ({
  pret: false,
  chargement: false,
  theme: chargerThemeInitial(),
  utilisateur: null,
  toasts: [],

  recettes: [],
  produits: [],
  employes: [],
  emplacements: [],
  fournisseurs: [],
  imports: [],
  comptes: [],
  operations: [],
  categories: [],
  depenses: [],
  factures: [],
  reglements: [],
  salaires: [],
  cheques: [],
  remises: [],
  versements: [],
  peremptions: [],
  taches: [],
  rapports: [],
  utilisateurs: [],
  permissions: MATRICE_DEFAUT,
  audit: [],
  parametres: PARAMS_VIDE,

  chargerTout: async () => {
    set({ chargement: true });
    try {
      const [
        recettes, produits, employes, emplacements, fournisseurs, imports,
        comptes, operations, categories, depenses, factures, reglements, salaires,
        cheques, remises, versements, peremptions, taches, rapports,
        utilisateurs, permissions, audit, parametres,
      ] = await Promise.all([
        dataSource.getRecettes(), dataSource.getProduits(), dataSource.getEmployes(),
        dataSource.getEmplacements(), dataSource.getFournisseurs(), dataSource.getImports(),
        dataSource.getComptes(), dataSource.getOperations(), dataSource.getCategories(),
        dataSource.getDepenses(), dataSource.getFactures(), dataSource.getReglements(),
        dataSource.getSalaires(), dataSource.getCheques(), dataSource.getRemises(),
        dataSource.getVersements(), dataSource.getPeremptions(), dataSource.getTaches(),
        dataSource.getRapports(), dataSource.getUtilisateurs(), dataSource.getPermissions(),
        dataSource.getAudit(), dataSource.getParametres(),
      ]);

      let savedId: string | null = null;
      try {
        savedId = localStorage.getItem(USER_KEY);
      } catch {
        /* ignore */
      }
      const actuel = get().utilisateur?.id ?? savedId;
      const adminParDefaut =
        utilisateurs.find((u) => u.role === 'admin' && u.actif) ??
        utilisateurs.find((u) => u.actif) ??
        null;
      const utilisateur = (actuel ? utilisateurs.find((u) => u.id === actuel && u.actif) : null) ?? adminParDefaut;

      set({
        pret: true,
        chargement: false,
        utilisateur,
        recettes, produits, employes, emplacements, fournisseurs, imports,
        comptes, operations, categories, depenses, factures, reglements, salaires,
        cheques, remises, versements, peremptions, taches, rapports,
        utilisateurs, permissions, audit, parametres,
      });
    } catch (e) {
      set({ chargement: false });
      get().notifier((e as Error).message || 'Erreur lors du chargement des données.', 'error');
    }
  },

  basculerTheme: () => {
    const next = get().theme === 'light' ? 'dark' : 'light';
    appliquerTheme(next);
    set({ theme: next });
  },

  connecter: (userId) => {
    const u = get().utilisateurs.find((x) => x.id === userId && x.actif) ?? null;
    if (!u) return;
    try {
      localStorage.setItem(USER_KEY, u.id);
    } catch {
      /* ignore */
    }
    set({ utilisateur: u });
    void dataSource.journaliser({
      utilisateurId: u.id,
      module: 'systeme',
      action: 'Connexion',
      cible: u.login,
      detail: `Rôle : ${u.role}`,
    });
  },

  deconnecter: () => {
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
    set({ utilisateur: null });
  },

  notifier: (message, type = 'info') => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
    setTimeout(() => get().retirerToast(id), 4200);
  },

  retirerToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  peut: (module, action) => peut(get().permissions, get().utilisateur?.role, module, action),

  executer: async (fn, msgSucces) => {
    const u = get().utilisateur;
    if (!u) {
      get().notifier('Session expirée : veuillez vous reconnecter.', 'error');
      return null;
    }
    try {
      const res = await fn(u.id);
      await get().chargerTout();
      if (msgSucces) get().notifier(msgSucces, 'success');
      return res;
    } catch (e) {
      get().notifier((e as Error).message || 'Action impossible.', 'error');
      return null;
    }
  },

  reinitialiserDemo: async () => {
    await dataSource.reinitialiser();
    await get().chargerTout();
    get().notifier('Données de démonstration réinitialisées.', 'info');
  },
}));
