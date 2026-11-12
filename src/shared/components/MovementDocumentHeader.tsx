import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftOutlined, RightOutlined } from '@ant-design/icons';
import { movementStatuses } from './MovementList';

export function MovementStatus({ status }: { status: string }) {
  return <span className={'movement-status status-' + status.toLowerCase()}>{movementStatuses[status] ?? status}</span>;
}
const stageNotes: Record<string, string> = {
  OPEN: 'Chờ thực chuyển · Đối chiếu hàng hóa và vị trí trước khi xác nhận.',
  PENDING_APPROVAL: 'Chờ duyệt · Yêu cầu chưa được phép xuất hàng.',
  REVISION_REQUIRED: 'Cần chỉnh sửa · Người lập kiểm tra và cập nhật lại yêu cầu.',
  APPROVED: 'Đang thực hiện · Theo dõi xuất, nhận và cất hàng trước khi hoàn tất đơn.',
  CONFIRMED: 'Đã hoàn thành · Xem chi tiết hàng hóa và lịch sử cập nhật tồn bên dưới.',
  COMPLETED: 'Đã hoàn thành · Xem chứng từ xuất, nhận và nhiệm vụ liên quan bên dưới.',
  CANCELLED: 'Đã hủy · Hồ sơ được giữ lại để tra cứu.',
  REJECTED: 'Đã từ chối · Xem thông tin yêu cầu và các chứng từ liên quan.',
};
export function MovementDocumentHeader({ kind, title, subtitle, backTo, backLabel, status, actions }: {
  kind: 'move' | 'transfer'; title: string; subtitle: string; backTo: string; backLabel: string; status?: string; actions?: ReactNode;
}) {
  return <header className="movement-document-header">
    <nav aria-label="Đường dẫn trang" className="movement-breadcrumb"><Link to={kind === 'move' ? '/location-moves' : '/transfers'}>{kind === 'move' ? 'Chuyển vị trí' : 'Chuyển kho'}</Link><RightOutlined aria-hidden="true" /><span>{title}</span></nav>
    <div className="movement-document-title"><div><span className="movement-eyebrow">{kind === 'move' ? 'ĐIỀU CHUYỂN NỘI BỘ' : 'ĐIỀU CHUYỂN GIỮA CÁC KHO'}</span><div className="movement-title-line"><h1>{title}</h1>{status && <MovementStatus status={status} />}</div><p>{subtitle}</p></div><div className="movement-document-actions"><Link className="movement-back" to={backTo}><ArrowLeftOutlined aria-hidden="true" />{backLabel}</Link>{actions}</div></div>
    {status && stageNotes[status] && <div className="movement-stage-note"><span className="movement-stage-label">Tiến độ đơn</span><p>{stageNotes[status]}</p></div>}
  </header>;
}
export function MovementFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return <section className="movement-facts" aria-label="Thông tin chung"><h2>Thông tin chung</h2><dl>{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value ?? '—'}</dd></div>)}</dl></section>;
}
