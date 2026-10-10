import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckCircleOutlined, CloseCircleOutlined, EditOutlined, SendOutlined, ShoppingCartOutlined } from '@ant-design/icons';

import { useCurrentRole } from '@shared/hooks';
import { Alert, Button, Card, Dialog, EmptyState, Input, Loader, PageHeader, Result, Table, Tag, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import { ownerStore } from '../../../ownerStore';
import type { ReplenishmentItem, ReplenishmentOrder } from '../../../ownerTypes';
import { ReplenishmentDraftEditor } from '../components/ReplenishmentDraftEditor';
import { eligiblePurchaseLines, formatQuantity, replenishmentStatusLabels } from '../components/replenishmentUtils';
import { CreatePurchaseOrdersDialog } from './components/CreatePurchaseOrdersDialog';

export function ReplenishmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === 'owner';
  const isAccountant = role === 'accountant';
  const [order, setOrder] = useState<ReplenishmentOrder>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvedQtys, setApprovedQtys] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      try {
        const loaded = id ? ownerStore.getReplenishmentById(id) : undefined;
        if (cancelled) return;
        setOrder(loaded);
        setApprovedQtys(Object.fromEntries((loaded?.items || []).map((line) => [line.id, line.approvedQty ?? line.requestedQty])));
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Không thể tải yêu cầu.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [id]);

  const reloadOrder = () => {
    if (id) setOrder(ownerStore.getReplenishmentById(id));
  };

  const handleApprove = () => {
    if (!isOwner || order?.status !== 'pending') return;
    try {
      ownerStore.approveReplenishment(order.id, notes.trim(), approvedQtys);
      reloadOrder();
      setApproveOpen(false);
      setError('');
      message.success('Đã duyệt yêu cầu và chuyển cho kế toán lập đơn mua hàng.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể duyệt yêu cầu.');
      setApproveOpen(false);
    }
  };

  const handleReject = () => {
    if (!isOwner || order?.status !== 'pending') return;
    if (!rejectionReason.trim()) {
      message.error('Nhập lý do từ chối yêu cầu.');
      return;
    }
    try {
      ownerStore.rejectReplenishment(order.id, rejectionReason.trim());
      reloadOrder();
      setRejectOpen(false);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể từ chối yêu cầu.');
      setRejectOpen(false);
    }
  };

  const handleSubmit = () => {
    if (!isAccountant || order?.status !== 'draft') return;
    try {
      ownerStore.submitReplenishment(order.id);
      reloadOrder();
      setSubmitOpen(false);
      setError('');
      message.success('Đã gửi yêu cầu cho chủ cửa hàng duyệt.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể gửi duyệt.');
      setSubmitOpen(false);
    }
  };

  if (loading) return <Loader />;
  if (!order) return <Result status={error ? 'error' : '404'} title={error || 'Không tìm thấy yêu cầu bổ sung'} extra={<Button onClick={() => navigate('/replenishments')}>Về danh sách</Button>} />;

  const canApprove = isOwner && order.status === 'pending';
  const canEdit = isAccountant && order.status === 'draft';
  const eligibleLines = eligiblePurchaseLines(order);
  const totalQty = order.items.reduce((sum, line) => sum + (canApprove ? approvedQtys[line.id] ?? line.requestedQty : line.approvedQty ?? line.requestedQty), 0);
  const totalSqm = order.items.reduce((sum, line) => sum + (canApprove ? approvedQtys[line.id] ?? line.requestedQty : line.approvedQty ?? line.requestedQty) * (line.sqmPerBox || 1), 0);
  const estimatedCost = order.items.reduce((sum, line) => sum + (canApprove ? approvedQtys[line.id] ?? line.requestedQty : line.approvedQty ?? line.requestedQty) * (line.sqmPerBox || 1) * (line.estUnitPrice || 0), 0);

  const columns: ColumnsType<ReplenishmentItem> = [
    { title: 'Sản phẩm', key: 'product', width: 250, render: (_, line) => <div className="space-y-2"><strong className="text-brand">{line.productSku}</strong><div>{line.productName}</div><div className="text-xs text-text-muted">{line.colorTone || 'Chưa yêu cầu tone'} · {line.calibre || 'Chưa yêu cầu cỡ'}</div></div> },
    { title: 'Tồn kho', key: 'stock', width: 180, render: (_, line) => <div>Tồn: {line.currentStockSqm} m²<div className="text-text-muted">Tối thiểu: {line.minStockSqm} m²</div></div> },
    { title: 'SL đề xuất', key: 'requested', width: 180, render: (_, line) => formatQuantity(line, line.requestedQty) },
    { title: 'SL đã duyệt', key: 'approved', width: 220, render: (_, line) => canApprove ? <div className="space-y-2"><Input type="number" min={0} step={1} aria-label={`Số lượng duyệt ${line.productSku}`} value={approvedQtys[line.id] ?? line.requestedQty} onChange={(event) => { const quantity = Number(event.target.value); if (Number.isInteger(quantity) && quantity >= 0) setApprovedQtys((previous) => ({ ...previous, [line.id]: quantity })); }} /><div className="text-xs text-text-muted">{formatQuantity(line, approvedQtys[line.id] ?? line.requestedQty)}</div></div> : line.approvedQty === undefined ? 'Chưa duyệt' : formatQuantity(line, line.approvedQty) },
    { title: 'NCC đề xuất', dataIndex: 'supplierName', key: 'supplier', width: 200, render: (value?: string) => value || 'Chưa chọn' },
    { title: 'Ghi chú / PO', key: 'notes', width: 180, render: (_, line) => <div className="space-y-2"><span>{line.notes || '—'}</span>{line.purchaseOrderId && <Button variant="link" size="sm" onClick={() => navigate(`/purchase-orders/${line.purchaseOrderId}`)}>Xem PO</Button>}</div> },
  ];

  return <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 p-6">
    <Button variant="ghost" leftIcon={<ArrowLeftOutlined />} onClick={() => navigate('/replenishments')}>Quay lại danh sách</Button>
    <PageHeader title={order.code} subtitle={`Yêu cầu bổ sung hàng · ${order.warehouseName}`} breadcrumbItems={[{ title: 'Bổ sung hàng', path: '/replenishments' }, order.code]} />
    {error && <Alert type="error" message={error} showIcon />}
    <Card>
      <div className="flex flex-col justify-between gap-6 sm:flex-row">
        <div className="space-y-4">
          <Tag className={order.status === 'rejected' ? 'text-status-error' : 'text-brand'}>{replenishmentStatusLabels[order.status]}</Tag>
          <p>Người tạo: <strong>{order.createdBy}</strong> · Ngày tạo: {order.createdAt}</p>
          {order.approvedBy && <p>Người duyệt: <strong>{order.approvedBy}</strong> · Ngày duyệt: {order.approvedAt}</p>}
          <p className="text-text-secondary">{order.notes || 'Chưa có ghi chú.'}</p>
          {order.approvalNotes && <p>Ghi chú phê duyệt: {order.approvalNotes}</p>}
        </div>
        <div className="flex flex-wrap items-start gap-4">
          {canApprove && <><Button variant="danger-outline" leftIcon={<CloseCircleOutlined />} onClick={() => setRejectOpen(true)}>Từ chối</Button><Button leftIcon={<CheckCircleOutlined />} onClick={() => setApproveOpen(true)}>Phê duyệt</Button></>}
          {canEdit && <><Button variant="outline" leftIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>Sửa</Button><Button leftIcon={<SendOutlined />} onClick={() => setSubmitOpen(true)}>Gửi duyệt</Button></>}
          {isAccountant && eligibleLines.length > 0 && <Button leftIcon={<ShoppingCartOutlined />} onClick={() => setPurchaseOpen(true)}>Tạo đơn mua hàng</Button>}
        </div>
      </div>
    </Card>
    {order.rejectionReason && <Alert type="error" message="Lý do từ chối" description={order.rejectionReason} showIcon />}
    <div className="grid gap-6 sm:grid-cols-3">
      <Card><p className="text-text-muted">Số dòng hàng</p><strong className="text-xl text-brand">{order.items.length}</strong></Card>
      <Card><p className="text-text-muted">Số lượng</p><strong className="text-xl text-brand">{totalQty.toLocaleString('vi-VN')} hộp · {totalSqm.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²</strong></Card>
      <Card><p className="text-text-muted">Dự toán ngân sách</p><strong className="text-xl text-brand">{formatCurrency(estimatedCost)}</strong></Card>
    </div>
    <Card title="Dòng hàng" className="min-w-0 overflow-hidden">
      {canApprove && <p className="mb-6 text-text-secondary">Nhập số lượng duyệt trên từng dòng; số lượng 0 loại dòng khỏi việc tạo PO.</p>}
      <Table columns={columns} dataSource={order.items} rowKey="id" pagination={false} scroll={{ x: 1180 }} locale={{ emptyText: <EmptyState description="Chưa có dòng hàng" /> }} />
    </Card>
    {Boolean(order.purchaseOrders?.length) && <Card title="Đơn mua hàng đã tạo"><div className="flex flex-wrap gap-4">{order.purchaseOrders?.map((purchaseOrder) => <Button key={purchaseOrder.id} variant="outline" onClick={() => navigate(`/purchase-orders/${purchaseOrder.id}`)}>{purchaseOrder.code}</Button>)}</div></Card>}
    {canEdit && editOpen && <Dialog open onClose={() => setEditOpen(false)} title="Sửa yêu cầu bổ sung" width={880} footer={null} destroyOnHidden><ReplenishmentDraftEditor order={order} onCancel={() => setEditOpen(false)} onSaved={(saved) => { setOrder(saved); setEditOpen(false); message.success(saved.status === 'pending' ? 'Đã gửi duyệt.' : 'Đã lưu nháp.'); }} /></Dialog>}
    {isAccountant && purchaseOpen && <CreatePurchaseOrdersDialog order={order} onClose={() => setPurchaseOpen(false)} onCreated={reloadOrder} />}
    <Dialog open={canApprove && approveOpen} onClose={() => setApproveOpen(false)} title="Xác nhận phê duyệt" footer={<div className="flex justify-end gap-4"><Button variant="outline" onClick={() => setApproveOpen(false)}>Huỷ</Button><Button onClick={handleApprove}>Xác nhận duyệt</Button></div>}>
      <div className="space-y-6 py-4"><p>Phê duyệt {totalQty} hộp · {totalSqm.toLocaleString('vi-VN')} m². Dự toán: <strong>{formatCurrency(estimatedCost)}</strong>.</p><Input.TextArea aria-label="Ghi chú phê duyệt" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Ghi chú cho kế toán" /></div>
    </Dialog>
    <Dialog open={canApprove && rejectOpen} onClose={() => setRejectOpen(false)} title="Từ chối yêu cầu" footer={<div className="flex justify-end gap-4"><Button variant="outline" onClick={() => setRejectOpen(false)}>Huỷ</Button><Button variant="danger" onClick={handleReject}>Xác nhận từ chối</Button></div>}>
      <div className="space-y-6 py-4"><p>Nhập lý do từ chối để người tạo yêu cầu xử lý.</p><Input.TextArea aria-label="Lý do từ chối" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} rows={3} maxLength={500} /></div>
    </Dialog>
    <Dialog open={canEdit && submitOpen} onClose={() => setSubmitOpen(false)} title="Gửi yêu cầu cho chủ cửa hàng duyệt" footer={<div className="flex justify-end gap-4"><Button variant="outline" onClick={() => setSubmitOpen(false)}>Huỷ</Button><Button onClick={handleSubmit}>Xác nhận gửi duyệt</Button></div>}>
      <p className="py-4">Yêu cầu {order.code} gồm {order.items.length} dòng hàng sẽ chuyển sang Chờ duyệt.</p>
    </Dialog>
  </div>;
}
