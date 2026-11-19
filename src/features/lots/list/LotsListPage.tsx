import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarcodeOutlined,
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
  Select,
  Table,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useHasPermission } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  useGetLotsQuery,
  type LotListItem,
} from '@features/lots/api/lotsApi';
import { useGetProductsQuery } from '@features/products/api/productsApi';

export const LotsListPage: React.FC = () => {
  const navigate = useNavigate();
  const canCreate = useHasPermission('product_lot:create');
  const canReadProducts = useHasPermission('product:read');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [productId, setProductId] = useState<string | undefined>(undefined);
  const [manufacturerLot, setManufacturerLot] = useState('');
  const [tone, setTone] = useState('');
  const [calibre, setCalibre] = useState('');
  const debouncedManufacturerLot = useDebounce(manufacturerLot.trim(), 300);
  const debouncedTone = useDebounce(tone.trim(), 300);
  const debouncedCalibre = useDebounce(calibre.trim(), 300);
  const effectiveManufacturerLot = manufacturerLot.trim() ? debouncedManufacturerLot : '';
  const effectiveTone = tone.trim() ? debouncedTone : '';
  const effectiveCalibre = calibre.trim() ? debouncedCalibre : '';
  const [statusFilter, setStatusFilter] = useState<'VERIFIED' | 'UNKNOWN' | undefined>(undefined);

  // Products for filter
  const { data: productsRes } = useGetProductsQuery({ limit: 100 }, { skip: !canReadProducts });
  const products = productsRes?.data?.items || [];

  const { data, isLoading, isFetching, error, refetch } = useGetLotsQuery({
    page,
    limit,
    productId,
    manufacturerLot: effectiveManufacturerLot || undefined,
    tone: effectiveTone || undefined,
    calibre: effectiveCalibre || undefined,
    identificationStatus: statusFilter,
  });

  const lots = data?.data?.items || [];
  const total = data?.data?.total || 0;

  const handleClearFilters = () => {
    setProductId(undefined);
    setManufacturerLot('');
    setTone('');
    setCalibre('');
    setStatusFilter(undefined);
    setPage(1);
  };

  const columns: ColumnsType<LotListItem> = [
    {
      title: 'Số lô nhà máy',
      dataIndex: 'manufacturerLot',
      key: 'manufacturerLot',
      width: 170,
      render: (mfg: string, lot) => (
        <div className="flex flex-col">
          <button
            onClick={() => navigate(`/lots/${lot.id}`)}
            className="text-left font-mono font-bold text-brand hover:underline cursor-pointer flex items-center gap-1.5"
          >
            <span>{mfg}</span>
          </button>
          <span className="text-[11px] text-text-muted mt-0.5">
            Tạo: {lot.createdAt ? new Date(lot.createdAt).toLocaleDateString('vi-VN') : '—'}
          </span>
        </div>
      ),
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      render: (_, lot) => (
        <div>
          <div className="font-semibold text-text-main text-xs">{lot.product?.name || '—'}</div>
          <div className="text-[11px] text-text-muted font-mono">{lot.product?.sku || '—'}</div>
        </div>
      ),
    },
    {
      title: 'Tông màu',
      dataIndex: 'tone',
      key: 'tone',
      width: 110,
      render: (t: string) => (
        <span className="font-mono text-xs font-semibold text-text-main">{t || '—'}</span>
      ),
    },
    {
      title: 'Cỡ gạch',
      dataIndex: 'calibre',
      key: 'calibre',
      width: 120,
      render: (c: string) => (
        <span className="font-mono text-xs font-semibold text-text-main">{c || '—'}</span>
      ),
    },
    {
      title: 'Xác minh',
      dataIndex: 'identificationStatus',
      key: 'identificationStatus',
      width: 140,
      render: (st: string) => (
        <Tag color={st === 'VERIFIED' ? 'green' : 'orange'}>
          {st === 'VERIFIED' ? 'Đã kiểm tra' : 'Chưa rõ'}
        </Tag>
      ),
    },
    {
      title: 'Tồn kho',
      key: 'stock',
      width: 140,
      render: (_, lot) => (
        <Tag color={lot.blindCount ? 'warning' : lot.hasScopedStock ? 'blue' : 'default'}>
          {lot.blindCount ? 'Đang kiểm kê' : lot.hasScopedStock ? 'Còn hàng' : 'Hết hàng'}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_, lot) => (
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<EyeOutlined />}
          onClick={() => navigate(`/lots/${lot.id}`)}
        >
          Xem
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Lô hàng"
        icon={<BarcodeOutlined />}
        subtitle="Quản lý lô sản xuất theo số lô nhà máy, tông màu và cỡ gạch."
        extra={
          canCreate && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              onClick={() => navigate('/lots/create')}
            >
              Thêm mới
            </Button>
          )
        }
      />
      <ExcelExportButton url="/lots" title="Lo hang" params={{ limit, productId, manufacturerLot: effectiveManufacturerLot || undefined, tone: effectiveTone || undefined, calibre: effectiveCalibre || undefined, identificationStatus: statusFilter }} disabled={!!error || isFetching} />

      {error ? (
        <Alert
          type="error"
          message="Không thể tải danh sách lô hàng"
          action={<Button icon={<ReloadOutlined />} onClick={() => refetch()}>Thử lại</Button>}
        />
      ) : null}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          <Select
            allowClear
            placeholder="Chọn sản phẩm..."
            value={productId}
            onChange={(value) => {
              setProductId(value);
              setPage(1);
            }}
            options={products.map((p) => ({ value: p.id, label: `${p.sku} - ${p.name}` }))}
          />

          <Input
            allowClear
            placeholder="Số lô nhà máy..."
            value={manufacturerLot}
            onChange={(e) => {
              setManufacturerLot(e.target.value);
              setPage(1);
            }}
          />

          <Input
            allowClear
            placeholder="Tông màu..."
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              setPage(1);
            }}
          />

          <Input
            allowClear
            placeholder="Cỡ gạch..."
            value={calibre}
            onChange={(e) => {
              setCalibre(e.target.value);
              setPage(1);
            }}
          />

          <Select
            allowClear
            placeholder="Trạng thái"
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { value: 'VERIFIED', label: 'Đã kiểm tra' },
              { value: 'UNKNOWN', label: 'Chưa rõ' },
            ]}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
            Làm mới
          </Button>
          <Button icon={<ClearOutlined />} onClick={handleClearFilters} variant="ghost">
            Xóa lọc
          </Button>
        </div>
      </Card>

      {/* Table Card */}
      <Card className="p-4">
        <Table
          columns={columns}
          dataSource={lots}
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
            showTotal: (tot) => `Tổng cộng ${tot} lô hàng`,
          }}
          locale={{ emptyText: <EmptyState description="Không tìm thấy lô hàng nào phù hợp" /> }}
        />
      </Card>
    </div>
  );
};

export default LotsListPage;
