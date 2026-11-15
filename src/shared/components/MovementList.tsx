import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClearOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  InboxOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, Input, Select, Table, Tag, type ColumnsType } from '@shared/ui';
import type { MovementListData, useMovementFilters } from '@shared/hooks/useMovementFilters';
import { EmptyState } from './EmptyState';
import { MovementStatus } from './MovementDocumentHeader';
import { SectionCard } from './SectionCard';

export type MovementRow = {
  id: string;
  documentNo: string;
  status: string;
  warehouse: string | null;
  destination?: string;
  createdAt?: string;
  lineCount?: number;
};

export const movementStatuses: Record<string, string> = {
  POSTED: 'Đã ghi sổ',
  DRAFT: 'Bản nháp',
  PARTIAL: 'Đang thực hiện',
  REVISION_REQUIRED: 'Cần chỉnh sửa',
  OPEN: 'Chờ xác nhận',
  CONFIRMED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy',
  PENDING_APPROVAL: 'Chờ duyệt',
  APPROVED: 'Đã duyệt · Chờ thực hiện',
  REJECTED: 'Đã từ chối',
  COMPLETED: 'Đã hoàn thành',
};

const formatDateTime = (value?: string) =>
  value
    ? new Date(value).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export function MovementList({
  mode,
  rows,
  data,
  loading,
  refreshing,
  error,
  controls,
  onRefresh,
  extra,
}: {
  mode: 'move' | 'transfer';
  rows: MovementRow[];
  data?: Omit<MovementListData<unknown>, 'items'>;
  loading: boolean;
  refreshing?: boolean;
  error?: string;
  controls: ReturnType<typeof useMovementFilters>;
  onRefresh: () => void;
  extra?: ReactNode;
}) {
  const { filters, update, reset, invalidDates } = controls;
  const statuses =
    mode === 'move'
      ? ['OPEN', 'CONFIRMED', 'CANCELLED']
      : ['PENDING_APPROVAL', 'APPROVED', 'REVISION_REQUIRED', 'COMPLETED', 'REJECTED', 'CANCELLED'];
  const summary = error ? undefined : data?.summary;
  const options = data?.warehouses ?? [];
  const navigate = useNavigate();

  const warehouseFilterKeys =
    mode === 'move'
      ? (['warehouseId'] as const)
      : (['sourceWarehouseId', 'destinationWarehouseId'] as const);

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.status ||
      filters.warehouseId ||
      filters.sourceWarehouseId ||
      filters.destinationWarehouseId ||
      filters.from ||
      filters.to,
  );

  const statItems = [
    { label: 'Tổng số đơn', value: summary?.total, icon: <InboxOutlined />, toneClass: 'text-text-main bg-bg-surface' },
    { label: 'Chưa hoàn thành', value: summary?.incomplete, icon: <ClockCircleOutlined />, toneClass: 'text-status-warning bg-status-warning-light' },
    { label: 'Đã hoàn thành', value: summary?.completed, icon: <CheckCircleOutlined />, toneClass: 'text-status-success bg-status-success-light' },
    {
      label: mode === 'move' ? 'Đã hủy' : 'Đã hủy / từ chối',
      value: summary?.cancelled,
      icon: <CloseCircleOutlined />,
      toneClass: 'text-text-secondary bg-bg-surface',
    },
  ];

  const sortOptions = [
    { value: 'createdAt:desc', label: 'Ngày tạo: mới nhất' },
    { value: 'createdAt:asc', label: 'Ngày tạo: cũ nhất' },
    { value: 'warehouse:asc', label: mode === 'move' ? 'Kho: A → Z' : 'Kho nguồn: A → Z' },
    ...(mode === 'transfer' ? [{ value: 'destinationWarehouse:asc', label: 'Kho đích: A → Z' }] : []),
    { value: 'workflowStatus:asc', label: 'Trạng thái: theo nhóm' },
    { value: 'documentNo:asc', label: 'Mã đơn: A → Z' },
  ];

  const columns: ColumnsType<MovementRow> = [
    {
      title: 'STT',
      key: 'index',
      width: 64,
      align: 'right',
      render: (_value, _record, index) => (
        <span className="tabular-nums text-text-secondary">{(filters.page - 1) * 20 + index + 1}</span>
      ),
    },
    {
      title: 'Mã đơn',
      dataIndex: 'documentNo',
      key: 'documentNo',
      render: (documentNo: string, record) => (
        <Button
          variant="link"
          size="sm"
          className="h-auto! p-0! font-semibold"
          onClick={() => navigate((mode === 'move' ? '/location-moves/' : '/transfers/') + record.id)}
        >
          {documentNo}
        </Button>
      ),
    },
    {
      title: mode === 'move' ? 'Kho' : 'Kho nguồn',
      dataIndex: 'warehouse',
      key: 'warehouse',
      render: (value: string | null) => value || '—',
    },
    ...(mode === 'transfer'
      ? [
          {
            title: 'Kho đích',
            dataIndex: 'destination',
            key: 'destination',
            render: (value?: string) => value || '—',
          },
        ]
      : []),
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <MovementStatus status={status} />,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value?: string) => <span className="tabular-nums text-text-secondary">{formatDateTime(value)}</span>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right',
      render: (_value, record) => (
        <Button
          variant="outline"
          size="sm"
          aria-label={'Xem đơn ' + record.documentNo}
          leftIcon={<EyeOutlined aria-hidden="true" />}
          rightIcon={<ArrowRightOutlined aria-hidden="true" />}
          onClick={() => navigate((mode === 'move' ? '/location-moves/' : '/transfers/') + record.id)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;

  return (
    <div className="space-y-6">
      <section aria-label="Tổng quan đơn trong phạm vi được xem" className="space-y-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statItems.map((stat) => (
            <Card key={stat.label} size="small" className="h-full">
              <div className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg ${stat.toneClass}`} aria-hidden="true">
                  {stat.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-text-secondary">{stat.label}</div>
                  <div className="text-2xl font-bold tabular-nums text-text-main">{stat.value ?? '—'}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
        <p className="m-0 text-xs text-text-secondary">
          Tổng quan toàn bộ đơn được phép xem, không thay đổi theo bộ lọc bên dưới. Ưu tiên theo dõi đơn chưa hoàn thành.
        </p>
      </section>

      {extra}

      <SectionCard
        aria-label="Danh sách đơn"
        className="mb-0!"
        title={
          <div>
            <h2 className="m-0 text-base font-semibold text-text-main">
              Danh sách đơn {mode === 'move' ? 'chuyển vị trí' : 'chuyển kho'}
            </h2>
            <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
              Tra cứu, lọc và theo dõi tiến độ xử lý.
            </p>
          </div>
        }
        extra={
          <Button
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing || invalidDates}
            loading={refreshing}
            leftIcon={<ReloadOutlined aria-hidden="true" />}
          >
            {refreshing ? 'Đang tải…' : 'Làm mới'}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="w-full lg:max-w-sm">
              <label htmlFor="movement-search-input" className="mb-1 block text-xs font-medium text-text-secondary">
                Tìm mã đơn
              </label>
              <Input
                id="movement-search-input"
                aria-label="Tìm mã đơn"
                placeholder="Nhập mã đơn cần tìm…"
                prefix={<SearchOutlined className="text-text-muted" />}
                value={filters.q}
                maxLength={80}
                allowClear
                onChange={(event) => update({ q: event.target.value })}
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm font-medium text-text-secondary" aria-live="polite">
                {invalidDates
                  ? 'Khoảng ngày không hợp lệ'
                  : error
                    ? 'Không tải được danh sách'
                    : loading
                      ? 'Đang tải danh sách…'
                      : `${data?.total ?? 0} đơn phù hợp`}
              </span>
              <Button variant="outline" size="sm" leftIcon={<ClearOutlined aria-hidden="true" />} onClick={reset} className="w-full sm:w-auto">
                Xóa bộ lọc
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {warehouseFilterKeys.map((key) => {
              const labelText = key === 'warehouseId' ? 'Kho' : key === 'sourceWarehouseId' ? 'Kho nguồn' : 'Kho đích';
              const selectId = `movement-filter-${key}`;
              return (
                <div key={key} className="min-w-0">
                  <label htmlFor={selectId} className="mb-1 block text-xs font-medium text-text-secondary">
                    {labelText}
                  </label>
                  <Select
                    id={selectId}
                    aria-label={labelText}
                    className="w-full"
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder="Tất cả kho"
                    value={filters[key] || undefined}
                    onChange={(value) => update({ [key]: (value as string | undefined) ?? '' })}
                    options={options.map((warehouse) => ({
                      value: warehouse.id,
                      label: `${warehouse.code} · ${warehouse.name}`,
                    }))}
                  />
                </div>
              );
            })}

            <div className="min-w-0">
              <label htmlFor="movement-filter-status" className="mb-1 block text-xs font-medium text-text-secondary">
                Trạng thái
              </label>
              <Select
                id="movement-filter-status"
                aria-label="Trạng thái"
                className="w-full"
                allowClear
                placeholder="Tất cả trạng thái"
                value={filters.status || undefined}
                onChange={(value) => update({ status: (value as string | undefined) ?? '' })}
                options={statuses.map((status) => ({
                  value: status,
                  label: movementStatuses[status],
                }))}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="movement-filter-from" className="mb-1 block text-xs font-medium text-text-secondary">
                Từ ngày
              </label>
              <Input
                id="movement-filter-from"
                type="date"
                aria-label="Từ ngày tạo"
                max={filters.to || undefined}
                value={filters.from}
                onChange={(event) => update({ from: event.target.value })}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="movement-filter-to" className="mb-1 block text-xs font-medium text-text-secondary">
                Đến ngày
              </label>
              <Input
                id="movement-filter-to"
                type="date"
                aria-label="Đến ngày tạo"
                min={filters.from || undefined}
                value={filters.to}
                onChange={(event) => update({ to: event.target.value })}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="movement-filter-sort" className="mb-1 block text-xs font-medium text-text-secondary">
                Sắp xếp
              </label>
              <Select
                id="movement-filter-sort"
                aria-label="Sắp xếp"
                className="w-full"
                value={filters.sort}
                onChange={(value) => update({ sort: value as string })}
                options={sortOptions}
              />
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              {filters.q && (
                <Tag closable onClose={() => update({ q: '' })}>
                  Từ khóa: {filters.q}
                </Tag>
              )}
              {filters.warehouseId && (
                <Tag closable onClose={() => update({ warehouseId: '' })}>
                  Kho: {options.find((w) => w.id === filters.warehouseId)?.name ?? filters.warehouseId}
                </Tag>
              )}
              {filters.sourceWarehouseId && (
                <Tag closable onClose={() => update({ sourceWarehouseId: '' })}>
                  Kho nguồn: {options.find((w) => w.id === filters.sourceWarehouseId)?.name ?? filters.sourceWarehouseId}
                </Tag>
              )}
              {filters.destinationWarehouseId && (
                <Tag closable onClose={() => update({ destinationWarehouseId: '' })}>
                  Kho đích: {options.find((w) => w.id === filters.destinationWarehouseId)?.name ?? filters.destinationWarehouseId}
                </Tag>
              )}
              {filters.status && (
                <Tag closable onClose={() => update({ status: '' })}>
                  Trạng thái: {movementStatuses[filters.status] ?? filters.status}
                </Tag>
              )}
              {(filters.from || filters.to) && (
                <Tag closable onClose={() => update({ from: '', to: '' })}>
                  Ngày: {filters.from || '…'} → {filters.to || '…'}
                </Tag>
              )}
            </div>
          )}

          {error && <Alert type="error" showIcon title={error} />}

          {invalidDates && !error && (
            <Alert type="warning" showIcon title="Khoảng ngày không hợp lệ. Ngày bắt đầu không được lớn hơn ngày kết thúc." />
          )}

          {!error && !invalidDates && (
            <div aria-busy={refreshing}>
              <Table<MovementRow>
                rowKey="id"
                columns={columns}
                dataSource={rows}
                loading={loading}
                pagination={false}
                scroll={{ x: 'max-content' }}
                locale={{
                  emptyText: (
                    <EmptyState
                      variant="simple"
                      description={
                        <div className="space-y-1">
                          <div className="font-semibold text-text-main">
                            {loading ? 'Đang tải dữ liệu' : 'Chưa có đơn phù hợp'}
                          </div>
                          <div className="text-xs text-text-secondary">
                            {loading
                              ? 'Vui lòng chờ trong giây lát.'
                              : 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem thêm đơn.'}
                          </div>
                        </div>
                      }
                      action={
                        hasActiveFilters ? (
                          <Button variant="outline" size="sm" onClick={reset}>
                            Xóa bộ lọc
                          </Button>
                        ) : undefined
                      }
                    />
                  ),
                }}
              />
            </div>
          )}

          <div className="flex flex-col items-center justify-between gap-3 border-t border-border-divider pt-3 sm:flex-row">
            <span className="text-sm tabular-nums text-text-secondary">
              Trang {filters.page} / {totalPages}
            </span>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 sm:flex-initial"
                disabled={filters.page <= 1 || refreshing}
                onClick={() => update({ page: filters.page - 1 })}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 sm:flex-initial"
                disabled={!data || filters.page * 20 >= data.total || refreshing}
                onClick={() => update({ page: filters.page + 1 })}
              >
                Sau
              </Button>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
