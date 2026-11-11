import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { type TransferOptions, useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery,
  useCreateTransferMutation, useReviewTransferMutation, useCreateDispatchMutation, useCreateRequirementMutation,
  useConfirmTransferTaskMutation, useReceiveTransferMutation, useCloseTransferMutation } from './api';

const field = 'block w-full rounded border border-slate-300 px-3 py-2';
const button = 'rounded border border-slate-300 px-3 py-2 disabled:opacity-50';
const errorText = (error: unknown) => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') return data.message;
  }
  return 'Không thực hiện được thao tác. Hãy tải lại dữ liệu và thử lại.';
};
type CreateForm = { sourceWarehouseId: string; destinationWarehouseId: string; productId: string; enteredQty: string; reason: string };
type LineInputs = Record<string, { sourceBalanceId?: string; stagingLocationId?: string; qtyBase?: string }>;
type ReceiptInputs = Record<string, { locationId?: string; qtyBase?: string; qualityCode?: 'GOOD' | 'DAMAGED'; damageReason?: string }>;

function locationForBalance(options: TransferOptions | undefined, balanceId: string) {
  const balance = options?.balances.find((row) => row.id === balanceId);
  const point = options?.holdingPoints.find((row) => row.id === balance?.holdingPointId);
  return options?.locations.find((row) => row.id === point?.locationId);
}
function sourceBalances(options: TransferOptions | undefined, productId: string) {
  return (options?.balances ?? []).flatMap((balance) => {
    const batch = options?.batches.find((row) => row.id === balance.batchId);
    const product = options?.products.find((row) => row.id === batch?.productId);
    const location = locationForBalance(options, balance.id);
    if (!batch || !product || !location || location.locationType !== 'STORAGE' || batch.productId !== productId || balance.qualityStatus !== 'GOOD' || balance.ownerType !== 'STORE') return [];
    return [{ ...balance, batch, product, location }];
  });
}

