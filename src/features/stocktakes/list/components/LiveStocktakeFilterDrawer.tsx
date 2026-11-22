import { AdvancedSearchDrawer, Form, Input, Select } from '@shared/ui';
import { cutoffRangeError, statusOptions, type StocktakeListFilters } from '../liveFilters';

type Option = { id: string; code: string; name: string; warehouseId?: string };

type Props = {
  open: boolean;
  draft: StocktakeListFilters;
  warehouses: Option[];
  locations: Option[];
  onChange: (draft: StocktakeListFilters) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
};

const toOption = (o: Option) => ({ value: o.id, label: `${o.code} · ${o.name}` });

export function LiveStocktakeFilterDrawer({ open, draft, warehouses, locations, onChange, onApply, onReset, onClose }: Props) {
  const rangeError = cutoffRangeError(draft);
  const scopedLocations = locations.filter(l => !draft.warehouseId || l.warehouseId === draft.warehouseId);
  const set = (patch: Partial<StocktakeListFilters>) => onChange({ ...draft, ...patch });

  return <AdvancedSearchDrawer open={open} onClose={onClose} onApply={onApply} onReset={onReset} title="Tìm kiếm nâng cao phiếu kiểm kho" width={420}>
    <Form layout="vertical" className="flex flex-col gap-4">
      {warehouses.length > 0 && <Form.Item label="Kho" className="mb-0!">
        <Select<string> aria-label="Kho" allowClear showSearch optionFilterProp="label" placeholder="Tất cả kho được phép"
          value={draft.warehouseId || undefined} options={warehouses.map(toOption)}
          onChange={v => set({ warehouseId: v ?? '', locationId: '' })}/>
      </Form.Item>}
      {locations.length > 0 && <Form.Item label="Phạm vi (vị trí kiểm kê)" className="mb-0!">
        <Select<string> aria-label="Phạm vi" allowClear showSearch optionFilterProp="label" placeholder="Phiếu có chứa vị trí này"
          value={draft.locationId || undefined} options={scopedLocations.map(toOption)}
          onChange={v => set({ locationId: v ?? '' })}/>
      </Form.Item>}
      <Form.Item label="Trạng thái" className="mb-0!">
        <Select<string> aria-label="Trạng thái" allowClear placeholder="Tất cả trạng thái"
          value={draft.status || undefined} options={statusOptions} onChange={v => set({ status: v ?? '' })}/>
      </Form.Item>
      <Form.Item label="Cutoff từ ngày" className="mb-0!" validateStatus={rangeError ? 'error' : undefined} help={rangeError || undefined}>
        <Input type="date" aria-label="Cutoff từ ngày" max={draft.cutoffTo || undefined} value={draft.cutoffFrom}
          onChange={e => set({ cutoffFrom: e.target.value })}/>
      </Form.Item>
      <Form.Item label="Cutoff đến ngày" className="mb-0!" validateStatus={rangeError ? 'error' : undefined}
        extra="Cutoff là thời điểm kích hoạt đóng băng; phiếu chưa kích hoạt không có cutoff.">
        <Input type="date" aria-label="Cutoff đến ngày" min={draft.cutoffFrom || undefined} value={draft.cutoffTo}
          onChange={e => set({ cutoffTo: e.target.value })}/>
      </Form.Item>
    </Form>
  </AdvancedSearchDrawer>;
}
