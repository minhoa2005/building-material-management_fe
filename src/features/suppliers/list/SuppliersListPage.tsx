import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClearOutlined,
  EditOutlined,
  EyeOutlined,
  LockOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  ShopOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useDebounce, useSessionPermissions } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  PageContainer,
  PageHeader,
  Result,
  Select,
  Table,
  TableSkeleton,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import {
  useGetSuppliersQuery,
  type SupplierCooperationStatus,
  type SupplierListItem,
} from '@features/suppliers/api/suppliersApi';
import { SupplierEditModal, SupplierStatusModal } from '@features/suppliers/components';
import { SUPPLIER_STATUS_META } from '@features/suppliers/constants';
import { formatDayVi } from '@shared/lib/format';

const STATUS_ICONS: Record<SupplierCooperationStatus, React.ReactNode> = {
  ACTIVE: <CheckCircleOutlined aria-hidden="true" />,
  SUSPENDED: <PauseCircleOutlined aria-hidden="true" />,
  TERMINATED: <LockOutlined aria-hidden="true" />,
};

export const SuppliersListPage: React.FC = () => {
  const navigate = useNavigate();
  const permissions = useSessionPermissions();
  const canRead = permissions.includes('supplier:read');
  const canCreate = permissions.includes('supplier:create');
  const canUpdate = permissions.includes('supplier:update');
  const canActivate = permissions.includes('supplier:activate');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [statusFilter, setStatusFilter] = useState<SupplierCooperationStatus | 'ALL'>('ALL');

  const [editingSupplier, setEditingSupplier] = useState<SupplierListItem | null>(null);
  const [statusSupplier, setStatusSupplier] = useState<SupplierListItem | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useGetSuppliersQuery(
    {
      page,
      limit,
      search: effectiveSearch || undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
    },
    { skip: !canRead },
  );

  const suppliers = data?.data?.items || [];
  const total = data?.data?.total || 0;
  const hasActiveFilters = Boolean(search.trim()) || statusFilter !== 'ALL';

  if (!canRead) {
    return (
      <PageContainer>
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Chủ cửa hàng hoặc Kế toán mới có quyền xem Nhà cung cấp."
        />
      </PageContainer>
    );
  }

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const columns: ColumnsType<SupplierListItem> = [
    {
      title: 'Mã & Tên nhà cung cấp',
      key: 'name',
      render: (_, s) => (
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => navigate(`/suppliers/${s.id}`)}
            className="w-fit cursor-pointer text-left text-(length:--font-size-md) font-semibold text-brand hover:underline"
          >
            {s.code}
          </button>
          <span className="text-(length:--font-size-md) font-medium text-text-main">{s.name}</span>
          {s.taxCode && (
            <span className="text-(length:--font-size-sm) text-text-secondary">Mã số thuế: {s.taxCode}</span>
          )}
        </div>
      ),
    },
    {
      title: 'Người liên hệ',
      key: 'contactName',
      width: 150,
      render: (_, s) => (
        <span className="text-(length:--font-size-md) text-text-main">{s.contactName || '—'}</span>
      ),
    },
    {
      title: 'Điện thoại & Email',
      key: 'contact',
      width: 195,
      render: (_, s) => (
        <div className="space-y-0.5 text-(length:--font-size-md)">
          {s.phone && <div className="text-text-main tabular-nums">{s.phone}</div>}
          {s.email && <div className="text-(length:--font-size-sm) text-text-secondary break-all">{s.email}</div>}
          {!s.phone && !s.email && <span className="text-text-secondary">—</span>}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 135,
      render: (st: SupplierCooperationStatus) => {
        const meta = SUPPLIER_STATUS_META[st] || SUPPLIER_STATUS_META.ACTIVE;
        return (
          <Tag color={meta.tagColor} icon={STATUS_ICONS[st]} className="text-(length:--font-size-sm) text-text-main!">
            {meta.label}
          </Tag>
        );
      },
    },
    {
      title: 'Cập nhật',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 115,
      render: (dt?: string) => (
        <span className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
          {dt ? formatDayVi(dt) : '—'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 170,
      fixed: 'right',
      align: 'right',
      render: (_, s) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<EyeOutlined />}
            onClick={() => navigate(`/suppliers/${s.id}`)}
          >
            Xem
          </Button>
          {canUpdate && (
            <Button
              size="sm"
              variant="outline"
              leftIcon={<EditOutlined />}
              onClick={() => setEditingSupplier(s)}
            >
              Sửa
            </Button>
          )}
          {canActivate && (
            <Button
              size="sm"
              variant={s.status === 'ACTIVE' ? 'danger-outline' : 'outline'}
              leftIcon={s.status === 'ACTIVE' ? <LockOutlined /> : <UnlockOutlined />}
              onClick={() => setStatusSupplier(s)}
            >
              {s.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Nhà cung cấp"
        icon={<ShopOutlined />}
        subtitle="Quản lý hồ sơ liên hệ và trạng thái hợp tác nhà cung cấp."
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <ExcelExportButton
              url="/suppliers"
              title="Nha cung cap"
              params={{
                limit,
                search: effectiveSearch || undefined,
                status: statusFilter !== 'ALL' ? statusFilter : undefined,
              }}
              disabled={!!error || isFetching}
            />
            {canCreate && (
              <Button
                type="primary"
                leftIcon={<PlusOutlined />}
                onClick={() => navigate('/suppliers/create')}
                className="w-full md:w-auto"
              >
                Thêm mới
              </Button>
            )}
          </div>
        }
      />

      {error ? (
        <Alert
          type="error"
          showIcon
          message="Không thể tải danh sách nhà cung cấp"
          action={
            <Button size="sm" icon={<ReloadOutlined />} onClick={() => refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <Input
              aria-label="Tìm theo mã hoặc tên nhà cung cấp"
              prefix={<SearchOutlined className="text-text-secondary" />}
              placeholder="Tìm theo mã hoặc tên nhà cung cấp..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              allowClear
            />
          </div>

          <Select
            aria-label="Lọc theo trạng thái hợp tác"
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value as SupplierCooperationStatus | 'ALL');
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang hợp tác' },
              { value: 'SUSPENDED', label: 'Tạm dừng' },
              { value: 'TERMINATED', label: 'Ngừng hợp tác' },
            ]}
          />

          <div className="flex items-center justify-end gap-2">
            <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
              Làm mới
            </Button>
            {hasActiveFilters && (
              <Button icon={<ClearOutlined />} onClick={handleClearFilters} variant="ghost">
                Xóa lọc
              </Button>
            )}
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border-divider pt-3 text-xs">
            <span className="text-text-secondary">Đang lọc:</span>
            {search.trim() && (
              <Tag
                closable
                onClose={() => {
                  setSearch('');
                  setPage(1);
                }}
              >
                Từ khóa: {search.trim()}
              </Tag>
            )}
            {statusFilter !== 'ALL' && (
              <Tag
                closable
                color={SUPPLIER_STATUS_META[statusFilter].tagColor}
                onClose={() => {
                  setStatusFilter('ALL');
                  setPage(1);
                }}
              >
                Trạng thái: {SUPPLIER_STATUS_META[statusFilter].label}
              </Tag>
            )}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <Table
          columns={columns}
          dataSource={suppliers}
          rowKey="id"
          loading={isFetching && suppliers.length > 0}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            onChange: (p, l) => {
              setPage(p);
              setLimit(l);
            },
            showTotal: (tot) => `Tổng cộng ${tot} nhà cung cấp`,
          }}
          locale={{
            emptyText: isLoading ? (
              <TableSkeleton
                rows={5}
                columns={6}
                ariaLabel="Đang tải danh sách nhà cung cấp"
              />
            ) : hasActiveFilters ? (
              <EmptyState
                description="Không có nhà cung cấp nào phù hợp với điều kiện lọc hiện tại."
                action={
                  <Button variant="outline" icon={<ClearOutlined />} onClick={handleClearFilters}>
                    Xóa bộ lọc
                  </Button>
                }
              />
            ) : (
              <EmptyState
                description="Chưa có nhà cung cấp nào trong hệ thống."
                action={
                  canCreate ? (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => navigate('/suppliers/create')}
                    >
                      Thêm nhà cung cấp
                    </Button>
                  ) : undefined
                }
              />
            ),
          }}
        />
      </Card>

      {canUpdate && editingSupplier && (
        <SupplierEditModal
          supplier={editingSupplier}
          onClose={() => setEditingSupplier(null)}
          onUpdated={() => refetch()}
        />
      )}

      {canActivate && statusSupplier && (
        <SupplierStatusModal
          supplier={statusSupplier}
          onClose={() => setStatusSupplier(null)}
          onUpdated={() => refetch()}
        />
      )}
    </PageContainer>
  );
};

export default SuppliersListPage;
