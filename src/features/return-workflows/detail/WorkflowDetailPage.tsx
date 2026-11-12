import { useState } from 'react';
import { receiptCreatePermission } from '@features/receipts/api/receiptPermissions';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Descriptions, Modal, PageContainer, PageHeader, Spin, Table, Tag } from '@shared/ui';
import { type Line, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowRecordTabs } from './components/WorkflowRecordTabs';
import { CommandForm, type Action } from '../command';
import { errorText, nextStep, paths, status, statusColor, titles, type Resource } from '../workflow-ui';

export function WorkflowDetailPage({ resource }: { resource: Resource }) {
  const { id = '' } = useParams();
  const [action, setAction] = useState<Action>();
  const query = useWorkflowDetailQuery({ resource, id });
  const optionsQuery = useWorkflowOptionsQuery();
  const doc = query.data;

  if (query.isLoading) return <Spin className="p-8 block text-center" />;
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
    <PageContainer className="grid grid-cols-1 content-start gap-6 space-y-0!">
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
          </div>
        }
      />

      <Alert type="info" showIcon message={nextStep(resource, doc)} className="rounded-xl border-border-divider shadow-xs" />
      {query.error && <Alert type="error" showIcon message={errorText(query.error)} className="rounded-xl border-border-divider shadow-xs" />}

      <Card title="Thông tin chung" className="rounded-xl border-border-divider shadow-xs">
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

      <Card title="Danh sách hàng" className="rounded-xl border-border-divider shadow-xs">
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
          className="rounded-xl border-border-divider shadow-xs"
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
          className="rounded-xl border-border-divider shadow-xs"
        />
      ))}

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
              { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase' },
              { title: 'Phiên bản', dataIndex: 'version' },
              { title: 'Người xác minh', dataIndex: 'verifiedBy' },
              { title: 'Ngày xác minh', dataIndex: 'verifiedAt' },
            ]}
          />
        </Card>
      )}

      {doc.assessmentHistory && doc.assessmentHistory.length > 0 && (
        <Card title="Lịch sử kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          {doc.assessmentHistory.map((inspection, index) => (
            <p key={index} className="py-1 border-b border-border-divider last:border-b-0">
              Lần {inspection.inspectionNo} · {inspection.inspectedAt} · {inspection.inspectedBy} ·{' '}
              {inspection.quantityBase} đơn vị gốc · {inspection.eligibilityStatus}: {inspection.reason}
            </p>
          ))}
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
