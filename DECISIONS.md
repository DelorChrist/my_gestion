# Décisions d'architecture et hypothèses (MY GESTION)

Ce document consigne les choix retenus là où le cahier des charges ou le manuel Mediciel laissaient une marge d'interprétation.

1. **Ajustement du bleu primaire avec le logo (`#1E6FE0`)**
   Le logo `public/logo.png` associe un bleu marine (`#0B2E5E`), un bleu canard (`#0E9AA7`) et une touche ambre (`#F39C1A`). Le bleu primaire a été légèrement ajusté de `#2563EB` vers `#1E6FE0` dans `src/styles/theme.css` pour s'harmoniser avec le logo tout en conservant l'identité bleu vif / blanc demandée. Tout est centralisé dans les variables CSS de `src/styles/theme.css`.

2. **Noms de colonnes Mediciel (`À CONFIRMER`)**
   Le manuel Mediciel liste les 165 tables mais ne documente pas les colonnes exactes ni l'enveloppe JSON. Les colonnes des fixtures (`src/mocks/mediciel/*.json`) sont des hypothèses documentées dans `src/mocks/mediciel/COLONNES_A_CONFIRMER.md`. Lorsque les vraies colonnes seront connues, seuls `src/services/mappers/medicielTypes.ts` et `src/services/mappers/index.ts` seront à adapter.

3. **Décalage des dates des fixtures**
   Les fixtures statiques sont générées à partir d'une date de référence (`2026-12-18`). Au démarrage de `MockDataSource`, les dates sont décalées par rapport à la date du jour afin que les filtres « Jour / Semaine / Mois » affichent toujours des données pertinentes.

4. **Ventilation des recettes Mediciel sur les comptes de trésorerie**
   Chaque compte porte la liste des modes de règlement qu'il encaisse (`modesRecette`). Les encaissements des recettes importées (hors crédit / tiers payant) génèrent des opérations virtuelles dans le calcul des soldes sans dupliquer les lignes stockées.

5. **Prévention du double comptage des charges fournisseurs**
   Paramètre `methodeChargesFournisseurs` dans `ParametresApp` :
   - `decaissement` (par défaut) : seuls les règlements fournisseurs validés de la période entrent dans les charges retenues ;
   - `engagement` : seules les factures fournisseurs de la période entrent dans les charges retenues.

6. **Export Excel dans le Centre d'impression**
   L'export tabulaire génère un fichier `.csv` encodé en UTF-8 avec BOM (`;` comme séparateur), directement ouvrable dans Microsoft Excel sans dépendance lourde côté navigateur. L'impression PDF / papier A4 s'appuie sur `@media print`.

7. **Pièces justificatives en mode front-end seul**
   Sans backend de stockage, les pièces jointes sont saisies par nom de fichier ou référence documentaire.