export function TransferFlowPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canCreate = useHasPermission('stock_transfer:create');
  const canApprove = useHasPermission('stock_transfer:approve');
  const dispatchPermission = useHasPermission('stock_transfer:dispatch');
  const receivePermission = useHasPermission('stock_transfer:receive');
  const detail = useLiveTransferQuery(id ?? '', { skip: !id });
  const list = useLiveTransfersQuery({ page: 1, limit: 50 }, { skip: Boolean(id) });
  const [form, setForm] = useState<CreateForm>({ sourceWarehouseId: '', destinationWarehouseId: '', productId: '', enteredQty: '', reason: '' });
  const catalogue = useTransferOptionsQuery(undefined);
  const sourceAccess = !id || Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.sourceWarehouseId ?? ''));
  const destinationAccess = Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.destinationWarehouseId ?? ''));
  const canDispatch = dispatchPermission && sourceAccess;
  const canReceive = receivePermission && destinationAccess;
  const sourceOptions = useTransferOptionsQuery(id ? detail.data?.sourceWarehouseId : form.sourceWarehouseId || undefined, {
    skip: !sourceAccess || !(id ? detail.data?.sourceWarehouseId : form.sourceWarehouseId),
  });
  const destinationOptions = useTransferOptionsQuery(id ? detail.data?.destinationWarehouseId : undefined, {
    skip: !id || !destinationAccess || !detail.data?.destinationWarehouseId,
  });
  const [create] = useCreateTransferMutation();
  const [review] = useReviewTransferMutation();
  const [dispatch] = useCreateDispatchMutation();
  const [requirement] = useCreateRequirementMutation();
  const [confirm] = useConfirmTransferTaskMutation();
  const [receive] = useReceiveTransferMutation();
  const [close] = useCloseTransferMutation();
  const operationKeys = useRef<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [dispatchLines, setDispatchLines] = useState<LineInputs>({});
  const [recipientNames, setRecipientNames] = useState<Record<string, string>>({});
  const [receiptLines, setReceiptLines] = useState<ReceiptInputs>({});
  const [putawayLocations, setPutawayLocations] = useState<Record<string, string>>({});

  const run = async <T extends { id: string }>(operation: string, action: (idempotencyKey: string) => Promise<T>) => {
    const idempotencyKey = operationKeys.current[operation] ?? (operationKeys.current[operation] = crypto.randomUUID());
    try {
      const result = await action(idempotencyKey);
      delete operationKeys.current[operation];
      setMessage('Đã lưu thay đổi.');
      if (!id) navigate(`/transfers/${result.id}`); else await detail.refetch();
    } catch (error) { setMessage(errorText(error)); }
  };

  if (!id) {
    const productOptions = sourceOptions.data?.products ?? [];
    const selectedProduct = productOptions.find((row) => row.id === form.productId);
    return <main className="space-y-5 p-6"><header><h1 className="text-2xl font-bold">Điều chuyển giữa kho</h1>
      <p>BF04: yêu cầu điều chuyển, duyệt, xuất, nhận độc lập và cất hàng vào vị trí lưu trữ.</p></header>
      {canCreate && <form className="grid gap-3 rounded border bg-white p-4 md:grid-cols-2" onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!selectedProduct) { setMessage('Chọn kho nguồn rồi chọn sản phẩm hợp lệ.'); return; }
        void run('create', (idempotencyKey) => create({ idempotencyKey, sourceWarehouseId: form.sourceWarehouseId,
          destinationWarehouseId: form.destinationWarehouseId, reason: form.reason.trim(), lines: [{ productId: form.productId,
            enteredUnit: selectedProduct.baseUnit, enteredQty: form.enteredQty.trim() }] }).unwrap());
      }}><h2 className="md:col-span-2 font-semibold">Tạo Transfer Request</h2>
        <label>Kho nguồn<select className={field} required value={form.sourceWarehouseId} onChange={(event) => setForm({ ...form, sourceWarehouseId: event.target.value, productId: '' })}>
          <option value="">Chọn kho nguồn</option>{catalogue.data?.warehouses.filter((row) => catalogue.data?.sourceWarehouseIds.includes(row.id)).map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select></label>
        <label>Kho đích<select className={field} required value={form.destinationWarehouseId} onChange={(event) => setForm({ ...form, destinationWarehouseId: event.target.value })}>
          <option value="">Chọn kho đích</option>{catalogue.data?.warehouses.filter((row) => row.id !== form.sourceWarehouseId).map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select></label>
        <label>Sản phẩm<select className={field} required disabled={!form.sourceWarehouseId} value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })}>
          <option value="">Chọn sản phẩm tồn tại ở kho nguồn</option>{productOptions.map((row) => <option key={row.id} value={row.id}>{row.sku} · {row.name} · {row.baseUnit}</option>)}</select></label>
        <label>Số lượng ({selectedProduct?.baseUnit ?? 'đơn vị gốc'})<input className={field} required inputMode="decimal" value={form.enteredQty} onChange={(event) => setForm({ ...form, enteredQty: event.target.value })} /></label>
        <label className="md:col-span-2">Lý do<input className={field} required maxLength={2000} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
        <button className={button} type="submit">Tạo yêu cầu</button></form>}
      {catalogue.error && <p role="alert">{errorText(catalogue.error)}</p>}{sourceOptions.error && <p role="alert">{errorText(sourceOptions.error)}</p>}
      {message && <p role="status">{message}</p>}{list.isLoading && <p>Đang tải…</p>}{list.error && <p role="alert">{errorText(list.error)}</p>}
      <div className="space-y-2">{list.data?.items.map((transfer) => <Link className="block rounded border bg-white p-4 hover:bg-slate-50" key={transfer.id} to={`/transfers/${transfer.id}`}><b>{transfer.documentNo}</b> · {transfer.status} · {transfer.lines.length} dòng</Link>)}</div>
    </main>;
  }

  const transfer = detail.data;
  if (detail.isLoading) return <main className="p-6">Đang tải phiếu…</main>;
  if (detail.error || !transfer) return <main className="p-6"><Link to="/transfers">← Danh sách</Link><p role="alert">{errorText(detail.error)}</p></main>;
  const source = sourceOptions.data;
  const destination = destinationOptions.data;
  const hasRequirement = (documentId: string) => transfer.internalRequirements.some((row) => row.sourceDocumentId === documentId);
  const storageLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'STORAGE');
  const receivingLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'RECEIVING');
  const quarantineLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'QUARANTINE');

  return <main className="space-y-5 p-6"><Link className="text-blue-700 underline" to="/transfers">← Danh sách điều chuyển</Link>
    <header><h1 className="text-2xl font-bold">{transfer.documentNo}</h1><p>{transfer.status} · phiên bản {transfer.version}</p><p>{transfer.reason}</p></header>
    <button className={button} onClick={() => void detail.refetch()}>Tải lại</button>{message && <p role="status">{message}</p>}
    {transfer.status === 'PENDING_APPROVAL' && canApprove && <section className="space-y-2 rounded border bg-white p-4"><h2 className="font-semibold">Duyệt yêu cầu</h2>
      <input className={field} value={reviewReason} maxLength={2000} onChange={(event) => setReviewReason(event.target.value)} placeholder="Ghi chú duyệt hoặc lý do từ chối" />
      <div className="flex gap-2"><button className={button} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'APPROVE', reason: reviewReason.trim() || 'Đã duyệt' } }).unwrap())}>Duyệt</button>
        <button className={button} disabled={!reviewReason.trim()} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'REJECT', reason: reviewReason.trim() } }).unwrap())}>Từ chối</button></div></section>}
    {transfer.status === 'APPROVED' && canDispatch && <section className="space-y-3 rounded border bg-white p-4"><h2 className="font-semibold">Tạo phiếu xuất</h2><p>Chọn tồn nguồn và khu staging cho từng dòng xuất. Có thể tạo nhiều đợt, nhưng tổng không vượt lượng duyệt.</p>
      {transfer.lines.map((line) => { const input = dispatchLines[line.id] ?? {}; const candidates = sourceBalances(source, line.productId); return <div className="grid gap-2 rounded border p-3 md:grid-cols-3" key={line.id}><p className="md:col-span-3">{line.productName} · lượng được duyệt: {line.approvedQtyBase ?? line.qtyBase}</p>
        <select className={field} value={input.sourceBalanceId ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, sourceBalanceId: event.target.value } })}><option value="">Chọn tồn nguồn</option>{candidates.map((row) => <option value={row.id} key={row.id}>{row.location.code} · lô {row.batch.manufacturerLot} · còn {row.quantityBase}</option>)}</select>
        <select className={field} value={input.stagingLocationId ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, stagingLocationId: event.target.value } })}><option value="">Chọn staging</option>{source?.locations.filter((row) => row.locationType === 'STAGING').map((row) => <option value={row.id} key={row.id}>{row.code}</option>)}</select>
        <input className={field} inputMode="decimal" placeholder="Lượng đơn vị gốc" value={input.qtyBase ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, qtyBase: event.target.value } })} /></div>; })}
      <button className={button} onClick={() => { const lines = transfer.lines.map((line) => ({ requestLineId: line.id, ...dispatchLines[line.id] })); if (lines.some((line) => !line.sourceBalanceId || !line.stagingLocationId || !line.qtyBase)) { setMessage('Điền tồn nguồn, staging và số lượng cho mọi dòng xuất.'); return; } void run('dispatch', (idempotencyKey) => dispatch({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, lines: lines as { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] } }).unwrap()); }}>Tạo phiếu xuất</button></section>}
    {canDispatch && transfer.dispatches.filter((row) => row.status === 'DRAFT' && !hasRequirement(row.id)).map((row) => <section className="rounded border bg-white p-4" key={row.id}><b>{row.documentNo}</b> · chờ picking <button className={`ml-2 ${button}`} onClick={() => void run(`pick-requirement-${row.id}`, (idempotencyKey) => requirement({ id: row.id, body: { idempotencyKey, expectedVersion: row.version } }).unwrap())}>Sinh TO picking</button></section>)}
    {canReceive && transfer.dispatches.filter((row) => row.status === 'POSTED').map((document) => <section className="space-y-3 rounded border bg-white p-4" key={document.id}><h2 className="font-semibold">Nhận {document.documentNo}</h2>
      {document.lines.map((line) => { const input = receiptLines[line.id] ?? { qualityCode: 'GOOD', qtyBase: line.qtyBase }; const locations = input.qualityCode === 'DAMAGED' ? quarantineLocations : receivingLocations; return <div className="grid gap-2 rounded border p-3 md:grid-cols-4" key={line.id}><p className="md:col-span-4">{line.productName} · đã xuất {line.qtyBase}</p>
        <select className={field} value={input.qualityCode} onChange={(event) => setReceiptLines({ ...receiptLines, [line.id]: { ...input, qualityCode: event.target.value as 'GOOD' | 'DAMAGED', locationId: '' } })}><option value="GOOD">Hàng tốt</option><option value="DAMAGED">Hàng hỏng</option></select>
        <select className={field} value={input.locationId ?? ''} onChange={(event) => setReceiptLines({ ...receiptLines, [line.id]: { ...input, locationId: event.target.value } })}><option value="">Chọn vị trí nhận</option>{locations.map((row) => <option key={row.id} value={row.id}>{row.code}</option>)}</select>
        <input className={field} inputMode="decimal" value={input.qtyBase ?? ''} onChange={(event) => setReceiptLines({ ...receiptLines, [line.id]: { ...input, qtyBase: event.target.value } })} />
        {input.qualityCode === 'DAMAGED' && <input className={field} value={input.damageReason ?? ''} placeholder="Lý do hỏng" onChange={(event) => setReceiptLines({ ...receiptLines, [line.id]: { ...input, damageReason: event.target.value } })} />}</div>; })}
      <button className={button} onClick={() => { const lines = document.lines.map((line) => ({ dispatchLineId: line.id, ...(receiptLines[line.id] ?? { qualityCode: 'GOOD', qtyBase: line.qtyBase }) })); if (lines.some((line) => !line.locationId || !line.qtyBase || (line.qualityCode === 'DAMAGED' && !line.damageReason?.trim()))) { setMessage('Điền vị trí nhận, lượng và lý do hỏng nếu có.'); return; } void run(`receive-${document.id}`, (idempotencyKey) => receive({ id: document.id, body: { idempotencyKey, expectedVersion: document.version, lines: lines as { dispatchLineId: string; locationId: string; qtyBase: string; qualityCode: 'GOOD' | 'DAMAGED'; damageReason?: string }[] } }).unwrap()); }}>Ghi nhận nhận hàng</button></section>)}
    {canReceive && transfer.receipts.filter((row) => row.status === 'POSTED' && !hasRequirement(row.id)).map((document) => { const goodLines = document.lines.filter((line) => line.qualityCode !== 'DAMAGED'); return <section className="space-y-3 rounded border bg-white p-4" key={document.id}><h2 className="font-semibold">Cất hàng {document.documentNo}</h2>
      {goodLines.map((line) => <label className="block" key={line.id}>{line.productName}<select className={field} value={putawayLocations[line.id] ?? ''} onChange={(event) => setPutawayLocations({ ...putawayLocations, [line.id]: event.target.value })}><option value="">Chọn vị trí STORAGE</option>{storageLocations.map((location) => <option value={location.id} key={location.id}>{location.code}</option>)}</select></label>)}
      <button className={button} onClick={() => { const destinations = goodLines.map((line) => ({ receiptLineId: line.id, locationId: putawayLocations[line.id] })); if (destinations.some((row) => !row.locationId)) { setMessage('Chọn vị trí STORAGE cho mọi dòng hàng tốt.'); return; } void run(`putaway-requirement-${document.id}`, (idempotencyKey) => requirement({ id: document.id, body: { idempotencyKey, expectedVersion: document.version, destinations } }).unwrap()); }}>{goodLines.length ? 'Sinh TO putaway' : 'Hoàn tất TO hàng hỏng'}</button></section>; })}
    {transfer.tasks.filter((task) => task.status === 'OPEN' && (task.taskKind === 'PICK' ? canDispatch : canReceive)).map((task) => <section className="space-y-2 rounded border bg-white p-4" key={task.id}><b>{task.documentNo}</b> · {task.taskKind}
      {task.taskKind === 'PICK' && <input className={field} value={recipientNames[task.id] ?? ''} placeholder="Tên người nhận bàn giao" onChange={(event) => setRecipientNames({ ...recipientNames, [task.id]: event.target.value })} />}
      <button className={button} disabled={task.taskKind === 'PICK' && !recipientNames[task.id]?.trim()} onClick={() => void run(`confirm-task-${task.id}`, (idempotencyKey) => confirm({ id: task.id, body: { idempotencyKey, expectedVersion: task.version, ...(task.taskKind === 'PICK' ? { recipientName: recipientNames[task.id].trim() } : {}) } }).unwrap())}>Xác nhận TO</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && <button className={button} onClick={() => void run('close', (idempotencyKey) => close({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version } }).unwrap())}>Đóng Transfer Request</button>}
    <section className="space-y-3"><h2 className="font-semibold">Dòng yêu cầu</h2>{transfer.lines.map((line) => <div className="rounded border p-3" key={line.id}>{line.productName} · yêu cầu {line.qtyBase} · duyệt {line.approvedQtyBase ?? '—'}</div>)}
      <h2 className="font-semibold">Phiếu xuất và nhận</h2>{[...transfer.dispatches, ...transfer.receipts].map((document) => <div className="rounded border p-3" key={document.id}><b>{document.documentNo}</b> · {document.status} · phiên bản {document.version}{document.lines.map((line) => <p key={line.id}>{line.productName} · {line.qtyBase} · {line.qualityCode ?? ''}</p>)}</div>)}
      <h2 className="font-semibold">TO tự sinh</h2>{transfer.tasks.map((task) => <p key={task.id}>{task.documentNo} · {task.taskKind} · {task.status}</p>)}</section>
  </main>;
}
