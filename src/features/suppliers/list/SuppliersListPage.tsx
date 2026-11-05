import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShopOutlined,
  PlusOutlined,
  ReloadOutlined,
  ClearOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Result,
  Select,
  Table,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import {
  useGetSuppliersQuery,
  type SupplierListItem,
  type SupplierCooperationStatus,
} from '@features/suppliers/api/suppliersApi';

export const SuppliersListPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isAuthorized = role === 'owner' || role === 'accountant';
  const isAccountant = role === 'accountant';

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SupplierCooperationStatus | 'ALL'>('ALL');

  const { data, isLoading, isFetching, error, refetch } = useGetSuppliersQuery(
    {
      page,
      limit,
      search: appliedSearch || undefined,
      cooperationStatus: statusFilter !== 'ALL' ? statusFilter : undefined,
    },
    { skip: !isAuthorized }
  );

  const suppliers = data?.data?.items || [];
  const total = data?.data?.total || 0;

  if (!isAuthorized) {
    return (
      <div className="p-6">
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Chủ cửa hàng (Owner) hoặc Kế toán (Accountant) mới có quyền truy cập phân hệ Nhà cung cấp."
        />
      </div>
    );
  }

  const handleSearch = () => {
    setPage(1);
    setAppliedSearch(search.trim());
  };

  const handleClearFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setStatusFilter('ALL');
    setPage(1);
  };

  const columns: ColumnsType<SupplierListItem> = [
    {
      title: 'Mã & Tên nhà cung cấp',
      key: 'name',
      width: 280,
      render: (_, s) => (
        <div className="flex flex-col">
          <button
            onClick={() => navigate(`/suppliers/${s.id}`)}
            className="text-left font-mono font-bold text-brand hover:underline cursor-pointer flex items-center gap-1.5"
          >
            <span>{s.code}</span>
            <Tag color="blue" className="text-[10px] leading-tight px-1 py-0 m-0">
              v{s.version}
            </Tag>
          </button>
          <span className="text-xs text-text-main font-semibold mt-0.5">
            {s.name}
          </span>
          {s.taxCode && (
            <span className="text-[11px] text-text-muted font-mono">
              MST: {s.taxCode}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Người liên hệ',
      dataIndex: 'contactPerson',
      key: 'contactPerson',
      width: 170,
      render: (cp?: string) => (
        <span className="text-xs text-text-main">{cp || '—'}</span>
      ),
    },
    {
      title: 'Điện thoại & Email',
      key: 'contact',
      width: 220,
      render: (_, s) => (
        <div className="text-xs space-y-0.5">
          {s.phone && <div className="font-mono text-text-main">{s.phone}</div>}
          {s.email && <div className="text-text-muted">{s.email}</div>}
          {!s.phone && !s.email && <span className="text-text-muted">—</span>}
        </div>
      ),
    },
    {
      title: 'Trạng thái hợp tác',
      dataIndex: 'cooperationStatus',
      key: 'cooperationStatus',
      width: 170,
      render: (st: SupplierCooperationStatus) => {
        const color =
          st === 'ACTIVE' ? 'green' : st === 'SUSPENDED' ? 'orange' : 'red';
        const label =
          st === 'ACTIVE'
            ? 'Đang hợp tác (ACTIVE)'
            : st === 'SUSPENDED'
            ? 'Tạm dừng (SUSPENDED)'
            : 'Chấm dứt (TERMINATED)';
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 120,
      align: 'right',
      render: (_, s) => (
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<EyeOutlined />}
          onClick={() => navigate(`/suppliers/${s.id}`)}
        >
          Hồ sơ
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Danh sách nhà cung cấp (Suppliers)"
        icon={<ShopOutlined />}
        subtitle="Quản lý hồ sơ pháp lý, thông tin liên hệ và trạng thái quan hệ hợp tác cung ứng."
        extra={
          isAccountant && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              onClick={() => navigate('/suppliers/create')}
            >
              Thêm nhà cung cấp
            </Button>
          )
        }
      />

      {error ? (
        <Alert
          type="error"
          message="Không thể tải danh sách nhà cung cấp"
          action={<Button onClick={() => refetch()}>Thử lại</Button>}
        />
      ) : null}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <Input
            placeholder="Tìm theo mã hoặc tên NCC..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onPressEnter={handleSearch}
          />

          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'ACTIVE - Đang hợp tác' },
              { value: 'SUSPENDED', label: 'SUSPENDED - Tạm dừng' },
              { value: 'TERMINATED', label: 'TERMINATED - Chấm dứt' },
            ]}
          />

          <div className="flex items-center gap-2">
            <Button type="primary" onClick={handleSearch}>
              Tìm kiếm
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
              Làm mới
            </Button>
            <Button icon={<ClearOutlined />} onClick={handleClearFilters} variant="ghost">
              Xóa lọc
            </Button>
          </div>
        </div>
      </Card>

      {/* Table Card */}
      <Card className="p-4">
        <Table
          columns={columns}
          dataSource={suppliers}
          rowKey="id"
          loading={isLoading || isFetching}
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
          locale={{ emptyText: <EmptyState description="Không có nhà cung cấp nào phù hợp" /> }}
        />
      </Card>
    </div>
  );
};

export default SuppliersListPage;
