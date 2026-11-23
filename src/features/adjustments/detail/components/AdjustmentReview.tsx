import { Link } from 'react-router-dom';
import { Table, Tag, type ColumnsType } from '@shared/ui';
import { planStatusLabels } from '@features/stocktakes';
import type { ResolutionDecision, ResolutionVersion } from '../../resolutionApi';
import { formatDateTime } from '../../format';
import type { DetailLabels } from '../detailLabels';

const decisionLabels: Record<string, string> = { APPROVE: 'Duyệt', REJECT: 'Từ chối', REVISE: 'Trả lại để chỉnh sửa' };

export function AdjustmentVersions({ versions, currentId }: { versions: ResolutionVersion[]; currentId: string }) {
  const columns: ColumnsType<ResolutionVersion> = [
    { title: 'Bản', dataIndex: 'planVersion', render: (v: number) => <span className="tabular-nums">v{v}</span> },
    { title: 'Mã phương án', dataIndex: 'documentNo', render: (v: string, r) => r.id === currentId ? <span>{v} <Tag>Đang xem</Tag></span> : <Link to={`/adjustments/${r.id}`}>{v}</Link> },
    { title: 'Trạng thái phương án', dataIndex: 'workflowStatus', render: (s: string) => <Tag>{planStatusLabels[s] ?? s}</Tag> },
  ];
  return <section className="space-y-4" aria-label="Các phiên bản của phương án">
    <h2 className="text-lg font-semibold">Các phiên bản của phương án</h2>
    <Table<ResolutionVersion> rowKey="id" dataSource={versions} columns={columns} pagination={false}/>
  </section>;
}

export function AdjustmentDecisions({ decisions, labels }: { decisions: ResolutionDecision[]; labels: DetailLabels }) {
  const columns: ColumnsType<ResolutionDecision> = [
    { title: 'Quyết định', dataIndex: 'decision', render: (v: string) => <Tag>{decisionLabels[v] ?? v}</Tag> },
    { title: 'Người duyệt', dataIndex: 'reviewedBy', render: (id?: string | null) => labels.user(id) },
    { title: 'Thời điểm', dataIndex: 'reviewedAt', render: (v?: string | null) => formatDateTime(v) },
    { title: 'Lý do', dataIndex: 'reason', render: (v?: string | null) => v || 'Chưa có dữ liệu' },
  ];
  return <section className="space-y-4" aria-label="Quyết định đã ghi nhận">
    <h2 className="text-lg font-semibold">Quyết định đã ghi nhận</h2>
    <Table<ResolutionDecision> rowKey={d => d.decisionId ?? `${d.reviewedAt}|${d.revision}|${d.decision}`} dataSource={decisions} columns={columns}
      pagination={false} locale={{ emptyText: 'Phiên bản này chưa có quyết định nào được ghi nhận' }}/>
  </section>;
}
