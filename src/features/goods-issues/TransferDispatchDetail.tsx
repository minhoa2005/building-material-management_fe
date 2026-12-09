import { warehouseTransfersVisible } from '@config/salesVisibility';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { CheckCircleOutlined, CloseCircleOutlined, EditOutlined, ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Table, DetailPageSkeleton, type ColumnsType } from '@shared/ui';
import { CartonQtyInput, EmptyState, MovementStatus, PageContainer, PageHeader, SectionCard } from '@shared/components';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useDispatchReceiptSourceQuery, useUpdateDraftDispatchMutation, type TransferLine } from '@features/transfers/live/api';
import { CancelDispatchDialog } from '@features/transfers/live/CancelDispatchDialog';
import { stackedQuantity } from '@features/transfers/live/quantityDisplay';
import { VoucherExport } from '@shared/components/VoucherExport';
import { issueStatuses, errorText } from './presentation';

type DispatchItem = {
  _id: string; productNameSnapshot?: string; lotLabel?: string; lotLabelSnapshot?: string; qtyBase?: string; baseUnitSnapshot?: string;
  piecesPerCarton?: string; sourceLocationCode?: string;
};
type DispatchDetail = {
  _id: string; documentNo: string; workflowStatus: string; version: number; createdAt?: string; createdBy?: string; cancelReason?: string;
  sourceWarehouse?: { name: string }; destinationWarehouse?: { name: string }; transferRequest?: { id: string; documentNo: string };
  header?: { requestId?: string };
  items?: DispatchItem[];
};

// Same pack display as the transfer screens: cartons on top, pieces underneath.
const asLine = (item: DispatchItem, packagingName:string) => ({ enteredUnit: packagingName, baseUnit: item.baseUnitSnapshot, baseUnitsPerUnit: item.piecesPerCarton }) as TransferLine;
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
const packSize = (item: DispatchItem) => Number(item.piecesPerCarton) > 1 ? item.piecesPerCarton : undefined;

/**
 * Detail of a transfer dispatch (PXĐC) opened from "Phiếu xuất kho" (30/11/2026). While it is a draft, its creator can
 * change the quantity per line in cartons or cancel it; the server keeps the approval cap and stock reservations.
 */
