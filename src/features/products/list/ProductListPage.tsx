import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AppstoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  ClearOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  StopOutlined,
  UploadOutlined,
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
import { useCurrentRole, useHasPermission } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import {
  useGetProductOptionsQuery,
  useGetProductsQuery,
  type ProductListItem,
} from '@features/products/api/productsApi';
import { ProductToggleStatusModal } from './components/ProductToggleStatusModal';
import { formatMetreDimensions, formatNominalSize } from '@shared/lib/units';

export const ProductListPage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === 'owner';
  const canCreate = useHasPermission('product:create');
  const canUpdate = useHasPermission('product:update');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [nominalSize, setNominalSize] = useState<string>('all');
  const [selectedProductForStatus, setSelectedProductForStatus] = useState<ProductListItem | null>(null);

  const isActiveParam =
    statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined;

  const { data, isLoading, isFetching, error, refetch } = useGetProductsQuery({
    page,
    limit,
    search: effectiveSearch || undefined,
    nominalSize: nominalSize !== 'all' ? nominalSize : undefined,
    isActive: isActiveParam,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const products = data?.data?.items || [];
  const total = data?.data?.total || 0;
  const needsCategoryLookup = products.some((p) => !p.category && Boolean(p.categoryId));
  const { data: optionsRes } = useGetProductOptionsQuery(undefined, {
    skip: !needsCategoryLookup,
  });
  const categoryNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of optionsRes?.data?.categories ?? []) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [optionsRes]);

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setNominalSize('all');
    setPage(1);
  };

  const columns: ColumnsType<ProductListItem> = [
    {
      title: 'Mã hàng & Tên sản phẩm',
      key: 'product',
      width: 280,
      render: (_, product) => (
        <div className="flex flex-col">
          <button
            onClick={() => navigate(`/products/${product.id}`)}
            className="text-left font-mono font-bold text-brand hover:underline cursor-pointer flex items-center gap-2"
          >
            <span>{product.sku}</span>
          </button>
          <span className="text-xs text-text-main font-medium mt-0.5">
            {product.name || product.sku}
          </span>
          {(product.brand || product.manufacturerCode) && (
            <span className="text-(length:--font-size-sm) text-text-muted">
              Hiệu: {product.brand || product.manufacturerCode}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Phân loại',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (cat?: string | null, product?: ProductListItem) => {
        const label =
          cat ||
          (product?.categoryId ? categoryNameById.get(product.categoryId) : undefined);
        return (
          <span className="text-xs text-text-secondary">{label || '—'}</span>
        );
      },
    },
    {
      title: 'Kích thước (D x R x C)',
      key: 'dimensions',
      width: 160,
      render: (_, p) => {
        if (p.lengthMm && p.widthMm) {
          return (
            <span className="font-mono text-xs">
              {formatMetreDimensions(p.lengthMm, p.widthMm, p.thicknessMm)}
            </span>
          );
        }
        if (p.nominalSize) {
          return <span className="font-mono text-xs">{formatNominalSize(p.nominalSize)}</span>;
        }
        return <span className="text-text-muted text-xs">—</span>;
      },
    },
    {
      title: 'Đơn vị cơ bản',
      key: 'baseUom',
      width: 130,
      render: (_, p) => (
        <div className="text-xs">
          <div className="font-semibold text-text-main">{p.baseUom?.name || p.baseUnit || '—'}</div>
          <div className="text-(length:--font-size-sm) text-text-muted">
            {p.wholeBaseUnits ? 'Tính nguyên viên' : 'Cho phép lẻ'}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 130,
      render: (_, p) => (
        <Tag color={p.isActive ? 'green' : 'default'}>
          {p.isActive ? 'Đang bán' : 'Ngừng bán'}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 160,
      align: 'right',
      render: (_, p) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<EyeOutlined />}
            onClick={() => navigate(`/products/${p.id}`)}
          >
            Xem
          </Button>
          {canUpdate && (
            <Button
              size="sm"
              variant={p.isActive ? 'danger-outline' : 'outline'}
              leftIcon={p.isActive ? <StopOutlined /> : <CheckCircleOutlined />}
              onClick={() => setSelectedProductForStatus(p)}
            >
              {p.isActive ? 'Ngừng bán' : 'Mở bán'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Sản phẩm"
        icon={<AppstoreOutlined />}
        subtitle="Quản lý danh mục gạch, vật liệu, đơn vị tính và định mức tồn kho."
        extra={
          (isOwner || canCreate) && (
            <div className="flex flex-wrap items-center gap-2">
              {canCreate && (
                <Button
                  variant="outline"
                  leftIcon={<UploadOutlined aria-hidden="true" />}
                  onClick={() => navigate('/products/import')}
                >
                  Nhập từ Excel
                </Button>
              )}
              {isOwner && (
                <Button
                  type="primary"
                  leftIcon={<PlusOutlined />}
                  onClick={() => navigate('/products/create')}
                >
                  Thêm mới
                </Button>
              )}
            </div>
          )
        }
      />
      <ExcelExportButton url="/products" title="San pham" params={{ limit, search: effectiveSearch || undefined, isActive: isActiveParam, sortBy: "createdAt", sortOrder: "desc" }} disabled={!!error || isFetching} />

      {error ? (
        <Alert
          type="error"
          message="Không thể tải danh sách sản phẩm"
          action={<Button icon={<ReloadOutlined />} onClick={() => refetch()}>Thử lại</Button>}
        />
      ) : null}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <Input
            placeholder="Tìm theo mã hàng hoặc tên..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            allowClear
          />

          <Select
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Đang bán' },
              { value: 'inactive', label: 'Ngừng bán' },
            ]}
          />

          <Select
            value={nominalSize}
            onChange={(value) => {
              setNominalSize(value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Tất cả kích thước' },
              { value: '600x600', label: 'Kích thước 0,6 × 0,6 m' },
              { value: '800x800', label: 'Kích thước 0,8 × 0,8 m' },
              { value: '300x600', label: 'Kích thước 0,3 × 0,6 m' },
              { value: '300x300', label: 'Kích thước 0,3 × 0,3 m' },
            ]}
          />

          <div className="flex items-center gap-2">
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
          dataSource={products}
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
            showTotal: (tot) => `Tổng cộng ${tot} sản phẩm`,
          }}
          locale={{ emptyText: <EmptyState description="Không có sản phẩm nào phù hợp" /> }}
        />
      </Card>

      {/* Toggle Status Modal */}
      {canUpdate && selectedProductForStatus && (
        <ProductToggleStatusModal
          product={selectedProductForStatus}
          onClose={() => setSelectedProductForStatus(null)}
        />
      )}
    </div>
  );
};

export default ProductListPage;
