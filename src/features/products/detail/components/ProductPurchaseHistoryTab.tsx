import { memo, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdvancedSearchDrawer, Button, Card, EmptyState, Form, Input, SearchFilterInput, Select, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';

export interface PurchaseHistoryItem {
  key: string;
  poId: string;
  date: string;
  poCode: string;
  supplier: string;
  qty: string;
  unitPrice: number;
  receivedQty: string;
  status: string;
}

export interface ProductPurchaseHistoryTabProps {
  purchaseHistory: PurchaseHistoryItem[];
  formatVND: (num: number) => string;
}

const EMPTY_FILTERS = { supplier: '', from: '', to: '' };

export const ProductPurchaseHistoryTab = memo(({ purchaseHistory, formatVND }: ProductPurchaseHistoryTabProps) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [open, setOpen] = useState(false);
  const supplierOptions = useMemo(() => [...new Set(purchaseHistory.map((item) => item.supplier))].map((supplier) => ({ value: supplier, label: supplier })), [purchaseHistory]);
  const filtered = useMemo(() => purchaseHistory.filter((item) =>
    (!filters.supplier || item.supplier === filters.supplier)
    && (!filters.from || item.date >= filters.from)
    && (!filters.to || item.date <= filters.to)
    && (!query || item.poCode.toLowerCase().includes(query.toLowerCase())),
  ), [purchaseHistory, filters, query]);
  const columns: ColumnsType<PurchaseHistoryItem> = useMemo(() => [
    { title: 'Mã PO', key: 'poCode', width: 170, render: (_, item) => <Button variant="link" className="p-0!" onClick={() => navigate(`/purchase-orders/${item.poId}`)}>{item.poCode}</Button> },
    { title: 'Nhà cung cấp', dataIndex: 'supplier', key: 'supplier', width: 180 },
    { title: 'Ngày đặt', key: 'date', width: 120, render: (_, item) => item.date.split('-').reverse().join('/') },
    { title: 'SL đặt', dataIndex: 'qty', key: 'qty', width: 170 },
    { title: 'Đơn giá (đ/m²)', dataIndex: 'unitPrice', key: 'unitPrice', width: 150, align: 'right', render: (price: number) => formatVND(price) },
    { title: 'SL đã nhận', dataIndex: 'receivedQty', key: 'received', width: 170 },
    { title: 'Trạng thái', key: 'status', width: 150, render: (_, item) => <Tag>{item.status}</Tag> },
  ], [formatVND, navigate]);

  return <Card>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="font-semibold">Lịch sử mua hàng</h3>
      <SearchFilterInput className="max-w-full" value={query} onChange={setQuery} placeholder="Tìm mã đơn mua hàng" hasActiveFilter={Boolean(filters.supplier || filters.from || filters.to)} onOpenFilter={() => { setDraft(filters); setOpen(true); }} />
    </div>
    <div className="mt-4 flex flex-wrap gap-2">
      {query && <Tag closable onClose={() => setQuery('')}>Tìm: {query}</Tag>}
      {filters.supplier && <Tag closable onClose={() => setFilters({ ...filters, supplier: '' })}>NCC: {filters.supplier}</Tag>}
      {filters.from && <Tag closable onClose={() => setFilters({ ...filters, from: '' })}>Từ: {filters.from}</Tag>}
      {filters.to && <Tag closable onClose={() => setFilters({ ...filters, to: '' })}>Đến: {filters.to}</Tag>}
    </div>
    <Table className="mt-6" columns={columns} dataSource={filtered} rowKey="key" scroll={{ x: 'max-content' }} pagination={false} locale={{ emptyText: <EmptyState description="Không có lịch sử mua phù hợp" /> }} />
    <AdvancedSearchDrawer open={open} onClose={() => setOpen(false)} onApply={() => setFilters(draft)} onReset={() => { setFilters(EMPTY_FILTERS); setDraft(EMPTY_FILTERS); }}>
      <Form layout="vertical">
        <Form.Item label="Nhà cung cấp"><Select allowClear options={supplierOptions} value={draft.supplier || undefined} onChange={(supplier) => setDraft({ ...draft, supplier: supplier ?? '' })} /></Form.Item>
        <Form.Item label="Ngày đặt từ"><Input type="date" aria-label="Ngày đặt từ" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></Form.Item>
        <Form.Item label="Ngày đặt đến"><Input type="date" aria-label="Ngày đặt đến" min={draft.from} value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></Form.Item>
      </Form>
    </AdvancedSearchDrawer>
  </Card>;
});

ProductPurchaseHistoryTab.displayName = 'ProductPurchaseHistoryTab';
