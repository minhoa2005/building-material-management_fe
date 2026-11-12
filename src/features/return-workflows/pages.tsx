import { useState } from 'react';
import { receiptCreatePermission } from '@features/receipts/api/receiptPermissions';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  ClearOutlined,
  EyeOutlined,
  FilterOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  message,
} from '@shared/ui';
import {
  type Line,
  type WorkflowDocument,
  useWorkflowListQuery,
  useWorkflowDetailQuery,
  useWorkflowOptionsQuery,
  useLazyWorkflowEvidenceQuery,
} from './api';

import { WorkflowCreatePage } from './create';
import { CommandForm, type Action } from './command';
import { RecordPicker } from './RecordPicker';
import {
  EvidenceUpload,
  errorText,
  historyNote,
  nextStep,
  paths,
  status,
  statusColor,
  titles,
  createLabels,
  recordNames,
  type Resource,
} from './workflow-ui';
export { ExternalReferencesPage } from './external';

export function WorkflowListPage({ resource }: { resource: Resource }) {
  const [filterForm] = Form.useForm();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const optionQuery = useWorkflowOptionsQuery();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const query = useWorkflowListQuery({ resource, page, filters, ...(search && { search }) });
  const createPermission =
    resource === 'customer-returns'
      ? 'customer_return:create'
      : resource === 'defects'
        ? 'defect:create'
        : resource === 'supplier-returns'
          ? 'supplier_return:create'
          : 'customer_return:inspect';
  const create = optionQuery.data?.permissions.includes(createPermission);

  return (
    <PageContainer>
      <PageHeader
        title={titles[resource]}
        breadcrumbItems={['Trang chủ', { title: 'Quản lý kho', path: '/warehouse' }, titles[resource]]}
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => query.refetch()}>
              Tải lại
            </Button>
            {create && (
              <Link to={`${paths[resource]}/create`}>
                <Button type="primary" icon={<PlusOutlined />}>
                  {createLabels[resource]}
                </Button>
              </Link>
            )}
            {resource === 'customer-returns' && optionQuery.data?.permissions.includes('customer_return:inspect') && (
              <Link to="/failed-deliveries">
                <Button type="default">Giao thất bại</Button>
              </Link>
            )}
            {optionQuery.data?.permissions.includes('external_reference:read') && (
              <Link to="/external-references">
                <Button type="default">Tham chiếu chứng từ ngoài</Button>
              </Link>
            )}
          </Space>
        }
      />

      <Card className="rounded-lg shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[280px] max-w-md">
            <Input.Search
              aria-label={`Tìm ${recordNames[resource]}`}
              placeholder={`Tìm theo mã ${recordNames[resource]} hoặc ghi chú`}
              allowClear
              onSearch={(s) => {
                setSearch(s);
                setPage(1);
              }}
            />
          </div>
          <Space wrap>
            <Button icon={<FilterOutlined />} onClick={() => setFiltersOpen(true)}>
              Bộ lọc{Object.keys(filters).length ? ` (${Object.keys(filters).length})` : ''}
            </Button>
            {Object.keys(filters).length > 0 && (
              <Button
                icon={<ClearOutlined />}
                onClick={() => {
                  filterForm.resetFields();
                  setFilters({});
                  setPage(1);
                }}
              >
                Xóa bộ lọc
              </Button>
            )}
            {['customer-returns', 'failed-deliveries'].includes(resource) &&
              optionQuery.data?.permissions.includes('customer_return:inspect') && (
                <Select
                  aria-label="Loại hàng quay về"
                  value={resource}
                  onChange={(value: Resource) => navigate(paths[value])}
                  options={[
                    { value: 'customer-returns', label: 'Khách đã nhận rồi trả (CR)' },
                    { value: 'failed-deliveries', label: 'Giao thất bại trước khách nhận (FD)' },
                  ]}
                  className="min-w-64"
                />
              )}
          </Space>
        </div>
      </Card>

      <Drawer
        title={`Lọc ${recordNames[resource]}`}
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        width={440}
        styles={{ wrapper: { maxWidth: '100vw' } }}
      >
        <Form
          form={filterForm}
          layout="vertical"
          onValuesChange={(_, values: Record<string, string | undefined>) => {
            setFilters(
              Object.fromEntries(
                Object.entries(values).filter((entry): entry is [string, string] => !!entry[1])
              )
            );
            setPage(1);
          }}
        >
          <Form.Item name="status" label="Trạng thái">
            <Select
              allowClear
              className="min-w-44"
              options={(resource === 'defects'
                ? ['OPEN', 'PARTIAL', 'CLOSED']
                : resource === 'supplier-returns'
                  ? ['AGREEMENT_PENDING', 'READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED', 'REFUSED']
                  : ['OPEN', 'INSPECTED', 'ACCEPTED', 'REJECTED', 'PARTIAL', 'RECEIVED']
              ).map((x) => ({ value: x, label: status(x) }))}
            />
          </Form.Item>
          {resource === 'supplier-returns' && (
            <Form.Item name="supplierId" label="NCC">
              <RecordPicker kind="suppliers" title="Nhà cung cấp" />
            </Form.Item>
          )}
          {resource === 'defects' && (
            <>
              <Form.Item name="lotId" label="Lô">
                <RecordPicker kind="lots" title="Lô hàng" />
              </Form.Item>
              <Form.Item name="sourceKind" label="Nguồn">
                <Select
                  allowClear
                  className="min-w-40"
                  options={['RECEIPT', 'ISSUE', 'STOCKTAKE', 'TRANSFER', 'CUSTOMER_RETURN', 'MANUAL'].map(
                    (x, i) => ({
                      value: x,
                      label: ['Nhập', 'Xuất', 'Kiểm kê', 'Điều chuyển', 'Khách trả', 'Tại kho'][i],
                    })
                  )}
                />
              </Form.Item>
              <Form.Item name="locationId" label="Vị trí">
                <RecordPicker kind="locations" title="Vị trí kho" />
              </Form.Item>
              <Form.Item name="ownerPartyId" label="Chủ sở hữu">
                <RecordPicker kind="parties" title="Chủ hàng" />
              </Form.Item>
              <Form.Item name="hasEvidence" label="Chứng cứ">
                <Select
                  allowClear
                  className="min-w-28"
                  options={[
                    { value: 'yes', label: 'Có' },
                    { value: 'no', label: 'Chưa có' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="unresolvedOnly" label="Lượng tồn đọng">
                <Select
                  allowClear
                  className="min-w-32"
                  options={[
                    { value: 'yes', label: 'Chưa xử lý hết' },
                    { value: 'no', label: 'Đã xử lý hết' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="disposition" label="Hướng xử lý">
                <Select
                  allowClear
                  className="min-w-36"
                  options={['RELEASE', 'REGRADE', 'SCRAP', 'RETURN_SUPPLIER'].map((x, i) => ({
                    value: x,
                    label: ['Giải phóng', 'Đổi phẩm cấp', 'Hủy', 'Trả NCC'][i],
                  }))}
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Drawer>

      <Card className="rounded-lg shadow-sm">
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
        <Table
          scroll={{ x: 'max-content' }}
          rowKey="_id"
          loading={query.isFetching}
          dataSource={query.data?.items || []}
          locale={{
            emptyText: (
              <Empty
                description={
                  search || Object.keys(filters).length
                    ? `Không có ${recordNames[resource]} khớp tìm kiếm và bộ lọc.`
                    : `Chưa có ${recordNames[resource]}. Chọn ${createLabels[resource]} để bắt đầu.`
                }
              />
            ),
          }}
          pagination={{
            current: page,
            total: query.data?.total || 0,
            pageSize: 25,
            onChange: setPage,
            showSizeChanger: false,
            showTotal: (total) => `Tổng cộng ${total} bản ghi`,
          }}
          columns={[
            {
              title: `Mã ${recordNames[resource]}`,
              dataIndex: 'documentNo',
              render: (text: string, row: WorkflowDocument) => (
                <Link to={`${paths[resource]}/${row._id}`} className="font-medium text-blue-600 hover:text-blue-800">
                  {text}
                </Link>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'workflowStatus',
              render: (s: string) => <Tag color={statusColor(s)}>{status(s)}</Tag>,
            },
            {
              title: 'Ngày tạo',
              dataIndex: 'createdAt',
              render: (s: string) => (s ? new Date(s).toLocaleString('vi-VN') : '—'),
            },
            { title: 'Ghi chú', dataIndex: 'note' },
            {
              title: 'Thao tác',
              key: 'action',
              render: (_, row: WorkflowDocument) => (
                <Link to={`${paths[resource]}/${row._id}`}>
                  <Button type="link" icon={<EyeOutlined />} size="small">
                    Chi tiết
                  </Button>
                </Link>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}

export function WorkflowDetailPage({ resource }: { resource: Resource }) {
  const { id = '' } = useParams();
  const [action, setAction] = useState<Action>();
  const query = useWorkflowDetailQuery({ resource, id });
  const optionsQuery = useWorkflowOptionsQuery();
  const [getEvidence] = useLazyWorkflowEvidenceQuery();
  const doc = query.data;

  if (query.isLoading) return <Spin className="p-8 block text-center" />;
  if (!doc)
    return (
      <PageContainer>
        <Alert
          type="error"
          showIcon
          message={errorText(query.error)}
          action={<Link to={paths[resource]}>Về danh sách</Link>}
        />
      </PageContainer>
    );

  const can = (permission: string) => optionsQuery.data?.permissions.includes(permission) ?? false;
  const actions: [Action, string][] = [];
  const s = doc.workflowStatus;
  if (resource === 'defects') {
    const proposal = doc.dispositions?.[0]?.document;
    if (can('defect:create') && ['OPEN', 'PARTIAL'].includes(s)) actions.push(['proposals', 'Đề xuất xử lý mới']);
    if (can('defect:approve') && proposal?.workflowStatus === 'SUBMITTED')
      actions.push(['decision', 'Duyệt / từ chối xử lý']);
    if (can('defect:execute') && proposal?.workflowStatus === 'APPROVED')
      actions.push(['execute', 'Ghi nhận thực hiện xử lý']);
  } else if (resource === 'customer-returns') {
    if (can('customer_return:inspect') && s === 'OPEN') actions.push(['inspect', 'Ghi nhận kiểm tra']);
    if (can('customer_return:inspect') && s === 'INSPECTED')
      actions.push(['reassess', 'Bổ sung đánh giá kiểm tra']);
    if (can('customer_return:post') && s === 'REJECTED')
      actions.push(['handback', 'Bàn giao lại hàng giữ hộ cho khách']);
    if (can('customer_return:accept') && s === 'INSPECTED')
      actions.push(['decision', 'Chấp nhận / từ chối trả hàng']);
    if (
      can('customer_return:approve_exception') &&
      s === 'INSPECTED' &&
      doc.assessments?.every((x) => x.eligibilityStatus === 'CASE_REVIEW') &&
      doc.assessments?.some((x) => x.damageCause !== 'NONE')
    )
      actions.push(['exception-decision', 'Phê duyệt ngoại lệ']);
  } else if (resource === 'failed-deliveries') {
    if (can('failed_delivery:inspect') && ['OPEN', 'INSPECTED', 'PARTIAL'].includes(s))
      actions.push(['inspect', 'Kiểm tra hàng quay về']);
  } else {
    if (can('supplier_return:record_agreement') && ['AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s))
      actions.push(['agreement', 'Xác minh thỏa thuận NCC']);
    if (can('supplier_return:dispatch') && ['READY', 'PARTIAL'].includes(s))
      actions.push(['dispatch', 'Ghi nhận thực xuất trả NCC']);
    if (can('supplier_return:record_agreement') && ['PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED'].includes(s))
      actions.push(['acknowledgement', 'Ghi biên nhận NCC']);
    if (
      can('supplier_return:close') &&
      ['ACKNOWLEDGED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s)
    )
      actions.push(['close', 'Đối chiếu và đóng phiếu']);
  }

  const receiptKind = resource === 'customer-returns' ? 'CUSTOMER_RETURN'
    : resource === 'failed-deliveries' ? 'FAILED_DELIVERY' : undefined;
  const canCreateReceipt = receiptKind && can(receiptCreatePermission[receiptKind]) && Boolean(doc.receivableLines?.length);

  return (
    <PageContainer>
      <PageHeader
        title={
          <div className="flex items-center gap-3">
            <span>{doc.documentNo}</span>
            <Tag color={statusColor(s)}>{status(s)}</Tag>
          </div>
        }
        breadcrumbItems={['Trang chủ', { title: titles[resource], path: paths[resource] }, doc.documentNo]}
        extra={
          <Space wrap>
            <Link to={paths[resource]}>
              <Button icon={<ArrowLeftOutlined />}>Danh sách</Button>
            </Link>
            <Button icon={<ReloadOutlined />} onClick={() => query.refetch()}>
              Tải lại
            </Button>
            {canCreateReceipt && (
              <Button type="primary" to={`/receipts/create?kind=${receiptKind}&sourceId=${encodeURIComponent(doc._id)}`}>
                Lập phiếu nhập
              </Button>
            )}
            {actions.map(([key, label], index) => (
              <Button
                key={key}
                type={index === 0 ? 'primary' : 'default'}
                onClick={() => setAction(key)}
              >
                {label}
              </Button>
            ))}
          </Space>
        }
      />

      <Alert type="info" showIcon message={nextStep(resource, doc)} className="rounded-lg shadow-sm" />
      {query.error && <Alert type="error" showIcon message={errorText(query.error)} className="rounded-lg shadow-sm" />}

      <Card title="Thông tin chung" className="rounded-lg shadow-sm">
        <Descriptions
          bordered
          items={[
            { key: 'version', label: 'Phiên bản', children: doc.version },
            {
              key: 'warehouse',
              label: 'Kho',
              children:
                optionsQuery.data?.warehouses.find((x) => x._id === doc.header?.warehouseId)?.name ||
                doc.header?.warehouseId ||
                '—',
            },
            { key: 'note', label: 'Ghi chú', children: doc.note || doc.header?.reason || '—' },
          ]}
        />
      </Card>

      <Card title="Danh sách hàng" className="rounded-lg shadow-sm">
        <Table
          scroll={{ x: 'max-content' }}
          rowKey="_id"
          pagination={false}
          dataSource={doc.lines || []}
          columns={[
            { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
            {
              title: resource === 'defects' ? 'Số lượng nghi lỗi' : 'Số lượng đề nghị',
              align: 'right',
              render: (_, line: Line) => `${line.qtyBase} ${line.baseUnitSnapshot || 'đơn vị gốc'}`,
            },
            {
              title: 'Lô',
              dataIndex: 'lotId',
              render: (lot: string, line: Line) =>
                lot ? (
                  can('stock_movement:read') ? (
                    <Link to={`/lots/${lot}/trace`} className="text-blue-600 hover:text-blue-800">
                      {line.lotCode || lot}
                    </Link>
                  ) : (
                    line.lotCode || lot
                  )
                ) : (
                  '—'
                ),
            },
            ...(resource === 'supplier-returns'
              ? [
                  {
                    title: 'Thỏa thuận NCC',
                    render: (_: unknown, line: Line) => line.details?.agreedQty || 'Chưa xác minh',
                  },
                ]
              : []),
          ]}
        />
      </Card>

      {doc.dispositions?.map((x) => (
        <Card
          key={x.document._id}
          title={`Đề xuất ${x.document.documentNo} — ${status(x.document.workflowStatus)}`}
          className="rounded-lg shadow-sm"
        >
          <p>{x.document.note}</p>
          {x.lines.map((line) => (
            <p key={line._id}>
              {line.details?.outcome} · {line.qtyBase} · {line.details?.targetQuality}
            </p>
          ))}
          <p>{x.approval?.reason}</p>
        </Card>
      ))}

      {doc.assessments?.map((x, i) => (
        <Alert
          key={i}
          type={x.eligibilityStatus === 'INELIGIBLE' ? 'error' : 'info'}
          showIcon
          message={`${status(x.eligibilityStatus)} · ${status(x.damageCause)}: ${x.assessmentReason}`}
          className="rounded-lg shadow-sm"
        />
      ))}

      {doc.agreements && doc.agreements.length > 0 && (
        <Card title="Lịch sử thỏa thuận nhà cung cấp" className="rounded-lg shadow-sm">
          <Table
            rowKey={(row) => `${row.itemId}-${row.version}`}
            pagination={false}
            dataSource={doc.agreements}
            columns={[
              {
                title: 'Dòng hàng',
                dataIndex: 'itemId',
                render: (id: string) => doc.lines?.find((l) => l._id === id)?.productNameSnapshot || id,
              },
              { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase' },
              { title: 'Phiên bản', dataIndex: 'version' },
              { title: 'Người xác minh', dataIndex: 'verifiedBy' },
              { title: 'Ngày xác minh', dataIndex: 'verifiedAt' },
            ]}
          />
        </Card>
      )}

      {doc.assessmentHistory && doc.assessmentHistory.length > 0 && (
        <Card title="Lịch sử kiểm tra" className="rounded-lg shadow-sm">
          {doc.assessmentHistory.map((inspection, index) => (
            <p key={index} className="py-1 border-b border-gray-100 last:border-b-0">
              Lần {inspection.inspectionNo} · {inspection.inspectedAt} · {inspection.inspectedBy} ·{' '}
              {inspection.quantityBase} đơn vị gốc · {inspection.eligibilityStatus}: {inspection.reason}
            </p>
          ))}
        </Card>
      )}

      <Card title="Chứng cứ" className="rounded-lg shadow-sm">
        <Space wrap>
          {doc.evidence?.map((x, i) => (
            <Button
              key={x._id || x.id}
              onClick={async () => {
                try {
                  const result = await getEvidence({ id, evidenceId: x._id || x.id || '' }).unwrap();
                  window.open(result.url, '_blank', 'noopener,noreferrer');
                } catch (error) {
                  message.error(errorText(error));
                }
              }}
            >
              {x.originalName || `${x.mediaType === 'application/pdf' ? 'Tài liệu PDF' : 'Ảnh'} ${i + 1}`}
            </Button>
          ))}
        </Space>
        <div className="mt-4">
          {(resource === 'defects'
            ? can('defect:create') || can('defect:execute')
            : resource === 'supplier-returns'
              ? can('supplier_return:create') ||
                can('supplier_return:record_agreement') ||
                can('supplier_return:dispatch')
              : resource === 'failed-deliveries'
                ? can('failed_delivery:inspect')
                : can('customer_return:create') || can('customer_return:inspect')) && (
            <EvidenceUpload documentId={id} onUploaded={() => query.refetch()} />
          )}
        </div>
      </Card>

      <Card title="Chứng từ liên quan" className="rounded-lg shadow-sm">
        {doc.linkedDocuments?.map((x, i) => (
          <div key={i} className="py-2 border-b border-gray-100 last:border-b-0">
            <span className="font-medium">{x.document?.documentNo}</span> · {x.relationCode} ·{' '}
            <Tag color={statusColor(x.document?.workflowStatus || '')}>{status(x.document?.workflowStatus || '')}</Tag>
            <div className="ml-4 mt-1 text-sm text-gray-600">
              {x.lines?.map((line) => (
                <div key={line._id}>
                  {line.productNameSnapshot} · {line.qtyBase} · {line.details?.outcome}
                </div>
              ))}
              {x.document?.acknowledgements?.map((ack) => (
                <div key={ack._id}>
                  Biên nhận {ack.documentNo} ·{' '}
                  <Tag color={statusColor(ack.workflowStatus)}>{status(ack.workflowStatus)}</Tag> ·{' '}
                  {ack.lines?.map((line) => `${line.qtyBase} ${line.details?.outcome}`).join(', ')}
                </div>
              ))}
            </div>
          </div>
        ))}
      </Card>

      <Card title="Lịch sử" className="rounded-lg shadow-sm">
        {doc.history?.map((x, i) => (
          <p key={i} className="py-1 border-b border-gray-100 last:border-b-0 text-sm">
            {new Date(x.eventAt).toLocaleString('vi-VN')} · <span className="font-medium">{x.action}</span> ·{' '}
            {historyNote(x.details)}
          </p>
        ))}
      </Card>

      <Modal
        title={actions.find(([key]) => key === action)?.[1]}
        open={!!action}
        onCancel={() => setAction(undefined)}
        footer={null}
        destroyOnHidden
        mask={{ closable: false }}
        width="min(900px, calc(100vw - 32px))"
      >
        {action && optionsQuery.data && (
          <CommandForm
            key={action}
            resource={resource}
            doc={doc}
            action={action}
            o={optionsQuery.data}
            onDone={() => {
              setAction(undefined);
              query.refetch();
            }}
          />
        )}
      </Modal>
    </PageContainer>
  );
}

export { WorkflowTracePage } from './trace';

export const DefectsListPage = () => <WorkflowListPage resource="defects" />;
export const DefectsCreatePage = () => <WorkflowCreatePage resource="defects" />;
export const DefectsDetailPage = () => <WorkflowDetailPage resource="defects" />;
export const ReturnsListPage = () => <WorkflowListPage resource="customer-returns" />;
export const ReturnsCreatePage = () => <WorkflowCreatePage resource="customer-returns" />;
export const ReturnsDetailPage = () => <WorkflowDetailPage resource="customer-returns" />;
export const SupplierReturnsListPage = () => <WorkflowListPage resource="supplier-returns" />;
export const SupplierReturnsCreatePage = () => <WorkflowCreatePage resource="supplier-returns" />;
export const SupplierReturnsDetailPage = () => <WorkflowDetailPage resource="supplier-returns" />;
export const FailedDeliveriesListPage = () => <WorkflowListPage resource="failed-deliveries" />;
export const FailedDeliveriesCreatePage = () => <WorkflowCreatePage resource="failed-deliveries" />;
export const FailedDeliveriesDetailPage = () => <WorkflowDetailPage resource="failed-deliveries" />;
