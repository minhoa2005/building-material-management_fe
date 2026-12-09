import { downloadEvidenceFile } from '../../downloadEvidenceFile';
import type { ReactNode } from 'react';
import { ArrowLeftOutlined, FileAddOutlined } from '@ant-design/icons';
import { Alert, Button, Card, PageContainer, PageHeader, Table, message } from '@shared/ui';
import { useIsMobile } from '@shared/hooks';
import { SupplierLineMobileCards, type SupplierLineColumn } from '../../SupplierLineMobileCards';
import { formatDateTimeVi } from '@shared/lib/format';
import { useLazyWorkflowEvidenceQuery, type WorkflowDocument } from '../../api';
import { ReturnProductCell } from '../../ReturnProductCell';
import { useReturnQuantityDisplay } from '../../WorkflowQuantity';
import { errorText } from '../../workflow-ui';
import { issuePath } from '@features/goods-issues/presentation';
import { customerInspectionReceipts, supplierInspectionIssues } from './inspectionDocuments';
import { ReturnInspectionOverview } from './ReturnInspectionOverview';

import { inspectionPackagingOptions, inspectionQualityOptions } from './returnInspectionFields';

type CheckedLine = { key: string; lineId: string; quantity: string; note?: string; qualityCode?: string; packagingCondition?: string };

