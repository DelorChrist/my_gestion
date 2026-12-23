/**
 * IMPLÉMENTATION SIMULÉE (MockDataSource) de DataSource.
 * Persiste les saisies dans localStorage pour que la démo survive au rechargement.
 * Contrôle toutes les règles de gestion avant d'écrire.
 */
import type {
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
  OperationTresorerie,
  ParametresApp,
  Periode,
  Peremption,
  Produit,
  RapportEcart,
  Recette,
  ReglementFournisseur,
  RemiseCheques,
  StatutCheque,
  StatutRapport,
  TacheInventaire,
  Utilisateur,
  VersementEspeces,
} from '@/domain';
import {
  quantiteRestante,
  situationFacture,
  situationsComptes,
  statutPeremption,
} from '@/lib/calculs';
import { ajouterJours, aujourdhui, dansPeriode, maintenantIso } from '@/lib/dates';
import { peut } from '@/lib/permissions';
import {
  controlerDepense,
  controlerJustification,
  controlerMontant,
  controlerOperation,
  controlerPointage,
  controlerRapport,
  controlerReglement,
  controlerSuppression,
  controlerTransfert,
  exiger,
  RegleMetierError,
} from '@/lib/regles';
import {
  CATEGORIE_GROSSISTE_MEDICIEL,
  construireBaseDemo,
  genererReglementsGrossistesMediciel,
  type EtatBase,
} from '@/mocks/seedData';
import type {
  DataSource,
  NouveauCheque,
  NouveauPointage,
  NouveauRapport,
  NouveauReglement,
  NouveauTransfert,
  NouveauVersement,
  NouvelleDeclarationSalaires,
  NouvelleDepense,
  NouvelleFacture,
  NouvelleOperation,
  NouvellePeremption,
  NouvelleRemise,
  NouvelleTache,
} from './DataSource';

const STORAGE_KEY = 'my_gestion_demo_v1';

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const genRef = (prefix: string, date: string, count: number) =>
  `${prefix}-${date.replace(/-/g, '')}-${String(count + 1).padStart(3, '0')}`;

export class MockDataSource implements DataSource {
  private db: EtatBase;

  constructor() {
    this.db = this.charger();
  }

