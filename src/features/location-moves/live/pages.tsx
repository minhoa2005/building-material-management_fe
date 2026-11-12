import { MovementDocumentHeader, MovementFacts } from '@shared/components/MovementDocumentHeader';
import { MovementList } from '@shared/components/MovementList';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { MoveForm } from './MoveForm';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import {
  useGetLiveLocationMovesQuery, useGetLiveLocationMoveQuery,
  useConfirmLiveLocationMoveMutation, useCancelLiveLocationMoveMutation,
} from './api';

const date = (value?: string) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const errorMessage = (error: unknown) => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') return data.message;
  }
  return 'Không thực hiện được. Hãy kiểm tra dữ liệu và thử lại.';
};
const field = 'rounded border border-slate-300 px-3 py-2';
const button = 'rounded border border-slate-300 px-3 py-2 disabled:opacity-50';

export function LiveLocationMovesListPage() {
  const canCreate = useHasPermission('stock_relocation:create');
  const controls = useMovementFilters();
  const list = useGetLiveLocationMovesQuery(controls.query, { skip: controls.invalidDates });
  return <main className="operations-page movement-page space-y-5"><header className="movement-page-header">
    <div><span className="movement-eyebrow">ĐIỀU HÀNH KHO / DI CHUYỂN HÀNG</span><h1>Chuyển vị trí trong kho</h1><p>Theo dõi đơn chuyển hàng giữa các vị trí trong cùng kho.</p></div>
    {canCreate && <Link className="movement-primary movement-create-link" to="/location-moves/create">+ Tạo đơn chuyển vị trí</Link>}
  </header>
  <MovementList mode="move" controls={controls} data={list.data} rows={(list.currentData?.items ?? []).map(item => ({ id: item.id, documentNo: item.documentNo, warehouse: item.warehouseName, status: item.workflowStatus, createdAt: item.createdAt }))}
    loading={list.isFetching && !list.currentData} refreshing={list.isFetching} error={list.error ? errorMessage(list.error) : undefined} onRefresh={() => void list.refetch()} />
  </main>;
}

