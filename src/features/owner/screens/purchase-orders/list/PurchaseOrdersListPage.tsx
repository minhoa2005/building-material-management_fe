import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DownloadOutlined, ShoppingOutlined } from '@ant-design/icons';
import {
  AdvancedSearchDrawer, Alert, Button, Card, Checkbox, EmptyState, Form, Input,
  PageHeader, SearchFilterInput, Select, Table, Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { downloadCsv } from '@shared/lib/download';
import { formatCurrency } from '@shared/lib/format';
import { ownerStore } from '@features/owner/ownerStore';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import { PURCHASE_ORDER_STATUS_LABELS, type PurchaseOrder } from '@features/owner/purchaseOrderTypes';

interface Filters {
  supplier: string;
  status: string;
  orderedFrom: string;
  orderedTo: string;
  deliveryFrom: string;
  deliveryTo: string;
  overdue: boolean;
  remaining: boolean;
}

const EMPTY_FILTERS: Filters = {
  supplier: '', status: '', orderedFrom: '', orderedTo: '', deliveryFrom: '', deliveryTo: '', overdue: false, remaining: false,
};
const statusOptions = Object.entries(PURCHASE_ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const quantities = (order: PurchaseOrder) => ({
  ordered: order.items.reduce((sum, item) => sum + item.qtyBoxes, 0),
  received: order.items.reduce((sum, item) => sum + item.receivedBoxes, 0),
  orderedSqm: order.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox, 0),
  receivedSqm: order.items.reduce((sum, item) => sum + item.receivedBoxes * item.sqmPerBox, 0),
});
const totalAmount = (order: PurchaseOrder) => order.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox * item.unitPrice, 0);
const isOutstanding = (order: PurchaseOrder) => order.status !== 'cancelled' && order.status !== 'completed' && quantities(order).received < quantities(order).ordered;