export function TransferDispatchDetail({ id }: { id: string }) {
  const {name: packagingName} = usePackagingUnit();

  const query = useDispatchReceiptSourceQuery(id);
  const canDispatch = useHasPermission('stock_transfer:dispatch');
  const [update, updateState] = useUpdateDraftDispatchMutation();
  const retry = useRetryableCommand();
  const [cancelling, setCancelling] = useState(false);
  const [editing, setEditing] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const doc = query.currentData as DispatchDetail | undefined;
  if (query.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải phiếu xuất điều chuyển…" />;
  if (!doc) {
    return (
      <PageContainer>
        <Alert type="error" showIcon title={errorText(query.error)} />
        <div><Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button></div>
      </PageContainer>
    );
  }
  const items = doc.items ?? [];
  // The server lets only the creator change or cancel a draft dispatch.
  const isCreator = !doc.createdBy || doc.createdBy === getCurrentUser()?.id;
  const canChange = canDispatch && doc.workflowStatus === 'DRAFT' && isCreator;
  const busy = updateState.isLoading;
  const locked = busy || retry.uncertain;
  // New request ids are their document codes, so header.requestId can stand in when the server sends no transferRequest.
  const request = doc.transferRequest ?? (doc.header?.requestId ? { id: doc.header.requestId, documentNo: doc.header.requestId } : undefined);

  const startEdit = () => {
    setQuantities(Object.fromEntries(items.map(item => [item._id, item.qtyBase ?? ''])));
    setError(''); setSaved(false); setEditing(true);
  };
  const save = async () => {
    const lines = items.map(item => ({ lineId: item._id, qtyBase: (quantities[item._id] ?? '').trim() || '0' }));
    if (!lines.some(line => Number(line.qtyBase) > 0)) { setError('Phiếu cần ít nhất một dòng lớn hơn 0. Nếu không xuất nữa, hãy hủy phiếu.'); return; }
    setError('');
    try {
      await retry.run('update-dispatch', { id: doc._id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: doc.version, lines } }, payload => update(payload).unwrap());
      setEditing(false); setSaved(true);
      void query.refetch();
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  const columns: ColumnsType<DispatchItem> = [
    { title: 'STT', key: 'index', width: 56, align: 'right', render: (_v, _r, index) => <span className="tabular-nums text-text-secondary">{index + 1}</span> },
    { title: 'Sản phẩm', key: 'product', render: (_v, item) => <span className="font-semibold text-text-main">{item.productNameSnapshot ?? '—'}</span> },
    { title: 'Lô', key: 'lot', render: (_v, item) => <span className="tabular-nums">{item.lotLabel || item.lotLabelSnapshot || '—'}</span> },
    { title: 'Vị trí lấy hàng', key: 'location', render: (_v, item) => item.sourceLocationCode ?? '—' },
    { title: 'Số lượng', key: 'qty', align: 'right', render: (_v, item) => editing
      ? <div className="flex justify-end"><CartonQtyInput cartonOnly value={quantities[item._id] ?? ''} perCarton={packSize(item)} baseUnit={item.baseUnitSnapshot || 'đơn vị gốc'}
          label={`Số lượng xuất ${item.productNameSnapshot ?? ''} tại ${item.sourceLocationCode ?? ''}`} disabled={locked}
          onChange={value => setQuantities(current => ({ ...current, [item._id]: value }))} /></div>
      : stackedQuantity(item.qtyBase, asLine(item, packagingName), 'tabular-nums text-text-main', undefined, packagingName) },
  ];
  return (
    <PageContainer>
      <PageHeader
        title={doc.documentNo}
        subtitle="Phiếu xuất điều chuyển giữa hai kho."
        icon={<ExportOutlined />}
        breadcrumbItems={[{ title: 'Phiếu xuất kho', path: '/goods-issues' }, doc.documentNo]}
        extra={<>
          <VoucherExport data={{ number: doc.documentNo, date: doc.createdAt, status: issueStatuses[doc.workflowStatus] || doc.workflowStatus,
            partyLabel: 'Kho nhận', party: doc.destinationWarehouse?.name, note: doc.sourceWarehouse?.name && 'Xuất từ kho ' + doc.sourceWarehouse.name,
            lines: items.map(item => ({ id: item._id, name: item.productNameSnapshot, quantity: item.qtyBase, unit: item.baseUnitSnapshot, note: item.lotLabel || item.lotLabelSnapshot })),
          }}/>
          <Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button>
          <Button variant="outline" leftIcon={<ReloadOutlined aria-hidden />} disabled={editing} onClick={() => void query.refetch()}>Làm mới</Button>
          {canChange && !editing && <Button variant="primary" leftIcon={<EditOutlined aria-hidden />} onClick={startEdit}>Sửa số lượng</Button>}
          {canChange && !editing && <Button variant="danger-outline" leftIcon={<CloseCircleOutlined aria-hidden />} onClick={() => setCancelling(true)}>Hủy phiếu</Button>}
        </>}
      />
      {query.error && <Alert type="warning" title="Chưa tải được bản mới nhất. Dữ liệu đang hiển thị là lần tải trước." />}
      {saved && <Alert type="success" showIcon title="Đã cập nhật số lượng phiếu xuất. Phần giữ hàng và nhiệm vụ lấy hàng đã theo số mới." />}
      <SectionCard className="mb-0!" title={<div className="flex items-center gap-3"><h2 className="m-0 text-base font-semibold text-text-main">Thông tin chung</h2><MovementStatus status={doc.workflowStatus} /></div>}>
        <dl className="m-0 grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            { label: 'Kho xuất', value: <span className="font-semibold text-text-main">{doc.sourceWarehouse?.name ?? '—'}</span> },
            { label: 'Kho nhận', value: <span className="font-semibold text-text-brand">{doc.destinationWarehouse?.name ?? '—'}</span> },
            { label: 'Yêu cầu điều chuyển', value: request
              && warehouseTransfersVisible ? <Button variant="link" className="h-auto p-0" to={'/transfers/' + encodeURIComponent(request.id)}>{request.documentNo}</Button> : request?.documentNo ?? '—' },
            { label: 'Ngày lập', value: dateTime(doc.createdAt) },
            ...(doc.cancelReason ? [{ label: 'Lý do hủy', value: doc.cancelReason }] : []),
          ].map(item => (
            <div key={item.label} className="min-w-0">
              <dt className="text-sm font-medium text-text-secondary">{item.label}</dt>
              <dd className="m-0 mt-1 wrap-anywhere text-sm font-medium text-text-main">{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 border-t border-border-divider pt-5">
          <h3 className="m-0 mb-3 text-sm font-semibold text-text-main">Hàng hóa xuất</h3>
          {editing && <p className="m-0 mb-3 text-sm text-text-secondary">Nhập số {packagingName.toLocaleLowerCase('vi')} muốn xuất cho từng ô. Để 0 nếu không lấy ở ô đó nữa; tổng không vượt lượng được duyệt và tồn của ô.</p>}
          <Table<DispatchItem> rowKey="_id" columns={columns} dataSource={items} pagination={false} scroll={{ x: 'max-content' }}
            locale={{ emptyText: <EmptyState variant="simple" description="Không có dòng hàng." /> }} />
          {editing && (
            <div className="mt-4 space-y-3">
              {error && <Alert type="error" showIcon title={error} />}
              {retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại sẽ kiểm tra đúng lần lưu đã gửi." />}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" disabled={locked} className="w-full sm:w-auto" onClick={() => { setEditing(false); setError(''); }}>Hủy chỉnh sửa</Button>
                <Button variant="primary" loading={busy} disabled={busy} leftIcon={<CheckCircleOutlined aria-hidden />} className="w-full sm:w-auto" onClick={() => void save()}>
                  {retry.uncertain ? 'Kiểm tra / thử lại' : 'Lưu số lượng'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </SectionCard>
      <CancelDispatchDialog
        dispatch={cancelling ? { id: String(doc._id), documentNo: doc.documentNo, version: doc.version } : null}
        onClose={() => setCancelling(false)}
        onDone={() => { setCancelling(false); void query.refetch(); }}
      />
    </PageContainer>
  );
}
