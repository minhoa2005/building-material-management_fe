import { Card, Table } from '@shared/ui';
import type { Line, QuantityProgress, WorkflowDocument } from './api';
import type { Resource } from './workflow-ui';
import { useReturnQuantityDisplay } from './WorkflowQuantity';
import { ReturnProductCell } from './ReturnProductCell';

const stages: Partial<Record<Resource, [keyof QuantityProgress, string][]>> = {
  'customer-returns': [['requested', 'Đề nghị'], ['inspected', 'Thực đến'], ['accepted', 'Chấp nhận'], ['handedBack', 'Đã trả lại khách'], ['received', 'Đã nhập'], ['remaining', 'Còn được nhập'], ['awaitingArrival', 'Chưa mang đến'], ['shortClosed', 'Đã chốt thiếu'], ['custodyRemaining', 'Còn giữ hộ']],
  'supplier-returns': [['requested', 'Đề nghị'], ['agreed', 'Thỏa thuận'], ['dispatched', 'Đã bàn giao'], ['acknowledged', 'NCC nhận hợp lệ'], ['remaining', 'Còn bàn giao'], ['shortClosed', 'Đã chốt thiếu']],
  defects: [['requested', 'Báo nghi lỗi'], ['processed', 'Đã xử lý'], ['remaining', 'Còn bị chặn']],
};

function progressStages(resource: Resource, document: WorkflowDocument) {
  const acceptedOnly = document.header?.arrivalMode === 'MULTIPLE' && document.header?.inspectionMode === 'ACCEPTED_ONLY';
  return (stages[resource] ?? []).filter(([key]) => !acceptedOnly || !['inspected', 'handedBack', 'custodyRemaining'].includes(key)).map(([key, title]) => [
    key, acceptedOnly && key === 'awaitingArrival' ? 'Còn theo đề nghị' : key === 'custodyRemaining' && document.header?.intakeMode === 'DIRECT' ? 'Còn chờ xử lý' : title,
  ] as const);
}

export function QuantityProgressDetails({ resource, document, line }: { resource: Resource; document: WorkflowDocument; line: Line }) {
  const { format: quantityLabel } = useReturnQuantityDisplay();

  return <div>
    <div className="mb-2 text-sm font-semibold">Tiến độ số lượng</div>
    <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {progressStages(resource, document).filter(([key]) => line.progress?.[key] != null).map(([key, title]) => (
        <div key={key}>
          <dt className="text-xs text-text-secondary">{title}</dt>
          <dd className="m-0 tabular-nums">{quantityLabel(line.progress?.[key], line)}</dd>
        </div>
      ))}
    </dl>
  </div>;
}

export function QuantityProgressTable({ resource, document }: { resource: Resource; document: WorkflowDocument }) {
  const { format: quantityLabel } = useReturnQuantityDisplay();

  if (!stages[resource] || !document.lines?.some(line => line.progress)) return null;
  const title = resource === 'defects' ? 'Tiến độ số lượng'
    : resource === 'customer-returns' ? 'Tiến độ nhập hàng theo dòng' : 'Tiến độ bàn giao theo dòng';
  const table = <Table<Line> rowKey="_id" dataSource={document.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm / Lô', render: (_, line) => <div><ReturnProductCell line={line} /><div className="text-xs text-text-secondary">{line.lotCode || '—'}</div></div> },
      ...progressStages(resource, document).map(([key, title]) => ({ title, align: 'right' as const,
        render: (_: unknown, line: Line) => <span className="tabular-nums">{quantityLabel(line.progress?.[key], line)}</span> })),
    ]} />;
  return <Card title={title} className="rounded-md border-border-divider">{table}</Card>;
}
