/**
 * DONNÉES DE DÉMONSTRATION - Officine en Côte d'Ivoire (FCFA).
 * Les fixtures Mediciel sont chargées via les mappers, puis complétées par
 * les données gérées dans MY GESTION (comptes, opérations, dépenses, péremptions, etc.).
 * Les dates sont décalées par rapport à la date de référence des fixtures (2026-12-18)
 * afin que les données restent toujours actuelles.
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
import { ajouterJours, aujourdhui, ecartJours } from '@/lib/dates';
import { MATRICE_DEFAUT } from '@/lib/permissions';
import {
  mapEmplacement,
  mapEmploye,
  mapFournisseur,
  mapProduits,
  mapRecettesSansDoublon,
} from '@/services/mappers';
import type {
  MedicielEmplacement,
  MedicielFournisseur,
  MedicielOperateur,
  MedicielProduit,
  MedicielReponse,
  MedicielStockProduit,
  MedicielVersementRecette,
} from '@/services/mappers/medicielTypes';

import rawEmplacements from './mediciel/EMPLACEMENT.json';
import rawFournisseurs from './mediciel/FOURNISSEUR.json';
import rawOperateurs from './mediciel/OPERATEUR.json';
import rawProduits from './mediciel/PRODUIT.json';
import rawStocks from './mediciel/STOCKPRODUIT.json';
import rawRecettes from './mediciel/VERSEMENTRECETTE.json';

const REF_FIXTURE = '2026-12-18';

export interface EtatBase {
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
}

export const CATEGORIE_GROSSISTE_MEDICIEL = 'Règlement grossiste (Mediciel)';

export function genererReglementsGrossistesMediciel(j: (delta: number) => string): OperationTresorerie[] {
  const specs: [string, string, number, string, string, string][] = [
    ['rf-med-101', 'RF-MED-2026-101', -1, 'cpt-banque', 'LABOREX CI', 'Virement règlement relevé mensuel spécialités'],
    ['rf-med-102', 'RF-MED-2026-102', -4, 'cpt-banque', 'COPHARMED', 'Chèque règlement commande antibiothérapie'],
    ['rf-med-103', 'RF-MED-2026-103', -8, 'cpt-banque', 'DPCI - DISTRIBUTION PHARMACEUTIQUE CI', 'Virement règlement gamme pédiatrique'],
    ['rf-med-104', 'RF-MED-2026-104', -13, 'cpt-caisse', 'TEDIS PHARMA CI', 'Règlement espèces livraison urgente'],
    ['rf-med-105', 'RF-MED-2026-105', -18, 'cpt-banque', 'UBIPHARM CÔTE D\'IVOIRE', 'Virement règlement génériques'],
    ['rf-med-106', 'RF-MED-2026-106', -23, 'cpt-banque', 'LABOREX CI', 'Prélèvement échéance grossiste'],
    ['rf-med-107', 'RF-MED-2026-107', -29, 'cpt-banque', 'COPHARMED', 'Virement solde relevé décade 2'],
    ['rf-med-108', 'RF-MED-2026-108', -35, 'cpt-momo', 'SIMM - MATÉRIEL MÉDICAL', 'Paiement mobile consommables médicaux'],
  ];
  const montants = [2_450_000, 1_820_000, 1_150_000, 345_000, 1_680_000, 2_120_000, 960_000, 420_000];
  return specs.map(([id, ref, delta, compteId, grossiste, detail], idx) => {
    const date = j(delta);
    const montant = montants[idx];
    const heure = `${String(9 + (idx % 8)).padStart(2, '0')}:${String(12 + idx * 5).padStart(2, '0')}:00Z`;
    return {
      id: `op-${id}`,
      type: 'sortie',
      date,
      montant,
      compteId,
      categorie: CATEGORIE_GROSSISTE_MEDICIEL,
      motif: `${grossiste} - ${detail}`,
      referencePiece: ref,
      utilisateurId: 'systeme',
      statut: 'validee',
      origine: 'reglement',
      source: 'mediciel',
      sourceRef: ref,
      validation: { date: `${date}T${heure}`, auteurId: 'systeme' },
      historique: [{ date: `${date}T${heure}`, auteurId: 'systeme', action: 'Import API Mediciel (REGLEMENTFSEUR)' }],
    };
  });
}

export function construireBaseDemo(): EtatBase {
  const ref = aujourdhui();
  const decalage = ecartJours(REF_FIXTURE, ref);
  const d = (iso: string) => ajouterJours(iso, decalage);
  const j = (delta: number) => ajouterJours(ref, delta);
  const importedAt = new Date().toISOString();

  // 1. Mappers Mediciel
  const recRaw = (rawRecettes as MedicielReponse<MedicielVersementRecette>).data.map((r) => ({
    ...r,
    DATEJOURNEE: `${d(r.DATEJOURNEE.slice(0, 10))} 00:00:00.000`,
  }));
  const { recettes, doublons } = mapRecettesSansDoublon(recRaw, importedAt);

  const emplacements = (rawEmplacements as MedicielReponse<MedicielEmplacement>).data.map((e) =>
    mapEmplacement(e, importedAt),
  );
  const produits = mapProduits(
    (rawProduits as MedicielReponse<MedicielProduit>).data,
    (rawStocks as MedicielReponse<MedicielStockProduit>).data,
    importedAt,
  );
  const employes = (rawOperateurs as MedicielReponse<MedicielOperateur>).data.map((o) =>
    mapEmploye(o, importedAt),
  );
  const fournisseurs = (rawFournisseurs as MedicielReponse<MedicielFournisseur>).data.map((f) =>
    mapFournisseur(f, importedAt),
  );

  // 2. Utilisateurs (6 rôles)
  const utilisateurs: Utilisateur[] = [
    { id: 'usr-admin', login: 'admin', nom: 'Dr Aya Marie KOUASSI', role: 'admin', employeId: employes[0]?.id, email: 'aya.kouassi@pharmacie-lagune.ci', actif: true, creeLe: j(-120) },
    { id: 'usr-dir', login: 'direction', nom: 'Dr Ibrahim KONÉ', role: 'direction', employeId: employes[5]?.id, email: 'ibrahim.kone@pharmacie-lagune.ci', actif: true, creeLe: j(-120) },
    { id: 'usr-tres', login: 'tresorier', nom: 'Jean-Marc KOUADIO', role: 'tresorier', employeId: employes[2]?.id, email: 'jm.kouadio@pharmacie-lagune.ci', actif: true, creeLe: j(-110) },
    { id: 'usr-stock', login: 'stock', nom: 'Konan Serge YAO', role: 'resp_stock', employeId: employes[1]?.id, email: 'serge.yao@pharmacie-lagune.ci', actif: true, creeLe: j(-110) },
    { id: 'usr-asst', login: 'assistant', nom: 'Fatoumata TRAORÉ', role: 'assistant', employeId: employes[3]?.id, email: 'f.traore@pharmacie-lagune.ci', actif: true, creeLe: j(-90) },
    { id: 'usr-audit', login: 'auditeur', nom: 'Cabinet Audit Abidjan', role: 'auditeur', email: 'audit@cab-abidjan.ci', actif: true, creeLe: j(-60) },
  ];

  // 3. Comptes (3 comptes : caisse, banque, mobile money)
  const dateInit = j(-80);
  const comptes: Compte[] = [
    { id: 'cpt-caisse', nom: 'Caisse principale', type: 'caisse', numero: 'CAISSE-01', soldeInitial: 1_850_000, dateSoldeInitial: dateInit, modesRecette: ['especes'], actif: true },
    { id: 'cpt-banque', nom: 'Banque SGBCI', type: 'banque', numero: 'CI008 01112 0045891200 42', soldeInitial: 14_500_000, dateSoldeInitial: dateInit, modesRecette: ['carte', 'cheque'], actif: true },
    { id: 'cpt-momo', nom: 'Mobile Money (Wave / OM)', type: 'mobile_money', numero: '+225 07 10 20 40 11', soldeInitial: 920_000, dateSoldeInitial: dateInit, modesRecette: ['mobile_money'], actif: true },
  ];

  // 4. Catégories de dépenses
  const categories: CategorieDepense[] = [
    { id: 'cat-fourn', libelle: 'Fournitures & consommables', actif: true },
    { id: 'cat-transp', libelle: 'Transport & livraisons', actif: true },
    { id: 'cat-entr', libelle: 'Entretien & hygiène', actif: true },
    { id: 'cat-energ', libelle: 'Énergie (CIE / SODECI)', actif: true },
    { id: 'cat-banq', libelle: 'Frais bancaires & commissions', actif: true },
    { id: 'cat-fonct', libelle: 'Fonctionnement général', actif: true },
    { id: 'cat-divers', libelle: 'Achats divers & urgence', actif: true },
  ];

  // 5. Opérations, dépenses, factures, règlements, salaires (au moins 40 opérations)
  const operations: OperationTresorerie[] = [];
  const depenses: Depense[] = [];
  const motifsDepenses: [string, string, number, string][] = [
    ['cat-energ', 'Facture électricité CIE - mois précédent', 285_000, 'cpt-banque'],
    ['cat-energ', 'Facture eau SODECI - trimestre', 74_500, 'cpt-banque'],
    ['cat-fourn', 'Achat ramettes papier, étiquettes et sacs pharmacie', 145_000, 'cpt-caisse'],
    ['cat-transp', 'Course livraison urgente répartiteur Zone 4', 35_000, 'cpt-caisse'],
    ['cat-entr', 'Produits d\'entretien et désinfection comptoir', 62_000, 'cpt-caisse'],
    ['cat-fonct', 'Abonnement internet fibre optique officine', 55_000, 'cpt-momo'],
    ['cat-banq', 'Frais de tenue de compte SGBCI', 28_500, 'cpt-banque'],
    ['cat-divers', 'Achat thermomètre sonde pour réfrigérateur', 48_000, 'cpt-caisse'],
    ['cat-transp', 'Carburant groupe électrogène et coursier', 85_000, 'cpt-caisse'],
    ['cat-fourn', 'Rubans thermiques imprimantes caisses', 52_000, 'cpt-caisse'],
    ['cat-entr', 'Maintenance préventive climatisation officine', 160_000, 'cpt-banque'],
    ['cat-fonct', 'Forfait téléphonique professionnel équipe', 45_000, 'cpt-momo'],
    ['cat-divers', 'Petite caisse - timbres fiscaux et courriers', 25_000, 'cpt-caisse'],
    ['cat-fourn', 'Sachets plastiques biodégradables (lot 5000)', 110_000, 'cpt-caisse'],
    ['cat-banq', 'Commissions encaissement TPE / Mobile Money', 42_000, 'cpt-momo'],
    ['cat-entr', 'Désinsectisation trimestrielle réserve', 95_000, 'cpt-banque'],
    ['cat-transp', 'Transport dépannage produits chaîne du froid', 30_000, 'cpt-caisse'],
    ['cat-fonct', 'Frais de gardiennage mensuel officine', 220_000, 'cpt-banque'],
  ];

  motifsDepenses.forEach(([catId, motif, montant, compteId], idx) => {
    const date = j(-(idx * 3 + 1));
    const opId = `op-dep-${idx + 1}`;
    const enAttente = idx === 0 || idx === 3; // 2 dépenses récentes en attente de validation
    operations.push({
      id: opId,
      type: 'sortie',
      date,
      montant,
      compteId,
      categorie: categories.find((c) => c.id === catId)?.libelle ?? 'Dépense',
      motif,
      referencePiece: `DEP-2026-${String(idx + 1).padStart(3, '0')}`,
      justificatif: idx % 2 === 0 ? `justif_dep_${idx + 1}.pdf` : undefined,
      utilisateurId: 'usr-tres',
      statut: enAttente ? 'en_attente' : 'validee',
      origine: 'depense',
      origineId: `dep-${idx + 1}`,
      source: 'manuel',
      validation: enAttente ? undefined : { date: `${date}T18:00:00Z`, auteurId: 'usr-dir' },
      historique: [{ date: `${date}T10:15:00Z`, auteurId: 'usr-tres', action: 'Création de la dépense' }],
    });
    depenses.push({
      id: `dep-${idx + 1}`,
      date,
      montant,
      categorieId: catId,
      motif,
      compteId,
      justificatif: idx % 2 === 0 ? `justif_dep_${idx + 1}.pdf` : undefined,
      utilisateurId: 'usr-tres',
      operationId: opId,
    });
  });

  // Transferts entre comptes (règles : jamais comptés en dépense)
  const transferts: [number, string, string, number, string][] = [
    [-2, 'cpt-caisse', 'cpt-banque', 2_500_000, 'Versement espèces caisse vers SGBCI'],
    [-6, 'cpt-momo', 'cpt-banque', 1_200_000, 'Rapatriement Wave / OM vers banque'],
    [-11, 'cpt-caisse', 'cpt-banque', 3_000_000, 'Dépôt recettes espèces en banque'],
    [-17, 'cpt-momo', 'cpt-banque', 1_500_000, 'Virement solde Mobile Money'],
    [-24, 'cpt-caisse', 'cpt-banque', 2_800_000, 'Versement hebdomadaire espèces'],
    [-31, 'cpt-banque', 'cpt-caisse', 500_000, 'Ravitaillement fond de caisse'],
    [-38, 'cpt-caisse', 'cpt-banque', 3_200_000, 'Dépôt recettes espèces en banque'],
    [-46, 'cpt-momo', 'cpt-banque', 1_800_000, 'Rapatriement Mobile Money'],
  ];
  transferts.forEach(([delta, src, dst, montant, motif], idx) => {
    const date = j(delta);
    operations.push({
      id: `op-tr-${idx + 1}`,
      type: 'transfert',
      date,
      montant,
      compteId: src,
      compteDestinationId: dst,
      categorie: 'Transfert interne',
      motif,
      referencePiece: `TRF-${String(idx + 1).padStart(3, '0')}`,
      utilisateurId: 'usr-tres',
      statut: 'validee',
      origine: 'manuel',
      source: 'manuel',
      validation: { date: `${date}T17:30:00Z`, auteurId: 'usr-tres' },
      historique: [{ date: `${date}T16:00:00Z`, auteurId: 'usr-tres', action: 'Transfert enregistré' }],
    });
  });

  // Règlements fournisseurs grossistes récupérés via l'API Mediciel (table REGLEMENTFSEUR)
  // Ces opérations impactent directement le solde global en sortie d'argent et ne sont pas supprimables.
  operations.push(...genererReglementsGrossistesMediciel(j));

  // Factures fournisseurs et règlements (avec paiements partiels)
  const factures: FactureFournisseur[] = [
    { id: 'fac-1', fournisseurId: fournisseurs[0].id, reference: 'LBX-2026-8841', date: j(-28), echeance: j(2), montantDu: 6_450_000, libelle: 'Commande réapprovisionnement spécialités', justificatif: 'fac_laborex_8841.pdf', utilisateurId: 'usr-tres', creeLe: j(-28) },
    { id: 'fac-2', fournisseurId: fournisseurs[1].id, reference: 'COPH-2026-4120', date: j(-20), echeance: j(10), montantDu: 4_200_000, libelle: 'Antibiotiques & antipaludéens', justificatif: 'fac_copharmed_4120.pdf', utilisateurId: 'usr-tres', creeLe: j(-20) },
    { id: 'fac-3', fournisseurId: fournisseurs[2].id, reference: 'DPCI-2026-1904', date: j(-14), echeance: j(16), montantDu: 2_850_000, libelle: 'Gamme pédiatrique et laits infantiles', utilisateurId: 'usr-tres', creeLe: j(-14) },
    { id: 'fac-4', fournisseurId: fournisseurs[3].id, reference: 'TED-2026-5502', date: j(-9), echeance: j(21), montantDu: 1_950_000, libelle: 'Parapharmacie & dermocosmétique', utilisateurId: 'usr-tres', creeLe: j(-9) },
    { id: 'fac-5', fournisseurId: fournisseurs[4].id, reference: 'UBI-2026-3318', date: j(-45), echeance: j(-15), montantDu: 3_600_000, libelle: 'Approvisionnement mensuel génériques', utilisateurId: 'usr-tres', creeLe: j(-45) },
    { id: 'fac-6', fournisseurId: fournisseurs[5].id, reference: 'SIMM-2026-0712', date: j(-5), echeance: j(25), montantDu: 980_000, libelle: 'Tensiomètres, glucomètres et consommables', utilisateurId: 'usr-tres', creeLe: j(-5) },
  ];

  const reglementsRaw: [string, number, number, string, string][] = [
    ['fac-1', -21, 4_000_000, 'cpt-banque', 'Acompte virement SGBCI'],
    ['fac-1', -7, 1_500_000, 'cpt-banque', '2e règlement partiel'],
    ['fac-2', -12, 2_500_000, 'cpt-banque', 'Règlement partiel par virement'],
    ['fac-3', -5, 1_200_000, 'cpt-banque', 'Acompte 1er versement'],
    ['fac-5', -40, 2_000_000, 'cpt-banque', '1er versement'],
    ['fac-5', -18, 1_600_000, 'cpt-banque', 'Solde facture UBI-2026-3318'],
  ];

  const reglements: ReglementFournisseur[] = [];
  reglementsRaw.forEach(([facId, delta, montant, compteId, obs], idx) => {
    const f = factures.find((x) => x.id === facId)!;
    const date = j(delta);
    const opId = `op-reg-${idx + 1}`;
    operations.push({
      id: opId,
      type: 'sortie',
      date,
      montant,
      compteId,
      categorie: 'Règlement fournisseur',
      motif: `Règlement ${f.reference} - ${obs}`,
      referencePiece: `REG-${f.reference}`,
      justificatif: `preuve_reg_${idx + 1}.pdf`,
      utilisateurId: 'usr-tres',
      statut: 'validee',
      origine: 'reglement',
      origineId: `reg-${idx + 1}`,
      source: 'manuel',
      validation: { date: `${date}T16:00:00Z`, auteurId: 'usr-dir' },
      historique: [{ date: `${date}T11:00:00Z`, auteurId: 'usr-tres', action: 'Règlement enregistré' }],
    });
    reglements.push({
      id: `reg-${idx + 1}`,
      factureId: facId,
      fournisseurId: f.fournisseurId,
      date,
      montant,
      compteId,
      justificatif: `preuve_reg_${idx + 1}.pdf`,
      observation: obs,
      utilisateurId: 'usr-tres',
      operationId: opId,
    });
  });

  // Salaires globaux (2 mois)
  const salaires: DeclarationSalaires[] = [];
  const mois1 = j(-32).slice(0, 7);
  const mois2 = j(-2).slice(0, 7);
  [
    { id: 'sal-1', periode: mois1, montantTotal: 4_850_000, datePaiement: j(-22), compteId: 'cpt-banque', observation: 'Masse salariale globale (12 employés)' },
    { id: 'sal-2', periode: mois2, montantTotal: 4_920_000, datePaiement: j(-1), compteId: 'cpt-banque', observation: 'Masse salariale globale + primes de garde' },
  ].forEach((s, idx) => {
    const opId = `op-sal-${idx + 1}`;
    operations.push({
      id: opId,
      type: 'sortie',
      date: s.datePaiement,
      montant: s.montantTotal,
      compteId: s.compteId,
      categorie: 'Salaires',
      motif: `Déclaration globale des salaires (${s.periode})`,
      referencePiece: `SAL-${s.periode}`,
      utilisateurId: 'usr-tres',
      statut: 'validee',
      origine: 'salaire',
      origineId: s.id,
      source: 'manuel',
      validation: { date: `${s.datePaiement}T17:00:00Z`, auteurId: 'usr-dir' },
      historique: [{ date: `${s.datePaiement}T15:00:00Z`, auteurId: 'usr-tres', action: 'Déclaration salaires' }],
    });
    salaires.push({ ...s, utilisateurId: 'usr-tres', operationId: opId });
  });

  // Versements d'espèces
  const versements: VersementEspeces[] = [
    { id: 'vers-1', date: j(-3), montant: 2_200_000, compteSourceId: 'cpt-caisse', compteDestinationId: 'cpt-banque', bordereau: 'BORD-SGBCI-904', deposant: 'Konan Serge YAO', utilisateurId: 'usr-tres', operationId: 'op-vers-1' },
    { id: 'vers-2', date: j(-15), montant: 1_900_000, compteSourceId: 'cpt-caisse', compteDestinationId: 'cpt-banque', bordereau: 'BORD-SGBCI-882', deposant: 'Jean-Marc KOUADIO', utilisateurId: 'usr-tres', operationId: 'op-vers-2' },
  ];
  versements.forEach((v) => {
    operations.push({
      id: v.operationId,
      type: 'transfert',
      date: v.date,
      montant: v.montant,
      compteId: v.compteSourceId,
      compteDestinationId: v.compteDestinationId,
      categorie: 'Versement d\'espèces',
      motif: `Versement espèces bordereau ${v.bordereau} (${v.deposant})`,
      referencePiece: v.bordereau,
      utilisateurId: v.utilisateurId,
      statut: 'validee',
      origine: 'versement',
      origineId: v.id,
      source: 'manuel',
      validation: { date: `${v.date}T16:30:00Z`, auteurId: 'usr-tres' },
      historique: [{ date: `${v.date}T16:30:00Z`, auteurId: 'usr-tres', action: 'Versement enregistré' }],
    });
  });

  // Chèques reçus / émis + 1 remise + 2 entrées diverses pour dépasser largement 40 opérations
  const cheques: Cheque[] = [
    { id: 'chq-1', sens: 'recu', numero: '0045891', banque: 'NSIA Banque', tiers: 'Mutuelle MUGEF-CI', montant: 1_350_000, dateEmission: j(-12), echeance: j(-5), statut: 'encaisse', compteId: 'cpt-banque', remiseId: 'rem-1', utilisateurId: 'usr-tres', historique: [{ date: j(-12), auteurId: 'usr-tres', action: 'Chèque reçu' }, { date: j(-8), auteurId: 'usr-tres', action: 'Remis en banque (REM-2026-11)' }, { date: j(-4), auteurId: 'usr-tres', action: 'Encaissé' }] },
    { id: 'chq-2', sens: 'recu', numero: '7812034', banque: 'Ecobank CI', tiers: 'Clinique Les Oliviers', montant: 485_000, dateEmission: j(-4), echeance: j(2), statut: 'remis', compteId: 'cpt-banque', remiseId: 'rem-1', utilisateurId: 'usr-tres', historique: [{ date: j(-4), auteurId: 'usr-tres', action: 'Chèque reçu' }, { date: j(-2), auteurId: 'usr-tres', action: 'Remis en banque' }] },
    { id: 'chq-3', sens: 'recu', numero: '3320198', banque: 'BOA Côte d\'Ivoire', tiers: 'Assurance SUNU Santé', montant: 720_000, dateEmission: j(-2), echeance: j(12), statut: 'recu', utilisateurId: 'usr-tres', historique: [{ date: j(-2), auteurId: 'usr-tres', action: 'Chèque reçu' }] },
    { id: 'chq-4', sens: 'recu', numero: '9910442', banque: 'Bridge Bank', tiers: 'Client Entreprise SARL', montant: 195_000, dateEmission: j(-18), echeance: j(-10), statut: 'rejete', utilisateurId: 'usr-tres', historique: [{ date: j(-18), auteurId: 'usr-tres', action: 'Chèque reçu' }, { date: j(-9), auteurId: 'usr-tres', action: 'Rejeté (provision insuffisante)' }] },
    { id: 'chq-5', sens: 'emis', numero: 'CHQ-1042', banque: 'SGBCI', tiers: 'LABOREX CI', montant: 1_500_000, dateEmission: j(-7), echeance: j(0), statut: 'en_attente', compteId: 'cpt-banque', utilisateurId: 'usr-tres', historique: [{ date: j(-7), auteurId: 'usr-tres', action: 'Chèque émis' }] },
  ];
  const remises: RemiseCheques[] = [
    { id: 'rem-1', date: j(-8), compteId: 'cpt-banque', bordereau: 'REM-2026-11', chequeIds: ['chq-1', 'chq-2'], utilisateurId: 'usr-tres' },
  ];

  // Quelques opérations manuelles complémentaires (dont une annulée tracée)
  operations.push(
    {
      id: 'op-ent-1', type: 'entree', date: j(-4), montant: 1_350_000, compteId: 'cpt-banque',
      categorie: 'Encaissement chèque', motif: 'Encaissement chèque MUGEF-CI n°0045891', referencePiece: '0045891',
      utilisateurId: 'usr-tres', statut: 'validee', origine: 'cheque', origineId: 'chq-1', source: 'manuel',
      validation: { date: `${j(-4)}T15:00:00Z`, auteurId: 'usr-tres' },
      historique: [{ date: `${j(-4)}T15:00:00Z`, auteurId: 'usr-tres', action: 'Encaissement enregistré' }],
    },
    {
      id: 'op-ent-2', type: 'entree', date: j(-19), montant: 350_000, compteId: 'cpt-banque',
      categorie: 'Ristourne fournisseur', motif: 'Ristourne commerciale trimestrielle LABOREX CI', referencePiece: 'AV-LBX-09',
      utilisateurId: 'usr-tres', statut: 'validee', origine: 'manuel', source: 'manuel',
      validation: { date: `${j(-19)}T11:00:00Z`, auteurId: 'usr-dir' },
      historique: [{ date: `${j(-19)}T10:00:00Z`, auteurId: 'usr-tres', action: 'Entrée créée' }],
    },
    {
      id: 'op-ann-1', type: 'sortie', date: j(-16), montant: 95_000, compteId: 'cpt-caisse',
      categorie: 'Fournitures & consommables', motif: 'Saisie en double - achat étiquettes',
      utilisateurId: 'usr-tres', statut: 'annulee', origine: 'manuel', source: 'manuel',
      annulation: { date: `${j(-16)}T14:20:00Z`, auteurId: 'usr-dir', motif: 'Doublon détecté lors du contrôle journalier' },
      historique: [{ date: `${j(-16)}T09:00:00Z`, auteurId: 'usr-tres', action: 'Création' }, { date: `${j(-16)}T14:20:00Z`, auteurId: 'usr-dir', action: 'Annulation tracée' }],
    },
  );

  // 6. Péremptions : 25 lots aux statuts variés (plusieurs lots pour un même produit)
  const assistants = [employes[3]?.id, employes[4]?.id, employes[8]?.id, employes[10]?.id].filter(Boolean) as string[];
  const specsPeremp: [number, string, number, number, string, number?][] = [
    // [indexProduit, lot, deltaJours, qteInit, observation, qteTraitee]
    [0, 'LOT-2601A', -5, 14, 'Boîtes abîmées en réserve'],
    [15, 'LOT-2509B', -2, 8, 'Lot expiré isolé en quarantaine'],
    [30, 'LOT-2611C', 4, 18, 'À mettre en avant comptoir'],
    [31, 'LOT-2611D', 9, 12, 'Deuxième lot du même produit', 4],
    [1, 'LOT-2602E', 14, 24, 'Priorité vente conseil'],
    [16, 'LOT-2603F', 21, 10, ''],
    [45, 'LOT-2604G', 25, 30, 'Stock élevé, surveiller écoulement', 10],
    [60, 'LOT-2605H', 28, 6, 'Insuline chaîne du froid'],
    [72, 'LOT-2606J', 38, 15, 'Sirop pédiatrique'],
    [84, 'LOT-2607K', 45, 20, 'Vitamines saisonnières'],
    [96, 'LOT-2608L', 52, 9, 'Crème dermatologique'],
    [108, 'LOT-2609M', 60, 16, 'Lait infantile 1er âge'],
    [2, 'LOT-2610N', 68, 22, ''],
    [17, 'LOT-2611P', 74, 11, ''],
    [32, 'LOT-2612Q', 82, 14, ''],
    [46, 'LOT-2613R', 88, 25, ''],
    [61, 'LOT-2614S', 110, 12, 'Hors seuil actuel'],
    [73, 'LOT-2615T', 135, 18, ''],
    // Quelques lots déjà soldés (vendus ou évacués) pour l'historique
    [3, 'LOT-2510U', 12, 10, 'Écoulé en vente comptoir', 10],
    [18, 'LOT-2511V', -8, 6, 'Retiré et détruit', 6],
    [47, 'LOT-2512W', 18, 15, 'Vendu intégralement', 15],
    [85, 'LOT-2513X', 22, 8, 'Retour fournisseur accepté', 8],
    [97, 'LOT-2601Y', 5, 7, 'Reliquat après vente partielle', 3],
    [109, 'LOT-2602Z', 19, 12, 'Reliquat à surveiller', 5],
    [120, 'LOT-2603A', 33, 20, ''],
  ];

  const peremptions: Peremption[] = specsPeremp.map(([pIdx, lot, delta, qte, obs, traite], idx) => {
    const prod = produits[pIdx % produits.length];
    const pointages: Peremption['pointages'] = [];
    if (traite && traite > 0) {
      const estEvac = delta < 0 || idx === 21;
      pointages.push({
        id: `pt-${idx + 1}`,
        date: j(-2),
        type: estEvac ? 'evacue' : 'vendu',
        quantite: traite,
        motif: estEvac ? (idx === 21 ? 'Retour fournisseur' : 'Destruction') : undefined,
        observation: estEvac ? 'Sortie de rayon contrôlée' : 'Vendu au comptoir',
        auteurId: 'usr-asst',
        creeLe: `${j(-2)}T16:15:00Z`,
      });
    }
    return {
      id: `per-${idx + 1}`,
      produitId: prod.id,
      lot,
      datePeremption: j(delta),
      quantiteInitiale: qte,
      emplacementId: prod.emplacementId ?? emplacements[0].id,
      observation: obs || undefined,
      assistantId: assistants[idx % assistants.length],
      creePar: 'usr-stock',
      creeLe: `${j(-15)}T09:00:00Z`,
      pointages,
    };
  });

  // 7. Tâches d'inventaire : 15 tâches (passées, aujourd'hui, à venir ; certaines clôturées, 2 en retard)
  const tacheSpecs: [string, number, string, string, number[], number[], 'fait' | 'en_cours' | 'a_faire', boolean][] = [
    ['Contrôle Rayon A - Antalgiques', -4, '08:00', '10:00', [0, 1], [3], 'fait', true],
    ['Contrôle Rayon B - Anti-infectieux', -3, '08:30', '10:30', [3, 4], [4], 'fait', true],
    ['Inventaire Chaîne du froid', -3, '14:00', '15:30', [12, 13], [5], 'fait', true],
    ['Contrôle Rayon C - Pédiatrie', -2, '08:00', '10:00', [5, 6], [8], 'fait', true],
    ['Contrôle Dermocosmétique (retard)', -2, '15:00', '17:00', [7, 8], [10], 'en_cours', false],
    ['Contrôle Réserve R1 étagère 1-2', -1, '09:00', '12:00', [14, 15], [6], 'fait', true],
    ['Contrôle Hygiène et bébé (retard)', -1, '14:00', '16:30', [9, 10], [3], 'a_faire', false],
    ['Inventaire Parapharmacie & matériel', 0, '08:00', '10:00', [11], [10], 'fait', true],
    ['Contrôle Antalgiques étagère 3', 0, '08:30', '10:30', [2], [4], 'en_cours', false],
    ['Contrôle Réserve R2 grands volumes', 0, '14:30', '17:00', [17, 18], [6], 'a_faire', false],
    ['Vérification zone Quarantaine', 0, '16:00', '17:30', [19], [1], 'a_faire', false],
    ['Contrôle Rayon A - suivi hebdo', 1, '08:00', '10:00', [0], [3], 'a_faire', false],
    ['Contrôle Rayon B - suivi hebdo', 1, '10:30', '12:30', [3], [4], 'a_faire', false],
    ['Contrôle Dermocosmétique étagère 2', 2, '08:30', '10:30', [8], [10], 'a_faire', false],
    ['Inventaire complet Réserve R1', 3, '08:00', '12:00', [14, 15, 16], [6, 1], 'a_faire', false],
  ];

  const taches: TacheInventaire[] = tacheSpecs.map(([libelle, delta, hd, hf, eIdxs, opIdxs, st, clot], idx) => {
    const date = j(delta);
    return {
      id: `inv-${idx + 1}`,
      libelle,
      date,
      heureDebut: hd,
      heureFin: hf,
      emplacementIds: eIdxs.map((i) => emplacements[i].id),
      employeIds: opIdxs.map((i) => employes[i].id),
      statutSaisi: st === 'en_cours' ? 'en_cours' : 'a_faire',
      recurrence: idx > 10 ? 'hebdomadaire' : 'quotidien',
      executionTerminee: clot ? { date: `${date}T${hf}:00Z`, auteurId: 'usr-asst' } : undefined,
      cloture: clot ? { date: `${date}T18:00:00Z`, auteurId: 'usr-stock' } : undefined,
      creePar: 'usr-stock',
      creeLe: `${j(-5)}T08:00:00Z`,
      historique: [{ date: `${j(-5)}T08:00:00Z`, auteurId: 'usr-stock', action: 'Tâche planifiée' }],
    };
  });

  // 8. Rapports et écarts (note : inv-6 est volontairement clôturée SANS rapport sur emp[15] pour illustrer l'alerte)
  const rapports: RapportEcart[] = [
    {
      id: 'rap-1', type: 'ecart', tacheId: 'inv-1', emplacementId: emplacements[0].id, produitId: produits[0].id,
      quantiteTheorique: 42, quantiteConstatee: 40, motif: 'difference',
      observation: '2 boîtes manquantes en rayon après inventaire comptoir ; à rapprocher des ventes sans ordonnance.',
      date: j(-4), auteurId: 'usr-asst', creeLe: `${j(-4)}T10:15:00Z`, statut: 'valide',
      decisions: [{ date: `${j(-4)}T18:10:00Z`, auteurId: 'usr-stock', statut: 'valide', commentaire: 'Régularisation validée dans Mediciel.' }],
    },
    {
      id: 'rap-2', type: 'ras', tacheId: 'inv-1', emplacementId: emplacements[1].id,
      observation: 'R.A.S - Emplacement vérifié intégralement, aucune anomalie.',
      date: j(-4), auteurId: 'usr-asst', creeLe: `${j(-4)}T10:25:00Z`, statut: 'valide',
      decisions: [{ date: `${j(-4)}T18:10:00Z`, auteurId: 'usr-stock', statut: 'valide' }],
    },
    {
      id: 'rap-3', type: 'ecart', tacheId: 'inv-2', emplacementId: emplacements[3].id, produitId: produits[16].id,
      quantiteTheorique: 28, quantiteConstatee: 27, motif: 'casse',
      observation: '1 flacon cassé lors de la manutention matinale ; produit isolé en quarantaine.',
      pieceJointe: 'photo_flacon_casse.jpg',
      date: j(-3), auteurId: 'usr-asst', creeLe: `${j(-3)}T10:40:00Z`, statut: 'en_attente',
      decisions: [],
    },
    {
      id: 'rap-4', type: 'ras', tacheId: 'inv-3', emplacementId: emplacements[12].id,
      observation: 'R.A.S - Température conforme (+4 °C) et quantités exactes.',
      date: j(-3), auteurId: 'usr-stock', creeLe: `${j(-3)}T15:40:00Z`, statut: 'valide',
      decisions: [{ date: `${j(-3)}T18:00:00Z`, auteurId: 'usr-stock', statut: 'valide' }],
    },
    {
      id: 'rap-5', type: 'ras', tacheId: 'inv-3', emplacementId: emplacements[13].id,
      observation: 'R.A.S - Étagère 2 conforme.',
      date: j(-3), auteurId: 'usr-stock', creeLe: `${j(-3)}T15:45:00Z`, statut: 'valide',
      decisions: [{ date: `${j(-3)}T18:00:00Z`, auteurId: 'usr-stock', statut: 'valide' }],
    },
    {
      id: 'rap-6', type: 'ecart', tacheId: 'inv-4', emplacementId: emplacements[5].id, produitId: produits[132 % produits.length].id,
      quantiteTheorique: 15, quantiteConstatee: 17, motif: 'rangement',
      observation: '2 boîtes d\'un autre lot rangées par erreur sur l\'étagère 1 au lieu de l\'étagère 2.',
      date: j(-2), auteurId: 'usr-asst', creeLe: `${j(-2)}T10:05:00Z`, statut: 'a_corriger',
      decisions: [{ date: `${j(-2)}T17:50:00Z`, auteurId: 'usr-stock', statut: 'a_corriger', commentaire: 'Préciser le numéro de lot retrouvé.' }],
    },
  ];

  // 9. Imports de synchronisation (dont 2 en erreur + 1 à vérifier)
  const imports: ImportSync[] = [
    {
      id: 'imp-1', table: 'VERSEMENTRECETTE', libelle: 'Recettes journalières (lot 77 jours)',
      periodeDebut: j(-78), periodeFin: j(-5), dateExecution: `${j(-5)}T22:15:00Z`,
      statut: 'reussi', volume: recettes.length - 4, doublonsIgnores: doublons,
      message: `${doublons} doublon(s) ignoré(s) sur clé date + IDVERSEMENTRECETTE.`, tentatives: 1, declenchePar: 'automatique',
      historique: [{ date: `${j(-5)}T22:15:00Z`, auteurId: 'systeme', action: 'Import automatique réussi' }],
    },
    {
      id: 'imp-2', table: 'VERSEMENTRECETTE', libelle: `Recette du ${j(-4).split('-').reverse().join('/')}`,
      periodeDebut: j(-4), periodeFin: j(-4), dateExecution: `${j(-4)}T22:15:00Z`,
      statut: 'erreur', volume: 0, doublonsIgnores: 0,
      message: 'Délai d\'attente dépassé lors de l\'appel à l\'API Mediciel (timeout 30s). Journée manquante.', tentatives: 2, declenchePar: 'automatique',
      historique: [
        { date: `${j(-4)}T22:15:00Z`, auteurId: 'systeme', action: 'Tentative 1 - échec timeout' },
        { date: `${j(-4)}T22:20:00Z`, auteurId: 'systeme', action: 'Tentative 2 - échec timeout' },
      ],
    },
    {
      id: 'imp-3', table: 'VERSEMENTRECETTE', libelle: 'Recettes des 3 derniers jours',
      periodeDebut: j(-3), periodeFin: j(0), dateExecution: `${j(0)}T08:00:00Z`,
      statut: 'reussi', volume: 4, doublonsIgnores: 0,
      tentatives: 1, declenchePar: 'automatique',
      historique: [{ date: `${j(0)}T08:00:00Z`, auteurId: 'systeme', action: 'Import automatique réussi' }],
    },
    {
      id: 'imp-4', table: 'PRODUIT', libelle: 'Catalogue produits & stocks',
      periodeDebut: j(-1), periodeFin: j(0), dateExecution: `${j(0)}T06:30:00Z`,
      statut: 'reussi', volume: produits.length, doublonsIgnores: 0,
      tentatives: 1, declenchePar: 'automatique',
      historique: [{ date: `${j(0)}T06:30:00Z`, auteurId: 'systeme', action: 'Synchronisation catalogue réussie' }],
    },
    {
      id: 'imp-5', table: 'STOCKPRODUIT', libelle: 'Niveaux de stock par emplacement',
      periodeDebut: j(0), periodeFin: j(0), dateExecution: `${j(0)}T07:45:00Z`,
      statut: 'erreur', volume: 0, doublonsIgnores: 0,
      message: 'HTTP 500 - Erreur serveur Mediciel sur le filtre DATEMAJ. Relance requise.', tentatives: 1, declenchePar: 'automatique',
      historique: [{ date: `${j(0)}T07:45:00Z`, auteurId: 'systeme', action: 'Échec HTTP 500' }],
    },
    {
      id: 'imp-6', table: 'OPERATEUR', libelle: 'Liste des employés (opérateurs)',
      periodeDebut: j(-7), periodeFin: j(0), dateExecution: `${j(0)}T06:35:00Z`,
      statut: 'a_verifier', volume: employes.length, doublonsIgnores: 0,
      message: '1 employé passé inactif (EMP-010) - vérifier les affectations d\'inventaires.', tentatives: 1, declenchePar: 'automatique',
      historique: [{ date: `${j(0)}T06:35:00Z`, auteurId: 'systeme', action: 'Import terminé avec avertissement' }],
    },
  ];

  const audit: EntreeAudit[] = [
    { id: 'aud-1', date: `${j(-4)}T18:10:00Z`, utilisateurId: 'usr-stock', module: 'rapports', action: 'Validation de rapport', cible: 'rap-1', detail: 'Écart rayon A validé' },
    { id: 'aud-2', date: `${j(-3)}T15:00:00Z`, utilisateurId: 'usr-tres', module: 'tresorerie', action: 'Transfert inter-comptes', cible: 'op-vers-1', detail: '2 200 000 FCFA vers SGBCI' },
    { id: 'aud-3', date: `${j(-1)}T17:00:00Z`, utilisateurId: 'usr-dir', module: 'depenses', action: 'Validation salaires', cible: 'sal-2', detail: '4 920 000 FCFA validés' },
  ];

  const parametres: ParametresApp = {
    nomStructure: 'PHARMACIE DE LA LAGUNE',
    adresseStructure: 'Cocody Riviera Palmeraie, Abidjan - Côte d\'Ivoire',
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

  return {
    recettes,
    produits,
    employes,
    emplacements,
    fournisseurs,
    imports,
    comptes,
    operations,
    categories,
    depenses,
    factures,
    reglements,
    salaires,
    cheques,
    remises,
    versements,
    peremptions,
    taches,
    rapports,
    utilisateurs,
    permissions: structuredClone(MATRICE_DEFAUT),
    audit,
    parametres,
  };
}
