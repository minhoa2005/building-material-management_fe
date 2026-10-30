import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import {
  useGetLiveLocationMovesQuery, useGetLiveLocationMoveQuery, useGetLocationMoveOptionsQuery,
  useCreateLiveLocationMoveMutation, useEditLiveLocationMoveMutation,
  useConfirmLiveLocationMoveMutation, useCancelLiveLocationMoveMutation,
  type LocationMoveDetail, type LocationMoveFormLine,
} from './api';

type DraftLine = { sourceBalanceId: string; toLocationId: string; conversionId: string; enteredQty: string };
const blankLine = (): DraftLine => ({ sourceBalanceId: '', toLocationId: '', conversionId: '', enteredQty: '' });
const statusName: Record<string, string> = { OPEN: 'Chờ xác nhận', PARTIAL: 'Đã chuyển một phần',
  CONFIRMED: 'Đã xác nhận', CANCELLED: 'Đã hủy' };
const name = (status: string) => statusName[status] ?? status;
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

function MoveForm({ initial, onDone, onClose }: { initial?: LocationMoveDetail; onDone: (id: string) => void; onClose: () => void }) {
  const [warehouseId, setWarehouseId] = useState(initial?.warehouseId ?? '');
  const [reason, setReason] = useState(initial?.reason ?? '');
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines.map((line) => ({
    sourceBalanceId: line.sourceBalanceId, toLocationId: line.toLocationId,
    conversionId: line.conversionId, enteredQty: line.enteredQty,
  })) ?? [blankLine()]);
  const key = useRef<string | null>(null);
  const [formError, setFormError] = useState('');
  const warehouseQuery = useGetLocationMoveOptionsQuery(undefined);
  const optionsQuery = useGetLocationMoveOptionsQuery(warehouseId || undefined, { skip: !warehouseId });
  const [create, createState] = useCreateLiveLocationMoveMutation();
  const [edit, editState] = useEditLiveLocationMoveMutation();
  const options = optionsQuery.data;
  const mutate = (next: DraftLine[]) => { key.current = null; setLines(next); setFormError(''); };
  const changeLine = (index: number, changes: Partial<DraftLine>) => mutate(lines.map((line, at) => at === index ? { ...line, ...changes } : line));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!warehouseId || !reason.trim() || !options || lines.length === 0) {
      setFormError('Chọn kho, nhập lý do và ít nhất một dòng hàng.'); return;
    }
    const payloadLines: LocationMoveFormLine[] = [];
    for (const line of lines) {
      const balance = options.balances.find((item) => item.id === line.sourceBalanceId);
      if (!balance || !line.toLocationId || !line.conversionId || !line.enteredQty) {
        setFormError('Mỗi dòng cần tồn nguồn, vị trí đích, đơn vị quy đổi và số lượng.'); return;
      }
      payloadLines.push({ sourceBalanceId: balance.id, sourceBalanceVersion: balance.version,
        toLocationId: line.toLocationId, conversionId: line.conversionId, enteredQty: line.enteredQty.trim() });
    }
    key.current ??= crypto.randomUUID();
    try {
      const body = { idempotencyKey: key.current, reason: reason.trim(), lines: payloadLines };
      const result = initial
        ? await edit({ id: initial.id, body: { ...body, expectedVersion: initial.version } }).unwrap()
        : await create({ ...body, warehouseId }).unwrap();
      key.current = null;
      onDone(result.id);
    } catch (error) { setFormError(errorMessage(error)); }
  };
  return <form onSubmit={submit} className="space-y-4 rounded border bg-white p-4">
    <h2 className="text-lg font-semibold">{initial ? 'Sửa Transfer Order chưa xác nhận' : 'Tạo Transfer Order chuyển vị trí'}</h2>
    {warehouseQuery.error && <p role="alert">{errorMessage(warehouseQuery.error)}</p>}
    <label className="block">Kho
      <select className={`ml-2 ${field}`} value={warehouseId} disabled={Boolean(initial)} onChange={(event) => {
        key.current = null; setWarehouseId(event.target.value); setLines([blankLine()]);
      }}><option value="">Chọn kho</option>{warehouseQuery.data?.warehouses.map((item) =>
        <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select>
    </label>
    <label className="block">Lý do <input className={`ml-2 w-full max-w-xl ${field}`} value={reason}
      onChange={(event) => { key.current = null; setReason(event.target.value); }} required maxLength={2000} /></label>
    {optionsQuery.isFetching && <p>Đang tải tồn và vị trí…</p>}
    {optionsQuery.error && <p role="alert">{errorMessage(optionsQuery.error)}</p>}
    {lines.map((line, index) => {
      const balance = options?.balances.find((item) => item.id === line.sourceBalanceId);
      const sourceLocation = options?.locations.find((item) => item.id === balance?.locationId);
      return <div key={index} className="space-y-2 rounded border p-3">
        <div className="flex justify-between"><strong>Dòng {index + 1}</strong>{lines.length > 1 &&
          <button className={button} type="button" onClick={() => mutate(lines.filter((_, at) => at !== index))}>Xóa dòng</button>}</div>
        <div className="grid gap-3 md:grid-cols-2">
          <label>Tồn nguồn<select className={`block w-full ${field}`} value={line.sourceBalanceId} onChange={(event) => changeLine(index,
            { sourceBalanceId: event.target.value, toLocationId: '', conversionId: '' })}>
            <option value="">Chọn sản phẩm, lô, vị trí</option>{options?.balances.map((item) =>
              <option key={item.id} value={item.id}>{item.locationCode} · {item.productSku} · {item.productName} · lô {item.manufacturerLot} · {item.qtyBase} đơn vị cơ sở{item.held ? ' · ĐANG GIỮ' : ''}</option>)}</select></label>
          <label>Vị trí đích<select className={`block w-full ${field}`} value={line.toLocationId} onChange={(event) => changeLine(index, { toLocationId: event.target.value })}>
            <option value="">Chọn vị trí</option>{options?.locations.filter((item) => item.id !== balance?.locationId && item.kind === sourceLocation?.kind).map((item) =>
              <option key={item.id} value={item.id}>{item.code} · {item.kind}</option>)}</select></label>
          <label>Đơn vị<select className={`block w-full ${field}`} value={line.conversionId} onChange={(event) => changeLine(index, { conversionId: event.target.value })}>
            <option value="">Chọn đơn vị</option>{balance?.conversions.map((item) =>
              <option key={item.id} value={item.id}>{item.uomCode} · 1 = {item.basePerUnit} đơn vị cơ sở</option>)}</select></label>
          <label>Số lượng<input className={`block w-full ${field}`} inputMode="decimal" value={line.enteredQty}
            onChange={(event) => changeLine(index, { enteredQty: event.target.value })} placeholder="Ví dụ: 2.5" /></label>
        </div>
      </div>;
    })}
    <button className={button} type="button" onClick={() => mutate([...lines, blankLine()])}>Thêm dòng</button>
    {formError && <p role="alert" className="text-red-700">{formError}</p>}
    <div className="flex gap-2"><button className={button} type="submit" disabled={createState.isLoading || editState.isLoading}>Lưu lệnh</button>
      <button className={button} type="button" onClick={onClose}>Đóng</button></div>
  </form>;
}

export function LiveLocationMovesListPage() {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const [showCreate, setShowCreate] = useState(false);
  const [qDraft, setQDraft] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useGetLiveLocationMovesQuery({ page, limit: 20,
    ...(q ? { q } : {}), ...(status ? { status } : {}) });
  return <main className="space-y-5 p-6"><header className="flex flex-wrap justify-between gap-3">
    <div><h1 className="text-2xl font-bold">Chuyển vị trí trong kho</h1><p>Transfer Order cùng kho; tạo lệnh không thay đổi tồn.</p></div>
    {role === 'warehouse' && <button className={button} onClick={() => setShowCreate(true)}>Tạo Transfer Order</button>}</header>
    {showCreate && <MoveForm onClose={() => setShowCreate(false)} onDone={(id) => { setShowCreate(false); refetch(); navigate(`/location-moves/${id}`); }} />}
    <div className="flex flex-wrap gap-2"><form onSubmit={(event) => { event.preventDefault(); setPage(1); setQ(qDraft.trim()); }}>
      <input className={field} aria-label="Tìm mã lệnh" placeholder="Mã lệnh" value={qDraft} onChange={(event) => setQDraft(event.target.value)} />
      <button className={button}>Tìm</button></form>
      <select className={field} aria-label="Lọc trạng thái" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
        <option value="">Tất cả trạng thái</option>{Object.entries(statusName).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
      </select><button className={button} onClick={() => refetch()}>Tải lại</button></div>
    {error && <p role="alert">{errorMessage(error)}</p>}{isLoading && <p>Đang tải danh sách…</p>}
    {data && !error && <><p>{data.total} lệnh</p><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b">
      <th className="p-2">Mã lệnh</th><th>Kho</th><th>Trạng thái</th><th>Ngày tạo</th><th>Chi tiết</th></tr></thead><tbody>
      {data.items.map((item) => <tr key={item.id} className="border-b"><td className="p-2">{item.documentNo}</td>
        <td>{item.warehouseName}</td><td>{name(item.workflowStatus)}</td><td>{date(item.createdAt)}</td>
        <td><Link className="text-blue-700 underline" to={`/location-moves/${item.id}`}>Xem</Link></td></tr>)}</tbody></table></div>
      {data.items.length === 0 && <p>Chưa có lệnh trong phạm vi kho của bạn.</p>}
      <div className="flex gap-2"><button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button>
        <span className="py-2">Trang {page}</span><button className={button} disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>Sau</button></div></>}
  </main>;
}

export function LiveLocationMoveDetailPage() {
  const { id = '' } = useParams();
  const role = useCurrentRole();
  const user = getCurrentUser();
  const { data, isLoading, error, refetch } = useGetLiveLocationMoveQuery(id, { skip: !id });
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirm, confirmState] = useConfirmLiveLocationMoveMutation();
  const [cancel, cancelState] = useCancelLiveLocationMoveMutation();
  useEffect(() => { if (data) setQuantities(Object.fromEntries(data.lines.map((line) => [line.id, line.remainingQtyBase]))); }, [data]);
  const creator = role === 'warehouse' && Boolean(user?.id) && user?.id === data?.createdBy;
  const active = data?.workflowStatus === 'OPEN' || data?.workflowStatus === 'PARTIAL';
  const submitConfirmation = async () => {
    if (!data) return;
    const lines = data.lines.filter((line) => quantities[line.id]?.trim() && quantities[line.id].trim() !== '0')
      .map((line) => ({ lineId: line.id, actualQtyBase: quantities[line.id].trim() }));
    if (!lines.length) { setActionError('Nhập số lượng thực chuyển cho ít nhất một dòng.'); return; }
    try { await confirm({ id: data.id, body: { expectedVersion: data.version, idempotencyKey: crypto.randomUUID(), lines } }).unwrap();
      setConfirming(false); setActionError(''); refetch(); }
    catch (cause) { setActionError(errorMessage(cause)); }
  };
  const submitCancellation = async () => {
    if (!data || !cancelReason.trim()) { setActionError('Nhập lý do hủy.'); return; }
    try { await cancel({ id: data.id, body: { expectedVersion: data.version, idempotencyKey: crypto.randomUUID(), reason: cancelReason.trim() } }).unwrap();
      setCancelling(false); setActionError(''); refetch(); }
    catch (cause) { setActionError(errorMessage(cause)); }
  };
  return <main className="space-y-5 p-6"><Link className="text-blue-700 underline" to="/location-moves">← Danh sách chuyển vị trí</Link>
    {isLoading && <p>Đang tải lệnh…</p>}{error && <p role="alert">{errorMessage(error)}</p>}
    {data && !error && <><header><h1 className="text-2xl font-bold">{data.documentNo}</h1>
      <p>{data.warehouseName} · {name(data.workflowStatus)} · Phiên bản {data.version} · {date(data.createdAt)}</p><p>Lý do: {data.reason}</p></header>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={() => refetch()}>Tải lại</button>
        {creator && data.workflowStatus === 'OPEN' && <button className={button} onClick={() => { setEditing(true); setActionError(''); }}>Sửa lệnh</button>}
        {creator && active && <><button className={button} onClick={() => { setConfirming(true); setActionError(''); }}>Xác nhận thực chuyển</button>
          <button className={button} onClick={() => { setCancelling(true); setActionError(''); }}>Hủy phần chưa chuyển</button></>}</div>
      {editing && <MoveForm key={`${data.id}-${data.version}`} initial={data} onClose={() => setEditing(false)}
        onDone={() => { setEditing(false); refetch(); }} />}
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b">
        <th className="p-2">Sản phẩm / lô</th><th>Nguồn → Đích</th><th>Kế hoạch</th><th>Đã chuyển</th><th>Còn lại</th></tr></thead><tbody>
        {data.lines.map((line) => <tr key={line.id} className="border-b"><td className="p-2">{line.productName} · {line.lot?.manufacturerLot ?? '—'}</td>
          <td>{line.fromLocationCode} → {line.toLocationCode}</td><td>{line.plannedQtyBase}</td><td>{line.actualQtyBase}</td><td>{line.remainingQtyBase}</td></tr>)}</tbody></table></div>
      {confirming && <section className="space-y-3 rounded border p-4"><h2 className="font-semibold">Xác nhận số lượng thực chuyển (đơn vị cơ sở)</h2>
        {data.lines.filter((line) => line.remainingQtyBase !== '0').map((line) => <label key={line.id} className="block">
          {line.productName} · {line.fromLocationCode} → {line.toLocationCode} (còn {line.remainingQtyBase})
          <input className={`ml-2 ${field}`} inputMode="decimal" value={quantities[line.id] ?? ''}
            onChange={(event) => setQuantities({ ...quantities, [line.id]: event.target.value })} /></label>)}
        <button className={button} disabled={confirmState.isLoading} onClick={submitConfirmation}>Xác nhận và cập nhật tồn</button>
        <button className={button} onClick={() => setConfirming(false)}>Đóng</button></section>}
      {cancelling && <section className="space-y-3 rounded border p-4"><h2 className="font-semibold">Hủy phần chưa chuyển</h2>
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
