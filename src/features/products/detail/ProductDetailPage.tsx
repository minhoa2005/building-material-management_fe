import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeftOutlined,
  SettingOutlined,
  SwapOutlined,
  ReloadOutlined,
  CopyOutlined,
  CheckOutlined,
  EditOutlined,
  CheckCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";
import {
  Button,
  Card,
  EmptyState,
  Result,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { useCurrentRole, useHasPermission } from "@shared/hooks";
import {
  useGetProductByIdQuery,
  useGetProductOptionsQuery,
  useGetProductConversionsQuery,
  useGetWarehousePoliciesQuery,
  type ProductConversionItem,
  type ProductDetailItem,
  type WarehousePolicyItem,
} from "@features/products/api/productsApi";
import { ProductConversionModal } from "./components/ProductConversionModal";
import { WarehousePolicyModal } from "./components/WarehousePolicyModal";
import { ProductImageGallery } from "./components/ProductImageGallery";
import { ProductEditModal } from "./components/ProductEditModal";
import { ProductToggleStatusModal } from "../list/components/ProductToggleStatusModal";
import { formatMetreDimensions, formatNominalSize } from '@shared/lib/units';
import { ProductMovementHistory } from '@features/warehouse-stock/ProductMovementHistory';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === "owner";
  const canUpdate = useHasPermission("product:update");
  const canSeeMovements = useHasPermission("stock_movement:read");

  const [activeTab, setActiveTab] = useState<
    "conversions" | "conversionHistory" | "policies" | "movements"
  >("conversions");
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] =
    useState<WarehousePolicyItem | null>(null);
  const [statusProduct, setStatusProduct] = useState<ProductDetailItem | null>(null);
  const [editProduct, setEditProduct] = useState<ProductDetailItem | null>(null);
  const [copiedSku, setCopiedSku] = useState(false);

  const {
    data: productRes,
    isLoading: isLoadingProduct,
    error: productError,
    refetch: refetchProduct,
  } = useGetProductByIdQuery(id || "", {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const product = productRes?.data;

  // Conversions history query
  const {
    data: conversionsRes,
    isLoading: isLoadingConversions,
    refetch: refetchConversions,
  } = useGetProductConversionsQuery(
    { productId: id || "", limit: 50 },
    { skip: !id },
  );

  // Warehouse policies query (Owner only)
  const {
    data: policiesRes,
    isLoading: isLoadingPolicies,
    refetch: refetchPolicies,
  } = useGetWarehousePoliciesQuery(id || "", {
    skip: !id || !isOwner,
  });

  const { data: optionsRes } = useGetProductOptionsQuery();

  const rawConversions = conversionsRes?.data;
  const conversionHistory =
    (Array.isArray(rawConversions) ? rawConversions : rawConversions?.items) ||
    [];
  const currentConversions = product?.currentConversions ?? [];
  const rawPolicies = policiesRes?.data;
  const policies =
    rawPolicies ||
    [];

  if (isLoadingProduct) {
    return (
      <div className="p-6 text-text-muted">Đang tải thông tin sản phẩm...</div>
    );
  }

  if (productError || !product) {
    return (
      <div className="p-6">
        <Result
          status="404"
          title="Không tìm thấy sản phẩm"
          subTitle="Sản phẩm này không tồn tại hoặc đã bị xóa khỏi hệ thống."
          extra={
            <Button onClick={() => navigate("/products")}>Về danh sách</Button>
          }
        />
      </div>
    );
  }

  const baseUomName =
    product.baseUom?.name || product.baseUnit || "Viên";
  const categoryName =
    optionsRes?.data?.categories?.find(
      (c) => c.id === product.categoryId || c.code === product.category,
    )?.name ||
    product.category ||
    "—";
  const brandName = product.brand || product.manufacturerCode || "—";
  const thicknessValue = product.thicknessMm ?? product.heightMm;

  const handleCopySku = () => {
    if (product?.sku) {
      navigator.clipboard.writeText(product.sku);
      setCopiedSku(true);
      setTimeout(() => setCopiedSku(false), 2000);
    }
  };

  const conversionColumns: ColumnsType<ProductConversionItem> = [
    {
      title: "Đơn vị quy đổi",
      key: "uom",
      width: 180,
      render: (_, item) => (
        <div className="font-semibold text-text-main text-sm">
          {item.uom?.name || item.uom?.code || "Không tìm thấy đơn vị tính"}
        </div>
      ),
    },
    {
      title: `Tỷ lệ quy đổi (${baseUomName})`,
      dataIndex: "basePerUnit",
      key: "basePerUnit",
      width: 200,
      align: "right",
      render: (factor: string) => (
        <span className="font-mono text-sm font-bold text-brand">
          {factor} {baseUomName}
        </span>
      ),
    },
    {
      title: "Áp dụng từ",
      dataIndex: "validFrom",
      key: "validFrom",
      width: 180,
      render: (dateStr: string) => (
        <span className="text-sm text-text-main font-medium">
          {dateStr ? new Date(dateStr).toLocaleString("vi-VN") : "—"}
        </span>
      ),
    },
    {
      title: "Ghi chú xác nhận",
      dataIndex: "verificationReference",
      key: "verificationReference",
      render: (ref?: string) => (
        <span className="text-sm text-text-secondary">{ref || "—"}</span>
      ),
    },
    {
      title: "Trạng thái",
      key: "version",
      width: 110,
      render: (_, item) => (
        <Tag
          color={item.isCurrent ? "green" : "default"}
          className="text-xs px-2 py-0.5"
        >
          {item.isCurrent ? "Đang dùng" : "Cũ"}
        </Tag>
      ),
    },
  ];

  const policyColumns: ColumnsType<WarehousePolicyItem> = [
    {
      title: "Kho hàng",
      key: "warehouse",
      width: 220,
      render: (_, item) => (
        <div>
          <div className="font-semibold text-text-main text-sm">
            {item.warehouse?.name}
          </div>
          <div className="text-xs text-text-muted font-mono">
            {item.warehouse?.code}
          </div>
        </div>
      ),
    },
    {
      title: `Tồn ít nhất (${baseUomName})`,
      dataIndex: "minimumQtyBase",
      key: "minimumQtyBase",
      width: 180,
      align: "right",
      render: (val: string) => (
        <span className="font-mono font-bold text-sm">{val}</span>
      ),
    },
    {
      title: `Mức mong muốn (${baseUomName})`,
      dataIndex: "targetQtyBase",
      key: "targetQtyBase",
      width: 180,
      align: "right",
      render: (val: string) => (
        <span className="font-mono font-bold text-sm">{val}</span>
      ),
    },
    {
      title: "Cập nhật",
      key: "updated",
      render: (_, item) => (
        <span className="text-sm text-text-muted">
          {item.updatedAt
            ? new Date(item.updatedAt).toLocaleDateString("vi-VN")
            : "—"}
          {item.updatedBy?.fullName ? `, ${item.updatedBy.fullName}` : ""}
        </span>
      ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      align: "right",
      render: (_, item) => (
        <Button
          size="sm"
          variant="outline"
          icon={<EditOutlined aria-hidden="true" />}
          onClick={() => {
            setEditingPolicy(item);
            setPolicyModalOpen(true);
          }}
        >
          Sửa
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/products")}
        >
          Quay lại
        </Button>

        <div className="flex flex-wrap items-center gap-2">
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

          {canUpdate && (
            <>
              <Button variant="outline" icon={<EditOutlined aria-hidden="true" />} onClick={() => setEditProduct(product)}>
                Sửa
              </Button>
              <Button
                variant={product.isActive ? "danger-outline" : "outline"}
                icon={product.isActive ? <StopOutlined /> : <CheckCircleOutlined />}
                onClick={() => setStatusProduct(product)}
              >
                {product.isActive ? "Ngừng bán" : "Mở bán"}
              </Button>
            </>
          )}
          {isOwner && (
            <>
              <Button
                variant="outline"
                icon={<SwapOutlined />}
                onClick={() => setConversionModalOpen(true)}
              >
                Quy đổi
              </Button>
              <Button
                type="primary"
                icon={<SettingOutlined />}
                onClick={() => {
                  setEditingPolicy(null);
                  setPolicyModalOpen(true);
                }}
              >
                Định mức
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Master Card: Media Gallery + Thông tin sản phẩm chuẩn KiotViet & MISA */}
      <div className="bg-white rounded-xl border border-border-divider shadow-xs p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cột trái: Media Gallery (Ảnh chính 1:1 + thumbnails) */}
          <div className="lg:col-span-4 xl:col-span-4">
            <ProductImageGallery
              images={product.imageUrls}
              productName={product.name || product.sku}
            />
          </div>

          {/* Cột phải: Khối thông tin thuộc tính kỹ thuật & định danh */}
          <div className="lg:col-span-8 xl:col-span-8 flex flex-col justify-between min-h-full">
            <div className="space-y-4">
              {/* Dòng 1: SKU (Copyable) | Mã NSX | Version | Trạng thái */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 font-mono text-sm font-bold text-text-main bg-bg-neutral px-3 py-2 rounded-md border border-border-divider/80 shadow-2xs">
                  <span>{product.sku}</span>
                  <Tooltip
                    title={copiedSku ? "Đã sao chép!" : "Sao chép mã hàng"}
                  >
                    <button
                      type="button"
                      onClick={handleCopySku}
                      className="text-text-muted hover:text-brand transition-colors p-0.5 rounded-sm cursor-pointer"
                      aria-label="Sao chép mã hàng"
                    >
                      {copiedSku ? (
                        <CheckOutlined className="text-status-success text-sm" />
                      ) : (
                        <CopyOutlined className="text-sm" />
                      )}
                    </button>
                  </Tooltip>
                </div>

                <Tag
                  color={product.isActive ? "green" : "default"}
                  className="text-xs sm:text-sm px-3 py-0.5"
                >
                  {product.isActive ? "Đang bán" : "Ngừng bán"}
                </Tag>
              </div>

              {/* Dòng 2: Tên sản phẩm */}
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-text-main leading-tight">
                  {product.name || product.sku}
                </h1>
              </div>

              {/* Dòng 3: Dải chỉ số trọng yếu (Quick Highlight Metrics) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-neutral-50/80 border border-border-divider/70">
                <div>
                  <span className="text-text-muted text-xs sm:text-sm block font-medium">
                    Đơn vị cơ bản
                  </span>
                  <span className="font-bold text-base sm:text-lg text-brand mt-1 block">
                    {baseUomName}{" "}
                    <span className="text-xs sm:text-sm font-normal text-text-muted">
                      ({product.wholeBaseUnits ? "Tính nguyên viên" : "Cho phép lẻ"})
                    </span>
                  </span>
                </div>
                <div>
                  <span className="text-text-muted text-xs sm:text-sm block font-medium">
                    Kích thước
                  </span>
                  <span className="font-mono font-bold text-text-main text-sm sm:text-base mt-1 block">
                    {product.lengthMm && product.widthMm
                      ? formatMetreDimensions(product.lengthMm, product.widthMm, thicknessValue)
                      : product.nominalSize
                        ? formatNominalSize(product.nominalSize)
                        : "—"}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-text-muted text-xs sm:text-sm block font-medium">
                    Nhà sản xuất
                  </span>
                  <span
                    className="font-semibold text-text-main text-sm sm:text-base mt-1 block truncate"
                    title={product.manufacturerCode || "—"}
                  >
                    {product.manufacturerCode || "—"}
                  </span>
                </div>
              </div>

              {/* Dòng 4: Bảng thuộc tính chi tiết (Technical Specs Matrix) */}
              <div className="border border-border-divider/80 rounded-xl overflow-hidden">
                <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-divider/70 bg-white">
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Phân loại
                    </span>
                    <span
                      className="font-semibold text-sm sm:text-base text-text-main block truncate"
                      title={categoryName}
                    >
                      {categoryName}
                    </span>
                  </div>
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Thương hiệu
                    </span>
                    <span
                      className="font-semibold text-sm sm:text-base text-text-main block truncate"
                      title={brandName}
                    >
                      {brandName}
                    </span>
                  </div>
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Chất liệu xương gạch
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-text-main block">
                      {product.material || "—"}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-divider/70 border-t border-border-divider/70 bg-white">
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Bề mặt hoàn thiện
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-text-main block">
                      {product.surface || "—"}
                    </span>
                  </div>
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Màu sắc
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-text-main block">
                      {product.color || "—"}
                    </span>
                  </div>
                  <div className="p-3 sm:p-4 space-y-1">
                    <span className="text-text-muted text-xs sm:text-sm block font-medium">
                      Xuất xứ
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-text-main block">
                      {product.origin || "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dòng 5: Mô tả sản phẩm */}
              {product.description && (
                <div className="p-4 rounded-xl bg-neutral-50/60 border border-border-divider/60 text-sm sm:text-base text-text-secondary leading-relaxed">
                  <span className="font-semibold text-text-main mr-2">
                    Mô tả:
                  </span>
                  {product.description}
                </div>
              )}
            </div>

            {/* Metadata footer */}
            <div className="mt-5 pt-4 border-t border-border-divider/60 flex flex-wrap items-center justify-between text-xs sm:text-sm text-text-muted">
              <div>
                <span>Ngày tạo: </span>
                <span className="font-medium text-text-secondary">
                  {product.createdAt
                    ? new Date(product.createdAt).toLocaleDateString("vi-VN")
                    : "—"}
                </span>
              </div>
              {product.updatedAt && (
                <div>
                  <span>Cập nhật lần cuối: </span>
                  <span className="font-medium text-text-secondary">
                    {new Date(product.updatedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Section */}
      <Card className="p-4 space-y-4">
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as typeof activeTab)}
          items={[
            {
              key: "conversions",
              label: `Quy đổi đơn vị (${currentConversions.length})`,
            },
            {
              key: "conversionHistory",
              label: "Lịch sử quy đổi",
            },
            ...(isOwner
              ? [
                  {
                    key: "policies",
                    label: `Định mức tồn kho (${policies.length})`,
                  },
                ]
              : []),
            ...(canSeeMovements
              ? [{ key: "movements", label: "Lịch sử di chuyển hàng" }]
              : []),
          ]}
        />

        {activeTab === "movements" && id ? (
          <ProductMovementHistory productId={id} />
        ) : activeTab !== "policies" ? (
          <Table
            columns={conversionColumns}
            dataSource={
              activeTab === "conversionHistory"
                ? conversionHistory
                : currentConversions
            }
            rowKey="id"
            loading={activeTab === "conversionHistory" && isLoadingConversions}
            pagination={false}
            locale={{
              emptyText: (
                <EmptyState description="Chưa có quy đổi đơn vị nào" />
              ),
            }}
          />
        ) : (
          <Table
            columns={policyColumns}
            dataSource={policies}
            rowKey={(r) => r.warehouse?.id || r.id || ""}
            loading={isLoadingPolicies}
            pagination={false}
            locale={{
              emptyText: (
                <EmptyState description="Chưa cài định mức tồn kho nào cho sản phẩm này" />
              ),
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

      {canUpdate && editProduct && editProduct.id === id && (
        <ProductEditModal
          product={editProduct}
          categories={optionsRes?.data?.categories ?? []}
          onClose={() => setEditProduct(null)}
        />
      )}
      {canUpdate && statusProduct && statusProduct.id === id && (
        <ProductToggleStatusModal product={statusProduct} onClose={() => setStatusProduct(null)} />
      )}
    </div>
  );
};

export default ProductDetailPage;
