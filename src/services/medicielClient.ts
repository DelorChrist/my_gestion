/**
 * CLIENT MEDICIEL - NON BRANCHÉ (préparation de la future intégration).
 *
 * ⚠️ SÉCURITÉ : le jeton Bearer fourni par Logimatique CI ne doit JAMAIS figurer
 * dans le code front (il serait lisible par n'importe quel visiteur).
 * Les appels passeront par un BACKEND intermédiaire (proxy) qui :
 *   1. authentifie l'utilisateur de MY GESTION ;
 *   2. ajoute l'en-tête `Authorization: Bearer <TOKEN>` stocké côté serveur ;
 *   3. appelle https://mediciel.online/api/v1/externe/requete/multi-service ;
 *   4. journalise l'appel (date, table, volume, erreurs) et gère les nouvelles tentatives.
 * Le front n'appellera que ce backend (ex. POST /api/mediciel/table).
 */
import type { TableMediciel } from '@/domain';

/** URL documentée de l'API (appelée par le backend, jamais par le navigateur). */
export const MEDICIEL_API_URL = 'https://mediciel.online/api/v1/externe/requete/multi-service';

/** Point d'entrée du futur backend proxy (hypothèse). */
export const BACKEND_PROXY_URL = '/api/mediciel/table';

export interface MedicielParametres {
  filtre_nom_table: TableMediciel | string;
  /** Colonne de filtrage ; "" si pas de filtre */
  filtre_nom_idrubrique: string;
  /** Valeur recherchée ; "" si pas de filtre */
  filtre_valeur_idrubrique: string;
  /** Format "YYYY-MM-DD HH:MM:SS.000" */
  filtre_date_debut: string;
  filtre_date_fin: string;
}

/** Corps de la requête tel que documenté dans le manuel Mediciel. */
export interface MedicielRequete {
  id_user: number;
  idmediciel_client: number;
  type_action: 'externe/get/data/table';
  parametres: MedicielParametres;
}

/** Codes de retour documentés. */
export const MEDICIEL_CODES: Record<number, string> = {
  200: 'Requête traitée, données renvoyées en JSON',
  401: 'Jeton absent ou invalide',
  422: 'Champ obligatoire manquant ou mal typé',
  500: 'Erreur serveur (table inconnue, filtre invalide…)',
};

/** "2026-12-18" -> "2026-12-18 00:00:00.000" (début) ou "... 23:59:59.000" (fin). */
export function formatDateMediciel(isoJour: string, fin = false): string {
  return `${isoJour} ${fin ? '23:59:59.000' : '00:00:00.000'}`;
}

export interface OptionsRequete {
  idUser: number;
  idmedicielClient: number;
  table: TableMediciel | string;
  rubrique?: { nom: string; valeur: string };
  periode?: { debut: string; fin: string };
}

/** Construit le corps de requête sortant (utilisable par le backend ou pour tests). */
export function construireRequete(o: OptionsRequete): MedicielRequete {
  return {
    id_user: o.idUser,
    idmediciel_client: o.idmedicielClient,
    type_action: 'externe/get/data/table',
    parametres: {
      filtre_nom_table: o.table,
      filtre_nom_idrubrique: o.rubrique?.nom ?? '',
      filtre_valeur_idrubrique: o.rubrique?.valeur ?? '',
      filtre_date_debut: o.periode ? formatDateMediciel(o.periode.debut) : '',
      filtre_date_fin: o.periode ? formatDateMediciel(o.periode.fin, true) : '',
    },
  };
}

/**
 * Appel futur via le backend. NON UTILISÉ pour le moment : MockDataSource lit les fixtures.
 * Conservé pour figer le contrat ; à activer dans MedicielDataSource.
 */
export async function appelerViaBackend<T>(requete: MedicielRequete): Promise<T[]> {
  const res = await fetch(BACKEND_PROXY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include', // session MY GESTION ; le jeton Mediciel reste côté serveur
    body: JSON.stringify(requete),
  });
  if (!res.ok) throw new Error(MEDICIEL_CODES[res.status] ?? `Erreur HTTP ${res.status}`);
  const json = (await res.json()) as { data?: T[] };
  return json.data ?? [];
}
