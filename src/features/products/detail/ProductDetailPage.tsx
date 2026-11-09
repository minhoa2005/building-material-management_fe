import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  SettingOutlined,
  SwapOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  EmptyState,
  Result,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import {
  useGetProductByIdQuery,
  useGetProductOptionsQuery,
  useGetProductConversionsQuery,
  useGetWarehousePoliciesQuery,
  type ProductConversionItem,
  type WarehousePolicyItem,
} from '@features/products/api/productsApi';
import { ProductConversionModal } from './components/ProductConversionModal';
import { WarehousePolicyModal } from './components/WarehousePolicyModal';
import { ProductToggleStatusModal } from '../list/components/ProductToggleStatusModal';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === 'owner';

  const [activeTab, setActiveTab] = useState<'conversions' | 'conversionHistory' | 'policies'>('conversions');
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<WarehousePolicyItem | null>(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const {
    data: productRes,
    isLoading: isLoadingProduct,
    error: productError,
    refetch: refetchProduct,
  } = useGetProductByIdQuery(id || '', { skip: !id, refetchOnMountOrArgChange: true });

  const product = productRes?.data;

  // Conversions history query
  const {
    data: conversionsRes,
    isLoading: isLoadingConversions,
    refetch: refetchConversions,
  } = useGetProductConversionsQuery(
    { productId: id || '', limit: 50 },
    { skip: !id }
  );

  // Warehouse policies query (Owner only)
  const {
    data: policiesRes,
    isLoading: isLoadingPolicies,
    refetch: refetchPolicies,
  } = useGetWarehousePoliciesQuery(id || '', {
    skip: !id || !isOwner,
  });

  const { data: optionsRes } = useGetProductOptionsQuery();

  const rawConversions = conversionsRes?.data;
  const conversionHistory = (Array.isArray(rawConversions) ? rawConversions : rawConversions?.items) || [];
  const currentConversions = product?.currentConversions ?? [];
  const rawPolicies = policiesRes?.data;
  const policies =
    (Array.isArray(rawPolicies) ? rawPolicies : (rawPolicies as any)?.items) || [];

  if (isLoadingProduct) {
    return <div className="p-6 text-text-muted">Đang tải thông tin sản phẩm...</div>;
  }

  if (productError || !product) {
    return (
      <div className="p-6">
        <Result
          status="404"
          title="Không tìm thấy sản phẩm"
          subTitle="Sản phẩm này không tồn tại hoặc đã bị xóa khỏi hệ thống."
          extra={<Button onClick={() => navigate('/products')}>Về danh sách</Button>}
        />
      </div>
    );
  }

  const baseUomName = product.baseUom?.name || (product as any).baseUnit || 'Viên';
  const categoryName =
    optionsRes?.data?.categories?.find(
      (c) => c.id === product.categoryId || c.code === product.category
    )?.name ||
    product.category ||
    '—';
  const brandName = product.brand || (product as any).manufacturerCode || '—';
  const thicknessValue = product.thicknessMm ?? (product as any).heightMm;

  const conversionColumns: ColumnsType<ProductConversionItem> = [
    {
      title: 'Đơn vị quy đổi',
      key: 'uom',
      width: 180,
      render: (_, item) => (
        <div className="font-semibold text-text-main text-xs">
          {item.uom?.name || item.uom?.code || '—'}
        </div>
      ),
    },
    {
      title: `Hệ số quy đổi (${baseUomName})`,
      dataIndex: 'basePerUnit',
      key: 'basePerUnit',
      width: 200,
      align: 'right',
      render: (factor: string) => (
        <span className="font-mono text-xs font-bold text-brand">
          {factor} {baseUomName}
        </span>
      ),
    },
    {
      title: 'Có hiệu lực từ',
      dataIndex: 'validFrom',
      key: 'validFrom',
      width: 180,
      render: (dateStr: string) => (
        <span className="text-xs text-text-main font-medium">
          {dateStr ? new Date(dateStr).toLocaleString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      title: 'Căn cứ xác minh quy cách',
      dataIndex: 'verificationReference',
      key: 'verificationReference',
      render: (ref?: string) => (
        <span className="text-xs text-text-secondary">{ref || '—'}</span>
      ),
    },
    {
      title: 'Phiên bản',
      key: 'version',
      width: 100,
      render: (_, item) => (
        <Tag color={item.isCurrent ? 'green' : 'default'} className="text-[10px]">
          v{item.version} {item.isCurrent ? '(Hiện hành)' : ''}
        </Tag>
      ),
    },
  ];

  const policyColumns: ColumnsType<WarehousePolicyItem> = [
    {
      title: 'Kho lưu trữ',
      key: 'warehouse',
      width: 220,
      render: (_, item) => (
        <div>
          <div className="font-semibold text-text-main text-xs">{item.warehouse?.name}</div>
          <div className="text-[11px] text-text-muted font-mono">{item.warehouse?.code}</div>
        </div>
      ),
    },
    {
      title: `Tồn tối thiểu (${baseUomName})`,
      dataIndex: 'minimumQtyBase',
      key: 'minimumQtyBase',
      width: 180,
      align: 'right',
      render: (val: string) => <span className="font-mono font-bold text-xs">{val}</span>,
    },
    {
      title: `Tồn mục tiêu (${baseUomName})`,
      dataIndex: 'targetQtyBase',
      key: 'targetQtyBase',
      width: 180,
      align: 'right',
      render: (val: string) => <span className="font-mono font-bold text-xs">{val}</span>,
    },
    {
      title: 'Cập nhật lần cuối',
      key: 'updated',
      render: (_, item) => (
        <span className="text-xs text-text-muted">
          {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('vi-VN') : '—'}
          {item.updatedBy?.fullName ? ` bởi ${item.updatedBy.fullName}` : ''}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 120,
      align: 'right',
      render: (_, item) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setEditingPolicy(item);
            setPolicyModalOpen(true);
          }}
        >
          Chỉnh sửa
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/products')}
        >
          Quay lại danh sách
        </Button>

        <div className="flex items-center gap-2">
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              refetchProduct();
              refetchConversions();
              if (isOwner) refetchPolicies();
            }}
          >
            Làm mới
          </Button>

          {isOwner && (
            <>
              <Button
                variant={product.isActive ? 'danger-outline' : 'outline'}
                onClick={() => setStatusModalOpen(true)}
              >
                {product.isActive ? 'Ngừng kinh doanh' : 'Kích hoạt lại'}
              </Button>
              <Button
                variant="outline"
                icon={<SwapOutlined />}
                onClick={() => setConversionModalOpen(true)}
              >
                Thêm quy cách quy đổi
              </Button>
              <Button
                type="primary"
                icon={<SettingOutlined />}
                onClick={() => {
                  setEditingPolicy(null);
                  setPolicyModalOpen(true);
                }}
              >
                Cấu hình chính sách kho
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Header Info */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-text-muted bg-bg-neutral px-2 py-0.5 rounded">
                {product.sku}
              </span>
              <Tag color="blue">Phiên bản v{product.version || 1}</Tag>
              <Tag color={product.isActive ? 'green' : 'default'}>
                {product.isActive ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
              </Tag>
            </div>
            <h1 className="text-xl font-bold text-text-main mt-1.5">
              {product.name || product.sku}
            </h1>
          </div>

          <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-border-divider sm:pl-6 pt-3 sm:pt-0">
            <div>
              <div className="text-xs text-text-muted">Đơn vị tính gốc</div>
              <div className="text-base font-bold text-brand mt-0.5">
                {baseUomName} ({product.wholeBaseUnits ? 'Nguyên chiếc' : 'Chia lẻ'})
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specs FastTab */}
        <div className="mt-6 pt-6 border-t border-border-divider grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-text-muted">Kích thước (D x R x C):</span>
            <div className="font-mono font-semibold text-text-main mt-0.5">
              {product.lengthMm && product.widthMm
                ? `${product.lengthMm} × ${product.widthMm} ${thicknessValue ? `× ${thicknessValue}` : ''} mm`
                : product.nominalSize
                  ? `${product.nominalSize.replace(/x/i, ' × ')} mm`
                  : '—'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Phân loại / Danh mục:</span>
            <div className="font-semibold text-text-main mt-0.5">
              {categoryName}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Chất liệu / Bề mặt:</span>
            <div className="font-semibold text-text-main mt-0.5">
              {product.material || '—'} · {product.surface || '—'}
            </div>
          </div>
          <div>
            <span className="text-text-muted">Thương hiệu / Xuất xứ:</span>
            <div className="font-semibold text-text-main mt-0.5">
              {brandName} · {product.origin || '—'}
            </div>
          </div>
        </div>

        {product.description && (
          <div className="mt-4 pt-3 border-t border-border-divider/50 text-xs text-text-secondary">
            <span className="font-medium text-text-main">Mô tả: </span>
            {product.description}
          </div>
        )}
      </div>

      {/* Tabs Section */}
      <Card className="p-4 space-y-4">
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as typeof activeTab)}
          items={[
            {
              key: 'conversions',
              label: `Quy cách đóng gói & Quy đổi (${currentConversions.length})`,
            },
            {
              key: 'conversionHistory',
              label: 'Lịch sử quy đổi',
            },
            ...(isOwner
              ? [
                  {
                    key: 'policies',
                    label: `Chính sách tồn an toàn theo kho (${policies.length})`,
                  },
                ]
              : []),
          ]}
        />

        {activeTab !== 'policies' ? (
          <Table
            columns={conversionColumns}
            dataSource={activeTab === 'conversionHistory' ? conversionHistory : currentConversions}
            rowKey="id"
            loading={activeTab === 'conversionHistory' && isLoadingConversions}
            pagination={false}
            locale={{
              emptyText: <EmptyState description="Chưa có quy cách quy đổi bổ sung nào" />,
            }}
          />
        ) : (
          <Table
            columns={policyColumns}
            dataSource={policies}
            rowKey={(r) => r.warehouse?.id || r.id || ''}
            loading={isLoadingPolicies}
            pagination={false}
            locale={{
              emptyText: <EmptyState description="Chưa cấu hình chính sách kho nào cho sản phẩm này" />,
            }}
          />
        )}
      </Card>

      {/* Modals */}
      <ProductConversionModal
        open={conversionModalOpen}
        onClose={() => setConversionModalOpen(false)}
        product={product}
        onSuccess={() => {
          refetchProduct();
          refetchConversions();
        }}
      />

      <WarehousePolicyModal
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        product={product}
        existingPolicy={editingPolicy}
        onSuccess={() => {
          refetchPolicies();
        }}
      />

      <ProductToggleStatusModal
        open={statusModalOpen}
        product={product}
        onClose={() => setStatusModalOpen(false)}
        onSuccess={() => {
          refetchProduct();
        }}
      />
    </div>
  );
};

export default ProductDetailPage;
