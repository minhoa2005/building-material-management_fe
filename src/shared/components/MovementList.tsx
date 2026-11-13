import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchOutlined, ReloadOutlined, ArrowRightOutlined, InboxOutlined, ClockCircleOutlined, CheckCircleOutlined, CloseCircleOutlined, EyeOutlined } from '@ant-design/icons';
import type { MovementListData, useMovementFilters } from '@shared/hooks/useMovementFilters';
export type MovementRow = { id: string; documentNo: string; status: string; warehouse: string | null; destination?: string; createdAt?: string; lineCount?: number };
export const movementStatuses: Record<string, string> = { POSTED:'Đã ghi sổ',DRAFT:'Bản nháp',PARTIAL:'Đang thực hiện',REVISION_REQUIRED:'Cần chỉnh sửa', OPEN: 'Chờ xác nhận', CONFIRMED: 'Đã hoàn thành', CANCELLED: 'Đã hủy', PENDING_APPROVAL: 'Chờ duyệt', APPROVED: 'Đã duyệt · Chờ thực hiện', REJECTED: 'Đã từ chối', COMPLETED: 'Đã hoàn thành' };
export function MovementList({ mode, rows, data, loading, refreshing, error, controls, onRefresh, extra }: {
  mode: 'move' | 'transfer'; rows: MovementRow[]; data?: Omit<MovementListData<unknown>, 'items'>;
  loading: boolean; refreshing?: boolean; error?: string; controls: ReturnType<typeof useMovementFilters>; onRefresh: () => void; extra?: ReactNode;
}) {
  const { filters, update, reset, invalidDates } = controls;
  const [search, setSearch] = useState(filters.q);
  const statuses = mode === 'move' ? ['OPEN', 'CONFIRMED', 'CANCELLED'] : ['PENDING_APPROVAL', 'APPROVED', 'REVISION_REQUIRED', 'COMPLETED', 'REJECTED', 'CANCELLED'];
  const summary = error ? undefined : data?.summary;
  const options = data?.warehouses ?? [];
  const date = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const navigate = useNavigate();
  return <>
    <div className="movement-stats" aria-label="Tổng quan đơn trong phạm vi được xem">
      {[{ label: 'Tổng số đơn', value: summary?.total, icon: <InboxOutlined />, tone: 'neutral' },
        { label: 'Chưa hoàn thành', value: summary?.incomplete, icon: <ClockCircleOutlined />, tone: 'pending' },
        { label: 'Đã hoàn thành', value: summary?.completed, icon: <CheckCircleOutlined />, tone: 'done' },
        { label: mode === 'move' ? 'Đã hủy' : 'Đã hủy / từ chối', value: summary?.cancelled, icon: <CloseCircleOutlined />, tone: 'neutral' }].map(stat => <div className={'movement-stat ' + stat.tone} key={stat.label}><span className="movement-stat-icon" aria-hidden="true">{stat.icon}</span><div><span>{stat.label}</span><strong>{stat.value ?? '—'}</strong></div></div>)}
    </div>
    <div className="movement-overview-context"><span className="movement-context-dot" aria-hidden="true" /><p className="movement-overview-note">Tổng quan toàn bộ đơn được phép xem, không thay đổi theo bộ lọc bên dưới.</p><span>Ưu tiên theo dõi đơn chưa hoàn thành</span></div>
    {extra}
    <section className="movement-workspace" aria-label="Danh sách đơn">
      <div className="movement-list-heading"><div><h2>Danh sách đơn {mode === 'move' ? 'chuyển vị trí' : 'chuyển kho'}</h2><p>Tra cứu, lọc và theo dõi tiến độ xử lý.</p></div><button type="button" onClick={onRefresh} disabled={refreshing || invalidDates}><ReloadOutlined aria-hidden="true" /> {refreshing ? 'Đang tải…' : 'Làm mới'}</button></div>
      <form className="movement-search" onSubmit={event => { event.preventDefault(); update({ q: search.trim() }); }}><SearchOutlined aria-hidden="true" /><input aria-label="Tìm mã đơn" placeholder="Nhập mã đơn cần tìm…" value={search} maxLength={80} onChange={event => setSearch(event.target.value)} /><button type="submit">Tìm kiếm</button></form>
      <div className="movement-filters">
        {(mode === 'move' ? ['warehouseId'] as const : ['sourceWarehouseId', 'destinationWarehouseId'] as const).map(key => <label key={key}>{key === 'warehouseId' ? 'Kho' : key === 'sourceWarehouseId' ? 'Kho nguồn' : 'Kho đích'}<select value={filters[key]} onChange={event => update({ [key]: event.target.value })}><option value="">Tất cả kho</option>{options.map(warehouse => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} · {warehouse.name}</option>)}</select></label>)}
        <label>Trạng thái<select value={filters.status} onChange={event => update({ status: event.target.value })}><option value="">Tất cả trạng thái</option>{statuses.map(status => <option key={status} value={status}>{movementStatuses[status]}</option>)}</select></label>
        <label>Từ ngày<input type="date" aria-label="Từ ngày tạo" max={filters.to || undefined} value={filters.from} onChange={event => update({ from: event.target.value })} /></label>
        <label>Đến ngày<input type="date" aria-label="Đến ngày tạo" min={filters.from || undefined} value={filters.to} onChange={event => update({ to: event.target.value })} /></label>
        <label>Sắp xếp<select value={filters.sort} onChange={event => update({ sort: event.target.value })}>{[['createdAt:desc', 'Ngày tạo: mới nhất'], ['createdAt:asc', 'Ngày tạo: cũ nhất'], ['warehouse:asc', mode === 'move' ? 'Kho: A → Z' : 'Kho nguồn: A → Z'], ...(mode === 'transfer' ? [['destinationWarehouse:asc', 'Kho đích: A → Z']] : []), ['workflowStatus:asc', 'Trạng thái: theo nhóm'], ['documentNo:asc', 'Mã đơn: A → Z']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <div className="movement-result-bar"><span aria-live="polite">{invalidDates ? 'Khoảng ngày không hợp lệ' : error ? 'Không tải được danh sách' : loading ? 'Đang tải danh sách…' : `${data?.total ?? 0} đơn phù hợp`}</span><button type="button" onClick={() => { reset(); setSearch(''); }}>Xóa bộ lọc</button></div>
      {error && <p role="alert" className="movement-error">{error}</p>}
      {!error && !invalidDates && <div className="overflow-x-auto" aria-busy={refreshing}><table className="w-full text-left"><thead><tr><th>STT</th><th>Mã đơn</th><th>{mode === 'move' ? 'Kho' : 'Kho nguồn'}</th>{mode === 'transfer' && <th>Kho đích</th>}<th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead><tbody>
        {rows.map((row, index) => <tr key={row.id}><td className="movement-number">{(filters.page - 1) * 20 + index + 1}</td><td><button type="button" className="movement-document-button" onClick={() => navigate((mode === 'move' ? '/location-moves/' : '/transfers/') + row.id)}>{row.documentNo}</button></td><td>{row.warehouse || '—'}</td>{mode === 'transfer' && <td>{row.destination || '—'}</td>}<td><span className={'movement-status status-' + row.status.toLowerCase()}>{movementStatuses[row.status] ?? row.status}</span></td><td className="movement-date">{date(row.createdAt)}</td><td><button type="button" className="movement-action-button" aria-label={'Xem đơn ' + row.documentNo} title="Xem chi tiết" onClick={() => navigate((mode === 'move' ? '/location-moves/' : '/transfers/') + row.id)}><EyeOutlined aria-hidden="true" /><span>Chi tiết</span><ArrowRightOutlined aria-hidden="true" /></button></td></tr>)}
        {!rows.length && <tr><td colSpan={mode === 'move' ? 6 : 7}><div className="movement-empty"><InboxOutlined aria-hidden="true" /><strong>{loading ? 'Đang tải dữ liệu' : 'Chưa có đơn phù hợp'}</strong><span>{loading ? 'Vui lòng chờ trong giây lát.' : 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem thêm đơn.'}</span></div></td></tr>}
      </tbody></table></div>}
      <div className="movement-pagination"><span>Trang {filters.page}{data ? ' / ' + Math.max(1, Math.ceil(data.total / 20)) : ''}</span><div><button type="button" disabled={filters.page <= 1 || refreshing} onClick={() => update({ page: filters.page - 1 })}>Trước</button><button type="button" disabled={!data || filters.page * 20 >= data.total || refreshing} onClick={() => update({ page: filters.page + 1 })}>Sau</button></div></div>
    </section>
  </>;
}
