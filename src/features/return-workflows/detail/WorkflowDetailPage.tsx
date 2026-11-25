import { QuantityProgressTable } from '../QuantityProgressTable';
import { useState } from 'react';
import { receiptCreatePermission } from '@features/receipts/api/receiptPermissions';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Modal, PageContainer, PageHeader, Table, Tag, DetailPageSkeleton } from '@shared/ui';
import { formatDate } from '@shared/lib';
import { formatQuantity } from '@shared/lib/format';
import { compareDecimal } from '@shared/lib/decimal';
import { type Line, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowRecordTabs } from './components/WorkflowRecordTabs';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { CommandForm, type Action } from '../command';
import { errorText, paths, status, statusColor, titles, type Resource } from '../workflow-ui';

export function WorkflowDetailPage({ resource }: { resource: Resource }) {
  const { id = '' } = useParams();
  const [action, setAction] = useState<Action>();
  const query = useWorkflowDetailQuery({ resource, id });
  const optionsQuery = useWorkflowOptionsQuery();
  const doc = query.data;

  if (query.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải chứng từ…" />;
  if (!doc)
    return (
      <PageContainer className="grid grid-cols-1 content-start gap-6 space-y-0!">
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
  const canCloseSupplierReturn = resource === 'supplier-returns' && Boolean(doc.lines?.length) && doc.lines!.every(line => {
    const progress = line.progress;
    return progress?.agreed !== undefined && progress.dispatched !== undefined && progress.acknowledged !== undefined &&
      compareDecimal(progress.dispatched, progress.agreed) === 0 && compareDecimal(progress.acknowledged, progress.dispatched) === 0;
  });
  if (resource === 'defects') {
    const proposals = doc.dispositions ?? [];
    if (can('defect:create') && ['OPEN', 'PARTIAL'].includes(s) && doc.lines?.some(line => line.progress?.proposable === undefined || Number(line.progress.proposable) > 0)) actions.push(['proposals', 'Đề xuất xử lý mới']);
    if (can('defect:approve') && proposals.some(plan => plan.document.workflowStatus === 'SUBMITTED'))
      actions.push(['decision', 'Duyệt / từ chối xử lý']);
    if (can('defect:execute') && proposals.some(plan => plan.document.workflowStatus === 'APPROVED' && plan.lines.some(line => (line.remainingQtyBase ?? line.qtyBase) !== '0')))
      actions.push(['execute', 'Ghi nhận thực hiện xử lý']);
  } else if (resource === 'customer-returns') {
    if (can('customer_return:inspect') && s === 'OPEN') actions.push(['inspect', 'Ghi nhận kiểm tra']);
    if (can('customer_return:inspect') && s === 'INSPECTED')
      actions.push(['reassess', 'Bổ sung đánh giá kiểm tra']);
    if (can('customer_return:post') && ((doc.header?.intakeMode !== 'DIRECT' && s === 'REJECTED') || doc.lines?.some(line => Number(line.progress?.handbackAvailable || '0') > 0)))
      actions.push(['handback', doc.header?.intakeMode === 'DIRECT' ? 'Trả lại hàng bị từ chối cho khách' : 'Bàn giao lại hàng giữ hộ cho khách']);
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
      canCloseSupplierReturn &&
      ['ACKNOWLEDGED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s)
    )
      actions.push(['close', 'Đối chiếu và đóng phiếu']);
  }

  const receiptKind = resource === 'customer-returns' ? 'CUSTOMER_RETURN'
    : resource === 'failed-deliveries' ? 'FAILED_DELIVERY' : undefined;
  const canCreateReceipt = receiptKind && can(receiptCreatePermission[receiptKind]) && Boolean(doc.receivableLines?.length);
  const warehouseName = doc.warehouseName ||
    optionsQuery.data?.warehouses.find((x) => x._id === doc.header?.warehouseId)?.name ||
    doc.header?.warehouseId || '—';
  const counterpartyLabel = resource === 'supplier-returns' ? 'Nhà cung cấp'
    : resource === 'defects' ? 'Chủ hàng' : 'Khách hàng';
  const details = [
    { label: 'Kho', value: warehouseName },
    { label: counterpartyLabel, value: doc.counterpartyName || '—' },
    { label: 'Phiên bản', value: String(doc.version) },
    { label: 'Ngày tạo', value: doc.createdAt ? formatDate(doc.createdAt, 'Asia/Ho_Chi_Minh') : '—' },
    { label: 'Ghi chú', value: doc.note || doc.header?.reason || '—' },
  ];

  return (
    <PageContainer className="grid grid-cols-1 content-start gap-4 space-y-0!">
      <PageHeader
        title={
          <div className="flex min-w-0 flex-wrap items-center gap-3 break-words">
            <span>{doc.documentNo}</span>
            <Tag color={statusColor(s)}>{status(s)}</Tag>
          </div>
        }
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, doc.documentNo]}
        extra={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <Link className="w-full sm:w-auto" to={paths[resource]}>
              <Button className="w-full sm:w-auto" variant="outline" icon={<ArrowLeftOutlined />}>Danh sách</Button>
            </Link>
            <Button className="w-full sm:w-auto" variant="outline" loading={query.isFetching} icon={<ReloadOutlined />} onClick={() => query.refetch()}>
              Tải lại
            </Button>
            {canCreateReceipt && (
              <Button className="w-full sm:w-auto" type="primary" to={`/receipts/create?kind=${receiptKind}&sourceId=${encodeURIComponent(doc._id)}`}>
                Lập phiếu nhập
              </Button>
            )}
            {actions.map(([key, label], index) => (
              <Button
                key={key}
                type={!canCreateReceipt && index === 0 ? 'primary' : 'default'}
                onClick={() => setAction(key)}
              >
                {label}
              </Button>
            ))}
            <ExcelDocumentExportButton document={doc} title={doc.documentNo} />
          </div>
        }
      />

      {query.error && <Alert type="error" showIcon message={errorText(query.error)} className="rounded-xl border-border-divider shadow-xs" />}

      <Card title="Thông tin chung" className="rounded-xl border-border-divider shadow-xs">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          {details.map(({ label, value }) => (
            <div key={label} className={label === 'Ghi chú' ? 'min-w-0 sm:col-span-2 xl:col-span-4' : 'min-w-0'}>
              <dt className="text-text-secondary">{label}</dt>
              <dd className="m-0 mt-1 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Danh sách hàng" className="rounded-xl border-border-divider shadow-xs">
        <Table
          scroll={{ x: 'max-content' }}
          rowKey="_id"
          pagination={false}
          dataSource={doc.lines || []}
          columns={[
            {
              title: 'Sản phẩm',
              dataIndex: 'productNameSnapshot',
              render: (name: string) => <span className="font-medium">{name || '—'}</span>,
            },
            {
              title: resource === 'defects' ? 'Số lượng nghi lỗi' : 'Số lượng đề nghị',
              align: 'right',
              render: (_, line: Line) => (
                <span className="font-medium tabular-nums">{line.qtyBase} {line.baseUnitSnapshot || 'đơn vị gốc'}</span>
              ),
            },
            ...(resource === 'customer-returns'
              ? [{ title: 'Lý do trả', render: (_: unknown, line: Line) => line.details?.reason || '—' }]
              : []),
            {
              title: 'Lô',
              dataIndex: 'lotId',
              render: (lot: string, line: Line) =>
                lot ? (
                  can('stock_movement:read') ? (
                    <Link to={`/lots/${lot}/trace`} className="text-brand hover:underline">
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
                    render: (_: unknown, line: Line) => (line.details?.agreedQty ? formatQuantity(line.details.agreedQty, line.baseUnitSnapshot) : 'Chưa xác minh'),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      <QuantityProgressTable resource={resource} document={doc} />

      {doc.dispositions?.map((x) => (
        <Card
          key={x.document._id}
          title={`Đề xuất ${x.document.documentNo}`}
          extra={<Tag color={statusColor(x.document.workflowStatus)}>{status(x.document.workflowStatus)}</Tag>}
          className="rounded-xl border-border-divider shadow-xs"
        >
          <div className="space-y-4">
            {x.document.note && (
              <div>
                <div className="text-sm text-text-secondary">Lý do đề xuất</div>
                <p className="mb-0 mt-1">{x.document.note}</p>
              </div>
            )}
            <Table
              rowKey="_id"
              pagination={false}
              dataSource={x.lines}
              columns={[
                { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
                { title: 'Số lượng', dataIndex: 'qtyBase', align: 'right', render: (value: string | undefined, line: Line) => formatQuantity(value, line.baseUnitSnapshot) },
                { title: 'Hướng xử lý', render: (_, line: Line) => status(line.details?.outcome || '') },
                { title: 'Phẩm cấp đích', render: (_, line: Line) => status(line.details?.targetQuality || '') },
              ]}
            />
            {x.approval?.reason && (
              <div className="text-sm">
                <span className="font-medium">Ý kiến duyệt:</span> {x.approval.reason}
              </div>
            )}
          </div>
        </Card>
      ))}

      {doc.assessments && doc.assessments.length > 0 && (
        <Card title="Kết quả kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => `${row.returnLineId}-${row.eligibilityStatus}-${row.damageCause}-${row.assessmentReason}`}
            pagination={false}
            dataSource={doc.assessments}
            columns={[
              {
                title: 'Sản phẩm',
                render: (_, assessment) => doc.lines?.find((line) => line._id === assessment.returnLineId)?.productNameSnapshot || assessment.returnLineId,
              },
              {
                title: 'Điều kiện',
                render: (_, assessment) => <Tag color={statusColor(assessment.eligibilityStatus)}>{status(assessment.eligibilityStatus)}</Tag>,
              },
              { title: 'Nguyên nhân', render: (_, assessment) => status(assessment.damageCause) },
              { title: 'Đánh giá', dataIndex: 'assessmentReason' },
            ]}
          />
        </Card>
      )}

      {doc.agreements && doc.agreements.length > 0 && (
        <Card title="Lịch sử thỏa thuận nhà cung cấp" className="rounded-xl border-border-divider shadow-xs">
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
              { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase', render: (value: string | undefined, row) => formatQuantity(value, doc.lines?.find((l) => l._id === row.itemId)?.baseUnitSnapshot) },
              { title: 'Phiên bản', dataIndex: 'version' },
              { title: 'Người xác minh', dataIndex: 'verifiedBy' },
              { title: 'Ngày xác minh', dataIndex: 'verifiedAt', render: (value: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
            ]}
          />
        </Card>
      )}

      {doc.assessmentHistory && doc.assessmentHistory.length > 0 && (
        <Card title="Lịch sử kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => [row.returnLineId, row.inspectionNo, row.inspectedAt, row.quantityBase, row.eligibilityStatus, row.reason].join('-')}
            pagination={false}
            dataSource={doc.assessmentHistory}
            columns={[
              { title: 'Lần kiểm tra', dataIndex: 'inspectionNo', render: (value?: number) => value ? `Lần ${value}` : '—' },
              { title: 'Ngày kiểm tra', dataIndex: 'inspectedAt', render: (value?: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
              { title: 'Mã người kiểm tra', dataIndex: 'inspectedBy', render: (value?: string) => value || '—' },
              { title: 'Số lượng', dataIndex: 'quantityBase', align: 'right', render: (value: string | undefined, row) => formatQuantity(value, doc.lines?.find((l) => l._id === row.returnLineId)?.baseUnitSnapshot ?? 'đơn vị gốc') },
              {
                title: 'Kết quả',
                render: (_, inspection) => (
                  <div className="space-y-1">
                    <Tag color={statusColor(inspection.eligibilityStatus)}>{status(inspection.eligibilityStatus)}</Tag>
                    <div>{inspection.reason || '—'}</div>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      <WorkflowRecordTabs
        doc={doc}
        canUploadEvidence={resource === 'defects'
          ? can('defect:create') || can('defect:execute')
          : resource === 'supplier-returns'
            ? can('supplier_return:create') || can('supplier_return:record_agreement') || can('supplier_return:dispatch')
            : resource === 'failed-deliveries'
              ? can('failed_delivery:inspect')
              : can('customer_return:create') || can('customer_return:inspect')}
        onUploaded={() => query.refetch()}
      />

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
