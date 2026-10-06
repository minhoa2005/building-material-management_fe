import React, { useState } from 'react';
import {
  AlertOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  DropboxOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  Input,
  Select,
  Tag,
  message,
} from '@shared/ui';
import { CreateBatchModal, MOCK_TILE_PRODUCTS } from '@features/owner';
import type { TileProduct } from '@features/owner';

export const WarehousePage: React.FC = () => {
  // Sync products with localStorage
  const [products, setProducts] = useState<TileProduct[]>(() => {
    try {
      const saved = localStorage.getItem('tile_erp_products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return MOCK_TILE_PRODUCTS;
  });

  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [isCreateBatchModalOpen, setIsCreateBatchModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<TileProduct | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Dynamic Metrics
  const totalInventoryM2 = products.reduce((acc, p) => acc + p.stockQty, 0);
  const totalAvailableM2 = products.reduce((acc, p) => acc + p.availableQty, 0);
  const totalReservedM2 = products.reduce((acc, p) => acc + p.reservedQty, 0);
  const lowStockCount = products.filter((p) => p.status === 'low_stock' || p.stockQty < 500).length;

  // Filtered list
  const filteredProducts = products.filter((prod) => {
    const matchesBrand = brandFilter === 'all' || prod.brand === brandFilter;
    const matchesStatus = statusFilter === 'all' || prod.status === statusFilter;
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      prod.name.toLowerCase().includes(query) ||
      prod.sku.toLowerCase().includes(query) ||
      prod.batchNumber.toLowerCase().includes(query) ||
      prod.colorTone.toLowerCase().includes(query) ||
      prod.warehouseLocation.toLowerCase().includes(query);

    return matchesBrand && matchesStatus && matchesSearch;
  });

  const handleCreateBatchSuccess = (newProduct: TileProduct) => {
    const updated = [newProduct, ...products];
    setProducts(updated);
    try {
      localStorage.setItem('tile_erp_products', JSON.stringify(updated));
    } catch {
      // ignore
    }
    setIsCreateBatchModalOpen(false);
    message.success(
      `Thủ kho đã nhập kho thành công Lô ${newProduct.batchNumber} - ${newProduct.name} (${newProduct.stockQty.toLocaleString('vi-VN')} m²)!`,
    );
  };

  const getShadeTag = (shade?: string) => {
    switch (shade) {
      case 'V1':
        return <Tag color="blue">V1 • Đồng nhất</Tag>;
      case 'V2':
        return <Tag color="cyan">V2 • Biến đổi nhẹ</Tag>;
      case 'V3':
        return <Tag color="orange">V3 • Vân đá tự nhiên</Tag>;
      case 'V4':
        return <Tag color="purple">V4 • Biến đổi tự do</Tag>;
      default:
        return <Tag color="default">V1 • Chuẩn</Tag>;
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              CERATILE ERP &bull; Phân Hệ Kho Vận &amp; Điều Phối Lô Gạch
            </span>
            <span className="text-xs text-text-muted">Kho Tổng Miền Bắc</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Quản Lý Lô Gạch &amp; Nhập Xuất Tồn Kho (Chức năng 7 &amp; 8)
          </h1>
          <p className="text-xs text-text-secondary">
            Kiểm soát chặt chẽ từng mẻ nung theo Số Lô (Lot/Batch), Tone màu sắc độ, vi sai kích thước Calibre và vị trí kệ kho.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ReloadOutlined />}
            onClick={() => {
              setSearchQuery('');
              setBrandFilter('all');
              setStatusFilter('all');
              message.success('Đã làm mới danh sách lô hàng trong kho');
            }}
          >
            Làm Mới
          </Button>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<PlusOutlined />}
            onClick={() => setIsCreateBatchModalOpen(true)}
          >
            Tạo Lô / Nhập Kho Mới (Chức năng 7)
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Tổng Tồn Kho Thực Tế
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <DropboxOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              {totalInventoryM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Đang lưu giữ tại tất cả các kệ kho
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Tồn Khả Dụng Để Xuất Bán
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-50 text-green-600">
              <CheckCircleOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-green-700">
              {totalAvailableM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Sẵn sàng xuất hàng cho đơn mới
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Đang Giữ Chỗ Chờ Giao
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <AppstoreOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-blue-700">
              {totalReservedM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Thuộc các đơn hàng đã đặt cọc
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-text-muted">
              Số Mẻ Lô Đang Quản Lý
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              {products.length} Mẻ Lô
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              {lowStockCount > 0 ? (
                <span className="text-amber-600 font-bold">{lowStockCount} lô sắp hết hàng</span>
              ) : (
                'Tất cả các lô đều đủ cơ số an toàn'
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Warning Rule Alert (UC-13) */}
      <Alert
        type="warning"
        showIcon
        message="Nguyên tắc xuất kho gạch ốp lát (Quy tắc xuất chuẩn Lô - Chức năng 13):"
        description="Ưu tiên tuyệt đối xuất nguyên vẹn cùng một Số Lô (Lot) và Mã Màu (Tone) cho mỗi công trình để tránh sai lệch sắc độ. Nếu bắt buộc phải xuất 2 lô khác nhau, thủ kho phải thông báo với Giám sát công trình và ghi chú rõ vào biên bản giao nhận."
        className="border-amber-200 bg-amber-50/70"
      />

      {/* Main Table Card */}
      <div className="rounded-xl border border-border-divider bg-bg-card shadow-2xs">
        <div className="p-4 border-b border-border-divider flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              prefix={<SearchOutlined className="text-text-muted" />}
              placeholder="Tìm theo SKU, tên gạch, số lô, mã màu, vị trí kệ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-80"
              allowClear
            />

            <Select
              value={brandFilter}
              onChange={(val) => setBrandFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả Nhãn Hàng' },
                { value: 'Prime', label: 'Prime Group' },
                { value: 'Viglacera', label: 'Viglacera' },
                { value: 'Taicera', label: 'Taicera' },
                { value: 'Đồng Tâm', label: 'Đồng Tâm' },
              ]}
              className="w-44"
            />

            <Select
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả Trạng Thái' },
                { value: 'available', label: 'Còn Hàng' },
                { value: 'low_stock', label: 'Sắp Hết Hàng' },
                { value: 'out_of_stock', label: 'Hết Hàng' },
              ]}
              className="w-40"
            />
          </div>

          <div className="text-xs text-text-secondary">
            Hiển thị <strong>{filteredProducts.length}</strong> / {products.length} mẻ lô gạch
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-text-secondary">
            <thead className="bg-bg-app font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-4 py-3">Mã SKU &amp; Tên Mặt Hàng</th>
                <th className="px-3 py-3">Nhãn Hàng</th>
                <th className="px-3 py-3">Kích Thước &amp; Đóng Gói</th>
                <th className="px-3 py-3">Số Lô &amp; Mã Màu (Tone)</th>
                <th className="px-3 py-3">Độ Biến Sắc &amp; Calibre</th>
                <th className="px-3 py-3 text-center">Tồn Thực Tế</th>
                <th className="px-3 py-3 text-center">Khả Dụng</th>
                <th className="px-3 py-3">Vị Trí Kệ Kho</th>
                <th className="px-3 py-3 text-center">Trạng Thái</th>
                <th className="px-3 py-3 text-center">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {filteredProducts.map((prod) => (
                <tr key={prod.id} className="hover:bg-bg-app/50 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-bold text-text-main">{prod.name}</div>
                    <div className="font-mono text-[11px] text-text-muted">{prod.sku}</div>
                  </td>
                  <td className="px-3 py-3.5">
                    <Tag color="cyan">{prod.brand}</Tag>
                  </td>
                  <td className="px-3 py-3.5">
                    <div>{prod.dimensions}</div>
                    <div className="text-[11px] text-text-muted">{prod.packaging}</div>
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="font-bold text-brand-dark flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-light text-brand text-[10px] font-mono font-bold">
                        Lô
                      </span>
                      {prod.batchNumber}
                    </div>
                    <div className="text-[11px] font-medium text-text-secondary">{prod.colorTone}</div>
                  </td>
                  <td className="px-3 py-3.5">
                    <div>{getShadeTag(prod.shadeVariation)}</div>
                    <div className="text-[10px] text-text-muted mt-0.5">
                      {prod.calibre || 'Calibre 0 (Chuẩn)'}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <div className="font-bold text-text-main font-mono">
                      {prod.stockQty.toLocaleString('vi-VN')} m²
                    </div>
                    {prod.totalBoxes ? (
                      <div className="text-[10px] text-text-muted">
                        ~{prod.totalBoxes.toLocaleString('vi-VN')} thùng
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 font-bold font-mono ${
                        prod.availableQty > 0
                          ? 'bg-brand-light text-brand-dark'
                          : 'bg-bg-app text-text-muted'
                      }`}
                    >
                      {prod.availableQty.toLocaleString('vi-VN')} m²
                    </span>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className="rounded bg-bg-app px-2 py-1 font-mono text-[11px] text-text-main border border-border-divider">
                      {prod.warehouseLocation}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    {prod.status === 'available' ? (
                      <Tag color="success">Còn Hàng</Tag>
                    ) : prod.status === 'low_stock' ? (
                      <Tag color="warning">Sắp Hết</Tag>
                    ) : (
                      <Tag color="error">Hết Hàng</Tag>
                    )}
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<EyeOutlined />}
                      onClick={() => {
                        setSelectedProduct(prod);
                        setIsDetailModalOpen(true);
                      }}
                    >
                      Chi Tiết
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: View Batch Detail */}
      <Dialog
        open={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="Thông Tin Kỹ Thuật Lô Gạch &amp; Kiểm Đếm (Chức năng 7 &amp; 8)"
        icon={<DropboxOutlined />}
        width={580}
        footer={[
          <Button key="close" variant="outline" onClick={() => setIsDetailModalOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="print"
            variant="primary"
            onClick={() => {
              message.success(`Đã xuất lệnh in tem mã vạch QR cho Lô ${selectedProduct?.batchNumber}`);
              setIsDetailModalOpen(false);
            }}
          >
            In Tem Nhãn Lô Gạch
          </Button>,
        ]}
      >
        {selectedProduct && (
          <div className="space-y-3 text-xs text-text-secondary py-2">
            <div className="rounded-lg border border-border-divider bg-bg-app p-3 space-y-2">
              <div className="flex justify-between">
                <span className="text-text-muted">Mã Hàng (SKU):</span>
                <span className="font-mono font-bold text-brand">{selectedProduct.sku}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Tên Mặt Hàng:</span>
                <span className="font-bold text-text-main">{selectedProduct.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Thương Hiệu &amp; Danh Mục:</span>
                <span>{selectedProduct.brand} &bull; {selectedProduct.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Kích Thước &amp; Quy Cách:</span>
                <span>{selectedProduct.dimensions} ({selectedProduct.packaging})</span>
              </div>

              <div className="flex justify-between border-t border-border-divider pt-2">
                <span className="text-text-muted">Số Lô Hàng (Lot/Batch):</span>
                <span className="font-bold text-brand-dark text-sm">{selectedProduct.batchNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Mã Màu / Tone Sắc Độ:</span>
                <span className="font-semibold text-text-main">{selectedProduct.colorTone}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-text-muted">Độ Biến Sắc (Shade Variation):</span>
                {getShadeTag(selectedProduct.shadeVariation)}
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Kích Thước Vi Sai (Calibre):</span>
                <span className="font-medium text-text-main">{selectedProduct.calibre || 'Calibre 0 (Chuẩn)'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Ngày Dập Mẻ Sản Xuất:</span>
                <span>{selectedProduct.manufactureDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Vị Trí Kệ Kho:</span>
                <span className="font-semibold text-text-main">{selectedProduct.warehouseLocation}</span>
              </div>

              {selectedProduct.supplierName && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Nhà Máy Cung Cấp:</span>
                  <span>{selectedProduct.supplierName}</span>
                </div>
              )}
              {selectedProduct.importDocNumber && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Số Phiếu Nhập Kho:</span>
                  <span className="font-mono text-brand font-semibold">{selectedProduct.importDocNumber}</span>
                </div>
              )}

              <div className="flex justify-between border-t border-border-divider pt-2 font-bold text-text-main">
                <span>Tồn Kho Thực Tế:</span>
                <span>{selectedProduct.stockQty.toLocaleString('vi-VN')} m²</span>
              </div>
              <div className="flex justify-between text-brand font-bold">
                <span>Tồn Khả Dụng Xuất Bán:</span>
                <span>{selectedProduct.availableQty.toLocaleString('vi-VN')} m²</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Đã Giữ Chỗ (Chờ Giao):</span>
                <span>{selectedProduct.reservedQty.toLocaleString('vi-VN')} m²</span>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal: Create & Import Batch (Chức năng 7) */}
      <CreateBatchModal
        open={isCreateBatchModalOpen}
        onClose={() => setIsCreateBatchModalOpen(false)}
        onSuccess={handleCreateBatchSuccess}
        existingProducts={products}
      />
    </div>
  );
};
