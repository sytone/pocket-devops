import { useWorkItemTypes } from './api';
import { catalogFor, type TypeCatalog } from './model/catalog';

/** Type and state lookups for the project; usable immediately, and sharper once the types have loaded. */
export function useTypeCatalog(): TypeCatalog {
  return catalogFor(useWorkItemTypes().data);
}
