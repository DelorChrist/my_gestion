/**
 * Génère les fixtures simulant les réponses de l'API Mediciel.
 * Usage : node scripts/generate-fixtures.mjs
 * Les dates sont calculées par rapport à la DATE DE RÉFÉRENCE ci-dessous ;
 * MockDataSource les décale automatiquement pour qu'elles restent "récentes".
 * Générateur pseudo-aléatoire déterministe (mêmes fichiers à chaque exécution).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REF = '2026-12-18';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'mocks', 'mediciel');
mkdirSync(OUT, { recursive: true });

let seed = 20261218;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const round = (n, s = 25) => Math.round(n / s) * s;

const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const ts = (iso, h = '21:05:00') => `${iso} ${h}.000`;

const wrap = (table, data) => ({
  _commentaire: 'Fixture simulée — format de réponse et noms de colonnes À CONFIRMER avec la vraie API Mediciel',
  success: true,
  table,
  count: data.length,
  data,
});
const write = (name, table, data) => writeFileSync(join(OUT, name), JSON.stringify(wrap(table, data), null, 2), 'utf8');

/* ---------------- VERSEMENTRECETTE : 78 journées ---------------- */
const recettes = [];
const start = addDays(REF, -78); // 01/10/2026
let num = 41870;
for (let i = 0; i < 78; i++) {
  const day = addDays(start, i);
  if (day === addDays(REF, -4)) continue; // journée manquante (import en erreur)
  const dow = new Date(day + 'T00:00:00Z').getUTCDay();
  const factor = dow === 0 ? 0.55 : dow === 6 ? 1.15 : dow === 1 ? 1.08 : 1;
  const trend = 1 + i * 0.0025;
  const total = round(1_550_000 * factor * trend * (0.85 + rnd() * 0.3));
  const credit = round(total * (0.18 + rnd() * 0.08));
  const mobile = round(total * (0.17 + rnd() * 0.06));
  const carte = round(total * (0.04 + rnd() * 0.04));
  const cheque = rnd() < 0.25 ? round(total * 0.03) : 0;
  const especes = total - credit - mobile - carte - cheque;
  recettes.push({
    IDVERSEMENTRECETTE: String(++num),
    NUMEROVERSEMENT: `VR-${day.replace(/-/g, '')}-01`,
    DATEJOURNEE: ts(day, '00:00:00'),
    DATEVERSEMENT: ts(day, `21:${String(Math.floor(rnd() * 50) + 5).padStart(2, '0')}:00`),
    IDCAISSE: 'CAISSE01',
    IDOPERATEUR: String(1000 + Math.floor(rnd() * 4) + 4),
    MONTANTTOTAL: total,
    MONTANTESPECE: especes,
    MONTANTMOBILEMONEY: mobile,
    MONTANTCARTE: carte,
    MONTANTCHEQUE: cheque,
    MONTANTCREDIT: credit,
  });
}
// Doublon volontaire (même IDVERSEMENTRECETTE + même journée) : doit être ignoré à l'import.
recettes.push({ ...recettes[recettes.length - 3] });
write('VERSEMENTRECETTE.json', 'VERSEMENTRECETTE', recettes);

/* ---------------- EMPLACEMENT : 20 ---------------- */
const empl = [
  ['OFF', 'Comptoir', 'A - Antalgiques', '1'], ['OFF', 'Comptoir', 'A - Antalgiques', '2'], ['OFF', 'Comptoir', 'A - Antalgiques', '3'],
  ['OFF', 'Comptoir', 'B - Anti-infectieux', '1'], ['OFF', 'Comptoir', 'B - Anti-infectieux', '2'],
  ['OFF', 'Comptoir', 'C - Sirops et pédiatrie', '1'], ['OFF', 'Comptoir', 'C - Sirops et pédiatrie', '2'],
  ['OFF', 'Libre-service', 'D - Dermocosmétique', '1'], ['OFF', 'Libre-service', 'D - Dermocosmétique', '2'],
  ['OFF', 'Libre-service', 'E - Hygiène et bébé', '1'], ['OFF', 'Libre-service', 'E - Hygiène et bébé', '2'],
  ['OFF', 'Libre-service', 'F - Parapharmacie', '1'],
  ['OFF', 'Froid', 'Réfrigérateur', '1'], ['OFF', 'Froid', 'Réfrigérateur', '2'],
  ['RES', 'Stock', 'R1 - Réserve générale', '1'], ['RES', 'Stock', 'R1 - Réserve générale', '2'], ['RES', 'Stock', 'R1 - Réserve générale', '3'],
  ['RES', 'Stock', 'R2 - Réserve grands volumes', '1'], ['RES', 'Stock', 'R2 - Réserve grands volumes', '2'],
  ['RES', 'Quarantaine', 'Q - Retours et périmés', '1'],
];
const sites = { OFF: 'Officine principale', RES: 'Magasin de réserve' };
const emplacements = empl.map(([s, z, r, e], i) => ({
  IDEMPLACEMENT: String(200 + i + 1),
  CODEEMPLACEMENT: `${s}-${r.split(' ')[0]}${e}`,
  LIBELLE: `${r} — étagère ${e}`,
  SITE: sites[s],
  ZONE: z,
  RAYON: r,
  ETAGERE: e,
  ACTIF: 1,
}));
write('EMPLACEMENT.json', 'EMPLACEMENT', emplacements);