export function ReturnInspectionSnapshot({ doc, inspectionId, parentPath, warehouse, customer, listPath, queueContext, canOpenSupplierEditor, correctionAction }: {
  listPath: string;
  queueContext: URLSearchParams;
  doc: WorkflowDocument; inspectionId: string; parentPath: string; warehouse: string; customer: boolean; canOpenSupplierEditor: boolean; correctionAction?: ReactNode;
}) {
  const parentLink = (changes: Record<string, string> = {}) => {
    const params = new URLSearchParams(queueContext);
    for (const [key, value] of Object.entries(changes)) params.set(key, value);
    return params.size ? parentPath + '?' + params : parentPath;
  };
  const isMobile = useIsMobile();
  const { format: quantityLabel } = useReturnQuantityDisplay();

  const [getEvidence, { isFetching }] = useLazyWorkflowEvidenceQuery();
  const customerRecord = customer ? doc.inspections?.find(record => record._id === inspectionId) : undefined;
  const supplierRecord = customer ? undefined : doc.preDispatchInspections?.find(record => record._id === inspectionId);
  const batch = customerRecord ? (doc.inspections ?? []).filter(record => customerRecord.returnVersion == null
    ? record._id === customerRecord._id : record.returnVersion === customerRecord.returnVersion) : [];
  const lines: CheckedLine[] = supplierRecord?.lines.flatMap(line => (line.parts?.length ? line.parts : [line]).map((part, index) => ({
    key: `${line.itemId}:${index}`, lineId: line.itemId, quantity: part.qtyBase, qualityCode: part.qualityCode, packagingCondition: part.packagingCondition, note: part.condition,
  }))) ?? batch.flatMap(record => record.portions.length
    ? record.portions.map((portion, i) => ({
        key: `${record._id}:${i}`, lineId: record.returnLineId, quantity: portion.quantityBase ?? '0',
        qualityCode: portion.qualityCode ?? (portion.damageCause === 'NONE' ? 'GOOD'
          : portion.damageCause && portion.damageCause !== 'UNKNOWN' ? 'DAMAGED' : undefined),
        packagingCondition: portion.packagingCondition,
        note: portion.reason,
      }))
    : [{ key: record._id, lineId: record.returnLineId, quantity: '0' }]);
  const evidenceIds = new Set(supplierRecord?.evidenceIds ?? batch.flatMap(record => record.portions.flatMap(portion => portion.evidenceIds ?? [])));
  const evidence = doc.evidence?.filter(file => evidenceIds.has(file._id ?? file.id ?? '')) ?? [];
  const correction = doc.inspectionCorrections?.find(row => row.returnVersion === customerRecord?.returnVersion);
  const replaced = customerRecord?.replacesReturnVersion && doc.inspections?.find(row => row.returnVersion === customerRecord.replacesReturnVersion);
  const state = supplierRecord?.status ?? (correction ? 'CANCELLED' : 'CONFIRMED');
  const recordedAt = customerRecord?.inspectedAt ?? supplierRecord?.inspectedAt;
  const items = new Map([...(doc.lines ?? []), ...(doc.retiredInspectionLines ?? [])].map(line => [line._id, line]));
  const issues = supplierRecord ? supplierInspectionIssues(doc, supplierRecord) : [];
  const receipts = customerInspectionReceipts(doc, batch);

  const columns: SupplierLineColumn<CheckedLine>[] = [
    { title: 'STT', width: 42, render: (_, _row, index) => index + 1 },
    { title: 'Mặt hàng', width: customer ? undefined : 175, render: (_, row) => {
      const item = items.get(row.lineId);
      return item ? <ReturnProductCell line={item} /> : '—';
    } },
    { title: 'Số lô', width: customer ? undefined : 115, render: (_, row) => items.get(row.lineId)?.lotCode || '—' },
    ...(!customer ? [
      { title: 'Nguồn / Vị trí', width: 102, render: (_: unknown, row: CheckedLine) => items.get(row.lineId)?.sourceBinCode || '—' },
      { title: 'NCC đồng ý hiện tại', width: 94, render: (_: unknown, row: CheckedLine) => {
        const item = items.get(row.lineId);
        return item ? quantityLabel(item.progress?.agreed, item) : '—';
      } },
      { title: 'Lý do trả', width: 130, render: (_: unknown, row: CheckedLine) => items.get(row.lineId)?.details?.reason || doc.note || '—' },
    ] : []),
    { title: 'Thực kiểm', align: 'right', width: customer ? undefined : 84, render: (_, row) => {
      const item = items.get(row.lineId);
      return <span className="tabular-nums">{item ? quantityLabel(row.quantity, item) : row.quantity}</span>;
    } },
    { title: 'Chất lượng', width: customer ? undefined : 86, render: (_, row) => inspectionQualityOptions.find(option => option.value === row.qualityCode)?.label || '—' },
    { title: 'Bao bì', width: customer ? undefined : 86, render: (_, row) => inspectionPackagingOptions.find(option => option.value === row.packagingCondition)?.label || '—' },
    { title: 'Ghi chú', render: (_, row) => row.note || '—' },
  ];

  return <PageContainer>
    <PageHeader title={customer ? 'Phiếu kiểm hàng khách trả' : 'Phiếu kiểm trước khi trả NCC'} subtitle={doc.documentNo}
      breadcrumbItems={[{ title: 'Phiếu kiểm hàng trả', path: listPath }, { title: doc.documentNo, path: parentLink() }, 'Chi tiết phiếu kiểm']} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} to={parentLink()}>Mở đề nghị trả hàng</Button>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" to={listPath}>Về danh sách phiếu kiểm</Button>
        {correctionAction}
        {supplierRecord && canOpenSupplierEditor && <Button variant="outline" to={parentLink({ inspection: 'supplier' })}>Mở thao tác kiểm</Button>}
        {receipts.map(receipt => <Button key={receipt._id} type="primary" leftIcon={<FileAddOutlined aria-hidden />}
          to={`/receipts/${encodeURIComponent(receipt._id)}?kind=CUSTOMER_RETURN`}>{receipts.length === 1 ? 'Phiếu nhập' : receipt.documentNo}</Button>)}
        {issues.map(issue => <Button key={issue._id} type={issues.length === 1 ? 'primary' : 'default'} leftIcon={<FileAddOutlined aria-hidden />}
          to={issuePath(issue._id)}>{issues.length === 1 ? 'Phiếu xuất' : issue.documentNo}</Button>)}
        {issues.length > 1 && supplierRecord?.status === 'CONFIRMED' && canOpenSupplierEditor &&
          <Button type="primary" to={parentLink({ posting: 'dispatch' })}>Mở các phiếu để xuất cùng nhau</Button>}
      </div>
    </div>
    {!customerRecord && !supplierRecord ? <Alert type="warning" showIcon message="Phiếu kiểm này không còn khả dụng." />
      : <>
        <ReturnInspectionOverview doc={doc} warehouse={warehouse} supplier={!customer}
          quantities={lines.map(line => line.quantity)} lineCount={lines.length} status={state}>
          <p className="m-0 text-sm text-text-secondary">Thời điểm ghi nhận · {formatDateTimeVi(recordedAt)}</p>
        </ReturnInspectionOverview>
        <Card title="Chi tiết kiểm hàng" className="rounded-md border-border-divider">
          <div className="space-y-4">
            {correction && <Alert type="info" showIcon message="Kết quả kiểm đã được mở lại" description={correction.reason} />}
            {replaced && <Button variant="outline" to={parentLink({ inspectionRecord: replaced._id })}>Xem kết quả kiểm trước đó</Button>}
            {!customer && isMobile ? <SupplierLineMobileCards rows={lines} columns={columns} numbered emptyText="Chưa có dòng hàng kiểm nào." />
              : <Table<CheckedLine> rowKey="key" dataSource={lines} pagination={false} bordered size="small"
              tableLayout={customer ? undefined : 'fixed'} scroll={{ x: customer ? 'max-content' : 1010 }}
              className={customer ? undefined : '[&_tbody>tr>td.ant-table-cell]:align-top! [&_tbody>tr>td]:[overflow-wrap:anywhere]'} columns={columns} />}
            {supplierRecord?.note && <p><strong>Ghi chú</strong> · {supplierRecord.note}</p>}
            {evidence.length > 0 && <section aria-label="Chứng cứ kiểm hàng" className="flex flex-wrap gap-2">
              {evidence.map((file, index) => {
                const evidenceId = file._id ?? file.id!;
                return <Button key={evidenceId} variant="outline" disabled={isFetching} onClick={async () => {
                  try {
                    const result = await getEvidence({ id: doc._id, evidenceId }).unwrap();
                    await downloadEvidenceFile(result.url, file.originalName, file.mediaType);
                  } catch (error) { message.error(errorText(error)); }
                }}>{file.originalName || `Chứng cứ ${index + 1}`}</Button>;
              })}
            </section>}
          </div>
        </Card>
      </>}
  </PageContainer>;
}
