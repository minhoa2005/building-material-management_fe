import { useState } from 'react';
import { AdvancedSearchDrawer, Form, Input, Select } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useStocktakeLotsQuery } from '@features/stocktakes';
import { statusOptions, type AdjustmentFilters } from '../liveFilters';

type Option = { id: string; code: string; name: string; warehouseId?: string };

type Props = {
  open: boolean;
  draft: AdjustmentFilters;
  warehouses: Option[];
  locations: Option[];
  canSearchLots: boolean;
  onChange: (draft: AdjustmentFilters) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
};

const toOption = (o: Option) => ({ value: o.id, label: `${o.code} · ${o.name}` });

function LotFilter({ draft, onPick }: { draft: AdjustmentFilters; onPick: (id: string, label: string) => void }) {
  const [search, setSearch] = useState('');
  const query = useStocktakeLotsQuery(useDebounce(search.trim(), 300));
  const options = (query.data ?? []).map(l => ({ value: l.id, label: `${l.product ? `${l.product.sku} · ${l.product.name} · ` : ''}Lô ${l.manufacturerLot}` }));
  // The chosen lot stays selectable even when a later search no longer lists it.
  if (draft.lotId && !options.some(o => o.value === draft.lotId)) options.unshift({ value: draft.lotId, label: draft.lotLabel || draft.lotId });
  return <Select<string> aria-label="Lô hàng" allowClear showSearch filterOption={false} placeholder="Tìm theo mã lô của nhà sản xuất"
    value={draft.lotId || undefined} options={options} loading={query.isFetching} onSearch={setSearch}
    notFoundContent={query.isError ? 'Không tải được danh sách lô' : 'Không có lô phù hợp'}
    onChange={(value, option) => onPick(value ?? '', value ? String((option as { label?: string }).label ?? '') : '')}/>;
}

export function AdjustmentFilterDrawer({ open, draft, warehouses, locations, canSearchLots, onChange, onApply, onReset, onClose }: Props) {
  const scopedLocations = locations.filter(l => !draft.warehouseId || l.warehouseId === draft.warehouseId);
  const set = (patch: Partial<AdjustmentFilters>) => onChange({ ...draft, ...patch });

  return <AdvancedSearchDrawer open={open} onClose={onClose} onApply={onApply} onReset={onReset} title="Tìm kiếm nâng cao lịch sử phương án" width={420}>
    <Form layout="vertical" className="flex flex-col gap-4">
      {warehouses.length > 0 && <Form.Item label="Kho" className="mb-0!">
        <Select<string> aria-label="Kho" allowClear showSearch optionFilterProp="label" placeholder="Tất cả kho được phép"
          value={draft.warehouseId || undefined} options={warehouses.map(toOption)}
          onChange={v => set({ warehouseId: v ?? '', locationId: '' })}/>
      </Form.Item>}
      <Form.Item label="Trạng thái phương án" className="mb-0!">
        <Select<string> aria-label="Trạng thái phương án" allowClear placeholder="Tất cả trạng thái"
          value={draft.status || undefined} options={statusOptions} onChange={v => set({ status: v ?? '' })}/>
      </Form.Item>
      <Form.Item label="Phiếu kiểm kê" className="mb-0!" extra="Nhập đúng mã phiếu kiểm kê.">
        <Input aria-label="Phiếu kiểm kê" allowClear placeholder="Ví dụ KK-HN-261101-0001" value={draft.stocktakeNo}
          onChange={e => set({ stocktakeNo: e.target.value })}/>
      </Form.Item>
      {canSearchLots && <Form.Item label="Lô hàng" className="mb-0!">
        <LotFilter draft={draft} onPick={(lotId, lotLabel) => set({ lotId, lotLabel })}/>
      </Form.Item>}
      {locations.length > 0 && <Form.Item label="Vị trí" className="mb-0!">
        <Select<string> aria-label="Vị trí" allowClear showSearch optionFilterProp="label" placeholder="Phương án có dòng chạm vị trí này"
          value={draft.locationId || undefined} options={scopedLocations.map(toOption)}
          onChange={v => set({ locationId: v ?? '' })}/>
      </Form.Item>}
    </Form>
  </AdvancedSearchDrawer>;
}