/* ---------------- PRODUIT : 150 ---------------- */
const catalogue = [
  ['Antalgiques', 'SANOFI', ['DOLIPRANE 1000MG CP B/8', 'DOLIPRANE 500MG CP B/16', 'DOLIPRANE 2,4% SUSP BUV 100ML', 'EFFERALGAN 500MG CP EFF B/16', 'EFFERALGAN 1G CP EFF B/8', 'PARACETAMOL DENK 1000MG CP B/10', 'DAFALGAN 500MG GEL B/16', 'IBUPROFENE 400MG CP B/20', 'ADVIL 200MG CP B/20', 'SPASFON LYOC 80MG B/10', 'SPASFON CP B/30', 'ASPIRINE UPSA 1000MG B/20', 'DICLOFENAC 50MG CP B/30', 'TRAMADOL 50MG GEL B/20', 'NUROFEN ENFANT SUSP 150ML']],
  ['Anti-infectieux', 'GSK', ['AMOXICILLINE 500MG GEL B/12', 'AMOXICILLINE 1G CP B/14', 'AUGMENTIN 1G/125MG SACH B/8', 'AUGMENTIN 500MG CP B/16', 'CLAMOXYL 250MG SUSP 60ML', 'CIPROFLOXACINE 500MG CP B/10', 'AZITHROMYCINE 500MG CP B/3', 'FLAGYL 250MG CP B/20', 'FLAGYL 4% SUSP 120ML', 'BACTRIM FORTE CP B/10', 'DOXYCYCLINE 100MG CP B/10', 'CEFIXIME 200MG CP B/8', 'ERYTHROMYCINE 500MG CP B/20', 'FLUCONAZOLE 150MG GEL B/1', 'ALBENDAZOLE 400MG CP B/1']],
  ['Antipaludéens', 'NOVARTIS', ['COARTEM 80/480MG CP B/6', 'COARTEM 20/120 DISP B/24', 'ARTEQUIN 600/1500 ADULTE', 'ARTEQUIN 300/750 ENFANT', 'MALACUR ADULTE CP B/6', 'P-ALAXIN CP B/9', 'ASAQ WINTHROP ADULTE B/6', 'QUININE 300MG CP B/20', 'ARSUCAM ENFANT B/6', 'LUMARTEM CP B/24', 'ARTESUNATE 60MG INJ', 'FANSIDAR CP B/3']],
  ['Gastro-entérologie', 'IPSEN', ['SMECTA 3G SACH B/30', 'MAALOX CP A CROQUER B/40', 'GAVISCON SUSP BUV 250ML', 'VOGALENE 10MG CP B/40', 'OMEPRAZOLE 20MG GEL B/14', 'ESOMEPRAZOLE 40MG CP B/14', 'IMODIUM 2MG GEL B/20', 'DUPHALAC SIROP 200ML', 'MOTILIUM 10MG CP B/40', 'ULTRA-LEVURE 200MG GEL B/10', 'CARBOLEVURE GEL B/30', 'PHOSPHALUGEL SACH B/26']],
  ['Cardiologie', 'SERVIER', ['AMLODIPINE 5MG CP B/30', 'AMLODIPINE 10MG CP B/30', 'COVERSYL 5MG CP B/30', 'LOXEN 20MG CP B/60', 'ATENOLOL 50MG CP B/30', 'HYDROCHLOROTHIAZIDE 25MG B/30', 'KARDEGIC 75MG SACH B/30', 'LASILIX 40MG CP B/30', 'NIFEDIPINE LP 20MG B/30', 'EXFORGE 5/80MG CP B/30']],
  ['Diabétologie', 'MERCK', ['METFORMINE 500MG CP B/30', 'METFORMINE 850MG CP B/30', 'GLUCOPHAGE 1000MG CP B/30', 'DIAMICRON 60MG LM B/30', 'AMAREL 2MG CP B/30', 'INSULATARD FLEXPEN B/5', 'ACTRAPID 100UI/ML FL 10ML', 'LANTUS SOLOSTAR B/5', 'BANDELETTES ONETOUCH B/50', 'LANCETTES ACCU-CHEK B/200']],
  ['Respiratoire et ORL', 'GSK', ['VENTOLINE 100UG AEROSOL', 'SERETIDE 250 DISKUS', 'RHINATHIOL SIROP ADULTE 125ML', 'TOPLEXIL SIROP 150ML', 'HUMEX RHUME CP B/16', 'ACTIFED RHUME CP B/15', 'STERIMAR SPRAY 100ML', 'FERVEX ADULTE SACH B/8', 'CLARITYNE 10MG CP B/15', 'AERIUS 5MG CP B/15', 'PRORHINEL SPRAY 20ML', 'DOLIRHUME CP B/16']],
  ['Vitamines et fortifiants', 'BAYER', ['VITAMINE C UPSA 1000MG B/20', 'SUPRADYN BOOST CP B/30', 'BEROCCA CP EFF B/15', 'FERROSTRANE SIROP 125ML', 'TARDYFERON 80MG B/30', 'ACIDE FOLIQUE 5MG CP B/20', 'MAGNE B6 CP B/50', 'ALVITYL SIROP 150ML', 'CALCIUM VIT D3 CP B/60', 'ZINC 20MG CP B/10', 'OMEGA 3 CAPS B/60', 'GINSENG FORTE CAPS B/30']],
  ['Dermatologie', 'PIERRE FABRE', ['BIAFINE EMULSION 93G', 'FUCIDINE CREME 15G', 'BETADINE DERMIQUE 125ML', 'CICALFATE CREME 40ML', 'DEXERYL CREME 250G', 'PEVARYL CREME 30G', 'DIPROSONE CREME 30G', 'MYCOSTER CREME 30G', 'AVENE EAU THERMALE 300ML', 'BEPANTHEN POMMADE 30G', 'URIAGE BARIEDERM 75ML', 'EUCERIN UREA 10% 250ML']],
  ['Hygiène et bébé', 'MUSTELA', ['MUSTELA GEL LAVANT 500ML', 'LAIT GUIGOZ 1ER AGE 800G', 'LAIT NAN OPTIPRO 2 400G', 'COUCHES PAMPERS T3 B/34', 'COUCHES MOLFIX T4 B/36', 'BIBERON AVENT 260ML', 'SERUM PHYSIOLOGIQUE B/40', 'COTON HYDROPHILE 100G', 'GEL HYDROALCOOLIQUE 500ML', 'BROSSE A DENTS SOUPLE', 'DENTIFRICE SIGNAL 75ML', 'SAVON DERMOCLEAN 125G', 'LINGETTES BEBE B/72']],
  ['Parapharmacie et matériel', 'OMRON', ['TENSIOMETRE OMRON M3', 'THERMOMETRE DIGITAL', 'GANTS LATEX B/100', 'MASQUES CHIRURGICAUX B/50', 'COMPRESSES STERILES B/50', 'SPARADRAP 5CM X 5M', 'BANDE CREPE 10CM', 'SERINGUE 5ML B/100', 'TEST GROSSESSE CLEARBLUE', 'PRESERVATIFS MANIX B/12', 'ALCOOL 70 DEGRES 250ML', 'EAU OXYGENEE 10V 250ML', 'GLUCOMETRE ONETOUCH']],
  ['Pédiatrie', 'UPSA', ['DOLIPRANE SUPPO 150MG B/10', 'EFFERALGAN PEDIATRIQUE 90ML', 'HELICIDINE SIROP 250ML', 'CELESTENE 0,05% SOL 30ML', 'ZYMAD 10000UI/ML 10ML', 'UVESTEROL D 20ML', 'ORS SELS REHYDRATATION B/20', 'ZINC PEDIATRIQUE DISP B/10', 'POLYSILANE GEL TUBE', 'CALPOL SUSP 100ML', 'DEBRIDAT SUSP 250ML', 'ERCEFURYL 4% SUSP 90ML']],
];
const produits = [];
let pid = 30000;
for (const [famille, labo, items] of catalogue) {
  for (const libelle of items) {
    const prix = round(500 + rnd() * 14500, 50);
    produits.push({
      IDPRODUIT: String(++pid),
      CODECIP: String(3400930000000 + Math.floor(rnd() * 9_999_999)),
      CODEBARRE: String(6000000000000 + Math.floor(rnd() * 999_999_999)),
      LIBELLE: libelle,
      LIBELLEFAMILLE: famille,
      LIBELLELABORATOIRE: labo,
      PRIXVENTE: prix,
      PRIXACHAT: round(prix * 0.72, 5),
      TAUXTVA: ['Parapharmacie et matériel', 'Hygiène et bébé', 'Dermatologie'].includes(famille) ? 18 : 0,
      ACTIF: 1,
      DATEMAJ: ts(addDays(REF, -Math.floor(rnd() * 60)), '06:00:00'),
    });
  }
}
// complète jusqu'à 150 avec des variantes de conditionnement
let k = 0;
while (produits.length < 150) {
  const base = produits[k++ * 3];
  produits.push({ ...base, IDPRODUIT: String(++pid), LIBELLE: base.LIBELLE + ' (CONDITIONNEMENT HOSPITALIER)', CODECIP: String(Number(base.CODECIP) + 7), PRIXVENTE: base.PRIXVENTE * 3 });
}
write('PRODUIT.json', 'PRODUIT', produits);

