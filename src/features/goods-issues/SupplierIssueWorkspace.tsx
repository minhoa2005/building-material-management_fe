import { Link, useNavigate } from 'react-router-dom';
import { PageContainer, PageHeader, ProductSpecificationCell, SectionCard } from '@shared/components';
import { IssueVoucher } from './IssueVoucher';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { Alert, Button, Descriptions, Table, Tag } from '@shared/ui';
import { CommandForm } from '@features/return-workflows/command';
import { useReturnQuantityDisplay } from '@features/return-workflows/WorkflowQuantity';
import { supplierInspectionIssues } from '@features/return-workflows/detail/components/inspectionDocuments';
import { useWorkflowDetailQuery, useWorkflowOptionsQuery } from '@features/return-workflows/api';
import type { GoodsIssue } from './api';
import { dateLabel, issueReason, issueStatuses } from './presentation';
import { ReturnStockActions } from '@features/return-workflows/detail/components/ReturnStockActions';

export function SupplierIssueWorkspace({ doc, readError, refresh }: { doc: GoodsIssue; readError: boolean; refresh: () => void }) {
  const { format: quantityLabel } = useReturnQuantityDisplay();
  const navigate = useNavigate();
  const source = doc.supplierReturn;
  const sourcePath = source ? '/supplier-returns/' + encodeURIComponent(source.id) : '';
  const draft = doc.workflowStatus === 'DRAFT';
  const parentQuery = useWorkflowDetailQuery({ resource: 'supplier-returns', id: source?.id ?? '' }, { skip: !source });
  const options = useWorkflowOptionsQuery(undefined, { skip: !source || (!draft && doc.workflowStatus !== 'POSTED') });
  const parent = parentQuery.currentData;
  const drafts = parent?.linkedDocuments?.filter(link =>
    link.relationCode === 'SUPPLIER_RETURN_DISPATCH' && link.document?.workflowStatus === 'DRAFT') ?? [];
  const inspection = parent?.preDispatchInspections?.find(record => supplierInspectionIssues(parent, record).some(issue => issue._id === doc.id));
  const inspectionLink = inspection && options.data?.permissions.includes('supplier_return:dispatch')
    ? sourcePath + '?inspectionRecord=' + encodeURIComponent(inspection._id) : undefined;
  const selected = drafts.find(link => link.document?._id === doc.id);
  const mayDispatch = options.data?.permissions.includes('supplier_return:dispatch') &&
    parent && ['READY', 'PARTIAL', 'ACKNOWLEDGED'].includes(parent.workflowStatus);
  const canEdit = draft && !readError && !parentQuery.error && !options.error && mayDispatch && selected && drafts.length === 1;

  return <PageContainer>
    <PageHeader title={doc.documentNo} subtitle={issueReason(doc.header.issueKind)}
      extra={<><Button variant="outline" to="/goods-issues">Danh sách phiếu xuất</Button><IssueVoucher doc={doc} /><ExcelDocumentExportButton document={doc} title={doc.documentNo} />
        {inspectionLink && <Button variant="outline" to={inspectionLink}>Phiếu kiểm</Button>}
        {source && options.data?.permissions.includes('supplier_return:dispatch') && (draft || doc.workflowStatus === 'POSTED') &&
          <ReturnStockActions sourceId={source.id} documentId={doc.id} supplier draft={draft} refresh={refresh} />}
      </>} />
    {(readError || parentQuery.error || options.error) && <Alert type="warning" title="Chưa tải được dữ liệu mới nhất."
      action={<Button onClick={() => { refresh(); if (parentQuery.error) void parentQuery.refetch(); if (options.error) void options.refetch(); }}>Thử lại</Button>} />}
    <div className="grid gap-6 lg:grid-cols-12">
      <SectionCard title="Thông tin chung" className="min-w-0 lg:col-span-8">
        <Descriptions column={{ xs: 1, md: 2 }} items={[
          { key: 'source', label: 'Đề nghị trả NCC', children: source && <Link to={sourcePath}>{source.documentNo}</Link> },
          { key: 'warehouse', label: 'Kho xuất', children: doc.warehouse?.name || '—' },
          { key: 'supplier', label: 'Nhà cung cấp', children: doc.supplierName || '—' },
          { key: 'recipient', label: 'Người nhận bàn giao', children: doc.header.recipientName || '—' },
          { key: 'posted', label: 'Ngày xuất', children: dateLabel(doc.postedAt || doc.occurredAt) },
        ]} />
        {!canEdit && doc.note && <p>{doc.note}</p>}
        {doc.cancelReason && <p>Lý do hủy {doc.cancelReason}</p>}
      </SectionCard>
      <SectionCard title="Theo dõi tình trạng" className="min-w-0 lg:col-span-4">
        <Tag color={draft ? 'warning' : 'default'}>{issueStatuses[doc.workflowStatus] || doc.workflowStatus}</Tag>
      </SectionCard>
    </div>
    {canEdit && parent && options.data
      ? <CommandForm key={selected.document?.version} resource="supplier-returns" doc={parent} action="dispatch" o={options.data}
          postingDraftId={doc.id} onPostingBack={() => navigate(sourcePath)} onDone={refresh} />
      : <SectionCard title="Danh sách sản phẩm"><Table rowKey="_id" dataSource={doc.items} pagination={false} scroll={{ x: 'max-content' }} columns={[
          { title: 'Sản phẩm', render: (_, item) => <ProductSpecificationCell name={item.productNameSnapshot} productSpec={item.productSpec} showThumbnail /> },
          { title: 'Lô hàng', render: (_, item) => item.lotLabel || '—' },
          { title: 'Vị trí xuất', render: (_, item) => item.sourceLocations?.join(', ') || '—' },
          { title: 'Số lượng', align: 'right', render: (_, item) => quantityLabel(item.qtyBase, { ...item, baseUnitSnapshot: item.baseUnitName || item.baseUnitSnapshot }) },
          { title: 'Ghi chú khi kiểm', render: (_, item) => item.note || '—' },
        ]} /></SectionCard>}
    {draft && !readError && !parentQuery.error && !options.error && mayDispatch && selected && drafts.length > 1 &&
      <Alert type="info" title="Đề nghị này có nhiều phiếu xuất nháp dùng chung một lần kiểm."
        action={<Button to={sourcePath + '?posting=dispatch'}>Mở các phiếu để xuất cùng nhau</Button>} />}
  </PageContainer>;
}
