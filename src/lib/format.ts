/** Formatage FCFA, nombres et dates (JJ/MM/AAAA). */

const NBSP = '\u00A0';

/** 1250000 -> "1 250 000" (espace insécable, jamais de décimales). */
export function formatNombre(n: number): string {
  if (!Number.isFinite(n)) return '-';
  const neg = n < 0;
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return (neg ? '−' : '') + s;
}

/** 1250000 -> "1 250 000 FCFA" ; option signe : "+ 1 250 000 FCFA". */
export function formatFCFA(n: number, opts: { signe?: boolean; court?: boolean } = {}): string {
  const base = opts.court ? formatCourt(n) : formatNombre(Math.abs(n));
  const signe = n < 0 ? '−' + NBSP : opts.signe && n > 0 ? '+' + NBSP : '';
  return `${signe}${base}${NBSP}FCFA`;
}

/** Format compact pour les axes de graphiques : 1,2 M ; 850 k. */
export function formatCourt(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000_000) return (a / 1_000_000_000).toFixed(1).replace('.', ',') + NBSP + 'Md';
  if (a >= 1_000_000) return (a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1).replace('.', ',') + NBSP + 'M';
  if (a >= 1_000) return Math.round(a / 1_000) + NBSP + 'k';
  return String(Math.round(a));
}

export function formatPourcent(n: number, decimales = 0): string {
  if (!Number.isFinite(n)) return '-';
  return n.toFixed(decimales).replace('.', ',') + NBSP + '%';
}

/** "2026-12-18" ou ISO complet -> "18/12/2026" */
export function formatDate(iso?: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** ISO complet -> "18/12/2026 à 14:05" */
export function formatDateHeure(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} à ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** "Vendredi 18 décembre 2026" */
export function formatDateLongue(d: Date = new Date()): string {
  const j = JOURS[d.getDay()];
  return `${j.charAt(0).toUpperCase()}${j.slice(1)} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "2026-12" -> "Décembre 2026" */
export function formatMois(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const s = MOIS[m - 1];
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} ${y}`;
}

/** Libellé court d'axe : "18/12" ou "déc." */
export function formatJourCourt(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
export function formatMoisCourt(ym: string): string {
  return MOIS_COURTS[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(2, 4);
}

export function initiales(nom: string): string {
  return nom
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}