/* ---------------- STOCKPRODUIT ---------------- */
const rayonParFamille = {
  Antalgiques: [0, 1, 2], 'Anti-infectieux': [3, 4], Antipaludéens: [3, 4, 14], 'Gastro-entérologie': [0, 1, 15],
  Cardiologie: [2, 15], Diabétologie: [12, 13], 'Respiratoire et ORL': [5, 6], 'Vitamines et fortifiants': [11, 16],
  Dermatologie: [7, 8], 'Hygiène et bébé': [9, 10, 17], 'Parapharmacie et matériel': [11, 18], Pédiatrie: [5, 6],
};
const stock = produits.map((p, i) => ({
  IDSTOCKPRODUIT: String(90000 + i),
  IDPRODUIT: p.IDPRODUIT,
  IDEMPLACEMENT: emplacements[pick(rayonParFamille[p.LIBELLEFAMILLE] ?? [16])].IDEMPLACEMENT,
  QUANTITE: Math.floor(rnd() * 120) + 2,
  DATEMAJ: ts(addDays(REF, -1), '22:00:00'),
}));
write('STOCKPRODUIT.json', 'STOCKPRODUIT', stock);

/* ---------------- OPERATEUR : 12 ---------------- */
const ops = [
  ['KOUASSI', 'Aya Marie', 'Pharmacien titulaire'],
  ['YAO', 'Konan Serge', 'Responsable de stock'],
  ['KOUADIO', 'Jean-Marc', 'Comptable / trésorier'],
  ['TRAORE', 'Fatoumata', 'Auxiliaire en pharmacie'],
  ["N'GUESSAN", 'Adjoua Bernadette', 'Auxiliaire en pharmacie'],
  ['KONE', 'Ibrahim', 'Pharmacien assistant'],
  ['BAMBA', 'Moussa', 'Magasinier'],
  ['COULIBALY', 'Awa', 'Caissière'],
  ['OUATTARA', 'Mariam', 'Auxiliaire en pharmacie'],
  ['DIABATE', 'Sékou', 'Coursier'],
  ['GNAGNE', 'Eliane', 'Vendeuse en parapharmacie'],
  ['AKA', 'Ange-Marie', 'Caissière'],
];
write('OPERATEUR.json', 'OPERATEUR', ops.map(([n, p, f], i) => ({
  IDOPERATEUR: String(1001 + i),
  MATRICULE: `EMP-${String(i + 1).padStart(3, '0')}`,
  NOM: n,
  PRENOM: p,
  FONCTION: f,
  TELEPHONE: `+225 07 ${String(10 + i * 7).padStart(2, '0')} ${String(20 + i * 3).padStart(2, '0')} ${String(40 + i).padStart(2, '0')} ${String(11 + i * 5).padStart(2, '0')}`,
  ACTIF: i === 9 ? 0 : 1,
})));

