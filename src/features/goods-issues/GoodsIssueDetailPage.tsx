import { isGoodsIssueKindVisible } from '@config/salesVisibility';
import { useRef, useState, type ReactNode } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { TransferDispatchDetail } from './TransferDispatchDetail';
import { Alert, Button, Descriptions, Input, Modal, Select, Table, Tag, Typography, DetailPageSkeleton } from '@shared/ui';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { IssueVoucher } from './IssueVoucher';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useHasPermission } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useGoodsIssueQuery, useUpdateGoodsIssueMutation, useGoodsIssueCommandMutation, useConfirmIssuePickingMutation, type GoodsIssue, type IssueTask } from './api';
import { dateLabel, errorText, isSupplierIssue, issueStatuses } from './presentation';
import { SupplierIssueWorkspace } from './SupplierIssueWorkspace';
import { QuantityField, quantityError, focusInvalid } from './QuantityField';
import { ManualPickingForm } from './ManualPickingForm';
import { DirectIssueWorkspace } from './DirectSales';

const taskLabel = (item: IssueTask['items'][number]) => `${item.productNameSnapshot}, Lô ${item.lotLabel}, ${item.sourceLocation} → ${item.stagingLocation}`;

export function GoodsIssueDetailPage() {
  const { id = '' } = useParams(), allowed = useHasPermission('goods_issue:read');
  // Transfer dispatches (PXĐC) listed under "Phiếu xuất kho" open their own detail with the cancel action (30/11/2026).
  const transfer = useSearchParams()[0].get('kind') === 'TRANSFER' || /^PXĐC-/i.test(id);
  const query = useGoodsIssueQuery(id, { skip: !allowed || !id || transfer });
  if (transfer && allowed) return <TransferDispatchDetail id={id} />;
  if (!allowed) return <PageContainer><Alert type="error" title="Bạn không có quyền xem phiếu xuất." /></PageContainer>;
  if (query.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải phiếu xuất…" />;
  if (!query.currentData) return <PageContainer><Button to="/goods-issues">Danh sách phiếu xuất</Button><Alert type="error" title={errorText(query.error)} action={<Button onClick={() => void query.refetch()}>Thử lại</Button>} /></PageContainer>;
  if (isSupplierIssue(query.currentData.header.issueKind)) return <SupplierIssueWorkspace key={id} doc={query.currentData}
    readError={!!query.error} refresh={() => void query.refetch()} />;
  if (!isGoodsIssueKindVisible(query.currentData.header.issueKind, query.currentData.header.fulfillmentMode)) return <PageContainer><Alert type="warning" title="Phiếu xuất bán theo yêu cầu mua hàng nội bộ không nằm trong màn hình này." /><Button to="/goods-issues">Danh sách phiếu xuất</Button></PageContainer>;
  if (query.currentData.header.fulfillmentMode === 'DIRECT') return <DirectIssueWorkspace key={id} doc={query.currentData} readError={!!query.error} refresh={() => void query.refetch()} />;
  return <IssueWorkspace key={id} doc={query.currentData} readError={!!query.error} refresh={() => void query.refetch()} />;
}

function IssueWorkspace({ doc, readError, refresh }: { doc: GoodsIssue; readError: boolean; refresh: () => void }) {
  const [update] = useUpdateGoodsIssueMutation(), [command] = useGoodsIssueCommandMutation(), [confirm] = useConfirmIssuePickingMutation();
  const retry = useRetryableCommand(), pending = useRef<(() => Promise<void>) | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(false), [note, setNote] = useState(doc.note || ''), [quantities, setQuantities] = useState<Record<string, string>>({});
  const [destinations, setDestinations] = useState<Record<string, string>>({}), [actual, setActual] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [recipient, setRecipient] = useState(''), [vehicle, setVehicle] = useState(''), [reason, setReason] = useState('');
  const [confirmAction, setConfirmAction] = useState<{ title: string; content: ReactNode; execute: () => void } | null>(null);
  const locked = busy || retry.uncertain;
  const run = <T extends object,>(kind: string, payload: T, sender: (body: T) => Promise<unknown>) => {
    const execute = async () => {
      setBusy(true); setError(''); setSuccess('');
      try { await retry.run(kind, payload, sender); pending.current = null; setConfirmAction(null); setEditing(false); if (kind.startsWith('confirm-')) setActual({}); setSuccess('Đã lưu thay đổi.'); refresh(); }
      catch (cause) { setError(errorText(cause)); const status = (cause as { status?: number }).status; if (typeof status === 'number' && status < 500) pending.current = null; }
      finally { setBusy(false); }
    };
    pending.current = execute;
    void execute();
  };
  const body = () => ({ idempotencyKey: crypto.randomUUID(), expectedVersion: doc.version });
  const ask = (title: string, content: ReactNode, execute: () => void) => { setError(''); setConfirmAction({ title, content, execute }); };
  const startEdit = () => { setNote(doc.note || ''); setQuantities(Object.fromEntries(doc.items.map(item => [item._id, item.qtyBase]))); setFieldErrors({}); setEditing(true); };
  const saveEdit = () => {
    const lines = doc.items.map(item => ({ lineId: item._id, qtyBase: quantities[item._id]?.trim() || '' }));
    const errors = Object.fromEntries(lines.map(line => [`gi-plan-${line.lineId}`, quantityError(line.qtyBase)]));
    setFieldErrors(errors); if (focusInvalid(errors)) return;
    run('edit', { id: doc.id, body: { ...body(), note: note.trim(), lines } }, payload => update(payload).unwrap());
  };
  const savePicking = () => {
    const rows = doc.items.map(item => ({ lineId: item._id, locationId: destinations[item._id] }));
    const errors = Object.fromEntries(rows.map(row => [`gi-stage-${row.lineId}`, row.locationId ? '' : 'Chọn vị trí tập kết cho dòng này.']));
    setFieldErrors(errors); if (focusInvalid(errors)) return;
    run('create-picking', { id: doc.id, action: 'picking-tasks' as const, body: { ...body(), destinations: rows } }, payload => command(payload).unwrap());
  };
  const confirmTask = (task: IssueTask) => {
    const lines = task.items.flatMap(item => actual[item._id]?.trim() ? [{ lineId: item._id, qtyBase: actual[item._id].trim() }] : []);
    const errors = Object.fromEntries(lines.map(line => { const item = task.items.find(item => item._id === line.lineId)!; return [`gi-actual-${line.lineId}`, quantityError(line.qtyBase, (Number(item.qtyBase) - Number(item.actualQtyBase)).toFixed(6))]; }));
    if (!lines.length && task.items[0]) errors[`gi-actual-${task.items[0]._id}`] = 'Nhập số lượng vừa soạn cho ít nhất một dòng.';
    setFieldErrors(errors); if (focusInvalid(errors)) return;
    ask('Xác nhận soạn hàng', <><p>{task.documentNo}</p>{lines.map(line => { const item = task.items.find(item => item._id === line.lineId)!; return <p key={line.lineId}>{taskLabel(item)}: {line.qtyBase} {item.baseUnitSnapshot}</p>; })}<p>Chuyển hàng từ ô nguồn ra tập kết. Tổng tồn kho chưa giảm.</p></>, () => run('confirm-' + task.id, { id: task.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: task.version, lines } }, payload => confirm(payload).unwrap()));
  };
  const sale = doc.header.issueKind === 'SALE';
  return <PageContainer><PageHeader title={doc.documentNo} subtitle={sale ? 'Phiếu xuất bán theo mã đơn bên ngoài' : 'Phiếu xuất khác'} extra={<><Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button><IssueVoucher doc={doc} /><ExcelDocumentExportButton document={doc} title={doc.documentNo} /></>} />
    <div className="flex flex-wrap items-center gap-2"><Tag>{issueStatuses[doc.workflowStatus] || doc.workflowStatus}</Tag>{doc.capabilities.canApprove && <Button disabled={locked} onClick={() => ask('Duyệt phiếu xuất bán', <><p>{doc.documentNo}, {doc.header.referenceNo}</p><p>Duyệt cho phép Kho vận tạo lệnh soạn. Việc này chưa giữ hàng và chưa làm thay đổi tồn kho.</p></>, () => run('approve', { id: doc.id, action: 'approve' as const, body: body() }, payload => command(payload).unwrap()))}>Duyệt phiếu xuất</Button>}{doc.capabilities.canEdit && !editing && <Button variant="outline" disabled={locked} onClick={startEdit}>Cập nhật phiếu xuất</Button>}<Button variant="outline" disabled={locked} onClick={refresh}>Làm mới</Button></div>
    {error && <Alert type="error" title={error} />}{success && <Alert type="success" title={success} />}
    {readError && <Alert type="warning" title="Chưa tải được bản mới nhất. Dữ liệu đang hiển thị là lần tải trước." />}
    {doc.workflowStatus === 'PENDING_APPROVAL' && <Alert type="info" title="Phiếu chờ Store Owner duyệt. Chưa giữ hàng, chưa tạo lệnh soạn và chưa trừ tồn." />}
    {retry.uncertain && <Alert type="warning" title="Chưa xác định được kết quả. Dữ liệu và mã thao tác đã gửi được giữ nguyên." action={<Button loading={busy} onClick={() => void pending.current?.()}>Kiểm tra / thử lại</Button>} />}
    <SectionCard title="Thông tin phiếu xuất"><Descriptions column={{ xs: 1, md: 2 }} items={[
      { key: 'warehouse', label: 'Kho xuất', children: doc.warehouse ? `${doc.warehouse.code}, ${doc.warehouse.name}` : '—' },
      { key: 'reason', label: 'Lý do xuất', children: sale ? 'Xuất bán' : `Xuất khác, ${doc.header.reasonText}` },
      { key: 'request', label: sale ? 'Mã đơn bên ngoài' : 'Mã tham chiếu', children: doc.header?.referenceNo || doc.issueRequest?.documentNo || '—' },
      ...(sale ? [{ key: 'customer', label: 'Khách hàng', children: [doc.header.customerName, doc.header.customerPhone].filter(Boolean).join(', ') || '—' }] : []),
      { key: 'created', label: 'Ngày lập', children: dateLabel(doc.createdAt) }, { key: 'posted', label: 'Ngày xuất', children: dateLabel(doc.postedAt || doc.occurredAt) },
    ]} />{!editing && <p className="mt-4 text-sm text-text-secondary">Ghi chú: {doc.note || '—'}</p>}{doc.cancelReason && <p>Lý do hủy: {doc.cancelReason}</p>}</SectionCard>
    <SectionCard title="Hàng hóa"><Table rowKey="_id" dataSource={doc.items} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm / lô', render: (_, item) => <div>{item.productNameSnapshot}<div className="text-sm text-text-secondary">Lô {item.lotLabel}</div>{item.note && <p className="whitespace-normal text-sm">Ghi chú: {item.note}</p>}</div> },
      { title: 'Vị trí', render: (_, item) => <div>Nguồn: {item.sourceLocations.join(', ') || '—'}<div>Tập kết: {item.stagingLocations.join(', ') || '—'}</div></div> },
      { title: 'Lượng theo phiếu', align: 'right', render: (_, item) => editing ? <QuantityField id={`gi-plan-${item._id}`} label={`Lượng kế hoạch ${item.productNameSnapshot} ${item.lotLabel} ${item.sourceLocations.join(', ')}`} disabled={locked} value={quantities[item._id] || ''} onChange={value => { setQuantities({ ...quantities, [item._id]: value }); setFieldErrors(current => ({ ...current, [`gi-plan-${item._id}`]: '' })); }} unit={item.baseUnitName || item.baseUnitSnapshot} error={fieldErrors[`gi-plan-${item._id}`]} /> : <span className="tabular-nums">{item.enteredQty} {item.enteredUnitName || item.enteredUnit} = {item.qtyBase} {item.baseUnitName || item.baseUnitSnapshot}</span> },
      { title: 'Đã soạn', align: 'right', render: (_, item) => <span className="tabular-nums">{item.preparedQtyBase == null ? 'Chưa có dữ liệu' : `${item.preparedQtyBase} ${item.baseUnitSnapshot}`}</span> },
      { title: 'Thực xuất', align: 'right', render: (_, item) => <span className="tabular-nums">{item.issuedQtyBase} {item.baseUnitSnapshot}</span> },
    ]} />{editing && <div className="mt-6 space-y-4"><label className="block space-y-2"><span>Ghi chú</span><Input.TextArea aria-label="Ghi chú" value={note} disabled={locked} maxLength={2000} rows={3} onChange={e => setNote(e.target.value)} /></label><div className="flex flex-col gap-2 min-[769px]:flex-row"><Button className="w-full min-[769px]:w-auto" disabled={locked} onClick={saveEdit}>Lưu cập nhật</Button><Button variant="outline" disabled={locked} onClick={() => setEditing(false)}>Bỏ chỉnh sửa</Button></div></div>}</SectionCard>
    {doc.capabilities.canCreatePicking && !editing && <SectionCard title="Tạo lệnh soạn hàng">{doc.manualReference ? <ManualPickingForm doc={doc} locked={locked} onSubmit={allocations => run('create-picking', { id: doc.id, action: 'picking-tasks' as const, body: { ...body(), allocations } }, payload => command(payload).unwrap())} /> : <div className="space-y-4">{doc.items.map(item => <label key={item._id} className="block space-y-2"><span>{item.productNameSnapshot}, Lô {item.lotLabel}, Nguồn {item.sourceLocations.join(', ') || '—'}, {item.qtyBase} {item.baseUnitSnapshot}</span><Select id={`gi-stage-${item._id}`} aria-invalid={!!fieldErrors[`gi-stage-${item._id}`]} aria-describedby={fieldErrors[`gi-stage-${item._id}`] ? `gi-stage-${item._id}-error` : undefined} aria-label={`Tập kết ${item.productNameSnapshot} ${item.lotLabel} ${item.sourceLocations.join(', ')}`} className="w-full" disabled={locked} placeholder="Chọn vị trí tập kết" value={destinations[item._id]} options={doc.stagingLocations.map(location => ({ value: location.id, label: location.code }))} onChange={value => { setDestinations({ ...destinations, [item._id]: value }); setFieldErrors(current => ({ ...current, [`gi-stage-${item._id}`]: '' })); }} />{fieldErrors[`gi-stage-${item._id}`] && <Typography.Text id={`gi-stage-${item._id}-error`} type="danger" className="block">{fieldErrors[`gi-stage-${item._id}`]}</Typography.Text>}</label>)}<Button className="w-full min-[769px]:w-auto" disabled={locked} onClick={savePicking}>Tạo lệnh soạn</Button></div>}</SectionCard>}
    {doc.tasks.map(task => <SectionCard key={task.id} title={`${task.documentNo}, ${issueStatuses[task.workflowStatus] || task.workflowStatus}`}><div className="space-y-4">{task.items.map(item => <div key={item._id} className="space-y-2"><p>{taskLabel(item)}, Kế hoạch {item.qtyBase} {item.baseUnitSnapshot}, Đã soạn {item.actualQtyBase} {item.baseUnitSnapshot}</p>{task.canConfirm && <QuantityField id={`gi-actual-${item._id}`} label={`Vừa soạn ${taskLabel(item)}`} visibleLabel={`Số lượng vừa soạn (${item.baseUnitSnapshot})`} disabled={locked} value={actual[item._id] || ''} onChange={value => { setActual({ ...actual, [item._id]: value }); setFieldErrors(current => ({ ...current, [`gi-actual-${item._id}`]: '' })); }} unit={item.baseUnitSnapshot} error={fieldErrors[`gi-actual-${item._id}`]} />}</div>)}{task.canConfirm && <Button className="w-full min-[769px]:w-auto" disabled={locked} onClick={() => confirmTask(task)}>Xác nhận soạn thực tế</Button>}</div></SectionCard>)}
    {doc.capabilities.canPost && <SectionCard title="Xác nhận xuất và bàn giao"><div className="space-y-4"><p>Ghi xuất sẽ trừ tồn một lần theo lượng đã soạn. Phiếu xuất không xác nhận khách đã nhận hàng hoặc đơn đã hoàn tất.</p><label className="block space-y-2"><span>Người nhận bàn giao *</span><Input aria-label="Người nhận bàn giao" value={recipient} disabled={locked} maxLength={160} onChange={e => setRecipient(e.target.value)} /></label><label className="block space-y-2"><span>Biển số xe</span><Input aria-label="Biển số xe" value={vehicle} disabled={locked} maxLength={20} onChange={e => setVehicle(e.target.value)} /></label><Button className="w-full min-[769px]:w-auto" disabled={locked || !recipient.trim()} onClick={() => ask('Xác nhận xuất kho thực tế', <><p>{doc.documentNo}, {doc.warehouse?.name}</p>{doc.items.map(item => <p key={item._id}>{item.productNameSnapshot}, {item.lotLabel}, {item.qtyBase} {item.baseUnitSnapshot}</p>)}<p>Bàn giao cho {recipient}. Tồn kho sẽ giảm theo các dòng trên.</p></>, () => run('post', { id: doc.id, action: 'post' as const, body: { ...body(), recipientName: recipient.trim(), ...(vehicle.trim() && { vehiclePlate: vehicle.trim() }) } }, payload => command(payload).unwrap()))}>Xác nhận xuất kho</Button></div></SectionCard>}
    {doc.capabilities.canCancel && <SectionCard title="Hủy phiếu nháp"><div className="space-y-4"><label className="block space-y-2"><span>Lý do hủy *</span><Input aria-label="Lý do hủy" value={reason} disabled={locked} maxLength={2000} onChange={e => setReason(e.target.value)} /></label><Button variant="danger-outline" disabled={locked || !reason.trim()} onClick={() => ask('Hủy phiếu xuất nháp', <p>{doc.documentNo}: {doc.manualReference ? 'hủy phiếu và giải phóng phần giữ hàng chưa sử dụng (nếu có).' : 'hủy phiếu và trả phần giữ hàng về lệnh giao nguồn.'} Lý do: {reason}</p>, () => run('cancel', { id: doc.id, action: 'cancel' as const, body: { ...body(), reason: reason.trim() } }, payload => command(payload).unwrap()))}>Hủy phiếu xuất</Button></div></SectionCard>}
    {!!doc.handovers?.length && <SectionCard title="Bàn giao">{doc.handovers.map(handover => <p key={handover.documentNo}>{handover.documentNo}, {handover.header.recipientName}, {handover.header.vehiclePlate || '—'}, {dateLabel(handover.header.handedOverAt)}</p>)}</SectionCard>}
    <Modal open={!!confirmAction} title={confirmAction?.title} onCancel={() => { if (!locked) setConfirmAction(null); }} closable={!locked} mask={{ closable: !locked }} confirmLoading={busy} okButtonProps={{ disabled: busy, className: "w-full min-[769px]:w-auto" }} cancelButtonProps={{ disabled: locked }} okText={retry.uncertain ? 'Kiểm tra / thử lại' : 'Xác nhận'} cancelText="Quay lại" onOk={() => retry.uncertain ? void pending.current?.() : confirmAction?.execute()}>{confirmAction?.content}{error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại sẽ kiểm tra đúng lần xác nhận đã gửi." />}</Modal>
  </PageContainer>;
}
