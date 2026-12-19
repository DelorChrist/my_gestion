/** Utilitaires de dates « jour » (AAAA-MM-JJ, heure locale). */
import type { Periode } from '@/domain';

const p2 = (n: number) => String(n).padStart(2, '0');

export function versIso(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
export function depuisIso(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function aujourdhui(): string {
  return versIso(new Date());
}
export function ajouterJours(iso: string, n: number): string {
  const d = depuisIso(iso);
  d.setDate(d.getDate() + n);
  return versIso(d);
}
export function ajouterMois(iso: string, n: number): string {
  const d = depuisIso(iso);
  d.setMonth(d.getMonth() + n);
  return versIso(d);
}
/** Nombre de jours de a vers b (b - a). */
export function ecartJours(a: string, b: string): number {
  return Math.round((depuisIso(b).getTime() - depuisIso(a).getTime()) / 86_400_000);
}
export function dansPeriode(iso: string, p: Periode): boolean {
  const j = iso.slice(0, 10);
  return j >= p.debut && j <= p.fin;
}
export function joursDePeriode(p: Periode): string[] {
  const res: string[] = [];
  for (let d = p.debut; d <= p.fin; d = ajouterJours(d, 1)) res.push(d);
  return res;
}
export function maintenantIso(): string {
  return new Date().toISOString();
}

export type FiltrePeriode = 'jour' | 'semaine' | 'mois' | 'trimestre' | 'annee' | 'personnalise';

export const LIBELLES_FILTRE: Record<FiltrePeriode, string> = {
  jour: 'Jour',
  semaine: 'Semaine',
  mois: 'Mois',
  trimestre: 'Trimestre',
  annee: 'Année',
  personnalise: 'Personnalisée',
};

/** Période courante (jusqu'à la date de référence incluse). */
export function periodeDepuisFiltre(f: FiltrePeriode, ref = aujourdhui(), perso?: Periode): Periode {
  const d = depuisIso(ref);
  switch (f) {
    case 'jour':
      return { debut: ref, fin: ref };
    case 'semaine': {
      const dow = (d.getDay() + 6) % 7; // lundi = 0
      return { debut: ajouterJours(ref, -dow), fin: ref };
    }
    case 'mois':
      return { debut: `${ref.slice(0, 7)}-01`, fin: ref };
    case 'trimestre': {
      const m = Math.floor(d.getMonth() / 3) * 3;
      return { debut: `${d.getFullYear()}-${p2(m + 1)}-01`, fin: ref };
    }
    case 'annee':
      return { debut: `${d.getFullYear()}-01-01`, fin: ref };
    case 'personnalise':
      return perso ?? { debut: ajouterJours(ref, -29), fin: ref };
  }
}

/** Période précédente de même durée, pour la comparaison. */
export function periodePrecedente(p: Periode): Periode {
  const duree = ecartJours(p.debut, p.fin) + 1;
  return { debut: ajouterJours(p.debut, -duree), fin: ajouterJours(p.debut, -1) };
}

/** Heure locale "HH:MM" de maintenant */
export function heureCourante(): string {
  const d = new Date();
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
