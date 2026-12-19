import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { EmptyState } from './EmptyState';

export interface Colonne<T> {
  cle: string;
  titre: string;
  align?: 'left' | 'right' | 'center';
  triValeur?: (row: T) => string | number;
  rendu: (row: T) => ReactNode;
  className?: string;
}

interface Props<T> {
  donnees: T[];
  colonnes: Colonne<T>[];
  cleLigne: (row: T) => string;
  recherche?: (row: T, terme: string) => boolean;
  placeholderRecherche?: string;
  filtresSlot?: ReactNode;
  parPage?: number;
  triInitial?: { cle: string; sens: 'asc' | 'desc' };
  videTitre?: string;
  videDescription?: string;
  onLigneClick?: (row: T) => void;
}

export function DataTable<T>({
  donnees,
  colonnes,
  cleLigne,
  recherche,
  placeholderRecherche = 'Rechercher…',
  filtresSlot,
  parPage = 10,
  triInitial,
  videTitre,
  videDescription,
  onLigneClick,
}: Props<T>) {
  const [terme, setTerme] = useState('');
  const [tri, setTri] = useState(triInitial ?? null);
  const [page, setPage] = useState(1);

  const filtrees = useMemo(() => {
    const q = terme.trim().toLowerCase();
    const base = q && recherche ? donnees.filter((r) => recherche(r, q)) : donnees;
    if (!tri) return base;
    const col = colonnes.find((c) => c.cle === tri.cle);
    if (!col?.triValeur) return base;
    const fn = col.triValeur;
    return [...base].sort((a, b) => {
      const va = fn(a);
      const vb = fn(b);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr');
      return tri.sens === 'asc' ? cmp : -cmp;
    });
  }, [donnees, terme, recherche, tri, colonnes]);

  const totalPages = Math.max(1, Math.ceil(filtrees.length / parPage));
  const pageActuelle = Math.min(page, totalPages);
  const tranche = filtrees.slice((pageActuelle - 1) * parPage, pageActuelle * parPage);

  const basculerTri = (cle: string) => {
    setPage(1);
    setTri((t) => (!t || t.cle !== cle ? { cle, sens: 'asc' } : t.sens === 'asc' ? { cle, sens: 'desc' } : null));
  };

  return (
    <div className="space-y-3">
      {(recherche || filtresSlot) && (
        <div className="flex flex-wrap items-center gap-2.5">
          {recherche && (
            <div className="relative min-w-[210px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input
                type="search"
                value={terme}
                onChange={(e) => {
                  setTerme(e.target.value);
                  setPage(1);
                }}
                placeholder={placeholderRecherche}
                className="input pl-9"
              />
            </div>
          )}
          {filtresSlot}
        </div>
      )}

      {tranche.length === 0 ? (
        <EmptyState titre={videTitre} description={videDescription} />
      ) : (
        <div className="overflow-x-auto rounded-ctl border border-line bg-surface">
          <table className="table">
            <thead>
              <tr>
                {colonnes.map((c) => {
                  const estTrie = tri?.cle === c.cle;
                  return (
                    <th
                      key={c.cle}
                      className={`${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''} ${c.className ?? ''}`}
                    >
                      {c.triValeur ? (
                        <button
                          type="button"
                          onClick={() => basculerTri(c.cle)}
                          className="inline-flex items-center gap-1 font-semibold uppercase hover:text-primary"
                        >
                          {c.titre}
                          {estTrie ? (
                            tri.sens === 'asc' ? <ArrowUp className="h-3 w-3 text-primary" /> : <ArrowDown className="h-3 w-3 text-primary" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-45" />
                          )}
                        </button>
                      ) : (
                        c.titre
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {tranche.map((row) => (
                <tr
                  key={cleLigne(row)}
                  onClick={onLigneClick ? () => onLigneClick(row) : undefined}
                  className={onLigneClick ? 'cursor-pointer' : undefined}
                >
                  {colonnes.map((c) => (
                    <td
                      key={c.cle}
                      className={`${c.align === 'right' ? 'td-num' : c.align === 'center' ? 'text-center' : ''} ${c.className ?? ''}`}
                    >
                      {c.rendu(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtrees.length > parPage && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
          <span>
            {filtrees.length} résultat{filtrees.length > 1 ? 's' : ''} — page {pageActuelle} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageActuelle <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary btn-sm px-2"
              aria-label="Page précédente"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={pageActuelle >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary btn-sm px-2"
              aria-label="Page suivante"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
