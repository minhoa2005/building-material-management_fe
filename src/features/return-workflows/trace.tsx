import { downloadEvidenceFile } from './downloadEvidenceFile';
import { isDocumentKindVisible, isSalesRouteVisible } from '@config/salesVisibility';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Empty,
  PageContainer,
  PageHeader,
  Table,
  Tabs,
  Tag,
  type ColumnsType,
  message,
} from '@shared/ui';
import {
  type TraceRecord,
  type TraceSection,
  useLazyWorkflowTraceEvidenceQuery,
  useWorkflowTraceRecordsQuery,
} from './api';
import { errorText, status, statusColor } from './workflow-ui';
import { formatDateTimeVi } from '@shared/lib/format';

const sections: { key: TraceSection; label: string }[] = [
  { key: 'documents', label: 'Chứng từ' },
  { key: 'movements', label: 'Biến động thực tế' },
  { key: 'reservations', label: 'Giữ chỗ' },
  { key: 'evidence', label: 'Chứng cứ' },
  { key: 'history', label: 'Lịch sử thao tác' },
];

const documentPaths: Record<string, string> = {
  DEFECT_CASE: '/defective-goods',
  CUSTOMER_RETURN: '/returns',
  FAILED_DELIVERY: '/failed-deliveries',
  SUPPLIER_RETURN: '/supplier-returns',
};

const documentPath = (row: TraceRecord) => row.recordType === 'CUSTOMER_RETURN_RECEIPT'
  ? `/receipts/${encodeURIComponent(row._id)}?kind=CUSTOMER_RETURN`
  : documentPaths[String(row.documentKind)] && `${documentPaths[String(row.documentKind)]}/${encodeURIComponent(row._id)}`;

const date = (value: unknown) => (value ? formatDateTimeVi(String(value)) : '—');

export function WorkflowTracePage() {
  const { id = '' } = useParams();
  const [section, setSection] = useState<TraceSection>('documents');
  const [page, setPage] = useState(1);
  const query = useWorkflowTraceRecordsQuery({ id, section, page });
  const [getEvidence] = useLazyWorkflowTraceEvidenceQuery();

  const columns: Record<TraceSection, ColumnsType<TraceRecord>> = {
    documents: [
      {
        title: 'Chứng từ',
        dataIndex: 'documentNo',
        render: (value: string, row) => {
          const path = documentPath(row);
          return path && isSalesRouteVisible(path) ? (
            <Link
              to={path}
              className="font-medium text-status-info hover:text-text-main"
            >
              {value}
            </Link>
          ) : (
            value
          );
        },
      },
      { title: 'Loại', dataIndex: 'documentKind' },
      {
        title: 'Trạng thái',
        dataIndex: 'workflowStatus',
        render: (s: string) => <Tag color={statusColor(s)}>{status(s)}</Tag>,
      },
      { title: 'Thời gian', render: (_, row) => date(row.occurredAt || row.createdAt) },
    ],
    movements: [
      { title: 'Thời gian', dataIndex: 'occurredAt', render: date },
      ...['quantityBase', 'fromBefore', 'fromAfter', 'toBefore', 'toAfter'].map((key, index) => ({
        title: ['Lượng thực tế', 'Nguồn trước', 'Nguồn sau', 'Đích trước', 'Đích sau'][index],
        dataIndex: key,
        align: 'right' as const,
        render: (value: string | null) => value ?? '—',
      })),
    ],
    reservations: ['reservedQty', 'consumedQty', 'releasedQty', 'movedQty'].map((key, index) => ({
      title: ['Đã giữ', 'Đã dùng', 'Đã giải phóng', 'Đã chuyển'][index],
      dataIndex: key,
      align: 'right' as const,
      render: (value: string) => value ?? '0',
    })),
    evidence: [
      {
        title: 'Tệp chứng cứ',
        render: (_, row) =>
          String(row.originalName || (row.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh chứng cứ')),
      },
      { title: 'Ngày lưu', dataIndex: 'uploadedAt', render: date },
      {
        title: '',
        render: (_, row) => (
          <Button
            type="default"
            size="small"
            onClick={async () => {
              try {
                const result = await getEvidence({ id, evidenceId: row._id }).unwrap();
                await downloadEvidenceFile(result.url, typeof row.originalName === 'string' ? row.originalName : undefined,
                  typeof row.mediaType === 'string' ? row.mediaType : undefined);
              } catch (error) {
                message.error(errorText(error));
              }
            }}
          >
            Tải chứng cứ
          </Button>
        ),
      },
    ],
    history: [
      { title: 'Thời gian', render: (_, row) => date(row.occurredAt || row.createdAt) },
      { title: 'Thao tác', dataIndex: 'action' },
      { title: 'Ghi chú', dataIndex: 'reason' },
    ],
  };

  return (
    <PageContainer>
      <PageHeader
        title="Truy xuất nguồn gốc lô"
        subtitle={`Mã lô: ${query.data?.lot.manufacturerLot || id}`}
        breadcrumbItems={[{ title: 'Lô hàng', path: '/lots' }, 'Truy xuất nguồn gốc']}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => query.refetch()}>
            Tải lại
          </Button>
        }
      />

      <Card className="rounded-md shadow-sm">
        <Tabs
          activeKey={section}
          items={sections}
          onChange={(key) => {
            setSection(key as TraceSection);
            setPage(1);
          }}
          className="mb-4"
        />

        {query.error && (
          <Alert
            type="error"
            showIcon
            message={errorText(query.error)}
            action={
              <Button type="default" onClick={() => query.refetch()}>
                Thử lại
              </Button>
            }
            className="mb-4"
          />
        )}

        <Table<TraceRecord>
          rowKey="_id"
          loading={query.isFetching}
          dataSource={(query.currentData?.items ?? []).filter(row => section !== 'documents' || isDocumentKindVisible(row.documentKind))}
          columns={columns[section]}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty description="Chưa có bản ghi" />
            ),
          }}
          pagination={{
            current: page,
            pageSize: 10,
            total: query.currentData?.total || 0,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} bản ghi`,
          }}
        />
      </Card>
    </PageContainer>
  );
}
