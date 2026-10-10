import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FileTextOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Alert, Button, Card, Dialog, EmptyState, Form, Input, PageHeader, Result, Table, Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { formatCurrency } from '@shared/lib/format';
import { ownerStore } from '@features/owner/ownerStore';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import { receiptDraftStore } from '@features/owner/receiptDraftStore';
import { PURCHASE_ORDER_STATUS_LABELS, type PurchaseOrderItem } from '@features/owner/purchaseOrderTypes';
import type { ReceiptDraftPreview } from '@features/owner/receiptDraftTypes';

const quantityLabel = (boxes: number, sqm: number) => `${boxes.toLocaleString('vi-VN')} hộp · ${sqm.toLocaleString('vi-VN')} m²`;

export const PurchaseOrderDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = useCurrentRole();
  const assignedWarehouse = ownerStore.getWarehouses().find((warehouse) => warehouse.id === getCurrentUser()?.warehouseId);
  const today = new Date().toLocaleDateString('sv-SE');
  const data = useMemo(() => {
    try {
      const order = purchaseOrderStore.getOrders().find((entry) => entry.id === id);
      const drafts = receiptDraftStore.getDrafts();
      return {
        order,
        source: order ? ownerStore.getReplenishmentById(order.sourceRequestId) : undefined,
        availableItems: order ? receiptDraftStore.getRemainingItems(order) : [],
        drafts: drafts.filter((draft) => draft.purchaseOrderId === id),
        error: '',
      };
    } catch {
      return { order: undefined, source: undefined, availableItems: [], drafts: [], error: 'Không thể tải đơn mua hàng và phiếu nhập nháp.' };
    }
  }, [id]);
  const [receiptOpen, setReceiptOpen] = useState(searchParams.get('createReceipt') === 'true');
  const [receivedAt, setReceivedAt] = useState(today);
  const [supplierDocumentNumber, setSupplierDocumentNumber] = useState('');
  const [deliveredBy, setDeliveredBy] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [preview, setPreview] = useState<ReceiptDraftPreview | null>(null);
  const [receiptError, setReceiptError] = useState('');

  if (data.error) return <Result status="error" title={data.error} extra={<Button onClick={() => window.location.reload()}>Tải lại</Button>} />;
  if (!data.order) return <Result status="404" title="Không tìm thấy đơn mua hàng" extra={<Button to="/purchase-orders">Về danh sách đơn mua hàng</Button>} />;
  const order = data.order;
  if (role === 'warehouse' && (!assignedWarehouse || assignedWarehouse.name !== data.source?.warehouseName)) {
    return <Result status="403" title="Đơn mua hàng thuộc kho khác với kho được phân công" extra={<Button to="/purchase-orders">Về danh sách</Button>} />;
  }
  const available = data.availableItems.filter((item) => item.remainingBoxes > 0);
  const canCreateReceipt = role === 'warehouse' && ['confirmed', 'partially_received'].includes(order.status) && available.length > 0 && Boolean(data.source?.warehouseName);
  const orderedBoxes = order.items.reduce((sum, item) => sum + item.qtyBoxes, 0);
  const orderedSqm = order.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox, 0);
  const receivedBoxes = order.items.reduce((sum, item) => sum + item.receivedBoxes, 0);
  const receivedSqm = order.items.reduce((sum, item) => sum + item.receivedBoxes * item.sqmPerBox, 0);
  const total = order.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox * item.unitPrice, 0);
  const columns: ColumnsType<PurchaseOrderItem> = [
    { title: 'Sản phẩm', key: 'product', width: 260, render: (_, item) => <div><div className="font-semibold">{item.productName}</div><div className="text-xs text-text-muted">{item.productSku}</div></div> },
    { title: 'Tone yêu cầu', dataIndex: 'colorTone', key: 'tone', width: 150, render: (tone) => tone || '—' },
    { title: 'SL đặt', key: 'ordered', width: 170, render: (_, item) => quantityLabel(item.qtyBoxes, item.qtyBoxes * item.sqmPerBox) },
    { title: 'SL đã nhận', key: 'received', width: 170, render: (_, item) => quantityLabel(item.receivedBoxes, item.receivedBoxes * item.sqmPerBox) },
    { title: 'SL còn lại', key: 'remaining', width: 170, render: (_, item) => quantityLabel(item.qtyBoxes - item.receivedBoxes, (item.qtyBoxes - item.receivedBoxes) * item.sqmPerBox) },
    { title: 'Đơn giá / m²', key: 'price', align: 'right', width: 150, render: (_, item) => formatCurrency(item.unitPrice) },
    { title: 'Thành tiền', key: 'total', align: 'right', width: 170, render: (_, item) => formatCurrency(item.qtyBoxes * item.sqmPerBox * item.unitPrice) },
  ];
  const receiptInput = {
    purchaseOrderId: order.id, receivedAt, supplierDocumentNumber, deliveredBy,
    quantities: Object.fromEntries(available.map((item) => [item.id, quantities[item.id] ?? item.remainingBoxes])),
  };
  const closeReceipt = () => { setReceiptOpen(false); setPreview(null); setReceiptError(''); };
  const reviewReceipt = () => {
    try {
      setPreview(receiptDraftStore.previewDraft(receiptInput));
      setReceiptError('');
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Không thể tạo phiếu nhập.');
    }
  };
  const saveReceipt = () => {
    if (role !== 'warehouse' || !preview) return;
    try {
      const draft = receiptDraftStore.createDraft(receiptInput);
      closeReceipt();
      navigate(`/receipts/${draft.id}`);
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Không thể lưu phiếu nhập.');
    }
  };

  return <div className="mx-auto w-full min-w-0 max-w-[1200px] space-y-6 p-6">
    <PageHeader title={order.code} icon={<FileTextOutlined />} subtitle={order.supplierName} breadcrumbItems={[{ title: 'Đơn mua hàng', path: '/purchase-orders' }, order.code]} extra={
      canCreateReceipt && <Button leftIcon={<PlusOutlined />} onClick={() => { setQuantities({}); setPreview(null); setReceiptError(''); setReceiptOpen(true); }}>Tạo phiếu nhập từ PO</Button>
    } />
    <Card>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div><div className="text-text-muted">Trạng thái</div><Tag className="mt-2 border-border-brand bg-brand-light text-brand">{PURCHASE_ORDER_STATUS_LABELS[order.status]}</Tag></div>
        <div><div className="text-text-muted">Ngày đặt · Ngày giao dự kiến</div><div className="mt-2">{order.orderedAt.split('-').reverse().join('/')} · {order.expectedDeliveryDate.split('-').reverse().join('/')}</div></div>
        <div><div className="text-text-muted">Điều khoản thanh toán</div><div className="mt-2">{order.paymentTerms}</div></div>
        <div><div className="text-text-muted">Tổng tiền hàng</div><div className="mt-2 font-semibold text-brand">{formatCurrency(total)}</div></div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2"><span className="text-text-muted">Yêu cầu bổ sung nguồn:</span><Button variant="link" to={`/replenishments/${order.sourceRequestId}`}>{order.sourceRequestCode}</Button></div>
    </Card>
    <div className="grid gap-6 sm:grid-cols-3">
      {[
        ['Tổng đặt', quantityLabel(orderedBoxes, orderedSqm)],
        ['Đã nhận', quantityLabel(receivedBoxes, receivedSqm)],
        ['Còn phải nhận', quantityLabel(orderedBoxes - receivedBoxes, orderedSqm - receivedSqm)],
      ].map(([label, value]) => <Card key={label}><div className="text-text-muted">{label}</div><div className="mt-2 font-semibold text-brand">{value}</div></Card>)}
    </div>
    <Card title="Dòng hàng">
      <Table columns={columns} dataSource={order.items} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} locale={{ emptyText: <EmptyState description="Đơn mua hàng chưa có dòng hàng" /> }} />
    </Card>
    {data.drafts.length > 0 && <Card title="Phiếu nhập nháp liên quan">
      <div className="space-y-4">
        {data.drafts.map((draft) => <div key={draft.id} className="flex flex-wrap items-center justify-between gap-4">
          <div><Button variant="link" to={`/receipts/${draft.id}`}>{draft.code}</Button><Tag>Nháp</Tag></div>
          <span>{draft.warehouseName} · {draft.receivedAt.split('-').reverse().join('/')}</span>
          <span>{quantityLabel(draft.items.reduce((sum, item) => sum + item.qtyBoxes, 0), draft.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox, 0))}</span>
        </div>)}
        <p className="text-text-muted">Số lượng đã có trong phiếu nháp được giữ lại để tránh lập phiếu trùng.</p>
      </div>
    </Card>}
    {role === 'warehouse' && ['confirmed', 'partially_received'].includes(order.status) && !data.source?.warehouseName && <Alert type="error" title="Yêu cầu bổ sung nguồn chưa có kho nhận. Vui lòng kiểm tra trước khi lập phiếu nhập." />}
    <Dialog open={canCreateReceipt && receiptOpen} onClose={closeReceipt} title={preview ? 'Xác nhận tạo phiếu nhập nháp' : 'Tạo phiếu nhập từ PO'} width={760} footer={
      <div className="flex justify-end gap-4">
        <Button variant="outline" onClick={preview ? () => { setPreview(null); setReceiptError(''); } : closeReceipt}>{preview ? 'Quay lại' : 'Huỷ'}</Button>
        <Button onClick={preview ? saveReceipt : reviewReceipt}>{preview ? 'Xác nhận tạo phiếu' : 'Xem lại phiếu'}</Button>
      </div>
    }>
      <div className="space-y-6">
        {receiptError && <Alert type="error" title={receiptError} />}
        {preview ? <div className="space-y-4">
          <p>{preview.purchaseOrderCode} · {preview.supplierName}</p>
          <p>Kho nhận: <strong>{preview.warehouseName}</strong> · Ngày nhận: <strong>{preview.receivedAt.split('-').reverse().join('/')}</strong></p>
          <p>Chứng từ NCC: {preview.supplierDocumentNumber || '—'} · Người giao: {preview.deliveredBy || '—'}</p>
          {preview.items.map((item) => <div key={item.purchaseOrderItemId} className="flex justify-between gap-4"><span>{item.productName}</span><strong>{quantityLabel(item.qtyBoxes, item.qtyBoxes * item.sqmPerBox)}</strong></div>)}
        </div> : <Form layout="vertical">
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Form.Item label="Kho nhận"><Input value={data.source?.warehouseName ?? ''} readOnly aria-label="Kho nhận" /></Form.Item>
            <Form.Item label="Ngày nhận" required><Input type="date" value={receivedAt} max={today} aria-label="Ngày nhận" onChange={(event) => setReceivedAt(event.target.value)} /></Form.Item>
            <Form.Item label="Số chứng từ NCC"><Input value={supplierDocumentNumber} onChange={(event) => setSupplierDocumentNumber(event.target.value)} /></Form.Item>
            <Form.Item label="Người giao"><Input value={deliveredBy} onChange={(event) => setDeliveredBy(event.target.value)} /></Form.Item>
          </div>
          <Table dataSource={available} rowKey="id" pagination={false} scroll={{ x: 'max-content' }} columns={[
            { title: 'Sản phẩm', key: 'product', render: (_, item) => <div>{item.productName}<div className="text-xs text-text-muted">{item.productSku}</div></div> },
            { title: 'Còn lập phiếu', key: 'remaining', width: 170, render: (_, item) => quantityLabel(item.remainingBoxes, item.remainingBoxes * item.sqmPerBox) },
            { title: 'SL nhận (hộp)', key: 'quantity', width: 150, render: (_, item) => <Input type="number" min={0} max={item.remainingBoxes} step={1} value={quantities[item.id] ?? item.remainingBoxes} aria-label={`Số hộp nhận ${item.productSku}`} onChange={(event) => setQuantities({ ...quantities, [item.id]: Number(event.target.value) })} /> },
          ]} />
        </Form>}
      </div>
    </Dialog>
  </div>;
};
