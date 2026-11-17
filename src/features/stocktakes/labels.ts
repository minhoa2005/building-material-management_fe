import { useMemo } from 'react';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useStocktakeLookupsQuery, type Lookups } from './api';

export type Labels = {
  warehouse: (id: string) => string;
  location: (id: string) => string;
  lot: (batchId: string) => string;
  ready: boolean;
};

const short = (id: string) => `…${id.slice(-6)}`;

/** Detail metadata is authorized with the record; the list retains inventory-scoped labels. */
export function useStocktakeLabels(detail?: Lookups, detailOnly = false): Labels {
  const allowed = useHasPermission('inventory:read');
  const query = useStocktakeLookupsQuery(undefined, { skip: detailOnly || !allowed });
  const data = detailOnly ? detail : query.data;
  const ready = detailOnly ? !!detail : query.isSuccess;
  return useMemo(() => {
    const warehouses = new Map((data?.warehouses ?? []).map(w => [w.id, `${w.code} · ${w.name}`]));
    const locations = new Map((data?.locations ?? []).map(l => [l.id, `${l.code} · ${l.name}`]));
    const products = new Map((data?.products ?? []).map(p => [p.id, p]));
    const lots = new Map((data?.batches ?? []).map(b => {
      const product = products.get(b.productId);
      return [b.id, product ? `${product.sku} · ${product.name} · Lô ${b.manufacturerLot}` : `Lô ${b.manufacturerLot}`];
    }));
    return {
      warehouse: id => warehouses.get(id) ?? `${detailOnly ? 'Kho chưa có thông tin' : 'Kho'} ${short(id)}`,
      location: id => locations.get(id) ?? `${detailOnly ? 'Vị trí chưa có thông tin' : 'Vị trí'} ${short(id)}`,
      lot: id => lots.get(id) ?? `${detailOnly ? 'Lô chưa có thông tin' : 'Lô'} ${short(id)}`,
      ready,
    };
  }, [data, detailOnly, ready]);
}
