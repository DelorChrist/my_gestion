/**
 * Point d'entrée unique de la couche de données.
 * Plus tard : basculer ici vers MedicielDataSource sans toucher aux écrans.
 */
import type { DataSource } from './DataSource';
import { MockDataSource } from './MockDataSource';

export type { DataSource } from './DataSource';
export * from './DataSource';

export const dataSource: DataSource = new MockDataSource();