/* ---------------- FOURNISSEUR : 8 ---------------- */
const fours = [
  ['LABOREX CI', 'Zone 4, Bd de Marseille, Abidjan'],
  ['COPHARMED', 'Treichville, Abidjan'],
  ['DPCI - DISTRIBUTION PHARMACEUTIQUE CI', 'Yopougon, Abidjan'],
  ['TEDIS PHARMA CI', 'Vridi, Abidjan'],
  ['UBIPHARM CÔTE D\'IVOIRE', 'Marcory, Abidjan'],
  ['SIMM - MATÉRIEL MÉDICAL', 'Plateau, Abidjan'],
  ['CIE - COMPAGNIE IVOIRIENNE D\'ÉLECTRICITÉ', 'Treichville, Abidjan'],
  ['SODECI', 'Treichville, Abidjan'],
];
write('FOURNISSEUR.json', 'FOURNISSEUR', fours.map(([n, a], i) => ({
  IDFOURNISSEUR: String(501 + i),
  CODEFOURNISSEUR: `F${String(i + 1).padStart(3, '0')}`,
  RAISONSOCIALE: n,
  ADRESSE: a,
  TELEPHONE: `+225 27 21 ${String(30 + i * 4).padStart(2, '0')} ${String(10 + i * 9).padStart(2, '0')} ${String(50 + i).padStart(2, '0')}`,
  ACTIF: 1,
})));

console.log('Fixtures générées dans', OUT, '—', recettes.length, 'recettes,', produits.length, 'produits');
