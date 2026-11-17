import type { ResolutionLookups } from '@features/stocktakes';
import { UNAVAILABLE, unavailableRef, userName, userNameMap } from '../format';

export type DetailLabels = {
  warehouse: (id?: string | null) => string;
  location: (id?: string | null) => string;
  lot: (id?: string | null) => string;
  user: (id?: string | null) => string;
};

/** Labels come from the detail response itself; a reference missing from it is shown as unavailable, never guessed. */
export function buildDetailLabels(lookups: Partial<ResolutionLookups> | undefined): DetailLabels {
  const warehouses = new Map((lookups?.warehouses ?? []).map(w => [w.id, `${w.code} · ${w.name}`]));
  const locations = new Map((lookups?.locations ?? []).map(l => [l.id, `${l.code} · ${l.name}`]));
  const products = new Map((lookups?.products ?? []).map(p => [p.id, p]));
  const lots = new Map((lookups?.batches ?? []).map(b => {
    const product = products.get(b.productId);
    return [b.id, `${product ? `${product.sku} · ` : ''}Lô ${b.manufacturerLot}`];
  }));
  const users = userNameMap(lookups?.users);
  const lookup = (map: Map<string, string>) => (id?: string | null) => (id ? map.get(id) ?? unavailableRef(id) : UNAVAILABLE);
  return { warehouse: lookup(warehouses), location: lookup(locations), lot: lookup(lots), user: id => userName(users, id) };
}
