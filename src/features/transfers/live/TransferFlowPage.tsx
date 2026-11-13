import { TransferDifferences } from './TransferDifferences';
import { getCurrentUser } from '@shared/hooks';
import { MovementDocumentHeader, MovementFacts, MovementStatus } from '@shared/components/MovementDocumentHeader';
import { MovementList } from '@shared/components/MovementList';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { type TransferDetail, type TransferOptions, useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery,
  useCancelDraftDispatchMutation, useReviewTransferMutation, useCreateDispatchMutation, useCreateRequirementMutation,
  useConfirmTransferTaskMutation, useCloseTransferMutation, useClosePartialTransferMutation, useCancelTransferMutation } from './api';

const field = 'block w-full rounded border border-slate-300 px-3 py-2';
const button = 'rounded border border-slate-300 px-3 py-2 disabled:opacity-50';
const errorText = (error: unknown) => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') return data.message;
  }
  return 'Không thực hiện được thao tác. Hãy tải lại dữ liệu và thử lại.';
};
type LineInputs = Record<string, { sourceBalanceId?: string; stagingLocationId?: string; qtyBase?: string }>;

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
function allocateSourceLines(options: TransferOptions | undefined, transfer: TransferDetail, inputs: LineInputs) {
  const staging = options?.locations.find((row) => row.locationType === 'STAGING' && row.isActive);
  if (!staging) return { error: 'Kho nguồn chưa có ô tập kết đang hoạt động.', lines: [] as { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] };
  const lines: { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] = [];
  for (const requestLine of transfer.lines) {
    const requested = inputs[requestLine.id]?.qtyBase?.trim();
    if (!requested) continue;
    let remaining = Number(requested);
    if (!Number.isFinite(remaining) || remaining <= 0) return { error: `Số lượng của ${requestLine.productName} không hợp lệ.`, lines: [] };
    const progress = transfer.lineProgress?.find((row) => row.lineId === requestLine.id);
    const approved = Number(requestLine.approvedQtyBase ?? requestLine.qtyBase);
    const alreadyDispatched = Number(progress?.dispatchedQtyBase ?? 0);
    const remainingApproved = approved - alreadyDispatched;
    if (remaining > remainingApproved + 1e-9) return { error: `${requestLine.productName} chỉ còn ${Math.max(0, remainingApproved)} đơn vị được phép xuất.`, lines: [] };
    const candidates = sourceBalances(options, requestLine.productId).filter((row) => !requestLine.lotId || row.batch.id === requestLine.lotId);
    for (const candidate of candidates) {
      if (remaining <= 0) break;
      const available = Number(candidate.availableQtyBase ?? candidate.quantityBase);
      if (!Number.isFinite(available) || available <= 0) continue;
      const quantity = Math.min(remaining, available);
      lines.push({ requestLineId: requestLine.id, sourceBalanceId: candidate.id, stagingLocationId: staging.id, qtyBase: String(quantity) });
      remaining -= quantity;
    }
    if (remaining > 1e-9) return { error: `Không đủ tồn khả dụng cho ${requestLine.productName}.`, lines: [] };
  }
  return { error: '', lines };
}

