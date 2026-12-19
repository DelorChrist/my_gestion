import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Breadcrumb } from './Breadcrumb';
import { Header } from './Header';

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const estAccueil = pathname === '/';

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 min-w-0">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
          {!estAccueil && <Breadcrumb />}
          {children}
        </div>
      </main>
    </div>
  );
}
