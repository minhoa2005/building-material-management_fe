import { Link } from 'react-router-dom';
import type { WorkflowDocument } from './api';

export function ReturnConfirmationReferences({ request, receipt, inspections = [], issues = [] }: {
  request: WorkflowDocument;
  receipt?: WorkflowDocument;
  issues?: WorkflowDocument[];
  inspections?: { id: string; sequence: number }[];
}) {
  const supplier = request.documentKind === 'SUPPLIER_RETURN';
  const requestPath = `${supplier ? '/supplier-returns' : '/returns'}/${encodeURIComponent(request._id)}`;
  return <dl className="m-0 space-y-1 rounded-md border border-border-divider bg-bg-app p-3 text-sm">
    <div className="flex flex-wrap gap-x-2"><dt className="text-text-secondary">{supplier ? 'Đề nghị trả NCC' : 'Đề nghị khách trả'}</dt>
      <dd className="m-0"><Link target="_blank" rel="noreferrer" to={requestPath}>{request.documentNo}</Link></dd></div>
    {request.warehouseName && <div className="flex flex-wrap gap-x-2"><dt className="text-text-secondary">{supplier ? 'Kho xuất' : 'Kho tiếp nhận'}</dt>
      <dd className="m-0 font-medium">{request.warehouseName}</dd></div>}
    {supplier && request.counterpartyName && <div className="flex flex-wrap gap-x-2">
      <dt className="text-text-secondary">Nhà cung cấp</dt><dd className="m-0 font-medium">{request.counterpartyName}</dd>
    </div>}
    {request.sourceDocuments?.map(source => <div key={source.id} className="flex flex-wrap gap-x-2">
      <dt className="text-text-secondary">{source.kind === 'PURCHASE' ? 'Phiếu nhập mua' : 'Phiếu nhập giữ hộ'}</dt>
      <dd className="m-0"><Link target="_blank" rel="noreferrer" to={source.kind === 'PURCHASE'
        ? `/receipts/${encodeURIComponent(source.id)}?kind=PURCHASE`
        : `/custody-receipts/${encodeURIComponent(source.id)}`}>{source.documentNo}</Link></dd>
    </div>)}
    {issues.map(issue => <div key={issue._id} className="flex flex-wrap gap-x-2">
      <dt className="text-text-secondary">{issue.workflowStatus === 'DRAFT' ? 'Phiếu xuất nháp' : 'Phiếu xuất'}</dt>
      <dd className="m-0"><Link target="_blank" rel="noreferrer" to={`/goods-issues/${encodeURIComponent(issue._id)}`}>{issue.documentNo}</Link></dd>
    </div>)}
    {request.sourceIssues?.map(issue => <div key={issue.id} className="flex flex-wrap gap-x-2">
      <dt className="text-text-secondary">Phiếu xuất nguồn</dt><dd className="m-0">
        <Link target="_blank" rel="noreferrer" to={`/goods-issues/${encodeURIComponent(issue.id)}`}>{issue.documentNo}</Link>
      </dd></div>)}
    {inspections.map(({ id, sequence }) => <div key={id} className="flex flex-wrap gap-x-2">
      <dt className="text-text-secondary">Phiếu kiểm</dt><dd className="m-0">
        <Link target="_blank" rel="noreferrer" to={`${requestPath}?inspectionRecord=${encodeURIComponent(id)}`}>Đợt {sequence}</Link>
      </dd></div>)}
    {receipt && <div className="flex flex-wrap gap-x-2"><dt className="text-text-secondary">Phiếu nhập nháp</dt>
      <dd className="m-0"><Link target="_blank" rel="noreferrer" to={`/receipts/${encodeURIComponent(receipt._id)}?kind=CUSTOMER_RETURN`}>{receipt.documentNo}</Link></dd></div>}
  </dl>;
}
