import { useMemo, useState } from 'react';
import { Building2, Eye, Info, Printer, Truck } from 'lucide-react';
import type { OperationTresorerie } from '@/domain';
import { Card3D } from '@/components/cards3d/Card3D';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge, SourceBadge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { PeriodFilter } from '@/components/ui/PeriodFilter';
import { aujourdhui, dansPeriode, periodeDepuisFiltre, type FiltrePeriode } from '@/lib/dates';
import { formatDate, formatDateHeure, formatFCFA } from '@/lib/format';
import { CATEGORIE_GROSSISTE_MEDICIEL } from '@/mocks/seedData';
import { useAppStore } from '@/store/useAppStore';

function extraireGrossiste(motif: string): string {
  const idx = motif.indexOf(' - ');
  return idx > 0 ? motif.slice(0, idx).trim() : motif;
}

export function GrossistesPage() {
  const { operations, comptes, parametres, utilisateur } = useAppStore();
  const ref = aujourdhui();
  const [filtre, setFiltre] = useState<FiltrePeriode>('trimestre');
  const [perso, setPerso] = useState(() => periodeDepuisFiltre('trimestre', ref));
  const [grossisteFiltre, setGrossisteFiltre] = useState('tous');
  const [opVoir, setOpVoir] = useState<OperationTresorerie | null>(null);

  const periode = useMemo(() => periodeDepuisFiltre(filtre, ref, perso), [filtre, ref, perso]);
  const nomCompte = (id?: string) => comptes.find((c) => c.id === id)?.nom ?? '-';

  // Uniquement les règlements grossistes récupérés via l'API Mediciel
  const tousGrossistes = useMemo(
    () =>
      operations
        .filter((o) => o.source === 'mediciel' && o.categorie === CATEGORIE_GROSSISTE_MEDICIEL)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [operations],
  );

  const dansLaPeriode = useMemo(
    () => tousGrossistes.filter((o) => dansPeriode(o.date, periode)),
    [tousGrossistes, periode],
  );

  const parGrossiste = useMemo(() => {
    const map = new Map<string, { nom: string; total: number; count: number; dernier: string }>();
    for (const o of dansLaPeriode) {
      const nom = extraireGrossiste(o.motif);
      const cur = map.get(nom) ?? { nom, total: 0, count: 0, dernier: o.date };
      cur.total += o.montant;
      cur.count += 1;
      if (o.date > cur.dernier) cur.dernier = o.date;
      map.set(nom, cur);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [dansLaPeriode]);

  const lignes = useMemo(
    () =>
      dansLaPeriode.filter((o) =>
        grossisteFiltre === 'tous' ? true : extraireGrossiste(o.motif) === grossisteFiltre,
      ),
    [dansLaPeriode, grossisteFiltre],
  );

  const totalRegle = useMemo(() => lignes.reduce((s, o) => s + o.montant, 0), [lignes]);

  const imprimer = (op: OperationTresorerie) => {
    setOpVoir(op);
    setTimeout(() => window.print(), 180);
  };

  const colonnes: Colonne<OperationTresorerie>[] = [
    {
      cle: 'date',
      titre: 'Date & heure',
      triValeur: (o) => o.historique[0]?.date ?? o.date,
      rendu: (o) => (
        <div>
          <div className="font-semibold text-ink">{formatDate(o.date)}</div>
          <div className="text-[11px] text-ink-soft">
            {o.historique[0]?.date ? formatDateHeure(o.historique[0].date).split(' à ')[1] ?? '-' : '-'}
          </div>
        </div>
      ),
    },
    {
      cle: 'grossiste',
      titre: 'Grossiste / Référence Mediciel',
      rendu: (o) => (
        <div>
          <div className="font-semibold text-ink">{extraireGrossiste(o.motif)}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
            <span className="font-mono">{o.sourceRef ?? o.referencePiece ?? '-'}</span>
            <SourceBadge source="mediciel" />
          </div>
        </div>
      ),
    },
    {
      cle: 'detail',
      titre: 'Libellé',
      rendu: (o) => {
        const idx = o.motif.indexOf(' - ');
        return <span className="text-xs text-ink-soft">{idx > 0 ? o.motif.slice(idx + 3) : o.motif}</span>;
      },
    },
    { cle: 'cpt', titre: 'Compte débité', rendu: (o) => <span className="text-xs font-medium">{nomCompte(o.compteId)}</span> },
    {
      cle: 'mnt',
      titre: 'Sortie (FCFA)',
      align: 'right',
      triValeur: (o) => o.montant,
      rendu: (o) => <strong className="text-danger">− {formatFCFA(o.montant)}</strong>,
    },
    {
      cle: 'act',
      titre: 'Actions',
      align: 'right',
      rendu: (o) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={() => setOpVoir(o)}
            className="btn-secondary btn-sm px-2"
            title="Visualiser le règlement"
          >
            <Eye className="h-3.5 w-3.5 text-primary" />
          </button>
          <button
            type="button"
            onClick={() => imprimer(o)}
            className="btn-secondary btn-sm px-2"
            title="Imprimer le justificatif"
          >
            <Printer className="h-3.5 w-3.5 text-ink-soft" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">
            Gestion des comptes grossistes
          </h1>
          <p className="text-xs text-ink-soft">
            Règlements fournisseurs récupérés automatiquement via l&apos;API Mediciel (table <span className="font-mono">REGLEMENTFSEUR</span>).
          </p>
        </div>
        <PeriodFilter filtre={filtre} onFiltreChange={setFiltre} perso={perso} onPersoChange={setPerso} />
      </div>

      <div className="flex items-start gap-2.5 rounded-card border border-info/35 bg-info/10 p-3 text-xs text-ink">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
        <span>
          Ces règlements sont <strong>importés en lecture seule depuis Mediciel</strong> (non supprimables) et sont
          automatiquement déduits du solde global en tant que <strong>sorties d&apos;argent</strong>.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard3D
          titre="Total réglé aux grossistes"
          valeur={formatFCFA(totalRegle)}
          sousTitre={`Du ${formatDate(periode.debut)} au ${formatDate(periode.fin)}`}
          icone={Truck}
          ton="danger"
        />
        <KpiCard3D titre="Règlements récupérés" valeur={String(lignes.length)} icone={Building2} ton="info" />
        <KpiCard3D titre="Grossistes concernés" valeur={String(parGrossiste.length)} icone={Building2} />
      </div>

      {/* Cartes par grossiste (cliquables pour filtrer) */}
      {parGrossiste.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {parGrossiste.map((g) => {
            const actif = grossisteFiltre === g.nom;
            return (
              <Card3D
                key={g.nom}
                tiltMax={3}
                onClick={() => setGrossisteFiltre(actif ? 'tous' : g.nom)}
                className={`p-4 ${actif ? 'border-primary ring-2 ring-primary/20' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-ink">{g.nom}</div>
                    <div className="mt-0.5 text-[11px] text-ink-soft">
                      {g.count} règlement{g.count > 1 ? 's' : ''} • Dernier : {formatDate(g.dernier)}
                    </div>
                  </div>
                  <Badge ton="info">Mediciel</Badge>
                </div>
                <div className="num mt-2 font-display text-lg font-extrabold text-danger">
                  − {formatFCFA(g.total)}
                </div>
              </Card3D>
            );
          })}
        </div>
      )}

      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            Journal des règlements grossistes (Mediciel)
          </h2>
          {grossisteFiltre !== 'tous' && (
            <button
              type="button"
              onClick={() => setGrossisteFiltre('tous')}
              className="btn-secondary btn-sm"
            >
              Afficher tous les grossistes
            </button>
          )}
        </div>

        <DataTable
          donnees={lignes}
          colonnes={colonnes}
          cleLigne={(o) => o.id}
          recherche={(o, q) =>
            o.motif.toLowerCase().includes(q) || (o.sourceRef ?? '').toLowerCase().includes(q)
          }
          placeholderRecherche="Rechercher par grossiste ou référence Mediciel..."
          filtresSlot={
            <select
              value={grossisteFiltre}
              onChange={(e) => setGrossisteFiltre(e.target.value)}
              className="input w-auto"
            >
              <option value="tous">Tous les grossistes</option>
              {parGrossiste.map((g) => (
                <option key={g.nom} value={g.nom}>
                  {g.nom}
                </option>
              ))}
            </select>
          }
        />
      </div>

      {/* Modal visualisation / impression A4 du règlement grossiste */}
      <Modal
        ouvert={!!opVoir}
        onFermer={() => setOpVoir(null)}
        titre="Justificatif de règlement grossiste"
        largeur="lg"
      >
        {opVoir && (
          <div className="space-y-4">
            <div className="print-area rounded-ctl border border-line bg-white p-6 text-slate-900">
              <div className="flex items-start justify-between border-b-2 border-primary pb-3">
                <div className="flex items-center gap-3">
                  <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo" className="h-10 w-auto object-contain" />
                  <div>
                    <div className="font-display text-sm font-extrabold">{parametres.nomStructure}</div>
                    <div className="text-[11px] text-slate-600">{parametres.adresseStructure}</div>
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-600">
                  <div className="font-bold uppercase text-primary">Règlement grossiste</div>
                  <div className="font-mono font-bold text-slate-900">{opVoir.sourceRef ?? opVoir.referencePiece}</div>
                  <div>Édité le {formatDateHeure(new Date().toISOString())}</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-slate-500">Grossiste :</span> <strong>{extraireGrossiste(opVoir.motif)}</strong></div>
                <div><span className="text-slate-500">Origine :</span> <strong>API Mediciel (REGLEMENTFSEUR)</strong></div>
                <div><span className="text-slate-500">Date opération :</span> <strong>{formatDate(opVoir.date)}</strong></div>
                <div><span className="text-slate-500">Compte débité :</span> <strong>{nomCompte(opVoir.compteId)}</strong></div>
                <div className="col-span-2"><span className="text-slate-500">Libellé :</span> <strong>{opVoir.motif}</strong></div>
              </div>

              <div className="mt-4 rounded-lg bg-slate-100 p-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-600">Montant sorti</span>
                <span className="num font-display text-lg font-extrabold text-red-600">− {formatFCFA(opVoir.montant)}</span>
              </div>

              <div className="mt-4 text-[10px] text-slate-500 flex justify-between">
                <span>Imprimé par : {utilisateur?.nom ?? '-'}</span>
                <span>Donnée certifiée API Mediciel</span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button type="button" onClick={() => setOpVoir(null)} className="btn-secondary">Fermer</button>
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="h-4 w-4" /> Imprimer
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
