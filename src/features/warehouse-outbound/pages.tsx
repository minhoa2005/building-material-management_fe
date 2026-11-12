import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGetWarehouseOutboundDetailQuery, useGetWarehouseOutboundListQuery, useGetWarehouseSalesOrderDetailQuery } from './api';

const statusLabel: Record<string, string> = { DRAFT: 'Nháp', OPEN: 'Đang mở', IN_PROGRESS: 'Đang xử lý',
  POSTED: 'Đã xuất', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã huỷ', CONFIRMED: 'Đã xác nhận' };
const label = (status: string) => statusLabel[status] ?? status;
const date = (value?: string) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const errorText = (error: unknown) => {
  if (error && typeof error === 'object' && 'status' in error) {
    if (error.status === 404) return 'Không tìm thấy chứng từ trong kho được phân công.';
    if (error.status === 403) return 'Tài khoản không có quyền xem chứng từ này.';
  }
  return 'Không tải được dữ liệu. Hãy kiểm tra kết nối và thử lại.';
};

export function WarehouseOutboundListPage() {
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, error, refetch } = useGetWarehouseOutboundListQuery({ page, limit: 20, ...(search && { q: search }), ...(status && { status }) });
  return <main className="operations-page p-6 space-y-5">
    <header><h1 className="text-2xl font-bold">Phiếu xuất kho</h1><p>Danh sách theo các kho được phân công.</p></header>
    <div className="flex flex-wrap gap-3">
      <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(draftSearch.trim()); }} className="flex gap-2">
        <input aria-label="Tìm mã phiếu xuất" className="border rounded px-3 py-2" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder="Mã phiếu xuất" />
        <button className="border rounded px-3 py-2" type="submit">Tìm</button>
      </form>
      <select aria-label="Lọc trạng thái phiếu xuất" className="border rounded px-3 py-2" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
        <option value="">Tất cả trạng thái</option>{['DRAFT', 'OPEN', 'IN_PROGRESS', 'POSTED', 'COMPLETED', 'CANCELLED'].map((value) => <option key={value} value={value}>{label(value)}</option>)}
      </select>
      <button className="border rounded px-3 py-2" onClick={() => refetch()}>Tải lại</button>
    </div>
    {error && <div role="alert">{errorText(error)}</div>}
    {isLoading ? <p>Đang tải phiếu xuất…</p> : !error && <>
      <p>{isFetching ? 'Đang cập nhật… ' : ''}{data?.total ?? 0} phiếu xuất</p>
      <div className="overflow-x-auto"><table className="w-full text-left border-collapse"><thead><tr className="border-b"><th className="p-3">Mã phiếu</th><th>Trạng thái</th><th>Ngày tạo</th><th>Số dòng</th><th>Chi tiết</th></tr></thead>
        <tbody>{data?.items.map((item) => <tr className="border-b" key={item.id}><td className="p-3 font-medium">{item.documentNo}</td><td>{label(item.status)}</td><td>{date(item.createdAt)}</td><td>{item.lines.length}</td><td><Link className="text-blue-700 underline" to={`/warehouse/outbound-deliveries/${item.id}`}>Xem</Link></td></tr>)}</tbody></table></div>
      {data?.items.length === 0 && <p>Chưa có phiếu xuất trong phạm vi của bạn.</p>}
      <div className="flex items-center gap-3"><button className="border rounded px-3 py-2 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button><span>Trang {page}</span><button className="border rounded px-3 py-2 disabled:opacity-50" disabled={page * 20 >= (data?.total ?? 0)} onClick={() => setPage(page + 1)}>Sau</button></div>
    </>}
  </main>;
}

