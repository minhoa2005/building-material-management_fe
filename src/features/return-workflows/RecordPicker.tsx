import { useState } from 'react';
import { Alert, Button, Select } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { type LookupFilters, type LookupKind, type LookupRow, useWorkflowLookupQuery } from './api';

export const recordLabel = (row: LookupRow) => [row.documentNo || row.code, row.sourceKind === 'HISTORICAL' && 'Nguồn lịch sử (luồng cũ)', row.name || row.productNameSnapshot, row.manufacturerLot !== row.code && row.manufacturerLot, row.locationCode].filter(Boolean).join(' · ');
const quality: Record<string, string> = { GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn' };
export function RecordPicker({ kind, title, value, onChange, onSelect, filters = {}, disabled, id, allowClear = true }: {
  kind: LookupKind; title: string; value?: string; onChange?: (value?: string) => void; onSelect?: (row: LookupRow) => void;
  filters?: LookupFilters; disabled?: boolean; id?: string; allowClear?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<LookupRow>();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [page, setPage] = useState(1);
  const query = useWorkflowLookupQuery({ kind, ...filters, page, ...(effectiveSearch && { search: effectiveSearch }) }, { skip: !open || disabled });
  const rows = query.currentData?.items || [];
  const options = rows.map(row => ({ value: row._id, label: [recordLabel(row), quality[row.qualityCode || ''], row.ownerType === 'STORE' ? 'Sở hữu cửa hàng' : row.ownerType === 'SUPPLIER' ? 'Giữ hộ NCC' : row.ownerType === 'CUSTOMER' ? 'Giữ hộ khách' : '', row.blindCount ? 'Ẩn khi đang kiểm kê' : row.qtyBase != null ? `${row.qtyBase} ${row.unit || ''}` : '', !row.blindCount && row.availableQty != null ? `Còn ${row.availableQty} ${row.unit || ''}` : ''].filter(Boolean).join(' · '), disabled: kind === 'sources' && row.availableQty === '0' }));
  if (value && selected?._id === value && !rows.some(row => row._id === value)) options.unshift({ value, label: recordLabel(selected), disabled: false });
  return <div className="w-full min-w-0 space-y-2">
    <Select id={id} className="w-full" aria-label={title} value={value} allowClear={allowClear} disabled={disabled} loading={query.isFetching} showSearch={{ filterOption: false, onSearch: text => { setSearch(text); setPage(1); } }}
      placeholder={`Nhập mã hoặc tên ${title.toLocaleLowerCase('vi-VN')}`} options={options}
      onOpenChange={setOpen} onChange={next => { onChange?.(next); const row = rows.find(item => item._id === next); setSelected(row); if (row) onSelect?.(row); setSearch(''); setPage(1); }}
      notFoundContent={query.isFetching ? 'Đang tải…' : 'Không có kết quả phù hợp'}
      popupRender={menu => <>{menu}{query.isError && <Alert type="error" message="Chưa tải được danh sách" action={<Button onClick={() => query.refetch()}>Thử lại</Button>} />}<div className="flex items-center justify-between gap-2 border-t border-card-border p-2" onMouseDown={event => event.preventDefault()}>
        <Button disabled={page === 1 || query.isFetching} onClick={() => setPage(page - 1)}>Trước</Button><span>Trang {page} · {query.currentData?.total || 0} kết quả</span><Button disabled={page * 10 >= (query.currentData?.total || 0) || query.isFetching} onClick={() => setPage(page + 1)}>Sau</Button>
      </div></>} />
  </div>;
}
