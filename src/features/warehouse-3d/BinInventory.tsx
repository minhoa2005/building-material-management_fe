import { useState } from 'react';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Pagination } from '@shared/ui';
import { errorText } from '@shared/lib/documentError';
import { formatQuantity } from '@shared/lib/format';
import { useNativeInventoryQuery, type Location } from '../warehouse-stock/api';

export function BinInventory({ warehouseId, location }: { warehouseId: string; location: Location }) {
  const [page, setPage] = useState(1);
  const allowed = useHasPermission('inventory:read');
  const result = useNativeInventoryQuery({ warehouseId, locationId: location.id, inStockOnly: 'true', page, limit: 10 },
    { skip: !allowed, refetchOnMountOrArgChange: true });
  if (!allowed) return null;
  const data = result.currentData;
  return <section className="space-y-2" aria-label={'Hàng trong ô ' + location.code}>
    <h3>Hàng trong ô {location.code}</h3>
    {result.isError ? <Alert type="error" message={errorText(result.error)}
      action={<Button size="sm" onClick={() => void result.refetch()}>Thử lại</Button>} /> :
      !data ? <p role="status">Đang tải tồn kho…</p> :
      !data.total ? <p>Không có hàng tồn trong phạm vi được xem.</p> :
      <>{data.items.map(row => <div key={row.id} className="border-b border-border-divider py-2">
        <strong>{row.sku}</strong><div>{row.product}</div>
        <dl><dt>Lô</dt><dd>{row.batch}</dd>
          {row.physicalQtyBase != null && <><dt>Tồn vật lý</dt><dd>{formatQuantity(row.physicalQtyBase, row.unit)}</dd></>}
          <dt>Khả dụng</dt><dd>{row.availableQtyBase == null ? '—' : formatQuantity(row.availableQtyBase, row.unit)}</dd>
        </dl>
      </div>)}
        <Pagination current={page} pageSize={10} total={data.total} hideOnSinglePage showSizeChanger={false} showTotal={false} onChange={setPage} />
      </>}
  </section>;
}
