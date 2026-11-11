import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftOutlined, RightOutlined } from '@ant-design/icons';
import { movementStatuses } from './MovementList';

export function MovementStatus({ status }: { status: string }) {
  return <span className={'movement-status status-' + status.toLowerCase()}>{movementStatuses[status] ?? status}</span>;
}
export function MovementDocumentHeader({ kind, title, subtitle, backTo, backLabel, status, actions }: {
  kind: 'move' | 'transfer'; title: string; subtitle: string; backTo: string; backLabel: string; status?: string; actions?: ReactNode;
}) {
  return <header className="movement-document-header">
    <nav aria-label="Đường dẫn trang" className="movement-breadcrumb"><Link to={kind === 'move' ? '/location-moves' : '/transfers'}>{kind === 'move' ? 'Chuyển vị trí' : 'Chuyển kho'}</Link><RightOutlined aria-hidden="true" /><span>{title}</span></nav>
    <div className="movement-document-title"><div><div className="movement-title-line"><h1>{title}</h1>{status && <MovementStatus status={status} />}</div><p>{subtitle}</p></div><div className="movement-document-actions"><Link className="movement-back" to={backTo}><ArrowLeftOutlined aria-hidden="true" />{backLabel}</Link>{actions}</div></div>
  </header>;
}
export function MovementFacts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return <section className="movement-facts" aria-label="Thông tin chung"><h2>Thông tin chung</h2><dl>{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value ?? '—'}</dd></div>)}</dl></section>;
}