export const PurchaseOrdersListPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = useCurrentRole();
  const isWarehouse = role === 'warehouse';
  const assignedWarehouseName = ownerStore.getWarehouses().find((warehouse) => warehouse.id === getCurrentUser()?.warehouseId)?.name;
  const [data] = useState(() => {
    try {
      return { orders: purchaseOrderStore.getOrders(), error: '' };
    } catch {
      return { orders: [] as PurchaseOrder[], error: 'Không thể tải đơn mua hàng. Vui lòng tải lại trang.' };
    }
  });
  const suppliers = useMemo(() => ownerStore.getSuppliers().map((supplier) => ({ value: supplier.id, label: supplier.name })), []);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(() => ({ ...EMPTY_FILTERS, supplier: searchParams.get('supplier') ?? '', remaining: isWarehouse }));
  const [draft, setDraft] = useState(filters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const today = new Date().toLocaleDateString('sv-SE');
  const filtered = useMemo(() => data.orders.filter((order) => {
    const q = query.trim().toLocaleLowerCase('vi');
    return (!isWarehouse || Boolean(assignedWarehouseName && ownerStore.getReplenishmentById(order.sourceRequestId)?.warehouseName === assignedWarehouseName))
      && (!q || order.code.toLocaleLowerCase('vi').includes(q) || order.items.some((item) => `${item.productSku} ${item.productName}`.toLocaleLowerCase('vi').includes(q)))
      && (!filters.supplier || order.supplierId === filters.supplier)
      && (!filters.status || order.status === filters.status)
      && (!filters.orderedFrom || order.orderedAt >= filters.orderedFrom)
      && (!filters.orderedTo || order.orderedAt <= filters.orderedTo)
      && (!filters.deliveryFrom || order.expectedDeliveryDate >= filters.deliveryFrom)
      && (!filters.deliveryTo || order.expectedDeliveryDate <= filters.deliveryTo)
      && (!filters.remaining || isOutstanding(order))
      && (!filters.overdue || (order.expectedDeliveryDate < today && isOutstanding(order)));
  }), [data.orders, query, filters, today, isWarehouse, assignedWarehouseName]);
  const columns: ColumnsType<PurchaseOrder> = useMemo(() => [
    {
      title: 'Mã PO', key: 'code', width: 190,
      render: (_, order) => <div>
        <Button variant="link" className="!p-0 font-mono" onClick={() => navigate(`/purchase-orders/${order.id}`)}>{order.code}</Button>
        {isWarehouse && ['confirmed', 'partially_received'].includes(order.status) && isOutstanding(order) && (
          <Button variant="link" size="sm" className="!p-0" onClick={() => navigate(`/purchase-orders/${order.id}?createReceipt=true`)}>Tạo phiếu nhập</Button>
        )}
      </div>,
    },
    { title: 'Nhà cung cấp', dataIndex: 'supplierName', key: 'supplier', width: 220 },
    {
      title: isWarehouse ? 'Ngày giao dự kiến' : 'Ngày đặt · Giao dự kiến', key: 'dates', width: 180,
      sorter: (a, b) => a.orderedAt.localeCompare(b.orderedAt),
      render: (_, order) => <div>
        {!isWarehouse && <div>{order.orderedAt.split('-').reverse().join('/')}</div>}
        <span className={order.expectedDeliveryDate < today && isOutstanding(order) ? 'text-status-error' : 'text-text-secondary'}>
          Giao: {order.expectedDeliveryDate.split('-').reverse().join('/')}
        </span>
      </div>,
    },
    { title: 'Số dòng', key: 'lines', width: 90, align: 'right', render: (_, order) => order.items.length },
    {
      title: isWarehouse ? 'SL còn lại' : 'Tổng tiền', key: 'amount', width: 170, align: 'right',
      render: (_, order) => {
        const qty = quantities(order);
        return isWarehouse ? `${qty.ordered - qty.received} hộp · ${(qty.orderedSqm - qty.receivedSqm).toLocaleString('vi-VN')} m²` : formatCurrency(totalAmount(order));
      },
    },
    {
      title: 'Đã nhận / Đặt', key: 'received', width: 180,
      render: (_, order) => {
        const qty = quantities(order);
        return <div>
          <div>{qty.received}/{qty.ordered} hộp</div>
          <div className="text-text-muted text-xs">{qty.receivedSqm.toLocaleString('vi-VN')}/{qty.orderedSqm.toLocaleString('vi-VN')} m²</div>
          <div className="mt-2 h-2 rounded bg-border-divider" role="progressbar" aria-label="Tỉ lệ đã nhận" aria-valuenow={qty.received} aria-valuemin={0} aria-valuemax={qty.ordered}>
            <div className="h-full rounded bg-brand" style={{ width: `${qty.ordered ? 100 * qty.received / qty.ordered : 0}%` }} />
          </div>
        </div>;
      },
    },
    { title: 'Trạng thái', key: 'status', width: 170, render: (_, order) => <Tag>{PURCHASE_ORDER_STATUS_LABELS[order.status]}</Tag> },
  ], [isWarehouse, navigate, today]);
  const activeFilters = Object.entries(filters).filter(([, value]) => Boolean(value));

  return <div className="mx-auto w-full min-w-0 max-w-[1200px] space-y-6 p-6">
    <PageHeader title="Đơn mua hàng" icon={<ShoppingOutlined />} subtitle="Theo dõi đơn đặt mua, tiến độ giao hàng và số lượng còn phải nhận." extra={
      !isWarehouse && <Button variant="outline" leftIcon={<DownloadOutlined />} onClick={() => downloadCsv([
        ['Mã PO', 'Nhà cung cấp', 'Ngày đặt', 'Ngày giao', 'Số dòng', 'Tổng tiền', 'Đã nhận (hộp)', 'Đặt (hộp)', 'Trạng thái'],
        ...filtered.map((order) => [order.code, order.supplierName, order.orderedAt, order.expectedDeliveryDate, order.items.length, totalAmount(order), quantities(order).received, quantities(order).ordered, PURCHASE_ORDER_STATUS_LABELS[order.status]]),
      ], 'don-mua-hang.csv')}>Xuất Excel</Button>
    } />
    {data.error ? <Alert type="error" title={data.error} action={<Button onClick={() => window.location.reload()}>Tải lại</Button>} /> : <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <span>{filtered.length} đơn mua hàng</span>
        <SearchFilterInput className="max-w-full" value={query} onChange={setQuery} placeholder="Tìm mã PO hoặc mã sản phẩm" hasActiveFilter={activeFilters.length > 0} onOpenFilter={() => { setDraft(filters); setDrawerOpen(true); }} />
      </div>
      {(query || activeFilters.length > 0) && <div className="mt-4 flex flex-wrap gap-2">
        {query && <Tag closable onClose={() => setQuery('')}>Tìm: {query}</Tag>}
        {activeFilters.map(([key, value]) => <Tag key={key} closable onClose={() => setFilters((current) => ({ ...current, [key]: typeof value === 'boolean' ? false : '' }))}>
          {key === 'supplier' ? `NCC: ${suppliers.find((supplier) => supplier.value === value)?.label ?? value}` : key === 'status' ? PURCHASE_ORDER_STATUS_LABELS[value as PurchaseOrder['status']] : key === 'overdue' ? 'Quá hạn giao' : key === 'remaining' ? 'Còn phải nhận' : `${({ orderedFrom: 'Đặt từ', orderedTo: 'Đặt đến', deliveryFrom: 'Giao từ', deliveryTo: 'Giao đến' } as Record<string, string>)[key]}: ${value}`}
        </Tag>)}
      </div>}
      <Table className="mt-6" columns={columns} dataSource={filtered} rowKey="id" scroll={{ x: 'max-content' }} pagination={{ pageSize: 10, showTotal: (total) => `${total} đơn mua hàng` }} locale={{ emptyText: <EmptyState description="Không có đơn mua hàng phù hợp" /> }} />
    </Card>}
    <AdvancedSearchDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onApply={() => setFilters(draft)} onReset={() => { setDraft(EMPTY_FILTERS); setFilters(EMPTY_FILTERS); }}>
      <Form layout="vertical">
        <Form.Item label="Nhà cung cấp"><Select allowClear value={draft.supplier || undefined} options={suppliers} onChange={(value) => setDraft({ ...draft, supplier: value ?? '' })} /></Form.Item>
        <Form.Item label="Trạng thái"><Select allowClear value={draft.status || undefined} options={statusOptions} onChange={(value) => setDraft({ ...draft, status: value ?? '' })} /></Form.Item>
        {!isWarehouse && <div className="grid grid-cols-2 gap-4">
          <Form.Item label="Ngày đặt từ"><Input type="date" aria-label="Ngày đặt từ" value={draft.orderedFrom} onChange={(event) => setDraft({ ...draft, orderedFrom: event.target.value })} /></Form.Item>
          <Form.Item label="Ngày đặt đến"><Input type="date" aria-label="Ngày đặt đến" min={draft.orderedFrom} value={draft.orderedTo} onChange={(event) => setDraft({ ...draft, orderedTo: event.target.value })} /></Form.Item>
        </div>}
        <div className="grid grid-cols-2 gap-4">
          <Form.Item label="Ngày giao từ"><Input type="date" aria-label="Ngày giao từ" value={draft.deliveryFrom} onChange={(event) => setDraft({ ...draft, deliveryFrom: event.target.value })} /></Form.Item>
          <Form.Item label="Ngày giao đến"><Input type="date" aria-label="Ngày giao đến" min={draft.deliveryFrom} value={draft.deliveryTo} onChange={(event) => setDraft({ ...draft, deliveryTo: event.target.value })} /></Form.Item>
        </div>
        <div className="flex flex-col gap-4">
          {!isWarehouse && <Checkbox checked={draft.overdue} onChange={(event) => setDraft({ ...draft, overdue: event.target.checked })}>Chỉ hiện PO quá hạn giao</Checkbox>}
          <Checkbox checked={draft.remaining} onChange={(event) => setDraft({ ...draft, remaining: event.target.checked })}>Chỉ PO còn phải nhận</Checkbox>
        </div>
      </Form>
    </AdvancedSearchDrawer>
  </div>;
};