  private charger(): EtatBase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as EtatBase;
        // Migration douce : injecte les règlements grossistes Mediciel si absents d'une ancienne session locale
        if (!parsed.operations.some((o) => o.categorie === CATEGORIE_GROSSISTE_MEDICIEL)) {
          const ref = aujourdhui();
          parsed.operations.push(...genererReglementsGrossistesMediciel((d) => ajouterJours(ref, d)));
          this.sauvegarder(parsed);
        }
        return parsed;
      }
    } catch {
      /* stockage corrompu : on réinitialise */
    }
    const base = construireBaseDemo();
    this.sauvegarder(base);
    return base;
  }

  private sauvegarder(etat: EtatBase = this.db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(etat));
    } catch {
      /* quota dépassé : silencieux en démo */
    }
  }

  private auditLog(utilisateurId: string, module: EntreeAudit['module'], action: string, cible: string, detail?: string) {
    this.db.audit.unshift({ id: uid('aud'), date: maintenantIso(), utilisateurId, module, action, cible, detail });
    if (this.db.audit.length > 400) this.db.audit.length = 400;
  }

  private soldeCompte(compteId: string): number {
    return situationsComptes(this.db.comptes, this.db.operations, this.db.recettes).find((s) => s.compte.id === compteId)?.solde ?? 0;
  }

  private utilisateur(id: string): Utilisateur | undefined {
    return this.db.utilisateurs.find((u) => u.id === id);
  }

  private statutValidation(montant: number): 'en_attente' | 'validee' {
    return montant > this.db.parametres.seuilValidation ? 'en_attente' : 'validee';
  }

  /* ---------- Données importées ---------- */
  async getRecettes(periode?: Periode): Promise<Recette[]> {
    const list = periode ? this.db.recettes.filter((r) => dansPeriode(r.date, periode)) : this.db.recettes;
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }
  async getProduits(): Promise<Produit[]> {
    return [...this.db.produits];
  }
  async getEmployes(): Promise<Employe[]> {
    return [...this.db.employes];
  }
  async getEmplacements(): Promise<Emplacement[]> {
    return [...this.db.emplacements];
  }
  async getFournisseurs(): Promise<Fournisseur[]> {
    return [...this.db.fournisseurs];
  }
  async getImports(): Promise<ImportSync[]> {
    return [...this.db.imports].sort((a, b) => b.dateExecution.localeCompare(a.dateExecution));
  }

  async relancerImport(importId: string, userId: string): Promise<ImportSync> {
    const imp = this.db.imports.find((i) => i.id === importId);
    if (!imp) throw new RegleMetierError('Import introuvable.');
    const now = maintenantIso();
    imp.tentatives += 1;
    imp.dateExecution = now;
    imp.declenchePar = userId;
    imp.statut = 'reussi';

    // Si c'est la recette manquante (imp-2), on simule la récupération de la journée
    if (imp.id === 'imp-2' && !this.db.recettes.some((r) => r.date === imp.periodeDebut)) {
      const ref = `VR-REL-${imp.periodeDebut.replace(/-/g, '')}`;
      this.db.recettes.push({
        id: `rec-${ref}`,
        date: imp.periodeDebut,
        montant: 1_640_000,
        detailModes: [
          { mode: 'especes', montant: 920_000 },
          { mode: 'mobile_money', montant: 310_000 },
          { mode: 'carte', montant: 110_000 },
          { mode: 'credit', montant: 300_000 },
        ],
        caisse: 'CAISSE01',
        corrections: [],
        source: 'mediciel',
        sourceRef: ref,
        importedAt: now,
      });
      imp.volume = 1;
      imp.message = 'Recette journalière récupérée avec succès après relance.';
    } else if (imp.table === 'STOCKPRODUIT') {
      imp.volume = this.db.produits.length;
      imp.message = 'Niveaux de stock resynchronisés.';
    } else {
      imp.message = 'Synchronisation relancée et validée.';
    }
    imp.historique.push({ date: now, auteurId: userId, action: 'Relance manuelle réussie' });
    this.auditLog(userId, 'parametres', 'Relance de synchronisation', imp.table, imp.libelle);
    this.sauvegarder();
    return { ...imp };
  }

  async corrigerRecette(recetteId: string, nouveauMontant: number, justification: string, userId: string): Promise<Recette> {
    exiger(controlerMontant(nouveauMontant));
    exiger(controlerJustification(justification));
    const rec = this.db.recettes.find((r) => r.id === recetteId);
    if (!rec) throw new RegleMetierError('Recette introuvable.');
    const ancien = rec.corrections.length ? rec.corrections[rec.corrections.length - 1].nouveauMontant : rec.montant;
    rec.corrections.push({
      date: maintenantIso(),
      auteurId: userId,
      ancienMontant: ancien,
      nouveauMontant,
      justification: justification.trim(),
    });
    this.auditLog(userId, 'parametres', 'Correction manuelle de recette', rec.date, `${ancien} -> ${nouveauMontant} FCFA (${justification.trim()})`);
    this.sauvegarder();
    return { ...rec };
  }

  /* ---------- Trésorerie ---------- */
  async getComptes(): Promise<Compte[]> {
    return [...this.db.comptes];
  }

  async enregistrerCompte(c: Omit<Compte, 'id'> & { id?: string }, userId: string): Promise<Compte> {
    if (!c.nom.trim()) throw new RegleMetierError('Le nom du compte est obligatoire.');
    if (c.id) {
      const idx = this.db.comptes.findIndex((x) => x.id === c.id);
      if (idx >= 0) {
        this.db.comptes[idx] = { ...this.db.comptes[idx], ...c, id: c.id };
        this.auditLog(userId, 'tresorerie', 'Modification de compte', c.nom);
        this.sauvegarder();
        return this.db.comptes[idx];
      }
    }
    const nouveau: Compte = { ...c, id: uid('cpt') };
    this.db.comptes.push(nouveau);
    this.auditLog(userId, 'tresorerie', 'Création de compte', nouveau.nom);
    this.sauvegarder();
    return nouveau;
  }

  async getOperations(): Promise<OperationTresorerie[]> {
    return [...this.db.operations].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerOperation(o: NouvelleOperation, userId: string): Promise<OperationTresorerie> {
    exiger(controlerOperation(o));
    const now = maintenantIso();
    const statut = o.type === 'sortie' ? this.statutValidation(o.montant) : 'validee';
    const refPiece = o.referencePiece?.trim() || genRef('OP', o.date, this.db.operations.length);
    const op: OperationTresorerie = {
      id: uid('op'),
      type: o.type,
      date: o.date,
      montant: o.montant,
      compteId: o.compteId,
      categorie: o.categorie,
      motif: o.motif.trim(),
      referencePiece: refPiece,
      justificatif: o.justificatif,
      utilisateurId: userId,
      statut,
      origine: 'manuel',
      source: 'manuel',
      validation: statut === 'validee' ? { date: now, auteurId: userId } : undefined,
      historique: [{ date: now, auteurId: userId, action: `Création (${o.type})` }],
    };
    this.db.operations.unshift(op);
    this.auditLog(userId, 'tresorerie', 'Nouvelle opération', op.id, `${op.motif} (${op.montant} FCFA)`);
    this.sauvegarder();
    return op;
  }

  async creerTransfert(t: NouveauTransfert, userId: string): Promise<OperationTresorerie> {
    const soldeSource = this.soldeCompte(t.compteSourceId);
    exiger(controlerTransfert({
      source: t.compteSourceId,
      destination: t.compteDestinationId,
      montant: t.montant,
      soldeSource,
      derogation: t.derogation,
      derogationAutorisee: this.db.parametres.autoriserDerogationSolde,
    }));
    const now = maintenantIso();
    const refPiece = t.referencePiece?.trim() || genRef('TRF', t.date, this.db.operations.length);
    const op: OperationTresorerie = {
      id: uid('op-tr'),
      type: 'transfert',
      date: t.date,
      montant: t.montant,
      compteId: t.compteSourceId,
      compteDestinationId: t.compteDestinationId,
      categorie: 'Transfert interne',
      motif: t.motif.trim() || 'Transfert entre comptes',
      referencePiece: refPiece,
      utilisateurId: userId,
      statut: 'validee',
      origine: 'manuel',
      source: 'manuel',
      derogation: t.montant > soldeSource ? t.derogation?.trim() : undefined,
      validation: { date: now, auteurId: userId },
      historique: [{ date: now, auteurId: userId, action: 'Transfert enregistré' }],
    };
    this.db.operations.unshift(op);
    this.auditLog(userId, 'tresorerie', 'Transfert inter-comptes', op.id, `${t.montant} FCFA`);
    this.sauvegarder();
    return op;
  }

  async validerOperation(id: string, userId: string): Promise<OperationTresorerie> {
    const op = this.db.operations.find((x) => x.id === id);
    if (!op) throw new RegleMetierError('Opération introuvable.');
    if (op.statut !== 'en_attente') throw new RegleMetierError('Seule une opération en attente peut être validée.');
    const now = maintenantIso();
    op.statut = 'validee';
    op.validation = { date: now, auteurId: userId };
    op.historique.push({ date: now, auteurId: userId, action: 'Validation' });
    this.auditLog(userId, 'tresorerie', 'Validation d\'opération', op.id, op.motif);
    this.sauvegarder();
    return { ...op };
  }

  async annulerOperation(id: string, motif: string, userId: string): Promise<OperationTresorerie> {
    exiger(controlerJustification(motif));
    const op = this.db.operations.find((x) => x.id === id);
    if (!op) throw new RegleMetierError('Opération introuvable.');
    if (op.statut === 'annulee') throw new RegleMetierError('Opération déjà annulée.');
    const now = maintenantIso();
    op.statut = 'annulee';
    op.annulation = { date: now, auteurId: userId, motif: motif.trim() };
    op.historique.push({ date: now, auteurId: userId, action: 'Annulation tracée', detail: motif.trim() });
    this.auditLog(userId, 'tresorerie', 'Annulation tracée', op.id, motif.trim());
    this.sauvegarder();
    return { ...op };
  }

  async supprimerOperation(id: string, userId: string): Promise<void> {
    const op = this.db.operations.find((x) => x.id === id);
    if (!op) return;
    exiger(controlerSuppression(op));
    this.db.operations = this.db.operations.filter((x) => x.id !== id);
    // Nettoie l'enregistrement lié pour garder Dépenses / Règlements / Salaires cohérents
    if (op.origine === 'depense' && op.origineId) {
      this.db.depenses = this.db.depenses.filter((d) => d.id !== op.origineId);
    } else if (op.origine === 'reglement' && op.origineId) {
      this.db.reglements = this.db.reglements.filter((r) => r.id !== op.origineId);
    } else if (op.origine === 'salaire' && op.origineId) {
      this.db.salaires = this.db.salaires.filter((s) => s.id !== op.origineId);
    }
    this.auditLog(userId, 'tresorerie', 'Suppression d\'opération (non Mediciel)', op.referencePiece ?? id, op.motif);
    this.sauvegarder();
  }

  async getCheques(): Promise<Cheque[]> {
    return [...this.db.cheques].sort((a, b) => b.dateEmission.localeCompare(a.dateEmission));
  }

  async creerCheque(c: NouveauCheque, userId: string): Promise<Cheque> {
    exiger(controlerMontant(c.montant));
    if (!c.numero.trim() || !c.banque.trim() || !c.tiers.trim()) {
      throw new RegleMetierError('Numéro, banque et titulaire/bénéficiaire sont obligatoires.');
    }
    const chq: Cheque = {
      id: uid('chq'),
      ...c,
      statut: c.sens === 'recu' ? 'recu' : 'en_attente',
      utilisateurId: userId,
      historique: [{ date: maintenantIso(), auteurId: userId, action: `Chèque ${c.sens === 'recu' ? 'reçu' : 'émis'} enregistré` }],
    };
    this.db.cheques.unshift(chq);
    this.auditLog(userId, 'tresorerie', 'Enregistrement chèque', chq.numero, `${chq.montant} FCFA`);
    this.sauvegarder();
    return chq;
  }

  async changerStatutCheque(id: string, statut: StatutCheque, commentaire: string, userId: string): Promise<Cheque> {
    const chq = this.db.cheques.find((x) => x.id === id);
    if (!chq) throw new RegleMetierError('Chèque introuvable.');
    const now = maintenantIso();
    chq.statut = statut;
    chq.historique.push({ date: now, auteurId: userId, action: `Statut → ${statut}`, detail: commentaire || undefined });

    // Si encaissé sur un compte et pas encore d'opération liée, on crée l'entrée correspondante
    if (statut === 'encaisse' && chq.sens === 'recu' && !chq.operationId && chq.compteId) {
      const opId = uid('op-chq');
      this.db.operations.unshift({
        id: opId, type: 'entree', date: now.slice(0, 10), montant: chq.montant, compteId: chq.compteId,
        categorie: 'Encaissement chèque', motif: `Encaissement chèque ${chq.numero} (${chq.tiers})`,
        referencePiece: chq.numero, utilisateurId: userId, statut: 'validee', origine: 'cheque', origineId: chq.id,
        source: 'manuel', validation: { date: now, auteurId: userId },
        historique: [{ date: now, auteurId: userId, action: 'Encaissement automatique' }],
      });
      chq.operationId = opId;
    }
    this.auditLog(userId, 'tresorerie', 'Changement statut chèque', chq.numero, statut);
    this.sauvegarder();
    return { ...chq };
  }

  async getRemises(): Promise<RemiseCheques[]> {
    return [...this.db.remises];
  }

  async creerRemise(r: NouvelleRemise, userId: string): Promise<RemiseCheques> {
    if (!r.chequeIds.length) throw new RegleMetierError('Sélectionnez au moins un chèque à remettre.');
    if (!r.bordereau.trim()) throw new RegleMetierError('Le numéro de bordereau est obligatoire.');
    const rem: RemiseCheques = { id: uid('rem'), ...r, utilisateurId: userId };
    this.db.remises.unshift(rem);
    const now = maintenantIso();
    for (const id of r.chequeIds) {
      const c = this.db.cheques.find((x) => x.id === id);
      if (c) {
        c.statut = 'remis';
        c.compteId = r.compteId;
        c.remiseId = rem.id;
        c.historique.push({ date: now, auteurId: userId, action: `Remis (bordereau ${r.bordereau})` });
      }
    }
    this.auditLog(userId, 'tresorerie', 'Remise de chèques', r.bordereau, `${r.chequeIds.length} chèque(s)`);
    this.sauvegarder();
    return rem;
  }

  async getVersements(): Promise<VersementEspeces[]> {
    return [...this.db.versements];
  }

  async creerVersement(v: NouveauVersement, userId: string): Promise<VersementEspeces> {
    const soldeSource = this.soldeCompte(v.compteSourceId);
    exiger(controlerTransfert({
      source: v.compteSourceId,
      destination: v.compteDestinationId,
      montant: v.montant,
      soldeSource,
      derogation: v.derogation,
      derogationAutorisee: this.db.parametres.autoriserDerogationSolde,
    }));
    if (!v.bordereau.trim() || !v.deposant.trim()) throw new RegleMetierError('Bordereau et déposant obligatoires.');
    const now = maintenantIso();
    const opId = uid('op-vers');
    const id = uid('vers');
    this.db.operations.unshift({
      id: opId, type: 'transfert', date: v.date, montant: v.montant,
      compteId: v.compteSourceId, compteDestinationId: v.compteDestinationId,
      categorie: 'Versement d\'espèces', motif: `Versement espèces bordereau ${v.bordereau} (${v.deposant})`,
      referencePiece: v.bordereau, utilisateurId: userId, statut: 'validee', origine: 'versement', origineId: id,
      source: 'manuel', derogation: v.montant > soldeSource ? v.derogation?.trim() : undefined,
      validation: { date: now, auteurId: userId },
      historique: [{ date: now, auteurId: userId, action: 'Versement d\'espèces enregistré' }],
    });
    const vers: VersementEspeces = { id, date: v.date, montant: v.montant, compteSourceId: v.compteSourceId, compteDestinationId: v.compteDestinationId, bordereau: v.bordereau, deposant: v.deposant, utilisateurId: userId, operationId: opId };
    this.db.versements.unshift(vers);
    this.auditLog(userId, 'tresorerie', 'Versement d\'espèces', v.bordereau, `${v.montant} FCFA`);
    this.sauvegarder();
    return vers;
  }

  /* ---------- Dépenses et fournisseurs ---------- */
  async getCategories(): Promise<CategorieDepense[]> {
    return [...this.db.categories];
  }

  async enregistrerCategorie(c: Omit<CategorieDepense, 'id'> & { id?: string }, userId: string): Promise<CategorieDepense> {
    if (!c.libelle.trim()) throw new RegleMetierError('Le libellé est obligatoire.');
    if (c.id) {
      const idx = this.db.categories.findIndex((x) => x.id === c.id);
      if (idx >= 0) {
        this.db.categories[idx] = { ...this.db.categories[idx], ...c, id: c.id };
        this.auditLog(userId, 'parametres', 'Modification catégorie', c.libelle);
        this.sauvegarder();
        return this.db.categories[idx];
      }
    }
    const nv: CategorieDepense = { ...c, id: uid('cat') };
    this.db.categories.push(nv);
    this.auditLog(userId, 'parametres', 'Création catégorie', nv.libelle);
    this.sauvegarder();
    return nv;
  }

  async getDepenses(): Promise<Depense[]> {
    return [...this.db.depenses].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerDepense(d: NouvelleDepense, userId: string): Promise<Depense> {
    exiger(controlerDepense(d));
    const cat = this.db.categories.find((c) => c.id === d.categorieId)?.libelle ?? 'Dépense';
    const now = maintenantIso();
    const statut = this.statutValidation(d.montant);
    const depId = uid('dep');
    const opId = uid('op-dep');
    const refPiece = genRef('DEP', d.date, this.db.depenses.length);
    this.db.operations.unshift({
      id: opId, type: 'sortie', date: d.date, montant: d.montant, compteId: d.compteId,
      categorie: cat, motif: d.motif.trim(), referencePiece: refPiece, justificatif: d.justificatif,
      utilisateurId: userId, statut, origine: 'depense', origineId: depId, source: 'manuel',
      validation: statut === 'validee' ? { date: now, auteurId: userId } : undefined,
      historique: [{ date: now, auteurId: userId, action: 'Dépense enregistrée' }],
    });
    const dep: Depense = { id: depId, ...d, motif: d.motif.trim(), utilisateurId: userId, operationId: opId };
    this.db.depenses.unshift(dep);
    this.auditLog(userId, 'depenses', 'Déclaration de dépense', dep.id, `${cat} - ${dep.montant} FCFA`);
    this.sauvegarder();
    return dep;
  }

  async getFactures(): Promise<FactureFournisseur[]> {
    return [...this.db.factures].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerFacture(f: NouvelleFacture, userId: string): Promise<FactureFournisseur> {
    exiger(controlerMontant(f.montantDu));
    if (!f.fournisseurId || !f.reference.trim() || !f.libelle.trim()) {
      throw new RegleMetierError('Fournisseur, référence et libellé sont obligatoires.');
    }
    const fac: FactureFournisseur = { id: uid('fac'), ...f, utilisateurId: userId, creeLe: maintenantIso() };
    this.db.factures.unshift(fac);
    this.auditLog(userId, 'depenses', 'Nouvelle facture fournisseur', fac.reference, `${fac.montantDu} FCFA`);
    this.sauvegarder();
    return fac;
  }

  async getReglements(): Promise<ReglementFournisseur[]> {
    return [...this.db.reglements].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerReglement(r: NouveauReglement, userId: string): Promise<ReglementFournisseur> {
    const fac = this.db.factures.find((f) => f.id === r.factureId);
    if (!fac) throw new RegleMetierError('Facture fournisseur introuvable.');
    const sit = situationFacture(fac, this.db.reglements, this.db.operations);
    exiger(controlerReglement(r.montant, sit.reste - sit.enAttente));
    const now = maintenantIso();
    const statut = this.statutValidation(r.montant);
    const regId = uid('reg');
    const opId = uid('op-reg');
    this.db.operations.unshift({
      id: opId, type: 'sortie', date: r.date, montant: r.montant, compteId: r.compteId,
      categorie: 'Règlement fournisseur', motif: `Règlement ${fac.reference}${r.observation ? ' - ' + r.observation : ''}`,
      referencePiece: fac.reference, justificatif: r.justificatif,
      utilisateurId: userId, statut, origine: 'reglement', origineId: regId, source: 'manuel',
      validation: statut === 'validee' ? { date: now, auteurId: userId } : undefined,
      historique: [{ date: now, auteurId: userId, action: 'Règlement fournisseur enregistré' }],
    });
    const reg: ReglementFournisseur = {
      id: regId, factureId: fac.id, fournisseurId: fac.fournisseurId,
      date: r.date, montant: r.montant, compteId: r.compteId,
      justificatif: r.justificatif, observation: r.observation, utilisateurId: userId, operationId: opId,
    };
    this.db.reglements.unshift(reg);
    this.auditLog(userId, 'depenses', 'Règlement fournisseur', fac.reference, `${r.montant} FCFA`);
    this.sauvegarder();
    return reg;
  }

  async getSalaires(): Promise<DeclarationSalaires[]> {
    return [...this.db.salaires].sort((a, b) => b.periode.localeCompare(a.periode));
  }

  async creerDeclarationSalaires(s: NouvelleDeclarationSalaires, userId: string): Promise<DeclarationSalaires> {
    exiger(controlerMontant(s.montantTotal));
    const now = maintenantIso();
    const salId = uid('sal');
    const opId = uid('op-sal');
    this.db.operations.unshift({
      id: opId, type: 'sortie', date: s.datePaiement, montant: s.montantTotal, compteId: s.compteId,
      categorie: 'Salaires', motif: `Déclaration globale des salaires (${s.periode})`,
      referencePiece: `SAL-${s.periode}`, utilisateurId: userId, statut: 'validee', origine: 'salaire', origineId: salId,
      source: 'manuel', validation: { date: now, auteurId: userId },
      historique: [{ date: now, auteurId: userId, action: 'Salaires déclarés' }],
    });
    const dec: DeclarationSalaires = { id: salId, ...s, utilisateurId: userId, operationId: opId };
    this.db.salaires.unshift(dec);
    this.auditLog(userId, 'depenses', 'Déclaration des salaires', s.periode, `${s.montantTotal} FCFA`);
    this.sauvegarder();
    return dec;
  }

  /* ---------- Péremptions ---------- */
  async getPeremptions(): Promise<Peremption[]> {
    return [...this.db.peremptions].sort((a, b) => a.datePeremption.localeCompare(b.datePeremption));
  }

  async creerPeremption(p: NouvellePeremption, userId: string): Promise<Peremption> {
    if (!p.produitId || !p.lot.trim() || !p.datePeremption || !p.emplacementId) {
      throw new RegleMetierError('Produit, lot, date de péremption et emplacement sont obligatoires.');
    }
    if (!Number.isInteger(p.quantiteInitiale) || p.quantiteInitiale <= 0) {
      throw new RegleMetierError('La quantité doit être un entier positif.');
    }
    const nv: Peremption = {
      id: uid('per'),
      ...p,
      lot: p.lot.trim(),
      creePar: userId,
      creeLe: maintenantIso(),
      pointages: [],
    };
    this.db.peremptions.unshift(nv);
    this.auditLog(userId, 'peremptions', 'Ajout fiche péremption', nv.lot, `Quantité ${nv.quantiteInitiale}`);
    this.sauvegarder();
    return nv;
  }

  async pointerPeremption(pt: NouveauPointage, userId: string): Promise<Peremption> {
    const per = this.db.peremptions.find((x) => x.id === pt.peremptionId);
    if (!per) throw new RegleMetierError('Fiche de péremption introuvable.');
    const u = this.utilisateur(userId);
    const peutValiderExpire = peut(this.db.permissions, u?.role, 'peremptions', 'valider');
    const statut = statutPeremption(per, this.db.parametres);
    const restante = quantiteRestante(per);
    exiger(controlerPointage({
      type: pt.type,
      quantite: pt.quantite,
      restante,
      statut,
      controleExpire: pt.controleExpire,
      peutValiderExpire,
      motif: pt.motif,
      observation: pt.observation,
    }));
    per.pointages.push({
      id: uid('pt'),
      date: pt.date,
      type: pt.type,
      quantite: pt.quantite,
      motif: pt.motif,
      observation: pt.observation,
      auteurId: userId,
      creeLe: maintenantIso(),
      controleExpire: pt.controleExpire,
    });
    this.auditLog(userId, 'peremptions', `Pointage ${pt.type}`, per.lot, `Qté ${pt.quantite}`);
    this.sauvegarder();
    return { ...per };
  }

  async basculerVenduPeremption(peremptionId: string, vendu: boolean, userId: string): Promise<Peremption> {
    const per = this.db.peremptions.find((x) => x.id === peremptionId);
    if (!per) throw new RegleMetierError('Fiche de péremption introuvable.');
    if (vendu) {
      const statut = statutPeremption(per, this.db.parametres);
      const u = this.utilisateur(userId);
      const peutValiderExpire = peut(this.db.permissions, u?.role, 'peremptions', 'valider');
      if (statut === 'expire' && !peutValiderExpire) {
        throw new RegleMetierError('Lot expiré : le pointage « Vendu » est bloqué sans validation d\'un responsable habilité.');
      }
      const restante = quantiteRestante(per);
      if (restante > 0) {
        per.pointages.push({
          id: uid('pt'),
          date: maintenantIso().slice(0, 10),
          type: 'vendu',
          quantite: restante,
          observation: 'Pointé vendu',
          auteurId: userId,
          creeLe: maintenantIso(),
          controleExpire: statut === 'expire' ? true : undefined,
        });
      }
      this.auditLog(userId, 'peremptions', 'Pointage rapide « Vendu »', per.lot, 'Coché vendu');
    } else {
      const avant = per.pointages.length;
      per.pointages = per.pointages.filter((p) => p.type !== 'vendu');
      if (per.pointages.length !== avant) {
        this.auditLog(userId, 'peremptions', 'Annulation pointage « Vendu »', per.lot, 'Décoché (correction)');
      }
    }
    this.sauvegarder();
    return { ...per };
  }

  /* ---------- Inventaires ---------- */
  async getTaches(): Promise<TacheInventaire[]> {
    return [...this.db.taches].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerTaches(t: NouvelleTache, userId: string): Promise<TacheInventaire[]> {
    if (!t.libelle.trim() || !t.emplacementIds.length) {
      throw new RegleMetierError('Libellé et au moins un emplacement sont obligatoires.');
    }
    if (t.heureFin <= t.heureDebut) throw new RegleMetierError('L\'heure de fin doit être postérieure à l\'heure de début.');
    const nb = t.recurrence === 'quotidien' || t.recurrence === 'hebdomadaire' ? Math.max(1, Math.min(14, t.occurrences ?? 1)) : 1;
    const pas = t.recurrence === 'hebdomadaire' ? 7 : 1;
    const creees: TacheInventaire[] = [];
    const now = maintenantIso();
    for (let i = 0; i < nb; i++) {
      const nv: TacheInventaire = {
        id: uid('inv'),
        libelle: t.libelle.trim(),
        date: ajouterJours(t.date, i * pas),
        heureDebut: t.heureDebut,
        heureFin: t.heureFin,
        emplacementIds: [...t.emplacementIds],
        employeIds: [...t.employeIds],
        statutSaisi: 'a_faire',
        recurrence: t.recurrence,
        creePar: userId,
        creeLe: now,
        historique: [{ date: now, auteurId: userId, action: 'Planifiée' }],
      };
      this.db.taches.unshift(nv);
      creees.push(nv);
    }
    this.auditLog(userId, 'inventaires', 'Planification inventaire', t.libelle, `${creees.length} tâche(s)`);
    this.sauvegarder();
    return creees;
  }

  async demarrerTache(id: string, userId: string): Promise<TacheInventaire> {
    const t = this.db.taches.find((x) => x.id === id);
    if (!t) throw new RegleMetierError('Tâche introuvable.');
    if (t.cloture) throw new RegleMetierError('Tâche déjà clôturée.');
    t.statutSaisi = 'en_cours';
    t.historique.push({ date: maintenantIso(), auteurId: userId, action: 'Démarrée (En cours)' });
    this.sauvegarder();
    return { ...t };
  }

  async terminerExecution(id: string, userId: string): Promise<TacheInventaire> {
    const t = this.db.taches.find((x) => x.id === id);
    if (!t) throw new RegleMetierError('Tâche introuvable.');
    const now = maintenantIso();
    t.statutSaisi = 'en_cours';
    t.executionTerminee = { date: now, auteurId: userId };
    t.historique.push({ date: now, auteurId: userId, action: 'Exécution terminée (en attente de clôture)' });
    this.sauvegarder();
    return { ...t };
  }

  async cloturerTache(id: string, userId: string): Promise<TacheInventaire> {
    const t = this.db.taches.find((x) => x.id === id);
    if (!t) throw new RegleMetierError('Tâche introuvable.');
    if (t.cloture) return { ...t };
    const now = maintenantIso();
    t.cloture = { date: now, auteurId: userId };
    t.historique.push({ date: now, auteurId: userId, action: 'Clôturée (Fait)' });
    this.auditLog(userId, 'inventaires', 'Clôture d\'inventaire', t.id, t.libelle);
    this.sauvegarder();
    return { ...t };
  }

  async enregistrerEmplacement(e: Omit<Emplacement, 'id' | 'source'> & { id?: string }, userId: string): Promise<Emplacement> {
    if (!e.code.trim() || !e.rayon.trim()) throw new RegleMetierError('Code et rayon sont obligatoires.');
    if (e.id) {
      const idx = this.db.emplacements.findIndex((x) => x.id === e.id);
      if (idx >= 0) {
        this.db.emplacements[idx] = { ...this.db.emplacements[idx], ...e, id: e.id };
        this.auditLog(userId, 'parametres', 'Modification emplacement', e.code);
        this.sauvegarder();
        return this.db.emplacements[idx];
      }
    }
    const nv: Emplacement = { ...e, id: uid('emp'), source: 'manuel' };
    this.db.emplacements.push(nv);
    this.auditLog(userId, 'parametres', 'Création emplacement', nv.code);
    this.sauvegarder();
    return nv;
  }

  /* ---------- Rapports et écarts ---------- */
  async getRapports(): Promise<RapportEcart[]> {
    return [...this.db.rapports].sort((a, b) => b.date.localeCompare(a.date));
  }

  async creerRapport(r: NouveauRapport, userId: string): Promise<RapportEcart> {
    exiger(controlerRapport(r));
    const now = maintenantIso();
    const rap: RapportEcart = {
      id: uid('rap'),
      ...r,
      observation: r.type === 'ras' && !r.observation.trim() ? 'R.A.S - Rien à signaler. Emplacement contrôlé.' : r.observation.trim(),
      auteurId: userId,
      creeLe: now,
      statut: 'en_attente',
      decisions: [],
    };
    this.db.rapports.unshift(rap);
    this.auditLog(userId, 'rapports', r.type === 'ras' ? 'Déclaration R.A.S' : 'Déclaration d\'écart', rap.id, rap.observation.slice(0, 80));
    this.sauvegarder();
    return rap;
  }

  async deciderRapport(id: string, statut: StatutRapport, commentaire: string, userId: string): Promise<RapportEcart> {
    const rap = this.db.rapports.find((x) => x.id === id);
    if (!rap) throw new RegleMetierError('Rapport introuvable.');
    if (statut === 'a_corriger' && !commentaire.trim()) throw new RegleMetierError('Précisez le motif de la demande de correction.');
    const now = maintenantIso();
    rap.statut = statut;
    rap.decisions.push({ date: now, auteurId: userId, statut, commentaire: commentaire.trim() || undefined });
    this.auditLog(userId, 'rapports', `Décision rapport → ${statut}`, rap.id, commentaire);
    this.sauvegarder();
    return { ...rap };
  }

  /* ---------- Administration ---------- */
  async getUtilisateurs(): Promise<Utilisateur[]> {
    return [...this.db.utilisateurs];
  }

  async enregistrerUtilisateur(u: Omit<Utilisateur, 'id' | 'creeLe'> & { id?: string }, userId: string): Promise<Utilisateur> {
    if (!u.login.trim() || !u.nom.trim()) throw new RegleMetierError('Identifiant et nom sont obligatoires.');
    if (u.id) {
      const idx = this.db.utilisateurs.findIndex((x) => x.id === u.id);
      if (idx >= 0) {
        this.db.utilisateurs[idx] = { ...this.db.utilisateurs[idx], ...u, id: u.id };
        this.auditLog(userId, 'utilisateurs', 'Modification utilisateur', u.login);
        this.sauvegarder();
        return this.db.utilisateurs[idx];
      }
    }
    const nv: Utilisateur = { ...u, id: uid('usr'), creeLe: maintenantIso().slice(0, 10) };
    this.db.utilisateurs.push(nv);
    this.auditLog(userId, 'utilisateurs', 'Création utilisateur', nv.login, nv.role);
    this.sauvegarder();
    return nv;
  }

  async getPermissions(): Promise<MatricePermissions> {
    return structuredClone(this.db.permissions);
  }

  async enregistrerPermissions(m: MatricePermissions, userId: string): Promise<MatricePermissions> {
    this.db.permissions = structuredClone(m);
    this.auditLog(userId, 'utilisateurs', 'Mise à jour matrice de permissions', 'permissions');
    this.sauvegarder();
    return structuredClone(m);
  }

  async getAudit(): Promise<EntreeAudit[]> {
    return [...this.db.audit];
  }

  async journaliser(e: Omit<EntreeAudit, 'id' | 'date'>): Promise<void> {
    this.auditLog(e.utilisateurId, e.module, e.action, e.cible, e.detail);
    this.sauvegarder();
  }

  async getParametres(): Promise<ParametresApp> {
    return { ...this.db.parametres };
  }

  async enregistrerParametres(p: ParametresApp, userId: string): Promise<ParametresApp> {
    this.db.parametres = { ...p };
    this.auditLog(userId, 'parametres', 'Mise à jour des paramètres', 'parametres');
    this.sauvegarder();
    return { ...p };
  }

  async reinitialiser(): Promise<void> {
    this.db = construireBaseDemo();
    this.sauvegarder();
  }
}
