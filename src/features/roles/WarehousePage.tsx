import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState, useMemo } from 'react';
import {
  AlertOutlined,
  AppstoreOutlined,
  AuditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DropboxOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Dialog,
  SearchFilterInput,
  Select,
  Tag,
  message, Table, type ColumnsType } from '@shared/ui';
import { CreateBatchModal } from '@features/lots';
import { MOCK_TILE_PRODUCTS, type TileProduct } from '@features/products';

export const WarehousePage: React.FC = () => {
  const {name: packagingName} = usePackagingUnit();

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

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftBrandFilter, setDraftBrandFilter] = useState('all');
  const [draftStatusFilter, setDraftStatusFilter] = useState('all');

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (brandFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    return count;
  }, [brandFilter, statusFilter]);

  const handleOpenAdvancedSearch = () => {
    setDraftBrandFilter(brandFilter);
    setDraftStatusFilter(statusFilter);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setBrandFilter(draftBrandFilter);
    setStatusFilter(draftStatusFilter);
    setAdvancedSearchOpen(false);
  };

  const handleClearAdvancedFilters = () => {
    setBrandFilter('all');
    setStatusFilter('all');
    setDraftBrandFilter('all');
    setDraftStatusFilter('all');
  };

  const handleResetAllFilters = () => {
    setSearchQuery('');
    handleClearAdvancedFilters();
  };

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
        return <Tag className="bg-bg-surface text-text-secondary border-border-divider font-mono text-(length:--font-size-sm)">V1, Đồng nhất</Tag>;
      case 'V2':
        return <Tag className="bg-bg-surface text-text-secondary border-border-divider font-mono text-(length:--font-size-sm)">V2, Biến đổi nhẹ</Tag>;
      case 'V3':
        return <Tag className="bg-bg-surface text-text-secondary border-border-divider font-mono text-(length:--font-size-sm)">V3, Vân đá tự nhiên</Tag>;
      case 'V4':
        return <Tag className="bg-bg-surface text-text-secondary border-border-divider font-mono text-(length:--font-size-sm)">V4, Biến đổi tự do</Tag>;
      default:
        return <Tag className="bg-bg-surface text-text-secondary border-border-divider font-mono text-(length:--font-size-sm)">V1, Chuẩn</Tag>;
    }
  };

  const columns: ColumnsType<TileProduct> = [
    {
      key: 'column-0',
      title: <>Mã SKU &amp; Tên Mặt Hàng</>,
      align: 'left',
      fixed: 'left',
      render: (_, prod) => (<div className=""><div className="font-bold text-text-main">{prod.name}</div>
                    <div className="font-mono text-(length:--font-size-sm) text-text-muted">{prod.sku}</div></div>),
    },
    {
      key: 'column-1',
      title: <>Nhãn Hàng</>,
      align: 'left',
      render: (_, prod) => (<div className=""><Tag className="bg-brand-light text-brand border-border-brand/30 font-medium">{prod.brand}</Tag></div>),
    },
    {
      key: 'column-2',
      title: <>Kích Thước &amp; Đóng Gói</>,
      align: 'left',
      render: (_, prod) => (<div className=""><div>{prod.dimensions}</div>
                    <div className="text-(length:--font-size-sm) text-text-muted">{prod.packaging}</div></div>),
    },
    {
      key: 'column-3',
      title: <>Số Lô &amp; Mã Màu (Tone)</>,
      align: 'left',
      render: (_, prod) => (<div className=""><div className="font-bold text-brand-dark flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-brand-light text-brand text-(length:--font-size-sm) font-mono font-bold">
                        Lô
                      </span>
                      {prod.batchNumber}
                    </div>
                    <div className="text-(length:--font-size-sm) font-medium text-text-secondary">{prod.colorTone}</div></div>),
    },
    {
      key: 'column-4',
      title: <>Độ Biến Sắc &amp; Calibre</>,
      align: 'left',
      render: (_, prod) => (<div className=""><div>{getShadeTag(prod.shadeVariation)}</div>
                    <div className="text-(length:--font-size-sm) text-text-muted mt-0.5">
                      {prod.calibre || 'Calibre 0 (Chuẩn)'}
                    </div></div>),
    },
    {
      key: 'column-5',
      title: <>Tồn Thực Tế</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center"><div className="font-bold text-text-main font-mono">
                      {prod.stockQty.toLocaleString('vi-VN')} m²
                    </div>
                    {prod.totalBoxes ? (
                      <div className="text-(length:--font-size-sm) text-text-muted">
                        ~{prod.totalBoxes.toLocaleString('vi-VN')} {packagingName.toLocaleLowerCase('vi')}
                      </div>
                    ) : null}</div>),
    },
    {
      key: 'column-6',
      title: <>Khả Dụng</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center"><span
                      className={`inline-block rounded-full px-3 py-0.5 font-bold font-mono ${
                        prod.availableQty > 0
                          ? 'bg-brand-light text-brand-dark'
                          : 'bg-bg-app text-text-muted'
                      }`}
                    >
                      {prod.availableQty.toLocaleString('vi-VN')} m²
                    </span></div>),
    },
    {
      key: 'column-7',
      title: <>Vị Trí Kệ Kho</>,
      align: 'left',
      render: (_, prod) => (<div className=""><span className="rounded-sm bg-bg-app px-2 py-1 font-mono text-(length:--font-size-sm) text-text-main border border-border-divider">
                      {prod.warehouseLocation}
                    </span></div>),
    },
    {
      key: 'column-8',
      title: <>Trạng Thái</>,
      align: 'center',
      render: (_, prod) => (
        <div className="text-center">
          {prod.status === 'available' ? (
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
              <CheckCircleOutlined className="text-(length:--font-size-sm)" /> Còn Hàng
            </span>
          ) : prod.status === 'low_stock' ? (
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
              <WarningOutlined className="text-(length:--font-size-sm)" /> Sắp Hết
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined className="text-(length:--font-size-sm)" /> Hết Hàng
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'column-9',
      title: <>Thao Tác</>,
      align: 'center',
      render: (_, prod) => (<div className="text-center"><Button
                      variant="outline"
                      size="sm"
                      icon={<EyeOutlined />}
                      onClick={() => {
                        setSelectedProduct(prod);
                        setIsDetailModalOpen(true);
                      }}
                    >
                      Chi Tiết
                    </Button></div>),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">

              Tân Thương, phân hệ kho vận và điều phối lô gạch
            </span>
            <span className="text-xs text-text-muted">Kho Tổng Miền Bắc</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-text-main">
            Quản Lý Lô Gạch &amp; Nhập Xuất Tồn Kho
          </h1>
          <p className="text-xs text-text-secondary">
            Kiểm soát chặt chẽ từng mẻ nung theo Số Lô (Lot/Batch), Tone màu sắc độ, vi sai kích thước Calibre và vị trí kệ kho.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            Tạo Lô / Nhập Kho Mới
          </Button>
        </div>

      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted">
              Tổng Tồn Kho Thực Tế
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-light text-brand">
              <DropboxOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-text-main">
              {totalInventoryM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Đang lưu giữ tại tất cả các kệ kho
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted">
              Tồn Khả Dụng Để Xuất Bán
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-light text-brand">
              <CheckCircleOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-brand">
              {totalAvailableM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Sẵn sàng xuất hàng cho đơn mới
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted">
              Đang Giữ Chỗ Chờ Giao
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-light text-brand">
              <AppstoreOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-text-main">
              {totalReservedM2.toLocaleString('vi-VN')} m²
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              Thuộc các đơn hàng đã đặt cọc
            </div>
          </div>
        </Card>

        <Card className="border-border-divider">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-text-muted">
              Số Mẻ Lô Đang Quản Lý
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-light text-brand">
              <AlertOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-text-main">
              {products.length} Mẻ Lô
            </div>
            <div className="mt-1 text-xs text-text-secondary">
              {lowStockCount > 0 ? (
                <span className="text-status-error font-bold">{lowStockCount} lô sắp hết hàng</span>
              ) : (
                'Tất cả các lô đều đủ cơ số an toàn'
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Warning Rule Notice Box */}
      <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-4 space-y-1 text-xs">
        <div className="font-bold text-brand flex items-center gap-2">
          <AuditOutlined />
          Nguyên tắc xuất kho gạch ốp lát (Quy tắc xuất chuẩn Lô):
        </div>
        <p className="text-text-secondary leading-relaxed text-(length:--font-size-sm)">
          Ưu tiên tuyệt đối xuất nguyên vẹn cùng một Số Lô (Lot) và Mã Màu (Tone) cho mỗi công trình để tránh sai lệch sắc độ. Nếu bắt buộc phải xuất 2 lô khác nhau, thủ kho phải thông báo với Giám sát công trình và ghi chú rõ vào biên bản giao nhận.
        </p>
      </div>

      {/* Main Table Card */}
      <div className="rounded-xl border border-border-divider bg-bg-card shadow-2xs">
        <div className="p-4 border-b border-border-divider">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-text-muted">
                Hiển thị <strong className="text-brand">{filteredProducts.length}</strong> / {products.length} mẻ lô gạch
              </span>
              {(searchQuery || activeAdvancedCount > 0) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAllFilters}
                  className="text-status-error hover:bg-status-error/10 h-7! px-2! text-xs"
                >
                  Xoá tất cả bộ lọc
                </Button>
              )}
            </div>

            <div className="w-full sm:w-[380px]">
              <SearchFilterInput
                placeholder="Tìm theo SKU, tên gạch, số lô, mã màu..."
                value={searchQuery}
                onChange={(val) => setSearchQuery(val)}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>

          {/* Active Filter Tags */}
          {activeAdvancedCount > 0 && (
            <div className="mt-3 pt-3 border-t border-border-divider/60 flex flex-wrap items-center gap-2">
              <span className="text-(length:--font-size-sm) text-text-muted mr-1 font-medium">Đang lọc theo:</span>
              {brandFilter !== 'all' && (
                <Tag
                  closable
                  onClose={() => setBrandFilter('all')}
                  className="rounded-full bg-brand-light border-border-brand/30 text-brand text-xs px-3 py-0.5"
                >
                  Nhãn hàng: {brandFilter}
                </Tag>
              )}
              {statusFilter !== 'all' && (
                <Tag
                  closable
                  onClose={() => setStatusFilter('all')}
                  className={`rounded-full text-xs px-3 py-0.5 ${
                    statusFilter === 'out_of_stock' || statusFilter === 'low_stock'
                      ? 'bg-status-error/10 border-status-error/30 text-status-error font-semibold'
                      : 'bg-brand-light border-border-brand/30 text-brand font-semibold'
                  }`}
                >
                  Trạng thái:{' '}
                  {statusFilter === 'available'
                    ? 'Còn hàng'
                    : statusFilter === 'low_stock'
                    ? 'Sắp hết hàng'
                    : 'Hết hàng'}
                </Tag>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearAdvancedFilters}
                className="text-xs text-text-muted hover:text-status-error h-6! px-2!"
              >
                Đặt lại
              </Button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <Table<TileProduct>
            rowKey="id"
            columns={columns}
            dataSource={filteredProducts}
            pagination={false}
            scroll={{ x: 1400 }}
          />
        </div>
      </div>

      {/* Modal: View Batch Detail */}
      <Dialog
        open={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="Thông Tin Kỹ Thuật Lô Gạch &amp; Kiểm Đếm"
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
            <div className="rounded-md border border-border-divider bg-bg-app p-3 space-y-2">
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
                <span>{selectedProduct.brand} , {selectedProduct.category}</span>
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

      {/* Modal: Create & Import Batch */}
      <CreateBatchModal
        open={isCreateBatchModalOpen}
        onClose={() => setIsCreateBatchModalOpen(false)}
        onSuccess={handleCreateBatchSuccess}
        existingProducts={products}
      />

      {/* ADVANCED SEARCH DRAWER */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        title="Tìm Kiếm Nâng Cao - Lô Gạch Kho Vận"
        onApply={handleApplyAdvancedSearch}
        onReset={() => {
          setDraftBrandFilter('all');
          setDraftStatusFilter('all');
        }}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-main mb-2">
              Nhãn Hàng / Thương Hiệu:
            </label>
            <Select
              value={draftBrandFilter}
              onChange={(val) => setDraftBrandFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả Nhãn Hàng' },
                { value: 'Prime', label: 'Prime Group' },
                { value: 'Viglacera', label: 'Viglacera' },
                { value: 'Taicera', label: 'Taicera' },
                { value: 'Đồng Tâm', label: 'Đồng Tâm' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-2">
              Trạng Thái Tồn Kho:
            </label>
            <Select
              value={draftStatusFilter}
              onChange={(val) => setDraftStatusFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả Trạng Thái' },
                { value: 'available', label: 'Còn Hàng' },
                { value: 'low_stock', label: 'Sắp Hết Hàng' },
                { value: 'out_of_stock', label: 'Hết Hàng' },
              ]}
              className="w-full"
            />
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
