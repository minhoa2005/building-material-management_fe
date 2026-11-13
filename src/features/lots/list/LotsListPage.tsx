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
      title: 'Số lô NSX',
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
            <Tag color="blue" className="text-[10px] leading-tight px-1 py-0 m-0">
              v{lot.version}
            </Tag>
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
      title: 'Tone màu',
      dataIndex: 'tone',
      key: 'tone',
      width: 110,
      render: (t: string) => (
        <span className="font-mono text-xs font-semibold text-text-main">{t || '—'}</span>
      ),
    },
    {
      title: 'Cỡ (Calibre)',
      dataIndex: 'calibre',
      key: 'calibre',
      width: 120,
      render: (c: string) => (
        <span className="font-mono text-xs font-semibold text-text-main">{c || '—'}</span>
      ),
    },
    {
      title: 'Trạng thái xác minh',
      dataIndex: 'identificationStatus',
      key: 'identificationStatus',
      width: 160,
      render: (st: string) => (
        <Tag color={st === 'VERIFIED' ? 'green' : 'orange'}>
          {st === 'VERIFIED' ? 'Đã xác minh (VERIFIED)' : 'Chưa rõ (UNKNOWN)'}
        </Tag>
      ),
    },
    {
      title: 'Tồn trong kho phân công',
      key: 'stock',
      width: 170,
      render: (_, lot) => (
        <Tag color={lot.hasScopedStock ? 'blue' : 'default'}>
          {lot.hasScopedStock ? 'Có tồn kho' : 'Không có tồn'}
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
          Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Danh mục định danh lô hàng"
        icon={<BarcodeOutlined />}
        subtitle="Quản lý định danh lô gạch theo Lô NSX, Tone màu, Cỡ kích thước và tham chiếu xác minh."
        extra={
          canCreate && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined />}
              onClick={() => navigate('/lots/create')}
            >
              + Tạo lô
            </Button>
          )
        }
      />

      {error ? (
        <Alert
          type="error"
          message="Không thể tải danh sách lô hàng"
          action={<Button onClick={() => refetch()}>Thử lại</Button>}
        />
      ) : null}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          <Select
            allowClear
            placeholder="Lọc theo sản phẩm..."
            value={productId}
            onChange={(value) => {
              setProductId(value);
              setPage(1);
            }}
            options={products.map((p) => ({ value: p.id, label: `${p.sku} - ${p.name}` }))}
          />

          <Input
            allowClear
            placeholder="Số lô NSX..."
            value={manufacturerLot}
            onChange={(e) => {
              setManufacturerLot(e.target.value);
              setPage(1);
            }}
          />

          <Input
            allowClear
            placeholder="Tone màu..."
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              setPage(1);
            }}
          />

          <Input
            allowClear
            placeholder="Cỡ (Calibre)..."
            value={calibre}
            onChange={(e) => {
              setCalibre(e.target.value);
              setPage(1);
            }}
          />

          <Select
            allowClear
            placeholder="Trạng thái xác minh"
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { value: 'VERIFIED', label: 'VERIFIED (Đã xác minh)' },
              { value: 'UNKNOWN', label: 'UNKNOWN (Chưa rõ)' },
            ]}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isFetching}>
            Làm mới
          </Button>
          <Button icon={<ClearOutlined />} onClick={handleClearFilters} variant="ghost">
            Xóa bộ lọc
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
