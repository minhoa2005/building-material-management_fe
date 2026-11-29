import { Alert, Button, Card, PageContainer, PageHeader, Table, Tag, message } from '@shared/ui';
import { formatDateTimeVi } from '@shared/lib/format';
import { useLazyWorkflowEvidenceQuery, type WorkflowDocument } from '../../api';
import { inspectionPath, inspectionStatuses } from '../../inspectionLabels';
import { ReturnProductCell } from '../../ReturnProductCell';
import { quantityLabel } from '../../WorkflowQuantity';
import { errorText, status } from '../../workflow-ui';

type CheckedLine = { key: string; lineId: string; quantity: string; result: string; note?: string };

export function ReturnInspectionSnapshot({ doc, inspectionId, parentPath, customer, canOpenSupplierEditor }: {
  doc: WorkflowDocument; inspectionId: string; parentPath: string; customer: boolean; canOpenSupplierEditor: boolean;
}) {
  const [getEvidence, { isFetching }] = useLazyWorkflowEvidenceQuery();
  const customerRecord = customer ? doc.inspections?.find(record => record._id === inspectionId) : undefined;
  const supplierRecord = customer ? undefined : doc.preDispatchInspections?.find(record => record._id === inspectionId);
  const batch = customerRecord ? (doc.inspections ?? []).filter(record => customerRecord.returnVersion == null
    ? record._id === customerRecord._id : record.returnVersion === customerRecord.returnVersion) : [];
  const lines: CheckedLine[] = supplierRecord?.lines.map(line => ({
    key: line.itemId, lineId: line.itemId, quantity: line.qtyBase, result: line.condition,
  })) ?? batch.flatMap(record => record.portions.length
    ? record.portions.map((portion, i) => ({
        key: `${record._id}:${i}`, lineId: record.returnLineId, quantity: portion.quantityBase ?? '0',
        result: status(portion.eligibilityStatus), note: portion.reason,
      }))
    : [{ key: record._id, lineId: record.returnLineId, quantity: '0', result: 'Không nhận hàng' }]);
  const evidenceIds = new Set(supplierRecord?.evidenceIds ?? batch.flatMap(record => record.portions.flatMap(portion => portion.evidenceIds ?? [])));
  const evidence = doc.evidence?.filter(file => evidenceIds.has(file._id ?? file.id ?? '')) ?? [];
  const state = supplierRecord ? inspectionStatuses[supplierRecord.status] : inspectionStatuses.CONFIRMED;
  const recordedAt = customerRecord?.inspectedAt ?? supplierRecord?.inspectedAt;
  const items = new Map((doc.lines ?? []).map(line => [line._id, line]));

  return <PageContainer>
    <PageHeader title={customer ? 'Phiếu kiểm hàng khách trả' : 'Phiếu kiểm trước khi trả NCC'} subtitle={doc.documentNo}
      breadcrumbItems={[{ title: 'Phiếu kiểm hàng trả', path: inspectionPath }, { title: doc.documentNo, path: parentPath }, 'Chi tiết phiếu kiểm']}
      extra={<div className="flex flex-wrap gap-2">
        <Button variant="outline" to={inspectionPath}>Về danh sách phiếu kiểm</Button>
        <Button variant="outline" to={parentPath}>Mở đề nghị trả hàng</Button>
        {supplierRecord && canOpenSupplierEditor && <Button type="primary" to={`${parentPath}?inspection=supplier&from=return-inspections`}>Mở thao tác kiểm</Button>}
      </div>} />
    {!customerRecord && !supplierRecord ? <Alert type="warning" showIcon message="Phiếu kiểm này không còn khả dụng." />
      : <Card title="Kết quả kiểm hàng" extra={<Tag color={state.color}>{state.label}</Tag>}>
        <div className="space-y-4">
          <p className="text-text-secondary">Thời điểm ghi nhận: {formatDateTimeVi(recordedAt)}</p>
          <Table<CheckedLine> rowKey="key" dataSource={lines} pagination={false} columns={[
            { title: 'Hàng hóa', render: (_, row) => {
              const item = items.get(row.lineId);
              return item ? <ReturnProductCell line={item} /> : '—';
            } },
            { title: 'Lô', render: (_, row) => items.get(row.lineId)?.lotCode || '—' },
            { title: 'Thực kiểm', align: 'right', render: (_, row) => {
              const item = items.get(row.lineId);
              return <span className="tabular-nums">{item ? quantityLabel(row.quantity, item) : row.quantity}</span>;
            } },
            { title: 'Kết quả', render: (_, row) => <div>{row.result}{row.note && <div className="text-text-secondary">{row.note}</div>}</div> },
          ]} />
          {supplierRecord?.note && <p><strong>Ghi chú</strong> · {supplierRecord.note}</p>}
          {evidence.length > 0 && <section aria-label="Chứng cứ kiểm hàng" className="flex flex-wrap gap-2">
            {evidence.map((file, index) => {
              const evidenceId = file._id ?? file.id!;
              return <Button key={evidenceId} variant="outline" disabled={isFetching} onClick={async () => {
                try {
                  const result = await getEvidence({ id: doc._id, evidenceId }).unwrap();
                  window.open(result.url, '_blank', 'noopener,noreferrer');
                } catch (error) { message.error(errorText(error)); }
              }}>{file.originalName || `Chứng cứ ${index + 1}`}</Button>;
            })}
          </section>}
        </div>
      </Card>}
  </PageContainer>;
}
