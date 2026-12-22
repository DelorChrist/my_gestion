# Fixtures Mediciel - colonnes À CONFIRMER avec la vraie API

> ⚠️ **Tous les noms de colonnes ci-dessous sont des HYPOTHÈSES.**
> Le manuel de l'API externe Mediciel liste les tables disponibles mais pas leurs colonnes.
> À confirmer avec Logimatique CI dès qu'un accès réel (jeton + `idmediciel_client`) est disponible.
> Quand les vraies colonnes seront connues, **seuls** les fichiers suivants changent :
> - `src/services/mappers/medicielTypes.ts` (forme brute des lignes),
> - `src/services/mappers/*.ts` (traduction vers les types métier).
> Les écrans et les types métier (`src/domain`) ne bougent pas.

## Format de réponse supposé (À CONFIRMER)

```json
{ "success": true, "table": "PRODUIT", "count": 150, "data": [ { "...": "..." } ] }
```

Le manuel indique seulement « données renvoyées en JSON » (HTTP 200). L'enveloppe `success/table/count/data` est supposée.
Les dates sont supposées au format `YYYY-MM-DD HH:MM:SS.000` (même format que les filtres de requête).

## VERSEMENTRECETTE (= recette journalière) - À CONFIRMER

| Colonne supposée | Usage | Remarque |
|---|---|---|
| `IDVERSEMENTRECETTE` | `sourceRef` (clé d'unicité avec la date) | |
| `NUMEROVERSEMENT` | affichage | |
| `DATEJOURNEE` | journée de la recette | Peut-être `DATEVERSEMENT` seulement - À CONFIRMER |
| `DATEVERSEMENT` | horodatage du versement | |
| `IDCAISSE`, `IDOPERATEUR` | caisse / opérateur | |
| `MONTANTTOTAL` | chiffre d'affaires du jour | |
| `MONTANTESPECE`, `MONTANTMOBILEMONEY`, `MONTANTCARTE`, `MONTANTCHEQUE`, `MONTANTCREDIT` | détail par mode | Le détail pourrait venir de `REGLEMENTVENTE` / `MODEPAIEMENT` - À CONFIRMER |

## PRODUIT - À CONFIRMER

`IDPRODUIT`, `CODECIP`, `CODEBARRE`, `LIBELLE`, `LIBELLEFAMILLE` (peut-être `IDFAMILLE` + table `FAMILLE`), `LIBELLELABORATOIRE` (peut-être `IDLABORATOIRE` + `LABORATOIRE`), `PRIXVENTE`, `PRIXACHAT`, `TAUXTVA`, `ACTIF`, `DATEMAJ`.

## STOCKPRODUIT - À CONFIRMER

`IDSTOCKPRODUIT`, `IDPRODUIT`, `IDEMPLACEMENT` (peut-être via `RANGEMENTPRODUIT`), `QUANTITE`, `DATEMAJ`.

## EMPLACEMENT - À CONFIRMER

`IDEMPLACEMENT`, `CODEEMPLACEMENT`, `LIBELLE`, `SITE`, `ZONE`, `RAYON`, `ETAGERE`, `ACTIF`.
La hiérarchie site > zone > rayon > étagère pourrait être répartie entre `SITE`, `ZONE_STOCK`, `EMPLACEMENT` et `EMPLACEMENTSOUS`.

## OPERATEUR (= employés) - À CONFIRMER

`IDOPERATEUR`, `MATRICULE`, `NOM`, `PRENOM`, `FONCTION`, `TELEPHONE`, `ACTIF`.
Le cahier des charges prévoit que les employés pourraient venir d'un autre logiciel (paie / RH).

## FOURNISSEUR - À CONFIRMER

`IDFOURNISSEUR`, `CODEFOURNISSEUR`, `RAISONSOCIALE`, `ADRESSE`, `TELEPHONE`, `ACTIF`.

## Remarques

- Les fixtures sont générées par `scripts/generate-fixtures.mjs` (date de référence 18/12/2026).
  `MockDataSource` décale toutes les dates pour que la démonstration reste « à jour ».
- `VERSEMENTRECETTE.json` contient volontairement **un doublon** (même `IDVERSEMENTRECETTE` et même journée) et **une journée manquante** pour démontrer le contrôle d'unicité et l'alerte « recette manquante ».