export function WarehouseOutboundDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading, error, refetch } = useGetWarehouseOutboundDetailQuery(id, { skip: !id });
  return <main className="operations-page p-6 space-y-5">
    <Link className="text-blue-700 underline" to="/warehouse/outbound-deliveries">← Danh sách phiếu xuất</Link>
    {isLoading && <p>Đang tải chi tiết…</p>}{error && <p role="alert">{errorText(error)}</p>}
    {data && !error && <><header><h1 className="text-2xl font-bold">{data.documentNo}</h1><p>{label(data.status)} · Kho {data.warehouseId} · Dự kiến {date(data.plannedOn)}</p></header>
      <button className="border rounded px-3 py-2" onClick={() => refetch()}>Tải lại</button>
      <p>Yêu cầu xuất: {data.issueRequest.documentNo} · Đơn bán: <Link className="text-blue-700 underline" to={`/warehouse/sales-orders/${data.salesOrder.id}`}>{data.salesOrder.documentNo}</Link></p>
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="p-3">Sản phẩm</th><th>Yêu cầu (đơn vị cơ sở)</th><th>Đã xuất</th><th>Nhận lại do giao lỗi</th><th>Thực xuất ròng</th><th>Khách đã nhận</th></tr></thead><tbody>
        {data.lines.map((line) => <tr className="border-b" key={line.id}><td className="p-3">{line.productName}</td><td>{line.qtyBase}</td><td>{line.grossIssuedQtyBase}</td><td>{line.returnedFailedDeliveryQtyBase}</td><td>{line.netIssuedQtyBase}</td><td>{line.deliveredQtyBase}</td></tr>)}
      </tbody></table></div>
      <section className="space-y-2"><h2 className="font-semibold">Các mốc thực hiện</h2>
        {([['Lệnh soạn hàng', data.tasks], ['Phiếu xuất thực tế', data.goodsIssues], ['Xác nhận giao', data.deliveryConfirmations], ['Nhận lại do giao lỗi', data.failedDeliveryReceipts]] as const).map(([title, docs]) =>
          <div key={title}><h3 className="font-medium">{title}</h3><p>{docs.length ? docs.map((doc) => `${doc.documentNo} (${label(doc.status)})`).join(', ') : 'Chưa có'}</p></div>)}
        <div><h3 className="font-medium">Giữ hàng</h3><p>{data.reservations.length ? data.reservations.map((row) => `${row.qtyBase} đơn vị cơ sở (${label(row.status)})`).join(', ') : 'Chưa có'}</p></div>
        <div><h3 className="font-medium">Cam kết giao lại</h3><p>{data.commitmentTransfers.length ? data.commitmentTransfers.map((row) => `${row.qtyBase} đơn vị cơ sở`).join(', ') : 'Chưa có'}</p></div>
      </section>
    </>}
  </main>;
}

export function WarehouseSalesOrderDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading, error } = useGetWarehouseSalesOrderDetailQuery(id, { skip: !id });
  return <main className="operations-page p-6 space-y-5"><Link className="text-blue-700 underline" to="/warehouse/outbound-deliveries">← Danh sách phiếu xuất</Link>
    {isLoading && <p>Đang tải đơn bán…</p>}{error && <p role="alert">{errorText(error)}</p>}
    {data && !error && <><h1 className="text-2xl font-bold">Đơn bán {data.documentNo}</h1><p>{label(data.status)} · Cần giao {date(data.neededOn)}</p><p>Địa chỉ giao: {data.deliveryAddress}</p>
      <h2 className="font-semibold">Hàng liên quan đến kho của bạn</h2><ul className="space-y-2">{data.lines.map((line) => <li className="border rounded p-3" key={line.id}>{line.productName} · {line.qtyBase} đơn vị cơ sở{line.requiredTone ? ` · Tone ${line.requiredTone}` : ''}{line.requiredCalibre ? ` · Calibre ${line.requiredCalibre}` : ''}</li>)}</ul>
      <h2 className="font-semibold">Phiếu xuất liên quan</h2><ul>{data.outboundDeliveries.map((delivery) => <li key={delivery.id}><Link className="text-blue-700 underline" to={`/warehouse/outbound-deliveries/${delivery.id}`}>{delivery.documentNo}</Link> · {label(delivery.status)}</li>)}</ul>
    </>}
  </main>;
}
