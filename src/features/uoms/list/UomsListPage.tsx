import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import {
  Button,
  Card,
  Input,
  Select,
  Table,
  Tag,
  Alert,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import { formatAreaMm2 } from '@shared/lib/format';
import { PlusOutlined, ReloadOutlined, EditOutlined, StopOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useGetUomsQuery } from '../api/uomsApi';
import { UomFormModal } from '../components/UomFormModal';
import { UomStatusToggleModal } from '../components/UomStatusToggleModal';
import type { Uom } from '../types';
import { formatDateTimeVi } from '@shared/lib/format';

export const UomsListPage: React.FC = () => {
  const {name: packagingName} = usePackagingUnit();

  const canRead = useHasPermission('uom:read');
  const canCreate = useHasPermission('uom:create');
  const canUpdate = useHasPermission('uom:update');
  const canActivate = useHasPermission('uom:activate');

  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [statusFilter, setStatusFilter] = useState<'all' | 'true' | 'false'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm.trim(), 300);
  const effectiveSearchTerm = searchTerm.trim() ? debouncedSearchTerm : '';

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingUom, setEditingUom] = useState<Uom | null>(null);
  const [toggleModalOpen, setToggleModalOpen] = useState(false);
  const [togglingUom, setTogglingUom] = useState<Uom | null>(null);

  const { data, isLoading, error, refetch, isFetching } = useGetUomsQuery({
    page,
    limit,
    isActive: statusFilter === 'all' ? undefined : statusFilter,
  }, { skip: !canRead });

  const uoms = data?.data?.items ?? [];
  const total = data?.data?.total ?? 0;

  // Client search by code or name
  const filteredUoms = uoms.filter((u) => {
    if (!effectiveSearchTerm) return true;
    const term = effectiveSearchTerm.toLowerCase();
    return u.code.toLowerCase().includes(term) || u.name.toLowerCase().includes(term);
  });

  const columns: ColumnsType<Uom> = [
    {
      title: 'Mã đơn vị',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (code: string) => (
        <span className="font-mono font-bold text-text-main">
          {code}
        </span>
      ),
    },
    {
      title: 'Tên đơn vị tính',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => (
        <span className="font-medium text-text-main">{name}</span>
      ),
    },
    {
      title: 'Diện tích',
      dataIndex: 'areaMm2',
      key: 'areaMm2',
      width: 160,
      render: (areaMm2?: string | null) =>
        areaMm2 ? (
          <span className="text-xs text-text-secondary tabular-nums">{formatAreaMm2(areaMm2)}</span>
        ) : (
          '—'
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 160,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? 'Đang sử dụng' : 'Ngừng dùng'}
        </Tag>
      ),
    },
    {
      title: 'Ngày cập nhật',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (dateStr: string) => (
        <span className="text-xs text-text-secondary tabular-nums">
          {dateStr ? formatDateTimeVi(dateStr) : '—'}
        </span>
      ),
    },
    ...(canUpdate || canActivate
      ? [
          {
            title: 'Thao tác',
            key: 'actions',
            width: 160,
            align: 'right' as const,
            render: (_: unknown, record: Uom) => (
              <div className="flex items-center justify-end gap-2">
                {canUpdate && <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditingUom(record);
                    setFormModalOpen(true);
                  }}
                >
                  Sửa
                </Button>}
                {canActivate && <Button
                  size="small"
                  danger={record.isActive}
                  icon={record.isActive ? <StopOutlined /> : <CheckCircleOutlined />}
                  onClick={() => {
                    setTogglingUom(record);
                    setToggleModalOpen(true);
                  }}
                >
                  {record.isActive ? 'Khóa' : 'Bật'}
                </Button>}
              </div>
            ),
          },
        ]
      : []),
  ];

  if (!canRead) return <Alert type="warning" showIcon message="Bạn không có quyền xem danh mục đơn vị tính." />;

  return (
    <div className="space-y-4 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-main">Đơn vị tính</h1>
      <ExcelExportButton url="/uoms" title="Đơn vị tính" params={{ limit, isActive: statusFilter === "all" ? undefined : statusFilter }} filterRows={rows => rows.filter(r => !effectiveSearchTerm || [r.code, r.name].some(v => String(v || "").toLowerCase().includes(effectiveSearchTerm.toLowerCase())))} disabled={isFetching || !!error} />
          <p className="text-sm text-text-secondary">
            Quản lý các đơn vị dùng khi nhập, xuất và kiểm hàng (Viên, {packagingName}, m²...).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void refetch()}
            loading={isFetching}
          >
            Làm mới
          </Button>
          {canCreate && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingUom(null);
                setFormModalOpen(true);
              }}
            >
              Thêm mới
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          message="Không thể tải danh sách đơn vị tính. Vui lòng thử lại."
          action={<Button size="small" onClick={() => void refetch()}>Thử lại</Button>}
        />
      )}

      {/* Filter bar */}
      <Card className="rounded-md border border-border-divider bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72">
            <Input
              placeholder="Tìm theo mã hoặc tên đơn vị..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              allowClear
            />
          </div>
          <div className="w-48">
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as 'all' | 'true' | 'false');
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'true', label: 'Đang sử dụng' },
                { value: 'false', label: 'Ngừng sử dụng' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Data Table */}
      <Card className="rounded-md border border-border-divider bg-white p-0 shadow-2xs overflow-hidden">
        <Table
          columns={columns}
          dataSource={filteredUoms}
          rowKey="_id"
          loading={isLoading}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            onChange: (p) => setPage(p),
            showTotal: (t) => `Tổng cộng ${t} đơn vị`,
          }}
        />
      </Card>

      {/* Modals */}
      <UomFormModal
        open={formModalOpen && (editingUom ? canUpdate : canCreate)}
        onClose={() => {
          setFormModalOpen(false);
          setEditingUom(null);
        }}
        editingUom={editingUom}
      />

      <UomStatusToggleModal
        open={toggleModalOpen && canActivate}
        onClose={() => {
          setToggleModalOpen(false);
          setTogglingUom(null);
        }}
        uom={togglingUom}
      />
    </div>
  );
};
