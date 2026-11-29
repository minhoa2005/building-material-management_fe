import { CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined } from '@ant-design/icons';
import { DocumentStatusRibbon } from '@shared/components/DocumentStatusRibbon';
import { Tag } from '@shared/ui';
import { status } from '../../workflow-ui';

const customerSteps = [
  { label: 'Kiểm hàng trả', role: 'Nhân viên kho' },
  { label: 'Quyết định trả hàng', role: 'Nhân viên bán hàng' },
  { label: 'Nhập hàng hoặc bàn giao lại', role: 'Nhân viên kho' },
];

const supplierSteps = [
  { label: 'Xác minh thỏa thuận NCC', role: 'Kế toán' },
  { label: 'Xuất trả hàng', role: 'Nhân viên kho' },
  { label: 'Ghi biên nhận NCC', role: 'Kế toán' },
  { label: 'Đối chiếu và đóng phiếu', role: 'Kế toán' },
];

const customerStage: Record<string, number> = { OPEN: 0, INSPECTED: 1, ACCEPTED: 2, PARTIAL: 2, RECEIVED: 2, REJECTED: 2 };
const supplierStage: Record<string, number> = { AGREEMENT_PENDING: 0, READY: 1, PARTIAL: 1, DISPATCHED: 2, ACKNOWLEDGED: 3 };

export function ReturnWorkflowProgress({ supplier, workflowStatus, hasHandback, multiArrival, withSupplierInspection, supplierInspectionConfirmed }: {
  supplier: boolean; workflowStatus: string; hasHandback: boolean;
  multiArrival?: boolean; withSupplierInspection?: boolean; supplierInspectionConfirmed?: boolean;
}) {
  const steps = supplier && withSupplierInspection
    ? [supplierSteps[0], { label: 'Kiểm hàng trả NCC', role: 'Nhân viên kho' }, ...supplierSteps.slice(1)]
    : supplier ? supplierSteps : multiArrival ? [customerSteps[0], customerSteps[2]] : customerSteps;
  const stopped = ['CANCELLED', 'REFUSED'].includes(workflowStatus) || (!supplier && workflowStatus === 'REJECTED' && !hasHandback);
  const finished = ['COMPLETED', 'CLOSED'].includes(workflowStatus) && !hasHandback;
  const stageByStatus = supplier ? supplierStage : customerStage;
  const baseStage = finished ? steps.length : (stageByStatus[workflowStatus] ?? (workflowStatus === 'COMPLETED' ? 2 : 0));
  const customerStep = multiArrival && !finished ? Math.min(baseStage, 1) : baseStage;
  const stage = supplier && withSupplierInspection && !finished &&
    (baseStage > 1 || (baseStage === 1 && supplierInspectionConfirmed)) ? baseStage + 1 : customerStep;
  const currentLabel = (workflowStatus === 'CANCELLED' ? 'Đã hủy' : status(workflowStatus));

  if (stopped || workflowStatus === 'DRAFT') return <Tag>{currentLabel}</Tag>;
  return <DocumentStatusRibbon current={stage} stages={steps.map((step, index) => ({
    label: step.label, description: step.role,
    icon: index < stage ? <CheckCircleOutlined /> : index === stage ? <ClockCircleOutlined /> : <FileTextOutlined />,
  }))} />;
}