export function LiveLocationMoveDetailPage() {
  const { id = '' } = useParams();
  const canCreate = useHasPermission('stock_relocation:create');
  const canConfirm = useHasPermission('stock_relocation:confirm');
  const user = getCurrentUser();
  const { data, isLoading, error, refetch } = useGetLiveLocationMoveQuery(id, { skip: !id, refetchOnMountOrArgChange: true });
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirm, confirmState] = useConfirmLiveLocationMoveMutation();
  const [cancel, cancelState] = useCancelLiveLocationMoveMutation();
  const confirmKey=useRef<string|null>(null),cancelKey=useRef<string|null>(null);
  const creator = canCreate && Boolean(user?.id) && user?.id === data?.createdBy;
  const active = data?.workflowStatus === 'OPEN';
  const submitConfirmation = async () => {
    if (!data) return;
    const lines=data.lines.map((line)=>({lineId:line.id,actualQtyBase:line.plannedQtyBase}));
    confirmKey.current??=crypto.randomUUID();
    try { await confirm({ id: data.id, body: { expectedVersion: data.version, idempotencyKey: confirmKey.current, lines } }).unwrap();
      confirmKey.current=null;setConfirming(false); setActionError(''); refetch(); }
    catch (cause) { setActionError(errorMessage(cause)); }
  };
  const submitCancellation = async () => {
    if (!data || !cancelReason.trim()) { setActionError('Nhập lý do hủy.'); return; }
    cancelKey.current??=crypto.randomUUID();
    try { await cancel({ id: data.id, body: { expectedVersion: data.version, idempotencyKey: cancelKey.current, reason: cancelReason.trim() } }).unwrap();
      cancelKey.current=null;setCancelling(false); setActionError(''); refetch(); }
    catch (cause) { setActionError(errorMessage(cause)); }
  };
  return <main className="operations-page movement-detail space-y-5">
    {isLoading && <p>Đang tải đơn…</p>}{error && <p role="alert">{errorMessage(error)}</p>}
    {data && !error && <>
      <MovementDocumentHeader kind="move" title={data.documentNo} subtitle="Chi tiết đơn chuyển vị trí · Theo dõi hàng hóa và lịch sử thực hiện." backTo="/location-moves" backLabel="Danh sách đơn" status={data.workflowStatus} actions={<>
        <button onClick={() => void refetch()}>Làm mới</button>
        {creator && active && <Link className="movement-primary movement-create-link" to={'/location-moves/' + data.id + '/edit'}>Cập nhật đơn</Link>}
      </>} />
      <MovementFacts items={[{ label: 'Kho thực hiện', value: data.warehouseName }, { label: 'Ngày tạo', value: date(data.createdAt) }, { label: 'Phiên bản', value: data.version }, { label: 'Số dòng hàng', value: data.lines.length }, { label: 'Lý do chuyển', value: data.reason }]} />
      {creator && active && <section className="movement-action-panel"><div><h2>Thực hiện đơn chuyển vị trí</h2><p>Kiểm tra hàng hóa và vị trí trước khi xác nhận. Xác nhận sẽ cập nhật tồn kho.</p></div><div className="flex flex-wrap gap-2">
        {canConfirm && <button className="movement-primary" onClick={() => { setConfirming(true); setCancelling(false); setActionError(''); }}>Xác nhận thực chuyển</button>}
        <button onClick={() => { setCancelling(true); setConfirming(false); setActionError(''); }}>Hủy đơn chưa chuyển</button>
      </div></section>}
      <h2 className="font-semibold">Hàng hóa chuyển vị trí</h2>
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b">
        <th>STT</th><th className="p-2">Sản phẩm / lô</th><th>Vị trí nguồn → Vị trí đích</th><th>Kế hoạch</th><th>Đã chuyển</th><th>Còn lại</th></tr></thead><tbody>
        {data.lines.map((line, index) => <tr key={line.id} className="border-b"><td>{index + 1}</td><td className="p-2">{line.productName} · {line.lot?.manufacturerLot ?? '—'}</td>
          <td>{line.fromLocationLabel} → {line.toLocationLabel}</td><td>{line.plannedQtyBase}</td><td>{line.actualQtyBase}</td><td>{line.remainingQtyBase}</td></tr>)}</tbody></table></div>
      {confirming && <section className="space-y-3 rounded border p-4"><h2 className="font-semibold">Xác nhận chuyển trọn lệnh</h2>
        <p>BF03 ghi nhận toàn bộ dòng đúng số lượng đã lập; muốn chuyển lượng khác cần sửa lệnh trước khi xác nhận.</p>
        {data.lines.map((line) => <p key={line.id}>{line.productName} · {line.fromLocationLabel} → {line.toLocationLabel}: {line.plannedQtyBase} đơn vị gốc</p>)}
        <button className={button} disabled={confirmState.isLoading} onClick={submitConfirmation}>Xác nhận và cập nhật tồn</button>
        <button className={button} onClick={() => setConfirming(false)}>Đóng</button></section>}
      {cancelling && <section className="space-y-3 rounded border p-4"><h2 className="font-semibold">Hủy lệnh chưa chuyển</h2>
        <input className={`block w-full max-w-xl ${field}`} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Lý do hủy" />
        <button className={button} disabled={cancelState.isLoading} onClick={submitCancellation}>Xác nhận hủy</button>
        <button className={button} onClick={() => setCancelling(false)}>Đóng</button></section>}
      {actionError && <p role="alert" className="text-red-700">{actionError}</p>}
      <section><h2 className="font-semibold">Lịch sử lệnh</h2><ul>{data.operations.map((operation) =>
        <li key={operation.id}>{date(operation.performedAt)} · {operation.operation} · phiên bản {operation.documentVersion}
          {operation.reason ? ` · ${operation.reason}` : ''}</li>)}</ul></section>
      <section><h2 className="font-semibold">Lịch sử cập nhật tồn</h2>{data.postings.length === 0 ? <p>Chưa có bút toán.</p> :
        <ul>{data.postings.map((posting) => <li key={posting.id}>{date(posting.postedAt)} · {posting.operation} · {posting.movements.length} dòng</li>)}</ul>}</section>
    </>}
  </main>;
}

export function LiveLocationMoveEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canCreate = useHasPermission('stock_relocation:create');
  const user = getCurrentUser();
  const detail = useGetLiveLocationMoveQuery(id ?? '', { skip: !id, refetchOnMountOrArgChange: true });
  const data = detail.currentData;
  const backTo = id ? '/location-moves/' + id : '/location-moves';
  const editable = !id || (data?.workflowStatus === 'OPEN' && data.createdBy === user?.id);
  return <main className="operations-page movement-editor space-y-5">
    <MovementDocumentHeader kind="move" title={id ? 'Cập nhật đơn chuyển vị trí' : 'Tạo đơn chuyển vị trí'} subtitle={id ? 'Chỉnh sửa hàng hóa và vị trí trước khi xác nhận thực chuyển.' : 'Chọn kho, vị trí nguồn, vị trí đích và hàng hóa cần chuyển.'} backTo={backTo} backLabel={id ? 'Chi tiết đơn' : 'Danh sách đơn'} status={data?.workflowStatus} />
    {id && detail.isFetching && !data ? <p>Đang tải đơn…</p> : detail.error ? <p role="alert">{errorMessage(detail.error)}</p> : !canCreate || !editable ? <p role="alert">Đơn không còn được phép cập nhật hoặc bạn không có quyền thực hiện.</p> : <>
      {data && <MovementFacts items={[{ label: 'Mã đơn', value: data.documentNo }, { label: 'Kho', value: data.warehouseName }, { label: 'Phiên bản đang sửa', value: data.version }]} />}
      <MoveForm key={id ?? 'create'} initial={data} onClose={() => navigate(backTo)} onDone={savedId => navigate('/location-moves/' + savedId, { replace: true })} />
    </>}
  </main>;
}
