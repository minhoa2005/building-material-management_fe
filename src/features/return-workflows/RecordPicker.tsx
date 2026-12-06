import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { isDocumentKindVisible } from '@config/salesVisibility';
import { useState } from 'react';
import { formatCartons } from '@shared/components';
import { Alert, Button, Select } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { type LookupFilters, type LookupKind, type LookupRow, useWorkflowLookupQuery } from './api';

export const recordLabel = (row: LookupRow) => [row.documentNo || row.code, row.referenceNo && `Mã ngoài ${row.referenceNo}`, row.sourceKind === 'HISTORICAL' && 'Nguồn lịch sử (luồng cũ)', row.name || row.productNameSnapshot, row.manufacturerLot !== row.code && row.manufacturerLot, row.locationCode].filter(Boolean).join(', ');
/**
 * Stock frozen by a stocktake cannot be moved, so it is not selectable. The exception is a defect report: it may still
 * reference the counted balance (the "Kiểm kê đang khóa" source), so that row stays selectable and only carries the tag.
 */
const lockedStock = (kind: LookupKind, row: LookupRow, filters: LookupFilters) => kind === 'balances' && !!row.lockedByStocktake && filters.purpose !== 'defects';
/** Shown on locked stock in the defect picker so users understand why a frozen balance can still be chosen. */
const STOCKTAKE_LOCK_DEFECT_TAG = 'Đang khóa kiểm kê, vẫn chọn được để báo hàng lỗi';
const quality: Record<string, string> = { GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn' };
export function RecordPicker({ kind, title, value, selectedRow, onChange, onSelect, filters = {}, disabled, id, allowClear = true, compactDocument = false }: {
  kind: LookupKind; title: string; value?: string; selectedRow?: LookupRow; onChange?: (value?: string) => void; onSelect?: (row: LookupRow) => void;
  filters?: LookupFilters; disabled?: boolean; id?: string; allowClear?: boolean; compactDocument?: boolean;
}) {
  const {name: packagingName} = usePackagingUnit();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<LookupRow>();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [page, setPage] = useState(1);
  const query = useWorkflowLookupQuery({ kind, ...filters, page, ...(effectiveSearch && { search: effectiveSearch }) }, { skip: !open || disabled });
  const rows = (query.currentData?.items ?? []).filter(row =>
    (kind !== 'documents' && kind !== 'sources') || isDocumentKindVisible(row.documentKind) ||
    (kind === 'sources' && filters.purpose === 'customer-returns' && ['GI_SALE', 'HISTORICAL_DELIVERY'].includes(row.documentKind ?? '')));
  const cartons = filters.purpose === 'customer-returns' || filters.purpose === 'supplier-returns';
  const options = rows.map(row => ({ value: row._id, label: [recordLabel(row), quality[row.qualityCode || ''], row.ownerType === 'STORE' ? 'Sở hữu cửa hàng' : row.ownerType === 'SUPPLIER' ? 'Giữ hộ NCC' : row.ownerType === 'CUSTOMER' ? 'Giữ hộ khách' : '', row.qtyBase != null ? `${formatCartons(row.qtyBase, cartons ? row.baseUnitsPerPackage : undefined, row.unit || '', packagingName).trim()}` : '', row.availableQty != null ? `Còn ${formatCartons(row.availableQty, cartons ? row.baseUnitsPerPackage : undefined, row.unit || '', packagingName).trim()}` : '', row.lockedByStocktake ? (filters.purpose === 'defects' ? STOCKTAKE_LOCK_DEFECT_TAG : 'Đang khóa kiểm kê') : ''].filter(Boolean).join(', '), disabled: (kind === 'sources' && row.availableQty === '0') || lockedStock(kind, row, filters) }));
  const current = selectedRow ?? selected;
  if (value && current?._id === value && !rows.some(row => row._id === value)) options.unshift({ value, label: recordLabel(current), disabled: false });
  return <div className="w-full min-w-0 space-y-2">
    <Select id={id} className="w-full" aria-label={title} value={value} allowClear={allowClear} disabled={disabled} loading={query.isFetching} showSearch={{ filterOption: false, onSearch: text => { setSearch(text); setPage(1); } }}
      size={compactDocument ? 'small' : undefined}
      labelRender={compactDocument ? ({ label }) => current?.documentNo || current?.code || label : undefined}
      popupMatchSelectWidth={compactDocument ? false : undefined}
      styles={compactDocument ? { popup: { root: { maxWidth: 'min(40rem, calc(100vw - 2rem))' } } } : undefined}
      placeholder={compactDocument ? 'Chọn chứng từ' : `Nhập mã hoặc tên ${title.toLocaleLowerCase('vi-VN')}`} options={options}
      onOpenChange={setOpen} onChange={next => { onChange?.(next); const row = rows.find(item => item._id === next); setSelected(row); if (row) onSelect?.(row); setSearch(''); setPage(1); }}
      notFoundContent={query.isFetching ? 'Đang tải…' : 'Không có kết quả phù hợp'}
      popupRender={menu => <>{menu}{query.isError && <Alert type="error" message="Chưa tải được danh sách" action={<Button onClick={() => query.refetch()}>Thử lại</Button>} />}<div className="flex items-center justify-between gap-2 border-t border-card-border p-2" onMouseDown={event => event.preventDefault()}>
        <Button disabled={page === 1 || query.isFetching} onClick={() => setPage(page - 1)}>Trước</Button><span>Trang {page}, {query.currentData?.total || 0} kết quả</span><Button disabled={page * 10 >= (query.currentData?.total || 0) || query.isFetching} onClick={() => setPage(page + 1)}>Sau</Button>
      </div></>} />
  </div>;
}
