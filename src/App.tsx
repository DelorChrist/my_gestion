import { useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ModuleId } from '@/domain';
import { AppLayout } from '@/components/layout/AppLayout';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { LoginPage } from '@/pages/auth/LoginPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { RecettesPage } from '@/pages/dashboard/RecettesPage';
import { DepensesPage } from '@/pages/depenses/DepensesPage';
import { FournisseursPage } from '@/pages/depenses/FournisseursPage';
import { SalairesPage } from '@/pages/depenses/SalairesPage';
import { AccessDenied, HomePage } from '@/pages/home/HomePage';
import { ImpressionPage } from '@/pages/impression/ImpressionPage';
import { EmplacementsPage } from '@/pages/inventaires/EmplacementsPage';
import { InventairesPage } from '@/pages/inventaires/InventairesPage';
import { ParametresPage } from '@/pages/parametres/ParametresPage';
import { SynchronisationPage } from '@/pages/parametres/SynchronisationPage';
import { PeremptionsEmplacementsPage } from '@/pages/peremptions/PeremptionsEmplacementsPage';
import { PeremptionsHistoriquePage } from '@/pages/peremptions/PeremptionsHistoriquePage';
import { PeremptionsImpressionPage } from '@/pages/peremptions/PeremptionsImpressionPage';
import { PeremptionsPage } from '@/pages/peremptions/PeremptionsPage';
import { RapportsPage } from '@/pages/rapports/RapportsPage';
import { SyntheseEcartsPage } from '@/pages/rapports/SyntheseEcartsPage';
import { ChequesPage } from '@/pages/tresorerie/ChequesPage';
import { ComptesPage } from '@/pages/tresorerie/ComptesPage';
import { GrossistesPage } from '@/pages/tresorerie/GrossistesPage';
import { RubriquesPage } from '@/pages/tresorerie/RubriquesPage';
import { TresoreriePage } from '@/pages/tresorerie/TresoreriePage';
import { VersementsPage } from '@/pages/tresorerie/VersementsPage';
import { AuditPage } from '@/pages/utilisateurs/AuditPage';
import { RolesPage } from '@/pages/utilisateurs/RolesPage';
import { UtilisateursPage } from '@/pages/utilisateurs/UtilisateursPage';
import { useAppStore } from '@/store/useAppStore';

function Garde({ module, children }: { module: ModuleId; children: ReactNode }) {
  const peut = useAppStore((s) => s.peut);
  if (!peut(module, 'consulter')) return <AccessDenied />;
  return <>{children}</>;
}

function SqueletteChargement() {
  return (
    <div className="mx-auto max-w-[1440px] p-6 space-y-6">
      <div className="skeleton h-16 rounded-card" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-44 rounded-card" />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const { pret, utilisateur, chargerTout } = useAppStore();

  useEffect(() => {
    void chargerTout();
  }, [chargerTout]);

  return (
    <HashRouter>
      <ToastContainer />
      {!pret ? (
        <SqueletteChargement />
      ) : !utilisateur ? (
        <LoginPage />
      ) : (
        <AppLayout>
          <Routes>
            <Route path="/" element={<HomePage />} />

            <Route path="/tableau-de-bord" element={<Garde module="dashboard"><DashboardPage /></Garde>} />
            <Route path="/tableau-de-bord/recettes" element={<Garde module="dashboard"><RecettesPage /></Garde>} />

            <Route path="/tresorerie" element={<Garde module="tresorerie"><TresoreriePage /></Garde>} />
            <Route path="/tresorerie/comptes" element={<Garde module="tresorerie"><ComptesPage /></Garde>} />
            <Route path="/tresorerie/cheques" element={<Garde module="tresorerie"><ChequesPage /></Garde>} />
            <Route path="/tresorerie/recettes" element={<Garde module="tresorerie"><RecettesPage /></Garde>} />
            <Route path="/tresorerie/grossistes" element={<Garde module="tresorerie"><GrossistesPage /></Garde>} />
            <Route path="/tresorerie/rubriques" element={<Garde module="tresorerie"><RubriquesPage /></Garde>} />
            <Route path="/tresorerie/versements" element={<Garde module="tresorerie"><VersementsPage /></Garde>} />

            <Route path="/depenses" element={<Garde module="depenses"><DepensesPage /></Garde>} />
            <Route path="/depenses/fournisseurs" element={<Garde module="depenses"><FournisseursPage /></Garde>} />
            <Route path="/depenses/salaires" element={<Garde module="depenses"><SalairesPage /></Garde>} />

            <Route path="/peremptions" element={<Garde module="peremptions"><PeremptionsPage /></Garde>} />
            <Route path="/peremptions/emplacements" element={<Garde module="peremptions"><PeremptionsEmplacementsPage /></Garde>} />
            <Route path="/peremptions/impression" element={<Garde module="peremptions"><PeremptionsImpressionPage /></Garde>} />
            <Route path="/peremptions/historique" element={<Garde module="peremptions"><PeremptionsHistoriquePage /></Garde>} />

            <Route path="/inventaires" element={<Garde module="inventaires"><InventairesPage /></Garde>} />
            <Route path="/inventaires/emplacements" element={<Garde module="inventaires"><EmplacementsPage /></Garde>} />

            <Route path="/rapports" element={<Garde module="rapports"><RapportsPage /></Garde>} />
            <Route path="/rapports/synthese" element={<Garde module="rapports"><SyntheseEcartsPage /></Garde>} />

            <Route path="/impression" element={<Garde module="impression"><ImpressionPage /></Garde>} />

            <Route path="/utilisateurs" element={<Garde module="utilisateurs"><UtilisateursPage /></Garde>} />
            <Route path="/utilisateurs/roles" element={<Garde module="utilisateurs"><RolesPage /></Garde>} />
            <Route path="/utilisateurs/audit" element={<Garde module="utilisateurs"><AuditPage /></Garde>} />

            <Route path="/parametres" element={<Garde module="parametres"><ParametresPage /></Garde>} />
            <Route path="/parametres/synchronisation" element={<Garde module="parametres"><SynchronisationPage /></Garde>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      )}
    </HashRouter>
  );
}
