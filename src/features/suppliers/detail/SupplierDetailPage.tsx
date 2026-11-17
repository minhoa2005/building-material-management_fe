import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  EditOutlined,
  LockOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import { useNavigateBack, useSessionPermissions } from '@shared/hooks';
import {
  Button,
  Card,
  DetailPageSkeleton,
  EmptyState,
  PageContainer,
  Result,
  Select,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import {
  useGetSupplierByIdQuery,
  useGetSupplierDocumentsQuery,
  useGetSupplierHistoryQuery,
  type SupplierCooperationStatus,
  type SupplierDocumentItem,
  type SupplierDocumentKind,
  type SupplierHistoryEvent,
} from '@features/suppliers/api/suppliersApi';
import { SupplierEditModal, SupplierStatusModal } from '@features/suppliers/components';
import {
  SUPPLIER_DOCUMENT_STATUS_META,
  SUPPLIER_FIELD_LABELS,
  SUPPLIER_HISTORY_ACTION_META,
  SUPPLIER_STATUS_META,
} from '@features/suppliers/constants';

const STATUS_ICONS: Record<SupplierCooperationStatus, React.ReactNode> = {
  ACTIVE: <CheckCircleOutlined aria-hidden="true" />,
  SUSPENDED: <PauseCircleOutlined aria-hidden="true" />,
  TERMINATED: <LockOutlined aria-hidden="true" />,
};

function getDocumentRoute(kind: string, id: string): string | null {
  switch (kind) {
    case 'PO':
      return `/purchase-orders/${id}`;
    case 'GR_PURCHASE':
      return `/receipts/${id}`;
    case 'SUPPLIER_RETURN':
      return `/supplier-returns/${id}`;
    default:
      return null;
  }
}

function formatChangeValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Trống';
  if (field === 'status' && typeof value === 'string' && value in SUPPLIER_STATUS_META) {
    return SUPPLIER_STATUS_META[value as SupplierCooperationStatus].label;
  }
  return String(value);
}

