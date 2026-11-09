import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Empty, Table, Tabs, Typography, type ColumnsType, message } from '@shared/ui';
import { type TraceRecord, type TraceSection, useLazyWorkflowTraceEvidenceQuery, useWorkflowTraceRecordsQuery } from './api';
import { errorText, status } from './workflow-ui';

const sections: { key: TraceSection; label: string }[] = [{ key: 'documents', label: 'Chứng từ' }, { key: 'movements', label: 'Biến động thực tế' }, { key: 'reservations', label: 'Giữ chỗ' }, { key: 'evidence', label: 'Chứng cứ' }, { key: 'history', label: 'Lịch sử thao tác' }];
const documentPaths: Record<string, string> = { DEFECT_CASE: '/defective-goods', CUSTOMER_RETURN: '/returns', FAILED_DELIVERY: '/failed-deliveries', SUPPLIER_RETURN: '/supplier-returns' };
const date = (value: unknown) => value ? new Date(String(value)).toLocaleString('vi-VN') : '—';
export function WorkflowTracePage() {
  const { id = '' } = useParams(); const [section, setSection] = useState<TraceSection>('documents'); const [page, setPage] = useState(1);
  const query = useWorkflowTraceRecordsQuery({ id, section, page }); const [getEvidence] = useLazyWorkflowTraceEvidenceQuery();
  const columns: Record<TraceSection, ColumnsType<TraceRecord>> = {
    documents: [{ title: 'Chứng từ', dataIndex: 'documentNo', render: (value: string, row) => documentPaths[String(row.documentKind)] ? <Link to={`${documentPaths[String(row.documentKind)]}/${row._id}`}>{value}</Link> : value }, { title: 'Loại', dataIndex: 'documentKind' }, { title: 'Trạng thái', dataIndex: 'workflowStatus', render: status }, { title: 'Thời gian', render: (_, row) => date(row.occurredAt || row.createdAt) }],
    movements: [{ title: 'Thời gian', dataIndex: 'occurredAt', render: date }, ...['quantityBase', 'fromBefore', 'fromAfter', 'toBefore', 'toAfter'].map((key, index) => ({ title: ['Lượng thực tế', 'Nguồn trước', 'Nguồn sau', 'Đích trước', 'Đích sau'][index], dataIndex: key, align: 'right' as const, render: (value: string) => value ?? '—' }))],
    reservations: ['reservedQty', 'consumedQty', 'releasedQty', 'movedQty'].map((key, index) => ({ title: ['Đã giữ', 'Đã dùng', 'Đã giải phóng', 'Đã chuyển'][index], dataIndex: key, align: 'right' as const, render: (value: string) => value ?? '0' })),
    evidence: [{ title: 'Tệp chứng cứ', render: (_, row) => String(row.originalName || (row.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh chứng cứ')) }, { title: 'Ngày lưu', dataIndex: 'uploadedAt', render: date }, { title: '', render: (_, row) => <Button type="default" onClick={async () => { try { const result = await getEvidence({ id, evidenceId: row._id }).unwrap(); window.open(result.url, '_blank', 'noopener,noreferrer'); } catch (error) { message.error(errorText(error)); } }}>Xem chứng cứ</Button> }],
    history: [{ title: 'Thời gian', render: (_, row) => date(row.occurredAt || row.createdAt) }, { title: 'Thao tác', dataIndex: 'action' }, { title: 'Ghi chú', dataIndex: 'reason' }],
  };
  return <section className="w-full min-w-0 space-y-6 p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><Typography.Title level={2}>Truy xuất nguồn gốc lô</Typography.Title><Typography.Text>{query.data?.lot.manufacturerLot || id}</Typography.Text></div><Button type="default" onClick={() => query.refetch()}>Tải lại</Button></div>
    <Typography.Paragraph type="secondary">Các lượng tồn và biến động dùng đơn vị gốc của sản phẩm. Chọn từng nhóm để xem và đối chiếu lịch sử.</Typography.Paragraph>
    <Tabs activeKey={section} items={sections} onChange={key => { setSection(key as TraceSection); setPage(1); }} />
    {query.error && <Alert type="error" showIcon message={errorText(query.error)} action={<Button type="default" onClick={() => query.refetch()}>Thử lại</Button>} />}
    <Table<TraceRecord> rowKey="_id" loading={query.isFetching} dataSource={query.currentData?.items || []} columns={columns[section]} scroll={{ x: 'max-content' }} locale={{ emptyText: <Empty description="Chưa có bản ghi trong nhóm này ở phạm vi kho được phép xem." /> }} pagination={{ current: page, pageSize: 10, total: query.currentData?.total || 0, onChange: setPage, showSizeChanger: false, showTotal: total => `${total} bản ghi` }} />
  </section>;
}