export function TransferFlowPage() {
  const { id } = useParams();
  const canCreate = useHasPermission('stock_transfer:create');
  const canUpdate = useHasPermission('stock_transfer:update');
  const canApprove = useHasPermission('stock_transfer:approve');
  const dispatchPermission = useHasPermission('stock_transfer:dispatch');
  const receivePermission = useHasPermission('stock_transfer:receive');
  const detail = useLiveTransferQuery(id ?? '', { skip: !id });
  const controls = useMovementFilters();
  const list = useLiveTransfersQuery(controls.query, { skip: Boolean(id) || controls.invalidDates });
  const catalogue = useTransferOptionsQuery(undefined);
  const sourceAccess = !id || Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.sourceWarehouseId ?? ''));
  const destinationAccess = Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.destinationWarehouseId ?? ''));
  const canDispatch = dispatchPermission && sourceAccess;
  const canReceive = receivePermission && destinationAccess;
  const sourceOptions = useTransferOptionsQuery(detail.data?.sourceWarehouseId, {
    skip: !sourceAccess || !id || !detail.data?.sourceWarehouseId,
  });
  const destinationOptions = useTransferOptionsQuery(id ? detail.data?.destinationWarehouseId : undefined, {
    skip: !id || !destinationAccess || !detail.data?.destinationWarehouseId,
  });
  const [review] = useReviewTransferMutation();
  const [dispatch] = useCreateDispatchMutation();
  const [requirement] = useCreateRequirementMutation();
  const [confirm] = useConfirmTransferTaskMutation();
  const [close] = useCloseTransferMutation();const [closePartial] = useClosePartialTransferMutation();const [cancelTransfer] = useCancelTransferMutation();const [cancelDispatch]=useCancelDraftDispatchMutation();const [cancelReasons,setCancelReasons]=useState<Record<string,string>>({});
  const pendingCommand=useRef<{operation:string;execute:()=>Promise<{id:string}>}|null>(null);
  const busyRef=useRef(false);const [commandBusy,setCommandBusy]=useState(false);const [uncertain,setUncertain]=useState(false);
  const [message, setMessage] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [dispatchLines, setDispatchLines] = useState<LineInputs>({});
  const [recipientNames, setRecipientNames] = useState<Record<string, string>>({});
  const [putawayLocations, setPutawayLocations] = useState<Record<string, string>>({});
  const [partialCloseReason, setPartialCloseReason] = useState('');
  const [cancelRequestReason, setCancelRequestReason] = useState('');

  const run = async <T extends { id: string }>(operation: string, action: (idempotencyKey: string) => Promise<T>) => {
    if(busyRef.current)return;
    if(pendingCommand.current&&pendingCommand.current.operation!==operation){setMessage('Hãy kiểm tra / thử lại thao tác trước trước khi thực hiện thao tác khác.');return;}
    if(!pendingCommand.current){const key=crypto.randomUUID();pendingCommand.current={operation,execute:()=>action(key)};}
    const saved=pendingCommand.current;busyRef.current=true;setCommandBusy(true);
    try{await saved.execute();if(operation==='dispatch-and-pick-requirement')setDispatchLines({});pendingCommand.current=null;setUncertain(false);setMessage('Đã lưu thay đổi.');await detail.refetch();}
    catch(error){const status=(error as {status?:number|string})?.status;if(typeof status==='number'&&status<500){pendingCommand.current=null;setUncertain(false);}else setUncertain(true);setMessage(errorText(error));}
    finally{busyRef.current=false;setCommandBusy(false);}
  };

  if (!id) {
    return <main className="operations-page movement-page space-y-5"><header className="movement-page-header"><div><h1>Chuyển kho</h1><p>Theo dõi đơn điều chuyển, từ yêu cầu đến nhận và cất hàng tại kho đích.</p></div>
      {canCreate && <Link className="movement-primary movement-create-link" to="/transfers/create">+ Tạo đơn chuyển kho</Link>}</header>
      <MovementList mode="transfer" controls={controls} data={list.data} rows={(list.currentData?.items ?? []).map(item => ({ id: item.id, documentNo: item.documentNo, warehouse: item.sourceWarehouseName, destination: item.destinationWarehouseName, status: item.status, createdAt: item.createdAt }))} loading={list.isFetching && !list.currentData} refreshing={list.isFetching} error={list.error ? errorText(list.error) : undefined} onRefresh={() => void list.refetch()} />
    </main>;
  }

  const transfer = detail.data;
  if (detail.isLoading) return <main className="operations-page p-6">Đang tải phiếu…</main>;
  if (detail.error || !transfer) return <main className="operations-page p-6"><Link to="/transfers">← Danh sách</Link><p role="alert">{errorText(detail.error)}</p></main>;
  const source = sourceOptions.data;
  const destination = destinationOptions.data;
  const hasRequirement = (documentId: string) => transfer.internalRequirements.some((row) => row.sourceDocumentId === documentId);
  const storageLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'STORAGE');
  const missingLines = transfer.lines.filter((line) => Number(transfer.lineProgress?.find((progress) => progress.lineId === line.id)?.dispatchedQtyBase ?? 0) < Number(line.approvedQtyBase ?? line.qtyBase));
  const inTransit = (transfer.lineProgress ?? []).some((line) => Number(line.transitQtyBase) > 0);
  const hasPostedReceipt = transfer.receipts.some((receipt) => receipt.status === 'POSTED');

  return <main className="operations-page movement-detail space-y-5">
    <MovementDocumentHeader kind="transfer" title={transfer.documentNo} subtitle="Chi tiết đơn chuyển kho · Theo dõi và cập nhật các bước thực hiện." backTo="/transfers" backLabel="Danh sách đơn" status={transfer.status} actions={<>{['PENDING_APPROVAL','REVISION_REQUIRED'].includes(transfer.status)&&transfer.createdBy===getCurrentUser()?.id&&<Link className="movement-create-link" to={'/transfers/'+id+'/edit'}>Cập nhật yêu cầu</Link>}<button onClick={() => void detail.refetch()}>Làm mới</button></>} />
    <MovementFacts items={[{ label: 'Kho nguồn', value: transfer.sourceWarehouseName }, { label: 'Kho đích', value: transfer.destinationWarehouseName }, { label: 'Ngày tạo', value: transfer.createdAt ? new Date(transfer.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—' }, { label: 'Trạng thái', value: <MovementStatus status={transfer.status} /> }]} />
    <section className="space-y-3"><h2>Hàng hóa yêu cầu điều chuyển</h2><div className="overflow-x-auto"><table className="transfer-progress-table w-full text-left"><thead><tr><th>STT</th><th>Sản phẩm</th><th>Số lượng yêu cầu (gốc)</th><th>Số lượng đã duyệt (gốc)</th><th>Đã xuất</th>{canReceive && <><th>Nhận tốt</th><th>Nhận hỏng</th></>}<th>Đang chuyển</th><th>Chênh lệch mở</th></tr></thead><tbody>{transfer.lines.map((line, index) => { const progress=transfer.lineProgress?.find(p=>p.lineId===line.id); return <tr key={line.id}><td>{index + 1}</td><td>{line.productName}</td><td>{line.qtyBase}</td><td>{line.approvedQtyBase ?? '—'}</td><td>{progress?.dispatchedQtyBase??'—'}</td>{canReceive && <><td>{progress?.receivedGoodQtyBase??'—'}</td><td>{progress?.receivedDamagedQtyBase??'—'}</td></>}<td>{progress?.transitQtyBase??'—'}</td><td>{progress?.unresolvedQtyBase??'—'}</td></tr>; })}</tbody></table></div><p className="transfer-reason"><strong>Lý do chuyển:</strong> {transfer.reason || '—'}</p></section>
    {message && <p role="status">{message}</p>}{uncertain&&<button disabled={commandBusy} onClick={()=>{const saved=pendingCommand.current;if(saved)void run(saved.operation,()=>saved.execute());}}>Kiểm tra / thử lại thao tác trước</button>}
    {transfer.status === 'PENDING_APPROVAL' && canApprove && <section className="space-y-2 rounded border bg-white p-4"><h2 className="font-semibold">Duyệt yêu cầu</h2>
      <input className={field} value={reviewReason} maxLength={2000} onChange={(event) => setReviewReason(event.target.value)} placeholder="Ghi chú duyệt hoặc lý do từ chối" />
      <div className="flex gap-2"><button className={button} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'APPROVE', reason: reviewReason.trim() } }).unwrap())} disabled={!reviewReason.trim()||commandBusy}>Duyệt</button>
        <button className={button} disabled={!reviewReason.trim()} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'REJECT', reason: reviewReason.trim() } }).unwrap())}>Từ chối</button><button disabled={!reviewReason.trim()||commandBusy} onClick={()=>void run('review',(idempotencyKey)=>review({id:transfer.id,body:{idempotencyKey,expectedVersion:transfer.version,decision:'REVISE',reason:reviewReason.trim()}}).unwrap())}>Yêu cầu chỉnh sửa</button></div></section>}
    {canUpdate && transfer.createdBy===getCurrentUser()?.id && ['PENDING_APPROVAL','REVISION_REQUIRED','APPROVED'].includes(transfer.status) && !transfer.dispatches.length && <section className="space-y-3 rounded border border-red-200 bg-red-50 p-4"><h2 className="font-semibold text-red-900">Hủy yêu cầu điều chuyển</h2><p className="text-sm text-red-800">Chỉ hủy được yêu cầu chưa phát sinh phiếu xuất. Hãy nhập lý do để lưu lịch sử.</p><label className="block">Lý do hủy<input className={field} value={cancelRequestReason} maxLength={2000} onChange={event=>setCancelRequestReason(event.target.value)} placeholder="Nhập lý do hủy yêu cầu" /></label><button className={button} disabled={commandBusy||!cancelRequestReason.trim()} onClick={()=>void run('cancel-request',key=>cancelTransfer({id:transfer.id,body:{idempotencyKey:key,expectedVersion:transfer.version,reason:cancelRequestReason.trim()}}).unwrap())}>Hủy yêu cầu</button></section>}
    {transfer.status === 'APPROVED' && canDispatch && <section className="space-y-3 rounded border bg-white p-4"><h2 className="font-semibold">Tạo phiếu xuất</h2><p>Hệ thống tự lấy hàng đã chọn trong đơn từ tồn nguồn và chọn ô tập kết đang hoạt động. Bạn chỉ cần nhập số lượng cho đợt xuất này; có thể tạo thêm đợt nếu còn thiếu.</p>
      {transfer.lines.map((line) => { const input = dispatchLines[line.id] ?? {}; const candidates = sourceBalances(source, line.productId).filter(row=>!line.lotId||row.batch.id===line.lotId); const alreadyDispatched=Number(transfer.lineProgress?.find(row=>row.lineId===line.id)?.dispatchedQtyBase??0); const remainingApproved=Math.max(0,Number(line.approvedQtyBase??line.qtyBase)-alreadyDispatched); return <div className="grid gap-2 rounded border p-3 md:grid-cols-2" key={line.id}><div><p>{line.productName}</p><small>Còn phải xuất: {remainingApproved} · {candidates.length ? `Có ${candidates.length} tồn nguồn phù hợp` : 'Chưa có tồn nguồn phù hợp'}</small></div><input className={field} inputMode="decimal" disabled={!remainingApproved} placeholder="Số lượng xuất đợt này" value={input.qtyBase ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, qtyBase: event.target.value } })} /></div>; })}
      <button className={button} disabled={commandBusy} onClick={() => { const allocation = allocateSourceLines(source, transfer, dispatchLines); if (!allocation.lines.length || allocation.error) { setMessage(allocation.error || 'Nhập ít nhất một số lượng xuất.'); return; } void run('dispatch-and-pick-requirement', (idempotencyKey) => dispatch({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, lines: allocation.lines } }).unwrap().then((created) => requirement({ id: created.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: created.version } }).unwrap())); }}>{commandBusy ? 'Đang tạo phiếu và lệnh tập kết…' : 'Tạo phiếu xuất & lệnh tập kết'}</button></section>}
    {transfer.status === 'APPROVED' && canReceive && <p className={`transfer-completion-note ${missingLines.length || inTransit ? 'is-pending' : 'is-ready'}`}>{missingLines.length ? `Còn thiếu ${missingLines.length} dòng hàng. Sau khi xác nhận nhận hàng, tạo tiếp phiếu xuất bổ sung ở bước trên.` : inTransit ? 'Hàng đã xuất nhưng vẫn còn số lượng đang vận chuyển.' : 'Đã xuất đủ lượng yêu cầu; tiếp tục nhận hàng, cất hàng rồi đóng đơn.'}</p>}
    {transfer.status === 'APPROVED' && canDispatch && !canReceive && <p className="transfer-completion-note is-pending">Đã bàn giao cho vận chuyển. Chỉ nhân viên được phân công tại kho đích mới xem và thực hiện bước kiểm nhận.</p>}
    {transfer.status === 'APPROVED' && canDispatch && transfer.dispatches.filter((row) => row.status === 'DRAFT' && !hasRequirement(row.id)).map((row) => <section className="rounded border bg-white p-4" key={row.id}><b>{row.documentNo}</b> · chờ lấy hàng <button className={`ml-2 ${button}`} onClick={() => void run(`pick-requirement-${row.id}`, (idempotencyKey) => requirement({ id: row.id, body: { idempotencyKey, expectedVersion: row.version } }).unwrap())}>Tạo nhiệm vụ lấy hàng</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && transfer.dispatches.filter(d=>d.status==='POSTED'&&transfer.progress?.find(p=>p.dispatchId===d.id)?.lines.some(l=>l.remainingQtyBase!=='0')).map(document=><section className="space-y-3 rounded border bg-white p-4" key={document.id}><h2>Goods Receipt {document.documentNo}</h2><p>Kiểm nhận hàng tại kho đích trên module Goods Receipt.</p><Link className={button} to={`/receipts?transferId=${encodeURIComponent(transfer.id)}&dispatchId=${encodeURIComponent(document.id)}`}>Mở Goods Receipt để kiểm nhận</Link></section>)}
    {transfer.status === 'APPROVED' && canReceive && transfer.receipts.filter((row) => row.status === 'POSTED' && row.lines.some(l=>l.qualityCode!=='DAMAGED') && !hasRequirement(row.id)).map((document) => { const goodLines = document.lines.filter((line) => line.qualityCode !== 'DAMAGED'); return <section className="space-y-3 rounded border bg-white p-4" key={document.id}><h2 className="font-semibold">Cất hàng {document.documentNo}</h2>
      {goodLines.map((line) => <label className="block" key={line.id}>{line.productName}<select className={field} value={putawayLocations[line.id] ?? ''} onChange={(event) => setPutawayLocations({ ...putawayLocations, [line.id]: event.target.value })}><option value="">Chọn vị trí lưu trữ</option>{storageLocations.map((location) => <option value={location.id} key={location.id}>{location.code}</option>)}</select></label>)}
      <button className={button} onClick={() => { const destinations = goodLines.map((line) => ({ receiptLineId: line.id, locationId: putawayLocations[line.id] })); if (destinations.some((row) => !row.locationId)) { setMessage('Chọn vị trí lưu trữ cho mọi dòng hàng tốt.'); return; } void run(`putaway-requirement-${document.id}`, (idempotencyKey) => requirement({ id: document.id, body: { idempotencyKey, expectedVersion: document.version, destinations } }).unwrap()); }}>{goodLines.length ? 'Tạo nhiệm vụ xếp hàng' : 'Hoàn tất TO hàng hỏng'}</button></section>; })}
    {transfer.status === 'APPROVED' && transfer.tasks.filter((task) => task.status === 'OPEN' && (task.taskKind === 'PICK' ? canDispatch : canReceive)).map((task) => <section className="space-y-2 rounded border bg-white p-4" key={task.id}><b>{task.documentNo}</b> · {task.taskKind==='PICK'?'Đưa hàng ra ô tập kết':'Cất hàng vào ô đích'}
      {task.taskKind === 'PICK' && <input className={field} value={recipientNames[task.id] ?? ''} placeholder="Tên người nhận bàn giao" onChange={(event) => setRecipientNames({ ...recipientNames, [task.id]: event.target.value })} />}
      <button className={button} disabled={task.taskKind === 'PICK' && !recipientNames[task.id]?.trim()} onClick={() => void run(`confirm-task-${task.id}`, (idempotencyKey) => confirm({ id: task.id, body: { idempotencyKey, expectedVersion: task.version, ...(task.taskKind === 'PICK' ? { recipientName: recipientNames[task.id].trim() } : {}) } }).unwrap())}>{task.taskKind==='PICK'?'Xác nhận lấy hàng & bàn giao':'Xác nhận xếp hàng'}</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && <button className={button} onClick={() => void run('close', (idempotencyKey) => close({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version } }).unwrap())}>Hoàn tất đơn chuyển kho</button>}
    {transfer.status === 'APPROVED' && canReceive && missingLines.length && !inTransit && hasPostedReceipt && <section className="space-y-3 rounded border border-amber-200 bg-amber-50 p-4"><h2 className="font-semibold text-amber-900">Dừng chuyển tiếp và hoàn tất theo thực tế</h2><p className="text-sm text-amber-800">Đơn còn thiếu hàng nhưng bạn có thể ngưng các đợt tiếp theo. Hệ thống sẽ giữ lại số đã xuất/đã nhận và ghi lý do phần còn thiếu.</p><label className="block">Lý do dừng chuyển tiếp<input className={field} value={partialCloseReason} maxLength={2000} onChange={event=>setPartialCloseReason(event.target.value)} placeholder="Ví dụ: Kho nguồn hết hàng, khách chấp nhận giao thiếu…" /></label><button className={button} disabled={commandBusy||!partialCloseReason.trim()} onClick={()=>void run('close-partial',key=>closePartial({id:transfer.id,body:{idempotencyKey:key,expectedVersion:transfer.version,reason:partialCloseReason.trim()}}).unwrap())}>Dừng chuyển tiếp & ghi nhận hoàn tất</button></section>}
    {transfer.status==='APPROVED'&&canDispatch&&transfer.dispatches.filter(d=>d.status==='DRAFT').map(d=><section className="space-y-3" key={'cancel-'+d.id}><h2>Hủy phiếu xuất nháp {d.documentNo}</h2><label>Lý do hủy<input value={cancelReasons[d.id]??''} onChange={e=>setCancelReasons({...cancelReasons,[d.id]:e.target.value})}/></label><button disabled={commandBusy||!cancelReasons[d.id]?.trim()} onClick={()=>void run('cancel-'+d.id,key=>cancelDispatch({id:d.id,body:{idempotencyKey:key,expectedVersion:d.version,reason:cancelReasons[d.id].trim()}}).unwrap())}>Hủy nháp & trả giữ hàng</button></section>)}
    <TransferDifferences transfer={transfer} refresh={()=>void detail.refetch()} />
    <section className="space-y-3">
      <h2 className="font-semibold">Phiếu xuất và nhận</h2>{[...transfer.dispatches, ...(canReceive ? transfer.receipts : [])].map((document) => <div className="rounded border p-3" key={document.id}><b>{document.documentNo}</b> · <MovementStatus status={document.status} /> · phiên bản {document.version}{document.lines.map((line) => <p key={line.id}>{line.productName} · {line.qtyBase} · {line.qualityCode==='GOOD'?'Hàng tốt':line.qualityCode==='DAMAGED'?'Hàng hỏng':''}</p>)}</div>)}
      <h2 className="font-semibold">Nhiệm vụ nội bộ</h2>{transfer.tasks.map((task) => <p key={task.id}>{task.documentNo} · {task.taskKind==='PICK'?'Lấy hàng':'Xếp hàng'} · <MovementStatus status={task.status}/></p>)}</section>
  </main>;
}