function formatHistoryContent(event: SupplierHistoryEvent): React.ReactNode {
  const parts: string[] = [];

  if (event.reason && event.reason.trim()) {
    parts.push(`Lý do: ${event.reason.trim()}`);
  } else if (typeof event.details?.reason === 'string' && event.details.reason.trim()) {
    parts.push(`Lý do: ${event.details.reason.trim()}`);
  }

  if (Array.isArray(event.changes) && event.changes.length > 0) {
    const changeSummary = event.changes
      .map((change) => {
        const label = SUPPLIER_FIELD_LABELS[change.field] || change.field;
        return `${label}: ${formatChangeValue(change.field, change.before)} → ${formatChangeValue(change.field, change.after)}`;
      })
      .join(' · ');
    parts.push(changeSummary);
  }

  if (parts.length === 0 && event.details) {
    const entries = Object.entries(event.details).filter(
      ([, v]) => v !== null && v !== undefined && v !== '',
    );
    if (entries.length > 0) {
      parts.push(
        entries
          .map(([k, v]) => `${SUPPLIER_FIELD_LABELS[k] || k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
          .join(' · '),
      );
    }
  }

  return parts.length > 0 ? parts.join(' | ') : '—';
}

export const SupplierDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const goBack = useNavigateBack('/suppliers');
  const permissions = useSessionPermissions();

  const isAuthorized = permissions.includes('supplier:read');
  const canUpdate = permissions.includes('supplier:update');
  const canActivate = permissions.includes('supplier:activate');
  const canReadPO = permissions.includes('purchase_order:read');
  const canReadReceipts = permissions.includes('goods_receipt_inspection:read');
  const canReadReturns = permissions.includes('supplier_return:read');
  const canReadWarehouses = permissions.includes('warehouse_location:read');

  const [activeTab, setActiveTab] = useState<'info' | 'documents' | 'history'>('info');
  const [docKind, setDocKind] = useState<SupplierDocumentKind>('PO');
  const [docsPage, setDocsPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const canReadDocuments = {
    PO: canReadPO,
    GR_PURCHASE: canReadReceipts,
    SUPPLIER_RETURN: canReadReturns,
  }[docKind];

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const {
    data: supplierRes,
    isLoading: isLoadingSupplier,
    isFetching: isFetchingSupplier,
    error: supplierError,
    refetch: refetchSupplier,
  } = useGetSupplierByIdQuery(id || '', { skip: !id || !isAuthorized });

  const supplier = supplierRes?.data;

  const {
    data: docsRes,
    isLoading: isLoadingDocs,
    isFetching: isFetchingDocs,
    refetch: refetchDocs,
  } = useGetSupplierDocumentsQuery(
    { supplierId: id || '', kind: docKind, page: docsPage, limit: 10 },
    { skip: !id || !isAuthorized || !canReadDocuments },
  );

  const {
    data: historyRes,
    isLoading: isLoadingHistory,
    isFetching: isFetchingHistory,
    refetch: refetchHistory,
  } = useGetSupplierHistoryQuery(
    { supplierId: id || '', page: historyPage, limit: 10 },
    { skip: !id || !isAuthorized },
  );

  const { data: warehousesRes } = useGetWarehouseOptionsQuery(undefined, {
    skip: !isAuthorized || !canReadWarehouses,
  });

  const warehouseNameById = useMemo(() => {
    const map = new Map<string, string>();
    const list = warehousesRes?.data?.warehouses ?? [];
    for (const wh of list) {
      const key = wh.id || wh._id;
      if (key) map.set(key, `${wh.code} — ${wh.name}`);
    }
    return map;
  }, [warehousesRes]);

  const documents = docsRes?.data?.items || [];
  const documentsTotal = docsRes?.data?.total ?? documents.length;
  const historyEvents = historyRes?.data?.items || [];
  const historyTotal = historyRes?.data?.total ?? historyEvents.length;

  if (!isAuthorized) {
    return (
      <PageContainer>
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Chủ cửa hàng hoặc Kế toán mới có quyền xem thông tin Nhà cung cấp."
        />
      </PageContainer>
    );
  }

  if (isLoadingSupplier) {
    return (
      <DetailPageSkeleton
        title="Chi tiết nhà cung cấp"
        breadcrumbItems={[{ title: 'Nhà cung cấp', path: '/suppliers' }, 'Chi tiết']}
        ariaLabel="Đang tải thông tin nhà cung cấp"
        tableRows={4}
        tableColumns={5}
      />
    );
  }

  if (supplierError || !supplier) {
    return (
      <PageContainer>
        <Result
          status="404"
          title="Không tìm thấy nhà cung cấp"
          subTitle="Nhà cung cấp này không tồn tại hoặc đã bị xóa."
          extra={
            <Button icon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const statusMeta = SUPPLIER_STATUS_META[supplier.status] || SUPPLIER_STATUS_META.ACTIVE;

  const docColumns: ColumnsType<SupplierDocumentItem> = [
    {
      title: 'Số phiếu',
      dataIndex: 'documentNo',
      key: 'documentNo',
      width: 190,
      render: (no: string, record) => {
        const route = getDocumentRoute(record.documentKind || docKind, record.id);
        return route ? (
          <Link to={route} className="font-mono text-sm font-semibold text-brand hover:underline">
            {no}
          </Link>
        ) : (
          <span className="font-mono text-sm font-semibold text-brand">{no}</span>
        );
      },
    },
    {
      title: 'Kho',
      key: 'warehouse',
      width: 220,
      render: (_, d) => {
        const warehouseId = d.header?.warehouseId;
        if (!warehouseId) return <span className="text-sm text-text-secondary">—</span>;
        return (
          <span className="text-sm text-text-main">
            {warehouseNameById.get(warehouseId) || warehouseId}
          </span>
        );
      },
    },
    {
      title: 'Ngày lập',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (dt: string) => (
        <span className="text-sm text-text-main tabular-nums">
          {dt ? new Date(dt).toLocaleDateString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'workflowStatus',
      key: 'workflowStatus',
      width: 160,
      render: (st: string) => {
        const meta = SUPPLIER_DOCUMENT_STATUS_META[st];
        return <Tag color={meta?.color}>{meta?.label || st || '—'}</Tag>;
      },
    },
  ];

  const historyColumns: ColumnsType<SupplierHistoryEvent> = [
    {
      title: 'Thời điểm',
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 180,
      render: (d: string) => (
        <span className="text-sm text-text-main tabular-nums">
          {d ? new Date(d).toLocaleString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 180,
      render: (action: string) => {
        const meta = SUPPLIER_HISTORY_ACTION_META[action];
        return <Tag color={meta?.color || 'blue'}>{meta?.label || action}</Tag>;
      },
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 180,
      render: (_, h) => {
        const actorName = h.actor?.fullName || h.actorSnapshot?.username || h.actorId || 'Hệ thống';
        return <span className="text-sm text-text-main">{actorName}</span>;
      },
    },
    {
      title: 'Nội dung',
      key: 'details',
      render: (_, h) => (
        <span className="text-sm text-text-secondary">{formatHistoryContent(h)}</span>
      ),
    },
  ];

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" icon={<ArrowLeftOutlined />} onClick={goBack}>
          Quay lại
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            icon={<ReloadOutlined />}
            loading={isFetchingSupplier || isFetchingDocs || isFetchingHistory}
            onClick={() => {
              refetchSupplier();
              if (canReadDocuments) refetchDocs();
              refetchHistory();
            }}
          >
            Làm mới
          </Button>

          {canUpdate && (
            <Button type="primary" icon={<EditOutlined />} onClick={() => setEditModalOpen(true)}>
              Sửa thông tin
            </Button>
          )}

          {canActivate && (
            <Button
              variant={supplier.status === 'ACTIVE' ? 'danger-outline' : 'primary'}
              icon={supplier.status === 'ACTIVE' ? <LockOutlined /> : <UnlockOutlined />}
              onClick={() => setStatusModalOpen(true)}
            >
              {supplier.status === 'ACTIVE' ? 'Khóa / Trạng thái' : 'Mở khóa / Trạng thái'}
            </Button>
          )}
        </div>
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-text-main">
                Mã: {supplier.code}
              </span>
              <Tag color={statusMeta.tagColor} icon={STATUS_ICONS[supplier.status]}>
                {statusMeta.label}
              </Tag>
            </div>
            <h1 className="text-2xl font-bold text-text-main">{supplier.name}</h1>
          </div>

          <div className="flex flex-wrap gap-6 text-sm sm:text-right">
            {supplier.taxCode && (
              <div>
                <span className="text-xs text-text-secondary">Mã số thuế</span>
                <div className="mt-0.5 font-mono font-semibold text-text-main">
                  {supplier.taxCode}
                </div>
              </div>
            )}
            <div>
              <span className="text-xs text-text-secondary">Cập nhật lần cuối</span>
              <div className="mt-0.5 text-sm text-text-main tabular-nums">
                {supplier.updatedAt ? new Date(supplier.updatedAt).toLocaleString('vi-VN') : '—'}
              </div>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 border-t border-border-divider pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-text-secondary">Người liên hệ</dt>
            <dd className="mt-1 font-medium text-text-main">{supplier.contactName || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Số điện thoại</dt>
            <dd className="mt-1 font-mono font-medium text-text-main">{supplier.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Email liên hệ</dt>
            <dd className="mt-1 break-all text-text-main">{supplier.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Địa chỉ trụ sở / kho</dt>
            <dd className="mt-1 text-text-main">{supplier.address || '—'}</dd>
          </div>
        </dl>

        {supplier.statusReason && (
          <div className="border-t border-border-divider pt-3 text-sm">
            <span className="font-medium text-text-secondary">
              Lý do trạng thái hiện tại:{' '}
            </span>
            <span className="text-text-main">{supplier.statusReason}</span>
          </div>
        )}
      </Card>

      <Card className="p-6 space-y-4">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'info' | 'documents' | 'history')}
          items={[
            {
              key: 'info',
              label: 'Thông tin chung',
            },
            {
              key: 'documents',
              label: isLoadingDocs ? 'Phiếu liên quan' : `Phiếu liên quan (${documentsTotal})`,
            },
            {
              key: 'history',
              label: isLoadingHistory
                ? 'Lịch sử thay đổi'
                : `Lịch sử thay đổi (${historyTotal})`,
            },
          ]}
        />

        {activeTab === 'info' ? (
          <div className="space-y-4 pt-2 text-sm text-text-main">
            <div>
              <h2 className="text-xs font-semibold text-text-secondary">Ghi chú hợp tác</h2>
              <div className="mt-2 rounded-lg border border-border-divider bg-bg-app p-4 text-sm text-text-main">
                {supplier.notes || 'Chưa có ghi chú cho nhà cung cấp này.'}
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-4 border-t border-border-divider pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-text-secondary">Ngày tạo hồ sơ</dt>
                <dd className="mt-1 text-sm text-text-main tabular-nums">
                  {supplier.createdAt ? new Date(supplier.createdAt).toLocaleString('vi-VN') : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-secondary">Cập nhật gần nhất</dt>
                <dd className="mt-1 text-sm text-text-main tabular-nums">
                  {supplier.updatedAt ? new Date(supplier.updatedAt).toLocaleString('vi-VN') : '—'}
                </dd>
              </div>
            </dl>
          </div>
        ) : activeTab === 'documents' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="supplier-doc-kind" className="text-sm text-text-secondary">
                Loại phiếu:
              </label>
              <Select
                id="supplier-doc-kind"
                value={docKind}
                onChange={(val) => {
                  setDocKind(val as SupplierDocumentKind);
                  setDocsPage(1);
                }}
                options={[
                  { value: 'PO', label: 'Đơn mua hàng', disabled: !canReadPO },
                  {
                    value: 'GR_PURCHASE',
                    label: 'Phiếu nhập kho mua hàng',
                    disabled: !canReadReceipts,
                  },
                  {
                    value: 'SUPPLIER_RETURN',
                    label: 'Phiếu trả hàng nhà cung cấp',
                    disabled: !canReadReturns,
                  },
                ]}
              />
            </div>

            <Table
              columns={docColumns}
              dataSource={canReadDocuments ? documents : []}
              rowKey="id"
              loading={isLoadingDocs || isFetchingDocs}
              pagination={{
                current: docsPage,
                pageSize: 10,
                total: canReadDocuments ? documentsTotal : 0,
                onChange: (p) => setDocsPage(p),
              }}
              locale={{
                emptyText: (
                  <EmptyState
                    description={
                      canReadDocuments
                        ? 'Không có phiếu nào thuộc loại này trong phạm vi kho được phép.'
                        : 'Bạn không có quyền xem loại phiếu này.'
                    }
                  />
                ),
              }}
            />
          </div>
        ) : (
          <Table
            columns={historyColumns}
            dataSource={historyEvents}
            rowKey="id"
            loading={isLoadingHistory || isFetchingHistory}
            pagination={{
              current: historyPage,
              pageSize: 10,
              total: historyTotal,
              onChange: (p) => setHistoryPage(p),
            }}
            locale={{ emptyText: <EmptyState description="Chưa có lịch sử thay đổi nào." /> }}
          />
        )}
      </Card>

      {canUpdate && editModalOpen && (
        <SupplierEditModal
          supplier={supplier}
          onClose={() => setEditModalOpen(false)}
          onUpdated={() => {
            refetchSupplier();
            refetchHistory();
          }}
        />
      )}

      {canActivate && statusModalOpen && (
        <SupplierStatusModal
          supplier={supplier}
          onClose={() => setStatusModalOpen(false)}
          onUpdated={() => {
            refetchSupplier();
            refetchHistory();
          }}
        />
      )}
    </PageContainer>
  );
};

export default SupplierDetailPage;
