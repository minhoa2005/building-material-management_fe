import { useMemo } from 'react';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useStocktakeLookupsQuery } from './api';

export type Labels = {
  warehouse: (id: string) => string;
  location: (id: string) => string;
  lot: (batchId: string) => string;
  ready: boolean;
};

const short = (id: string) => `…${id.slice(-6)}`;

/** Human labels for location and lot ids, read from the user's scoped inventory options. */
export function useStocktakeLabels(): Labels {
  const allowed = useHasPermission('inventory:read');
  const { data, isSuccess } = useStocktakeLookupsQuery(undefined, { skip: !allowed });
  return useMemo(() => {
    const warehouses = new Map((data?.warehouses ?? []).map(w => [w.id, `${w.code} · ${w.name}`]));
    const locations = new Map((data?.locations ?? []).map(l => [l.id, `${l.code} · ${l.name}`]));
    const products = new Map((data?.products ?? []).map(p => [p.id, p]));
    const lots = new Map((data?.batches ?? []).map(b => {
      const product = products.get(b.productId);
      return [b.id, product ? `${product.sku} · ${product.name} · Lô ${b.manufacturerLot}` : `Lô ${b.manufacturerLot}`];
    }));
    return {
      warehouse: id => warehouses.get(id) ?? `Kho ${short(id)}`,
      location: id => locations.get(id) ?? `Vị trí ${short(id)}`,
      lot: id => lots.get(id) ?? `Lô ${short(id)}`,
      ready: isSuccess,
    };
  }, [data, isSuccess]);
}
