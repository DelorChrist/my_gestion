import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  Calculator,
  ClipboardCheck,
  Info,
  Receipt,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { PeriodFilter } from '@/components/ui/PeriodFilter';
import {
  calculerIndicateurs,
  serieEvolution,
  situationsComptes,
  statutPeremption,
  statutTache,
  tauxAvancement,
  variation,
} from '@/lib/calculs';
import { aujourdhui, periodeDepuisFiltre, periodePrecedente, type FiltrePeriode } from '@/lib/dates';
import { formatCourt, formatDate, formatFCFA, formatJourCourt, formatMoisCourt, formatPourcent } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';

const COULEURS_CAT = ['#1E6FE0', '#60A5FA', '#0EA5E9', '#0E9AA7', '#3B82F6', '#93C5FD', '#1D4ED8'];

export function DashboardPage() {
  const navigate = useNavigate();
  const reduit = useReducedMotion() ?? false;
  const {
    recettes,
    operations,
    depenses,
    categories,
    factures,
    reglements,
    salaires,
    comptes,
    peremptions,
    taches,
    imports,
    parametres,
  } = useAppStore();

  const ref = aujourdhui();
  const [filtre, setFiltre] = useState<FiltrePeriode>('mois');
  const [perso, setPerso] = useState(() => periodeDepuisFiltre('mois', ref));
  const [areaTick, setAreaTick] = useState(0);
  const [areaSurvol, setAreaSurvol] = useState(false);

  // Refresh automatique du graphique « Évolution CA & Charges » toutes les 3 secondes (hors survol)
  useEffect(() => {
    if (reduit || areaSurvol) return;
    const timer = window.setInterval(() => setAreaTick((t) => t + 1), 3000);
    return () => window.clearInterval(timer);
  }, [reduit, areaSurvol]);

  const periode = useMemo(() => periodeDepuisFiltre(filtre, ref, perso), [filtre, ref, perso]);
  const prec = useMemo(() => periodePrecedente(periode), [periode]);

  const donneesFin = useMemo(
    () => ({ recettes, operations, depenses, categories, factures, reglements, salaires }),
    [recettes, operations, depenses, categories, factures, reglements, salaires],
  );

  const ind = useMemo(() => calculerIndicateurs(donneesFin, periode, parametres), [donneesFin, periode, parametres]);
  const indPrec = useMemo(() => calculerIndicateurs(donneesFin, prec, parametres), [donneesFin, prec, parametres]);
  const serie = useMemo(() => serieEvolution(donneesFin, periode), [donneesFin, periode]);

  const soldeTotal = useMemo(
    () => situationsComptes(comptes, operations, recettes).reduce((s, x) => s + x.solde, 0),
    [comptes, operations, recettes],
  );

  const statsPeremp = useMemo(() => {
    const counts = { a_surveiller: 0, urgent: 0, expire: 0, traite: 0 };
    for (const p of peremptions) {
      const st = statutPeremption(p, parametres, ref);
      if (st in counts) counts[st as keyof typeof counts]++;
    }
    return counts;
  }, [peremptions, parametres, ref]);

  const statsInv = useMemo(() => {
    const taux = tauxAvancement(taches);
    const retard = taches.filter((t) => statutTache(t, ref) === 'en_retard').length;
    const faites = taches.filter((t) => !!t.cloture).length;
    return { taux, retard, faites, total: taches.length };
  }, [taches, ref]);

  const syncErreurs = imports.filter((i) => i.statut === 'erreur' || i.statut === 'a_verifier');

  const pointsGraph = serie.points.map((pt) => ({
    ...pt,
    label: serie.mensuel ? formatMoisCourt(pt.cle) : formatJourCourt(pt.cle),
  }));

  const comparaison = [
    { nom: "Chiffre d'affaires", Actuel: ind.ca, Précédent: indPrec.ca },
    { nom: 'Encaissements', Actuel: ind.encaissements, Précédent: indPrec.encaissements },
    { nom: 'Charges retenues', Actuel: ind.chargesRetenues, Précédent: indPrec.chargesRetenues },
    { nom: 'Résultat', Actuel: ind.resultat, Précédent: indPrec.resultat },
  ];

  return (
    <div className="space-y-5">
      {/* En-tête + filtre de période */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Tableau de bord</h1>
          <p className="text-xs text-ink-soft">
            Période du <strong>{formatDate(periode.debut)}</strong> au <strong>{formatDate(periode.fin)}</strong>{' '}
            (comparée du {formatDate(prec.debut)} au {formatDate(prec.fin)})
          </p>
        </div>
        <PeriodFilter filtre={filtre} onFiltreChange={setFiltre} perso={perso} onPersoChange={setPerso} />
      </div>

      {/* KPIs principaux */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard3D
          titre="Chiffre d'affaires retenu"
          valeur={formatFCFA(ind.ca)}
          variationPct={variation(ind.ca, indPrec.ca)}
          sousTitre={`${ind.nbJoursRecette} jour(s) • Encaissé : ${formatFCFA(ind.encaissements, { court: true })}`}
          icone={TrendingUp}
          onClick={() => navigate('/tableau-de-bord/recettes')}
        />
        <KpiCard3D
          titre="Trésorerie consolidée"
          valeur={formatFCFA(soldeTotal)}
          sousTitre={`${comptes.length} comptes actifs • Transferts : ${formatFCFA(ind.transferts, { court: true })}`}
          icone={Banknote}
          ton="info"
          onClick={() => navigate('/tresorerie')}
        />
        <KpiCard3D
          titre="Charges retenues"
          valeur={formatFCFA(ind.chargesRetenues)}
          variationPct={variation(ind.chargesRetenues, indPrec.chargesRetenues)}
          sousTitre={`Méthode : ${parametres.methodeChargesFournisseurs === 'engagement' ? 'engagement' : 'décaissement'} (sans double comptage)`}
          icone={Receipt}
          ton="warning"
          onClick={() => navigate('/depenses')}
        />
        <KpiCard3D
          titre="Résultat de gestion"
          valeur={formatFCFA(ind.resultat)}
          variationPct={variation(ind.resultat, indPrec.resultat)}
          sousTitre="CA retenu − charges retenues"
          icone={Calculator}
          ton={ind.resultat >= 0 ? 'success' : 'danger'}
        />
      </div>

      {/* Bandeau de distinction comptable & TVA estimée */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-ink">
              Distinction des flux financiers de la période
            </h2>
            <Badge ton="info">Règle anti double comptage</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <BlocFlux label="Chiffre d'affaires (total)" val={ind.ca} aide="Recettes importées + corrections" />
            <BlocFlux label="Encaissements réels" val={ind.encaissements} aide={`Hors crédit (${formatFCFA(ind.creditTiersPayant, { court: true })})`} />
            <BlocFlux label="Dépenses opérationnelles" val={ind.depenses} aide="Par catégorie" />
            <BlocFlux label="Règlements fournisseurs" val={ind.reglements} aide={`Factures émises : ${formatFCFA(ind.facturesFournisseurs, { court: true })}`} />
            <BlocFlux label="Salaires déclarés" val={ind.salaires} aide="Déclaration globale" />
            <BlocFlux label="Transferts inter-comptes" val={ind.transferts} aide="Non comptés en dépense" neutre />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-2.5 text-[11px] text-ink-soft">
            <span>
              Charges engagées : <strong className="num text-ink">{formatFCFA(ind.chargesEngagees)}</strong>
            </span>
            <span>
              Charges payées : <strong className="num text-ink">{formatFCFA(ind.chargesPayees)}</strong>
            </span>
            <span>
              Résultat de gestion : <strong className="num text-primary">{formatFCFA(ind.resultat)}</strong>
            </span>
          </div>
        </div>

        <div className="card card-pad flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-ink">TVA ESTIMÉE</h2>
              <Badge ton="warning">Estimation indicative</Badge>
            </div>
            <div className="num mt-3 font-display text-2xl font-extrabold text-ink">
              {formatFCFA(ind.tva.montant)}
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Base {ind.tva.base.toUpperCase()} soumise ({parametres.partCaSoumise}&nbsp;% du CA) :{' '}
              <span className="num font-semibold text-ink">{formatFCFA(ind.tva.caSoumis)}</span> au taux de{' '}
              <strong>{ind.tva.taux}&nbsp;%</strong>.
            </p>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-ctl border border-warning/30 bg-warning/10 p-2.5 text-[11px] text-ink">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              Estimation calculée selon le paramétrage fiscal interne ; <strong>ne constitue pas une déclaration fiscale officielle</strong>.
            </span>
          </div>
        </div>
      </div>

      {/* Graphiques */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <motion.div
          initial={reduit ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="card card-pad xl:col-span-2"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Évolution CA & Charges</h2>
              <p className="text-[11px] text-ink-soft">
                Granularité {serie.mensuel ? 'mensuelle' : 'journalière'} sur la période sélectionnée
              </p>
            </div>
            <Link to="/tableau-de-bord/recettes" className="text-xs font-semibold text-primary hover:underline">
              Détail des recettes →
            </Link>
          </div>
          <div
            className="chart-area-anim h-64 w-full"
            onMouseEnter={() => setAreaSurvol(true)}
            onMouseLeave={() => setAreaSurvol(false)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                key={`area-${filtre}-${periode.debut}-${periode.fin}-${areaTick}`}
                data={pointsGraph}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradCa" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E6FE0" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1E6FE0" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradCh" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,111,224,0.12)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={formatCourt} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
                <Area
                  type="monotone"
                  dataKey="ca"
                  name="Chiffre d'affaires"
                  stroke="#1E6FE0"
                  strokeWidth={2.5}
                  fill="url(#gradCa)"
                  dot={{ r: 2.5, fill: '#1E6FE0', strokeWidth: 0 }}
                  activeDot={{ r: 6, stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={!reduit}
                  animationDuration={950}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="charges"
                  name="Charges payées"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fill="url(#gradCh)"
                  activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={!reduit}
                  animationBegin={150}
                  animationDuration={950}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={reduit ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
          className="card card-pad"
        >
          <h2 className="font-display text-sm font-bold text-ink">Dépenses par catégorie</h2>
          <p className="mb-2 text-[11px] text-ink-soft">Total : {formatFCFA(ind.depenses)}</p>
          {ind.depensesParCategorie.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-ink-soft">
              Aucune dépense sur cette période.
            </div>
          ) : (
            <div className="chart-donut-anim h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart key={`pie-${filtre}-${periode.debut}-${periode.fin}`}>
                  <Pie
                    data={ind.depensesParCategorie}
                    dataKey="montant"
                    nameKey="categorie"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                    isAnimationActive={!reduit}
                    animationBegin={100}
                    animationDuration={900}
                    animationEasing="ease-out"
                  >
                    {ind.depensesParCategorie.map((_, idx) => (
                      <Cell key={idx} fill={COULEURS_CAT[idx % COULEURS_CAT.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatFCFA(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-1 space-y-1">
            {ind.depensesParCategorie.slice(0, 4).map((c, idx) => (
              <div key={c.categorie} className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 truncate text-ink-soft">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: COULEURS_CAT[idx % COULEURS_CAT.length] }} />
                  <span className="truncate">{c.categorie}</span>
                </span>
                <span className="num font-semibold text-ink">{formatFCFA(c.montant)}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Comparaison de périodes & Synthèse opérationnelle */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <motion.div
          initial={reduit ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.14 }}
          className="card card-pad"
        >
          <h2 className="font-display text-sm font-bold text-ink">Comparaison avec la période précédente</h2>
          <p className="mb-3 text-[11px] text-ink-soft">Période en cours vs {formatDate(prec.debut)}–{formatDate(prec.fin)}</p>
          <div className="chart-bar-anim h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                key={`bar-${filtre}-${periode.debut}-${periode.fin}`}
                data={comparaison}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,111,224,0.12)" />
                <XAxis dataKey="nom" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={formatCourt} tick={{ fontSize: 10 }} width={52} />
                <Tooltip formatter={(v: number) => formatFCFA(v)} />
                <Bar
                  dataKey="Actuel"
                  fill="#1E6FE0"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={!reduit}
                  animationDuration={850}
                  animationEasing="ease-out"
                />
                <Bar
                  dataKey="Précédent"
                  fill="#93C5FD"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={!reduit}
                  animationBegin={150}
                  animationDuration={850}
                  animationEasing="ease-out"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <div className="card card-pad space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-ink">Péremptions & Inventaires</h2>
            <AlertTriangle className="h-4 w-4 text-warning" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-ctl border border-line bg-surface-muted p-2.5">
              <div className="text-ink-soft">À surveiller</div>
              <div className="num font-display text-lg font-bold text-amber-600">{statsPeremp.a_surveiller}</div>
            </div>
            <div className="rounded-ctl border border-line bg-surface-muted p-2.5">
              <div className="text-ink-soft">Urgents / Expirés</div>
              <div className="num font-display text-lg font-bold text-danger">
                {statsPeremp.urgent} / {statsPeremp.expire}
              </div>
            </div>
            <div className="rounded-ctl border border-line bg-surface-muted p-2.5">
              <div className="text-ink-soft">Vendus / Évacués</div>
              <div className="num font-display text-lg font-bold text-success">{statsPeremp.traite}</div>
            </div>
            <div className="rounded-ctl border border-line bg-surface-muted p-2.5">
              <div className="text-ink-soft">Avancement inventaires</div>
              <div className="num font-display text-lg font-bold text-primary">{formatPourcent(statsInv.taux)}</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-ink-soft">
            <span>
              <ClipboardCheck className="mr-1 inline h-3.5 w-3.5 text-primary" />
              {statsInv.faites}/{statsInv.total} tâches clôturées •{' '}
              <strong className={statsInv.retard > 0 ? 'text-danger' : 'text-success'}>
                {statsInv.retard} en retard
              </strong>
            </span>
            <Link to="/inventaires" className="font-semibold text-primary hover:underline">Voir →</Link>
          </div>
        </div>

        <div className="card card-pad space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-ink">Alertes opérationnelles</h2>
            <Badge ton={syncErreurs.length > 0 ? 'danger' : 'success'}>
              {syncErreurs.length > 0 ? `${syncErreurs.length} alerte(s) sync` : 'Sync OK'}
            </Badge>
          </div>
          <div className="space-y-2 text-xs">
            <Link to="/parametres/synchronisation" className="flex items-center justify-between rounded-ctl border border-line bg-surface-muted p-2.5 hover:border-primary">
              <span className="flex items-center gap-2 font-medium text-ink">
                <ArrowLeftRight className="h-4 w-4 text-primary" />
                Imports Mediciel en erreur / à vérifier
              </span>
              <Badge ton={syncErreurs.length > 0 ? 'danger' : 'success'}>{syncErreurs.length}</Badge>
            </Link>
            <Link to="/depenses/fournisseurs" className="flex items-center justify-between rounded-ctl border border-line bg-surface-muted p-2.5 hover:border-primary">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Truck className="h-4 w-4 text-primary" />
                Factures fournisseurs actives
              </span>
              <Badge ton="info">{factures.length}</Badge>
            </Link>
            <Link to="/depenses/salaires" className="flex items-center justify-between rounded-ctl border border-line bg-surface-muted p-2.5 hover:border-primary">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Users className="h-4 w-4 text-primary" />
                Salaires déclarés sur la période
              </span>
              <span className="num font-bold text-ink">{formatFCFA(ind.salaires)}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function BlocFlux({ label, val, aide, neutre }: { label: string; val: number; aide: string; neutre?: boolean }) {
  return (
    <div className="rounded-ctl border border-line bg-surface-muted p-2.5">
      <div className="text-[11px] font-semibold text-ink-soft">{label}</div>
      <div className={`num mt-0.5 font-display text-sm font-extrabold ${neutre ? 'text-primary' : 'text-ink'}`}>
        {formatFCFA(val)}
      </div>
      <div className="mt-0.5 text-[10px] text-ink-faint">{aide}</div>
    </div>
  );
}
