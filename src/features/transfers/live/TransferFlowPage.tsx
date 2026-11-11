import { TransferDifferences } from './TransferDifferences';
import { getCurrentUser } from '@shared/hooks';
import { MovementDocumentHeader, MovementFacts, MovementStatus } from '@shared/components/MovementDocumentHeader';
import { MovementList } from '@shared/components/MovementList';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { type TransferOptions, useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery,
  useCancelDraftDispatchMutation, useReviewTransferMutation, useCreateDispatchMutation, useCreateRequirementMutation,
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
  const canCreate = useHasPermission('stock_transfer:create');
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
  const [receive] = useReceiveTransferMutation();
  const [close] = useCloseTransferMutation();const [cancelDispatch]=useCancelDraftDispatchMutation();const [cancelReasons,setCancelReasons]=useState<Record<string,string>>({});
  const pendingCommand=useRef<{operation:string;execute:()=>Promise<{id:string}>}|null>(null);
  const busyRef=useRef(false);const [commandBusy,setCommandBusy]=useState(false);const [uncertain,setUncertain]=useState(false);
  const [message, setMessage] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [dispatchLines, setDispatchLines] = useState<LineInputs>({});
  const [recipientNames, setRecipientNames] = useState<Record<string, string>>({});
  const [receiptLines, setReceiptLines] = useState<ReceiptInputs>({});
  const [putawayLocations, setPutawayLocations] = useState<Record<string, string>>({});

  const run = async <T extends { id: string }>(operation: string, action: (idempotencyKey: string) => Promise<T>) => {
    if(busyRef.current)return;
    if(pendingCommand.current&&pendingCommand.current.operation!==operation){setMessage('Hãy kiểm tra / thử lại thao tác trước trước khi thực hiện thao tác khác.');return;}
    if(!pendingCommand.current){const key=crypto.randomUUID();pendingCommand.current={operation,execute:()=>action(key)};}
    const saved=pendingCommand.current;busyRef.current=true;setCommandBusy(true);
    try{await saved.execute();pendingCommand.current=null;setUncertain(false);setMessage('Đã lưu thay đổi.');await detail.refetch();}
    catch(error){const status=(error as {status?:number|string})?.status;if(typeof status==='number'&&status<500){pendingCommand.current=null;setUncertain(false);}else setUncertain(true);setMessage(errorText(error));}
    finally{busyRef.current=false;setCommandBusy(false);}
  };

  if (!id) {
    return <main className="operations-page movement-page space-y-5"><header className="movement-page-header"><div><span className="movement-eyebrow">ĐIỀU HÀNH KHO / DI CHUYỂN HÀNG</span><h1>Chuyển kho</h1><p>Theo dõi đơn điều chuyển, từ yêu cầu đến nhận và cất hàng tại kho đích.</p></div>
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
  const receivingLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'RECEIVING');
  const quarantineLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'QUARANTINE');

  return <main className="operations-page movement-detail space-y-5">
    <MovementDocumentHeader kind="transfer" title={transfer.documentNo} subtitle="Chi tiết đơn chuyển kho · Theo dõi và cập nhật các bước thực hiện." backTo="/transfers" backLabel="Danh sách đơn" status={transfer.status} actions={<>{['PENDING_APPROVAL','REVISION_REQUIRED'].includes(transfer.status)&&transfer.createdBy===getCurrentUser()?.id&&<Link className="movement-create-link" to={'/transfers/'+id+'/edit'}>Cập nhật yêu cầu</Link>}<button onClick={() => void detail.refetch()}>Làm mới</button></>} />
    <MovementFacts items={[{ label: 'Kho nguồn', value: transfer.sourceWarehouseName }, { label: 'Kho đích', value: transfer.destinationWarehouseName }, { label: 'Ngày tạo', value: transfer.createdAt ? new Date(transfer.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—' }, { label: 'Phiên bản', value: transfer.version }, { label: 'Số dòng hàng', value: transfer.lines.length }, { label: 'Lý do chuyển', value: transfer.reason }]} />
    <section className="space-y-3"><h2>Hàng hóa yêu cầu điều chuyển</h2><div className="overflow-x-auto"><table className="transfer-progress-table w-full text-left"><thead><tr><th>STT</th><th>Sản phẩm</th><th>Số lượng yêu cầu (gốc)</th><th>Số lượng đã duyệt (gốc)</th><th>Đã xuất</th><th>Nhận tốt</th><th>Nhận hỏng</th><th>Đang chuyển</th><th>Chênh lệch mở</th></tr></thead><tbody>{transfer.lines.map((line, index) => <tr key={line.id}><td>{index + 1}</td><td>{line.productName}</td><td>{line.qtyBase}</td><td>{line.approvedQtyBase ?? '—'}</td>{(['dispatchedQtyBase','receivedGoodQtyBase','receivedDamagedQtyBase','transitQtyBase','unresolvedQtyBase'] as const).map(key=><td key={key}>{transfer.lineProgress?.find(p=>p.lineId===line.id)?.[key]??'—'}</td>)}</tr>)}</tbody></table></div></section>
    {message && <p role="status">{message}</p>}{uncertain&&<button disabled={commandBusy} onClick={()=>{const saved=pendingCommand.current;if(saved)void run(saved.operation,()=>saved.execute());}}>Kiểm tra / thử lại thao tác trước</button>}
    {transfer.status === 'PENDING_APPROVAL' && canApprove && <section className="space-y-2 rounded border bg-white p-4"><h2 className="font-semibold">Duyệt yêu cầu</h2>
      <input className={field} value={reviewReason} maxLength={2000} onChange={(event) => setReviewReason(event.target.value)} placeholder="Ghi chú duyệt hoặc lý do từ chối" />
      <div className="flex gap-2"><button className={button} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'APPROVE', reason: reviewReason.trim() } }).unwrap())} disabled={!reviewReason.trim()||commandBusy}>Duyệt</button>
        <button className={button} disabled={!reviewReason.trim()} onClick={() => void run('review', (idempotencyKey) => review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'REJECT', reason: reviewReason.trim() } }).unwrap())}>Từ chối</button><button disabled={!reviewReason.trim()||commandBusy} onClick={()=>void run('review',(idempotencyKey)=>review({id:transfer.id,body:{idempotencyKey,expectedVersion:transfer.version,decision:'REVISE',reason:reviewReason.trim()}}).unwrap())}>Yêu cầu chỉnh sửa</button></div></section>}
    {transfer.status === 'APPROVED' && canDispatch && <section className="space-y-3 rounded border bg-white p-4"><h2 className="font-semibold">Tạo phiếu xuất</h2><p>Chọn tồn nguồn và khu tập kết cho từng dòng xuất. Có thể tạo nhiều đợt, nhưng tổng không vượt lượng duyệt.</p>
      {transfer.lines.map((line) => { const input = dispatchLines[line.id] ?? {}; const candidates = sourceBalances(source, line.productId).filter(row=>!line.lotId||row.batch.id===line.lotId); return <div className="grid gap-2 rounded border p-3 md:grid-cols-3" key={line.id}><p className="md:col-span-3">{line.productName} · lượng được duyệt: {line.approvedQtyBase ?? line.qtyBase}</p>
        <select className={field} value={input.sourceBalanceId ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, sourceBalanceId: event.target.value } })}><option value="">Chọn tồn nguồn</option>{candidates.map((row) => <option value={row.id} key={row.id}>{row.location.code} · lô {row.batch.manufacturerLot} · khả dụng {row.availableQtyBase??'—'}</option>)}</select>
        <select className={field} value={input.stagingLocationId ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, stagingLocationId: event.target.value } })}><option value="">Chọn khu tập kết</option>{source?.locations.filter((row) => row.locationType === 'STAGING').map((row) => <option value={row.id} key={row.id}>{row.code}</option>)}</select>
        <input className={field} inputMode="decimal" placeholder="Lượng đơn vị gốc" value={input.qtyBase ?? ''} onChange={(event) => setDispatchLines({ ...dispatchLines, [line.id]: { ...input, qtyBase: event.target.value } })} /></div>; })}
      <button className={button} onClick={() => { const lines = transfer.lines.filter(line=>dispatchLines[line.id]?.qtyBase?.trim()).map((line) => ({ requestLineId: line.id, ...dispatchLines[line.id] })); if (!lines.length || lines.some((line) => !line.sourceBalanceId || !line.stagingLocationId || !line.qtyBase)) { setMessage('Điền tồn nguồn, khu tập kết và số lượng cho mọi dòng xuất.'); return; } void run('dispatch', (idempotencyKey) => dispatch({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, lines: lines as { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] } }).unwrap()); }}>Tạo phiếu xuất</button></section>}
    {transfer.status === 'APPROVED' && canDispatch && transfer.dispatches.filter((row) => row.status === 'DRAFT' && !hasRequirement(row.id)).map((row) => <section className="rounded border bg-white p-4" key={row.id}><b>{row.documentNo}</b> · chờ lấy hàng <button className={`ml-2 ${button}`} onClick={() => void run(`pick-requirement-${row.id}`, (idempotencyKey) => requirement({ id: row.id, body: { idempotencyKey, expectedVersion: row.version } }).unwrap())}>Tạo nhiệm vụ lấy hàng</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && transfer.dispatches.filter(d=>d.status==='POSTED'&&transfer.progress?.find(p=>p.dispatchId===d.id)?.lines.some(l=>l.remainingQtyBase!=='0')).map(document=><section className="space-y-4" key={document.id}><h2>Kiểm nhận {document.documentNo}</h2><p>Nhập lượng thực nhận của lần này; bỏ trống dòng chưa nhận. Có thể ghi đồng thời hàng tốt và hàng hỏng.</p>
      {document.lines.map(line=><div className="space-y-3 rounded border p-3" key={line.id}><h3>{line.productName} · đang chuyển {transfer.progress?.find(p=>p.dispatchId===document.id)?.lines.find(l=>l.lineId===line.id)?.remainingQtyBase??'—'}</h3>{(['GOOD','DAMAGED'] as const).map(quality=>{const key=line.id+'_'+quality,input=receiptLines[key]??{};return <div className="grid gap-3 md:grid-cols-3" key={quality}><label>{quality==='GOOD'?'Lượng hàng tốt':'Lượng hàng hỏng'}<input inputMode="decimal" value={input.qtyBase??''} onChange={e=>setReceiptLines({...receiptLines,[key]:{...input,qtyBase:e.target.value,qualityCode:quality}})}/></label><label>Vị trí nhận<select value={input.locationId??''} onChange={e=>setReceiptLines({...receiptLines,[key]:{...input,locationId:e.target.value,qualityCode:quality}})}><option value="">Chọn vị trí</option>{(quality==='GOOD'?receivingLocations:quarantineLocations).map(l=><option key={l.id} value={l.id}>{l.code}</option>)}</select></label>{quality==='DAMAGED'&&<label>Lý do hỏng<input value={input.damageReason??''} onChange={e=>setReceiptLines({...receiptLines,[key]:{...input,damageReason:e.target.value,qualityCode:quality}})}/></label>}</div>;})}</div>)}
      <button disabled={commandBusy} onClick={()=>{const lines=document.lines.flatMap(line=>(['GOOD','DAMAGED'] as const).flatMap(quality=>{const input=receiptLines[line.id+'_'+quality];return input?.qtyBase?.trim()?[{dispatchLineId:line.id,qtyBase:input.qtyBase,locationId:input.locationId??'',qualityCode:quality,...(quality==='DAMAGED'&&{damageReason:input.damageReason})}]:[];}));if(!lines.length||lines.some(l=>!l.locationId||(l.qualityCode==='DAMAGED'&&!l.damageReason?.trim()))){setMessage('Nhập lượng thực nhận, vị trí và lý do hàng hỏng nếu có.');return;}void run('receive-'+document.id,key=>receive({id:document.id,body:{idempotencyKey:key,expectedVersion:document.version,lines}}).unwrap());}}>Ghi nhận nhận hàng</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && transfer.receipts.filter((row) => row.status === 'POSTED' && row.lines.some(l=>l.qualityCode!=='DAMAGED') && !hasRequirement(row.id)).map((document) => { const goodLines = document.lines.filter((line) => line.qualityCode !== 'DAMAGED'); return <section className="space-y-3 rounded border bg-white p-4" key={document.id}><h2 className="font-semibold">Cất hàng {document.documentNo}</h2>
      {goodLines.map((line) => <label className="block" key={line.id}>{line.productName}<select className={field} value={putawayLocations[line.id] ?? ''} onChange={(event) => setPutawayLocations({ ...putawayLocations, [line.id]: event.target.value })}><option value="">Chọn vị trí lưu trữ</option>{storageLocations.map((location) => <option value={location.id} key={location.id}>{location.code}</option>)}</select></label>)}
      <button className={button} onClick={() => { const destinations = goodLines.map((line) => ({ receiptLineId: line.id, locationId: putawayLocations[line.id] })); if (destinations.some((row) => !row.locationId)) { setMessage('Chọn vị trí lưu trữ cho mọi dòng hàng tốt.'); return; } void run(`putaway-requirement-${document.id}`, (idempotencyKey) => requirement({ id: document.id, body: { idempotencyKey, expectedVersion: document.version, destinations } }).unwrap()); }}>{goodLines.length ? 'Tạo nhiệm vụ xếp hàng' : 'Hoàn tất TO hàng hỏng'}</button></section>; })}
    {transfer.status === 'APPROVED' && transfer.tasks.filter((task) => task.status === 'OPEN' && (task.taskKind === 'PICK' ? canDispatch : canReceive)).map((task) => <section className="space-y-2 rounded border bg-white p-4" key={task.id}><b>{task.documentNo}</b> · {task.taskKind}
      {task.taskKind === 'PICK' && <input className={field} value={recipientNames[task.id] ?? ''} placeholder="Tên người nhận bàn giao" onChange={(event) => setRecipientNames({ ...recipientNames, [task.id]: event.target.value })} />}
      <button className={button} disabled={task.taskKind === 'PICK' && !recipientNames[task.id]?.trim()} onClick={() => void run(`confirm-task-${task.id}`, (idempotencyKey) => confirm({ id: task.id, body: { idempotencyKey, expectedVersion: task.version, ...(task.taskKind === 'PICK' ? { recipientName: recipientNames[task.id].trim() } : {}) } }).unwrap())}>{task.taskKind==='PICK'?'Xác nhận lấy hàng & bàn giao':'Xác nhận xếp hàng'}</button></section>)}
    {transfer.status === 'APPROVED' && canReceive && <button className={button} onClick={() => void run('close', (idempotencyKey) => close({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version } }).unwrap())}>Hoàn tất đơn chuyển kho</button>}
    {transfer.status==='APPROVED'&&canDispatch&&transfer.dispatches.filter(d=>d.status==='DRAFT').map(d=><section className="space-y-3" key={'cancel-'+d.id}><h2>Hủy phiếu xuất nháp {d.documentNo}</h2><label>Lý do hủy<input value={cancelReasons[d.id]??''} onChange={e=>setCancelReasons({...cancelReasons,[d.id]:e.target.value})}/></label><button disabled={commandBusy||!cancelReasons[d.id]?.trim()} onClick={()=>void run('cancel-'+d.id,key=>cancelDispatch({id:d.id,body:{idempotencyKey:key,expectedVersion:d.version,reason:cancelReasons[d.id].trim()}}).unwrap())}>Hủy nháp & trả giữ hàng</button></section>)}
    <TransferDifferences transfer={transfer} refresh={()=>void detail.refetch()} />
    <section className="space-y-3">
      <h2 className="font-semibold">Phiếu xuất và nhận</h2>{[...transfer.dispatches, ...transfer.receipts].map((document) => <div className="rounded border p-3" key={document.id}><b>{document.documentNo}</b> · <MovementStatus status={document.status} /> · phiên bản {document.version}{document.lines.map((line) => <p key={line.id}>{line.productName} · {line.qtyBase} · {line.qualityCode==='GOOD'?'Hàng tốt':line.qualityCode==='DAMAGED'?'Hàng hỏng':''}</p>)}</div>)}
      <h2 className="font-semibold">Nhiệm vụ nội bộ</h2>{transfer.tasks.map((task) => <p key={task.id}>{task.documentNo} · {task.taskKind==='PICK'?'Lấy hàng':'Xếp hàng'} · <MovementStatus status={task.status}/></p>)}</section>
  </main>;
}
