import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarcodeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FilterOutlined,
  InboxOutlined,
  PlusOutlined,
  QrcodeOutlined,
  SearchOutlined,
  UpOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Checkbox,
  Dialog,
  Input,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { TileProductDetail, TileLot } from '../ownerTypes';

export const ProductListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Load products state
  const [products, setProducts] = useState<TileProductDetail[]>(() => ownerStore.getProducts());
  const lots = useMemo(() => ownerStore.getLots(), []);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDimension, setSelectedDimension] = useState<string>('all');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [belowMinOnly, setBelowMinOnly] = useState<boolean>(() => {
    return searchParams.get('belowMin') === 'true';
  });
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);

  // Quick View Drawer / Modal state
  const [quickViewProduct, setQuickViewProduct] = useState<TileProductDetail | null>(null);

  // Barcode Scanner Dialog state
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState('');
  const [scanResultProduct, setScanResultProduct] = useState<TileProductDetail | null>(null);

  // Modal confirm toggle business state
  const [confirmToggleModal, setConfirmToggleModal] = useState<{
    open: boolean;
    product: TileProductDetail | null;
  }>({ open: false, product: null });

  // Modal Import Excel state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFileChosen, setImportFileChosen] = useState(false);
  const [importActiveTab, setImportActiveTab] = useState<'valid' | 'errors'>('valid');

  // Distinct dimensions from products
  const dimensionOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      set.add(`${p.dimensions.length}×${p.dimensions.width}`);
    });
    return Array.from(set);
  }, [products]);

  // Distinct suppliers from products
  const supplierOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.defaultSupplier) set.add(p.defaultSupplier);
    });
    return Array.from(set);
  }, [products]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Search
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const matchSku = p.sku.toLowerCase().includes(q);
        const matchName = p.name.toLowerCase().includes(q);
        const matchBarcode = p.barcode?.toLowerCase().includes(q);
        if (!matchSku && !matchName && !matchBarcode) return false;
      }

      // Category
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;

      // Dimension
      if (selectedDimension !== 'all') {
        const dimStr = `${p.dimensions.length}×${p.dimensions.width}`;
        if (dimStr !== selectedDimension) return false;
      }

      // Grade
      if (selectedGrade !== 'all' && p.grade !== selectedGrade) return false;

      // Supplier
      if (selectedSupplier !== 'all' && p.defaultSupplier !== selectedSupplier) return false;

      // Status
      if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;

      // Below min stock
      if (belowMinOnly && p.currentStockSqm >= p.minStockSqm) return false;

      return true;
    });
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedDimension,
    selectedGrade,
    selectedSupplier,
    selectedStatus,
    belowMinOnly,
  ]);

  // Aggregate KPI metrics
  const kpiMetrics = useMemo(() => {
    const totalSkus = products.length;
    const activeSkus = products.filter((p) => p.status === 'active').length;
    const totalSqm = products.reduce((acc, p) => acc + p.currentStockSqm, 0);
    const totalBoxes = products.reduce((acc, p) => acc + p.currentBoxes, 0);
    const lowStockCount = products.filter((p) => p.currentStockSqm < p.minStockSqm).length;
    const totalValue = products.reduce((acc, p) => acc + p.currentStockSqm * p.refPrice, 0);
    return { totalSkus, activeSkus, totalSqm, totalBoxes, lowStockCount, totalValue };
  }, [products]);

  const handleToggleBusiness = (product: TileProductDetail) => {
    if (product.status === 'active' && product.currentStockSqm > 0) {
      setConfirmToggleModal({ open: true, product });
    } else {
      executeToggle(product.id);
    }
  };

  const executeToggle = (productId: string) => {
    const updated = ownerStore.toggleProductStatus(productId);
    if (updated) {
      setProducts(ownerStore.getProducts());
      message.success(
        `Đã ${updated.status === 'active' ? 'bật lại kinh doanh' : 'ngừng kinh doanh'} cho SKU ${updated.sku}`,
      );
    }
    setConfirmToggleModal({ open: false, product: null });
  };

  const handleExportExcel = () => {
    message.success(
      `Đã xuất file Excel cho ${filteredProducts.length} sản phẩm theo bộ lọc hiện tại!`,
    );
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedDimension('all');
    setSelectedGrade('all');
    setSelectedSupplier('all');
    setSelectedStatus('all');
    setBelowMinOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedCategory('all');
    setSelectedDimension('all');
    setSelectedGrade('all');
    setSelectedSupplier('all');
    setSelectedStatus('all');
    setBelowMinOnly(false);
  };

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'all') count++;
    if (selectedDimension !== 'all') count++;
    if (selectedGrade !== 'all') count++;
    if (selectedSupplier !== 'all') count++;
    if (selectedStatus !== 'all') count++;
    if (belowMinOnly) count++;
    return count;
  }, [
    selectedCategory,
    selectedDimension,
    selectedGrade,
    selectedSupplier,
    selectedStatus,
    belowMinOnly,
  ]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  // Barcode search handler
  const handleBarcodeSearch = (code: string) => {
    setScannedBarcode(code);
    const found = products.find(
      (p) => p.barcode === code.trim() || p.sku.toLowerCase() === code.trim().toLowerCase(),
    );
    if (found) {
      setScanResultProduct(found);
      message.success(`Tìm thấy sản phẩm: ${found.name} (${found.sku})`);
    } else {
      setScanResultProduct(null);
      message.warning('Không tìm thấy mã vạch / SKU trong danh mục gạch!');
    }
  };

  // Columns definition according to M-O02
  const columns: ColumnsType<TileProductDetail> = [
    {
      title: 'Mã SP',
      dataIndex: 'sku',
      key: 'sku',
      fixed: 'left',
      width: 150,
      sorter: (a, b) => a.sku.localeCompare(b.sku),
      render: (sku: string, record) => (
        <div className="flex items-center gap-1.5">
          <span
            onClick={() => navigate(`/products/${record.id}`)}
            className="font-mono font-bold text-brand hover:underline cursor-pointer"
          >
            {sku}
          </span>
          {record.barcode && (
            <Tooltip title={`Mã vạch EAN-13: ${record.barcode}`}>
              <BarcodeOutlined className="text-text-muted hover:text-brand cursor-help text-xs" />
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Tên Sản Phẩm',
      dataIndex: 'name',
      key: 'name',
      width: 280,
      render: (name: string, record) => (
        <div className="max-w-[270px]">
          <span
            onClick={() => navigate(`/products/${record.id}`)}
            className="font-semibold text-text-main hover:text-brand cursor-pointer hover:underline text-xs block"
          >
            {name}
          </span>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
            <span className="font-medium text-text-secondary">{record.brand}</span>
            <span>&bull;</span>
            <span>{record.material}</span>
            <span>&bull;</span>
            <span>Men {record.surface}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Nhóm hàng',
      dataIndex: 'category',
      key: 'category',
      width: 130,
      render: (cat: string) => <span className="text-xs text-text-main">{cat}</span>,
    },
    {
      title: 'Kích thước',
      key: 'dimensions',
      width: 120,
      render: (_, record) => (
        <span className="font-mono text-xs font-medium text-text-main whitespace-nowrap">
          {record.dimensions.length} &times; {record.dimensions.width} mm
        </span>
      ),
    },
    {
      title: 'Phân loại',
      dataIndex: 'grade',
      key: 'grade',
      width: 110,
      render: (grade: string) => {
        const isA1 = grade === 'A1';
        return (
          <span
            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
              isA1
                ? 'bg-brand/10 text-brand border-brand/20'
                : 'bg-bg-neutral-pill text-text-secondary border-border-divider'
            }`}
          >
            Loại {grade === 'A1' ? '1 (A1)' : grade === 'A2' ? '2 (A2)' : '3 (A3)'}
          </span>
        );
      },
    },
    {
      title: 'Quy cách',
      key: 'packaging',
      width: 170,
      render: (_, record) => {
        const boxPkg = record.packaging.find((p) => p.name === 'Hộp');
        if (!boxPkg) {
          return (
            <span className="text-status-error text-xs font-medium">Chưa có quy cách</span>
          );
        }
        return (
          <div className="text-xs text-text-main">
            <div>
              Hộp <strong>{boxPkg.factor} viên</strong> ({boxPkg.sqm} m²)
            </div>
            {boxPkg.weightKg && (
              <span className="text-[11px] text-text-muted">Trọng lượng: {boxPkg.weightKg} kg/hộp</span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tồn khả dụng (m²)',
      key: 'currentStockSqm',
      width: 160,
      sorter: (a, b) => a.currentStockSqm - b.currentStockSqm,
      render: (_, record) => {
        const hnSqm = Math.round(record.currentStockSqm * 0.7);
        const daSqm = Math.max(0, record.currentStockSqm - hnSqm);
        const boxPkg = record.packaging.find((p) => p.name === 'Hộp');
        const boxFactor = boxPkg?.factor || 4;
        const hnBoxes = Math.round(record.currentBoxes * 0.7);
        const daBoxes = Math.max(0, record.currentBoxes - hnBoxes);

        return (
          <Tooltip
            title={
              <div className="space-y-1 text-xs py-1">
                <div className="font-bold text-white border-b border-white/20 pb-1">
                  Chi tiết tồn theo kho:
                </div>
                <div className="flex justify-between gap-4">
                  <span>Kho Tổng Hà Nội:</span>
                  <span className="font-mono font-semibold">{hnSqm.toLocaleString()} m² ({hnBoxes} hộp)</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>Kho Đông Anh:</span>
                  <span className="font-mono font-semibold">{daSqm.toLocaleString()} m² ({daBoxes} hộp)</span>
                </div>
                <div className="text-[10px] text-gray-300 pt-1 border-t border-white/10">
                  Quy đổi 1 hộp = {boxFactor} viên
                </div>
              </div>
            }
          >
            <div className="cursor-help">
              <span className="font-bold text-text-main text-sm">
                {record.currentStockSqm.toLocaleString()} m²
              </span>
              <span className="block text-[11px] font-normal text-text-muted">
                ({record.currentBoxes.toLocaleString()} hộp) &bull; 2 kho
              </span>
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: 'Tồn tối thiểu',
      key: 'minStockSqm',
      width: 130,
      render: (_, record) => {
        const isLow = record.currentStockSqm < record.minStockSqm;
        return (
          <div
            className={
              isLow
                ? 'text-status-error font-bold flex items-center gap-1'
                : 'text-text-muted text-xs'
            }
          >
            {isLow && <ExclamationCircleOutlined className="text-xs" />}
            <span>{record.minStockSqm.toLocaleString()} m²</span>
          </div>
        );
      },
    },
    {
      title: 'Giá bán (đ/m²)',
      dataIndex: 'refPrice',
      key: 'refPrice',
      width: 130,
      sorter: (a, b) => a.refPrice - b.refPrice,
      render: (price: number) => (
        <span className="font-semibold text-text-main text-xs">{formatVND(price)}</span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: 'active' | 'inactive', record) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={status === 'active'}
            onChange={() => handleToggleBusiness(record)}
            size="small"
          />
          <span
            className={
              status === 'active'
                ? 'text-xs text-status-success font-semibold whitespace-nowrap'
                : 'text-xs text-text-muted whitespace-nowrap'
            }
          >
            {status === 'active' ? 'Đang bán' : 'Tạm dừng'}
          </span>
        </div>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 215,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setQuickViewProduct(record)}
            title="Xem nhanh thông số"
            leftIcon={<EyeOutlined />}
            className="!px-2 text-xs"
          >
            Xem
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/products/${record.id}`)}
            title="Chi tiết & Lịch sử"
            leftIcon={<EditOutlined />}
            className="!px-2 text-xs"
          >
            Sửa
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/products/${record.id}/packaging`)}
            title="Cấu hình quy cách đóng gói"
            leftIcon={<InboxOutlined />}
            className="!px-2 text-xs"
          >
            Quy cách
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5 p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Danh mục sản phẩm &amp; SKU
            </span>
            <span className="text-xs text-text-muted">Quản lý danh mục gạch &amp; tồn kho</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Danh Sách Sản Phẩm (Gạch Ốp Lát)
          </h1>
          <p className="text-xs text-text-secondary">
            Quản lý danh mục gạch ốp lát: khai báo SKU, cấu hình quy cách đóng gói, giá bán tham chiếu và trạng thái kinh doanh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<BarcodeOutlined />}
            onClick={() => setBarcodeModalOpen(true)}
          >
            Quét Barcode
          </Button>
          <Button
            variant="outline"
            leftIcon={<UploadOutlined />}
            onClick={() => setImportModalOpen(true)}
          >
            Nhập Excel
          </Button>
          <Button
            variant="outline"
            leftIcon={<DownloadOutlined />}
            onClick={handleExportExcel}
          >
            Xuất Excel
          </Button>
          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={() => navigate('/products/create')}
          >
            Tạo Sản Phẩm Mới
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP (60-30-10) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng SKU danh mục</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-brand">{kpiMetrics.totalSkus}</span>
            <span className="text-xs text-text-muted">mã ({kpiMetrics.activeSkus} đang bán)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tồn khả dụng toàn kho</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-brand">{kpiMetrics.totalSqm.toLocaleString()}</span>
            <span className="text-xs text-text-muted">m²</span>
          </div>
          <span className="text-[11px] text-text-muted">≈ {kpiMetrics.totalBoxes.toLocaleString()} hộp</span>
        </div>

        <div
          onClick={() => setBelowMinOnly((prev) => !prev)}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            belowMinOnly
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/50'
          }`}
        >
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Dưới tồn an toàn
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-status-error">{kpiMetrics.lowStockCount}</span>
            <span className="text-xs text-text-muted">SKU cần đặt thêm</span>
          </div>
          <span className="text-[10px] text-status-error font-medium underline">
            {belowMinOnly ? 'Đang lọc SKU thiếu' : `Nhấp để lọc ${kpiMetrics.lowStockCount} SKU thiếu`}
          </span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng giá trị tồn kho</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-text-main">{formatVND(kpiMetrics.totalValue)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Theo giá bán tham chiếu</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ xuất bán khả dụng</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-status-success">94.6%</span>
            <span className="text-xs text-text-muted">chuẩn A1/A2</span>
          </div>
          <span className="text-[11px] text-text-muted">Xuất theo kiện nguyên hộp</span>
        </div>
      </div>

      {/* Filter Card */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-3">
          {/* Main 1-Line Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2 max-w-2xl">
              <Input
                placeholder="Tìm kiếm theo mã SKU, tên mẫu gạch, barcode EAN-13..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                prefix={<SearchOutlined className="text-text-muted" />}
                allowClear
                className="!h-10 text-xs flex-1 rounded-lg"
              />
              <Button
                variant={advancedSearchOpen ? 'primary' : 'outline'}
                onClick={() => setAdvancedSearchOpen((prev) => !prev)}
                className="!h-10 px-3.5 flex items-center gap-2 shrink-0 font-medium text-xs rounded-lg"
                title="Mở bộ lọc tìm kiếm nâng cao"
              >
                <FilterOutlined />
                <span>Tìm kiếm nâng cao</span>
                {activeAdvancedCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-status-danger px-1.5 text-[11px] font-bold text-white leading-none">
                    {activeAdvancedCount}
                  </span>
                )}
                {advancedSearchOpen ? (
                  <UpOutlined className="text-[10px]" />
                ) : (
                  <DownOutlined className="text-[10px]" />
                )}
              </Button>
            </div>

            <div className="flex items-center gap-3 justify-between sm:justify-end">
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-text-muted hover:text-status-danger text-xs font-medium !px-2"
                >
                  Xoá tất cả bộ lọc
                </Button>
              )}
              <span className="text-xs text-text-muted whitespace-nowrap">
                Tìm thấy <strong className="text-brand font-bold">{filteredProducts.length}</strong> / {products.length} sản phẩm
              </span>
            </div>
          </div>

          {/* Active Filter Chips / Tags */}
          {activeAdvancedCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-divider/50">
              <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>

              {selectedCategory !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedCategory('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Nhóm: {selectedCategory}
                </Tag>
              )}

              {selectedDimension !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedDimension('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Kích thước: {selectedDimension} mm
                </Tag>
              )}

              {selectedGrade !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedGrade('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Phân loại: {selectedGrade === 'A1' ? 'Loại 1 (A1)' : selectedGrade === 'A2' ? 'Loại 2 (A2)' : 'Loại 3 (A3)'}
                </Tag>
              )}

              {selectedSupplier !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedSupplier('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Nhà cung cấp: {selectedSupplier}
                </Tag>
              )}

              {selectedStatus !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedStatus('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Trạng thái: {selectedStatus === 'active' ? 'Đang bán' : 'Tạm dừng'}
                </Tag>
              )}

              {belowMinOnly && (
                <Tag
                  closable
                  onClose={() => setBelowMinOnly(false)}
                  className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Dưới tồn tối thiểu ({kpiMetrics.lowStockCount} SKU)
                </Tag>
              )}
            </div>
          )}

          {/* Advanced Search Collapsible Panel */}
          {advancedSearchOpen && (
            <div className="mt-1 rounded-xl border border-border-divider bg-bg-neutral/40 p-4 transition-all">
              <div className="mb-3.5 flex items-center justify-between border-b border-border-divider/70 pb-2.5">
                <div className="flex items-center gap-2">
                  <FilterOutlined className="text-brand text-sm" />
                  <span className="text-xs font-bold text-text-main uppercase tracking-wide">
                    Tiêu chí lọc nâng cao
                  </span>
                  {activeAdvancedCount > 0 && (
                    <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                      Đang áp dụng {activeAdvancedCount} tiêu chí
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {activeAdvancedCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearAdvancedFilters}
                      className="text-text-muted hover:text-text-main text-xs !h-7 !px-2.5"
                    >
                      Đặt lại tiêu chí
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAdvancedSearchOpen(false)}
                    className="text-xs !h-7 !px-3 font-medium"
                  >
                    Thu gọn
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {/* 1. Nhóm hàng */}
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-text-muted">
                    Nhóm hàng gạch
                  </label>
                  <Select
                    value={selectedCategory}
                    onChange={(val) => setSelectedCategory(val as string)}
                    options={[
                      { value: 'all', label: 'Tất cả nhóm hàng' },
                      { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                      { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                      { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                      { value: 'Gạch trang trí', label: 'Gạch trang trí' },
                    ]}
                    className="w-full"
                  />
                </div>

                {/* 2. Kích thước quy cách */}
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-text-muted">
                    Kích thước quy cách
                  </label>
                  <Select
                    value={selectedDimension}
                    onChange={(val) => setSelectedDimension(val as string)}
                    options={[
                      { value: 'all', label: 'Tất cả kích thước' },
                      ...dimensionOptions.map((dim) => ({
                        value: dim,
                        label: `${dim} mm`,
                      })),
                    ]}
                    className="w-full"
                  />
                </div>

                {/* 3. Phân loại phẩm cấp */}
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-text-muted">
                    Phẩm cấp chất lượng
                  </label>
                  <Select
                    value={selectedGrade}
                    onChange={(val) => setSelectedGrade(val as string)}
                    options={[
                      { value: 'all', label: 'Tất cả phân loại' },
                      { value: 'A1', label: 'Loại 1 (A1)' },
                      { value: 'A2', label: 'Loại 2 (A2)' },
                      { value: 'A3', label: 'Loại 3 (A3)' },
                    ]}
                    className="w-full"
                  />
                </div>

                {/* 4. Nhà cung cấp */}
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-text-muted">
                    Nhà cung cấp
                  </label>
                  <Select
                    value={selectedSupplier}
                    onChange={(val) => setSelectedSupplier(val as string)}
                    options={[
                      { value: 'all', label: 'Tất cả nhà cung cấp' },
                      ...supplierOptions.map((sup) => ({
                        value: sup,
                        label: sup,
                      })),
                    ]}
                    className="w-full"
                  />
                </div>

                {/* 5. Trạng thái kinh doanh */}
                <div>
                  <label className="block mb-1 text-[11px] font-semibold text-text-muted">
                    Trạng thái kinh doanh
                  </label>
                  <Select
                    value={selectedStatus}
                    onChange={(val) => setSelectedStatus(val as string)}
                    options={[
                      { value: 'all', label: 'Tất cả trạng thái' },
                      { value: 'active', label: 'Đang bán' },
                      { value: 'inactive', label: 'Tạm dừng' },
                    ]}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Dưới tồn tối thiểu */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border-divider/50 pt-3">
                <Checkbox
                  checked={belowMinOnly}
                  onChange={(e) => setBelowMinOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1">
                    <ExclamationCircleOutlined /> Chỉ hiện SKU dưới tồn tối thiểu ({kpiMetrics.lowStockCount} SKU)
                  </span>
                </Checkbox>
                <span className="text-[11px] text-text-muted italic">
                  Các tiêu chí lọc được cập nhật ngay lập tức vào bảng dữ liệu bên dưới
                </span>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Products Table */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<TileProductDetail>
          columns={columns}
          dataSource={filteredProducts}
          rowKey="id"
          pagination={{ pageSize: 10, showTotal: (total) => `Tổng cộng ${total} sản phẩm` }}
          scroll={{ x: 1680 }}
          locale={{
            emptyText: (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-text-main">
                  {hasActiveFilters
                    ? 'Không tìm thấy sản phẩm phù hợp với bộ lọc'
                    : 'Chưa có sản phẩm nào trong hệ thống'}
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  {hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAllFilters}>
                      Xoá bộ lọc
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate('/products/create')}
                    >
                      + Tạo sản phẩm đầu tiên
                    </Button>
                  )}
                </div>
              </div>
            ),
          }}
        />
      </Card>

      {/* QUICK VIEW DRAWER / MODAL */}
      <Dialog
        open={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
        title={
          quickViewProduct ? (
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
                {quickViewProduct.sku}
              </span>
              <span className="text-sm font-bold text-text-main truncate max-w-sm">
                {quickViewProduct.name}
              </span>
            </div>
          ) : (
            'Xem nhanh sản phẩm'
          )
        }
        width={720}
        footer={
          <div className="flex justify-between items-center w-full pt-2 border-t border-border-divider">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (quickViewProduct) navigate(`/products/${quickViewProduct.id}/packaging`);
              }}
            >
              Cấu hình đóng gói
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setQuickViewProduct(null)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (quickViewProduct) navigate(`/products/${quickViewProduct.id}`);
                }}
              >
                Mở trang chi tiết đầy đủ &rarr;
              </Button>
            </div>
          </div>
        }
      >
        {quickViewProduct && (
          <div className="space-y-4 py-2 text-xs">
            {/* Top specs grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider">
              <div>
                <span className="text-[11px] text-text-muted">Kích thước:</span>
                <div className="font-bold text-text-main font-mono">
                  {quickViewProduct.dimensions.length}×{quickViewProduct.dimensions.width} mm
                </div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Chất liệu / Bề mặt:</span>
                <div className="font-semibold text-text-main">
                  {quickViewProduct.material} &bull; {quickViewProduct.surface}
                </div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Phân loại phẩm cấp:</span>
                <div className="font-bold text-brand">Loại {quickViewProduct.grade}</div>
              </div>
              <div>
                <span className="text-[11px] text-text-muted">Giá bán tham chiếu:</span>
                <div className="font-bold text-text-main">{formatVND(quickViewProduct.refPrice)}</div>
              </div>
            </div>

            {/* Packaging and conversions */}
            <div className="border border-border-divider rounded-xl p-3.5 space-y-2">
              <div className="font-bold text-text-main text-xs uppercase tracking-wide">
                Hệ số quy cách đóng gói:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {quickViewProduct.packaging.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="p-2.5 rounded-lg border border-border-divider bg-white flex flex-col justify-between"
                  >
                    <div>
                      <span className="font-bold text-brand">{pkg.name}</span>
                      <div className="text-xs text-text-main mt-0.5">
                        {pkg.factor} Viên = <strong>{pkg.sqm} m²</strong>
                      </div>
                    </div>
                    {pkg.weightKg && (
                      <span className="text-[11px] text-text-muted mt-1">Trọng lượng: {pkg.weightKg} kg</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Lots in Warehouse */}
            <div className="border border-border-divider rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-text-main text-xs uppercase tracking-wide">
                  Các lô hàng đang lưu kho:
                </span>
                <span className="text-[11px] text-text-muted">
                  Kho chỉ xuất nguyên hộp &bull; Cấm trộn tone màu
                </span>
              </div>
              {lots.filter((l) => l.productId === quickViewProduct.id).length === 0 ? (
                <p className="text-xs text-text-muted py-2">Hiện chưa có lô hàng nào cho mã này.</p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {lots
                    .filter((l) => l.productId === quickViewProduct.id)
                    .map((lot: TileLot) => (
                      <div
                        key={lot.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-bg-neutral-pill border border-border-divider text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-brand">{lot.lotNumber}</span>
                          <span className="text-text-secondary">
                            Tone: <strong>{lot.colorTone}</strong> &bull; Cỡ: <strong>{lot.calibre}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-text-muted">{lot.warehouseName}</span>
                          <span className="font-bold text-text-main">
                            {lot.remainingSqm.toLocaleString()} m² ({lot.remainingBoxes} hộp)
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* BARCODE SCANNER MODAL */}
      <Dialog
        open={barcodeModalOpen}
        onClose={() => {
          setBarcodeModalOpen(false);
          setScanResultProduct(null);
          setScannedBarcode('');
        }}
        title="Quét Barcode / Mã Vạch Sản Phẩm"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button
              variant="outline"
              onClick={() => {
                setBarcodeModalOpen(false);
                setScanResultProduct(null);
              }}
            >
              Đóng
            </Button>
            {scanResultProduct && (
              <Button
                variant="primary"
                onClick={() => {
                  setBarcodeModalOpen(false);
                  navigate(`/products/${scanResultProduct.id}`);
                }}
              >
                Mở chi tiết sản phẩm &rarr;
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          {/* Simulated Scanner Viewfinder */}
          <div className="relative h-44 rounded-xl bg-slate-900 border-2 border-dashed border-brand/50 flex flex-col items-center justify-center overflow-hidden">
            <div className="w-56 h-28 border-2 border-brand rounded-lg relative flex items-center justify-center">
              {/* Laser animation bar */}
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-status-error shadow-[0_0_8px_#ef4444]" />
              <QrcodeOutlined className="text-4xl text-white/30" />
            </div>
            <p className="mt-2 text-white/70 text-[11px]">
              Đang giả lập camera quét mã vạch (EAN-13, GS1)
            </p>
          </div>

          {/* Quick Input Barcode */}
          <div className="space-y-1.5">
            <label className="font-semibold text-text-main">
              Hoặc nhập mã vạch EAN-13 / SKU bằng bàn phím hoặc súng quét:
            </label>
            <div className="flex gap-2">
              <Input
                placeholder="Nhập mã barcode (VD: 893500123456 hoặc GK-PRI-600600-A1-01)..."
                value={scannedBarcode}
                onChange={(e) => setScannedBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleBarcodeSearch(scannedBarcode);
                }}
                prefix={<BarcodeOutlined className="text-text-muted" />}
              />
              <Button
                variant="primary"
                onClick={() => handleBarcodeSearch(scannedBarcode)}
              >
                Tra cứu
              </Button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span>Mã mẫu thử nghiệm:</span>
              <Button
                variant="link"
                size="sm"
                className="!h-auto !min-h-0 !p-0 font-mono text-[11px] underline"
                onClick={() => handleBarcodeSearch('893500123456')}
              >
                893500123456
              </Button>
              <span>&bull;</span>
              <Button
                variant="link"
                size="sm"
                className="!h-auto !min-h-0 !p-0 font-mono text-[11px] underline"
                onClick={() => handleBarcodeSearch('893500123458')}
              >
                893500123458
              </Button>
            </div>
          </div>

          {/* Scan result display */}
          {scanResultProduct && (
            <div className="p-3 bg-brand-light rounded-xl border border-brand/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-brand">Đã tìm thấy sản phẩm!</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white text-brand border border-brand/20">
                  Loại {scanResultProduct.grade}
                </span>
              </div>
              <div className="font-semibold text-text-main text-sm">{scanResultProduct.name}</div>
              <div className="text-xs text-text-secondary flex justify-between">
                <span>SKU: <strong className="font-mono">{scanResultProduct.sku}</strong></span>
                <span>Tồn khả dụng: <strong>{scanResultProduct.currentStockSqm.toLocaleString()} m²</strong></span>
              </div>
            </div>
          )}
        </div>
      </Dialog>

      {/* Confirmation Modal when turning off business with remaining stock */}
      <Dialog
        open={confirmToggleModal.open}
        onClose={() => setConfirmToggleModal({ open: false, product: null })}
        title="Xác nhận ngừng kinh doanh"
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button
              variant="outline"
              onClick={() => setConfirmToggleModal({ open: false, product: null })}
            >
              Huỷ
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                confirmToggleModal.product && executeToggle(confirmToggleModal.product.id)
              }
            >
              Xác nhận ngừng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs text-text-main">
          <p className="font-semibold text-status-error flex items-center gap-2">
            <ExclamationCircleOutlined className="text-base" />
            Cảnh báo tồn kho còn lại!
          </p>
          <p>
            Sản phẩm <strong>{confirmToggleModal.product?.name}</strong> ({confirmToggleModal.product?.sku}) hiện vẫn còn tồn{' '}
            <strong>{confirmToggleModal.product?.currentStockSqm.toLocaleString()} m²</strong> ({confirmToggleModal.product?.currentBoxes} hộp).
          </p>
          <p className="text-text-secondary">
            Ngừng kinh doanh sẽ <strong>chặn tạo đơn mua / nhập kho mới</strong>, nhưng hệ thống vẫn cho phép kho xuất bán hết số lượng tồn hiện có.
          </p>
        </div>
      </Dialog>

      {/* Modal Import Excel with 2-Stage Verification */}
      <Dialog
        open={importModalOpen}
        onClose={() => {
          setImportModalOpen(false);
          setImportFileChosen(false);
        }}
        title="Nhập Danh Mục Sản Phẩm Từ Excel"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider w-full">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<DownloadOutlined />}
              onClick={() => message.info('Đang tải file mẫu: mau_nhap_san_pham_wmsd.xlsx')}
            >
              Tải file mẫu Excel
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setImportModalOpen(false);
                  setImportFileChosen(false);
                }}
              >
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!importFileChosen}
                onClick={() => {
                  message.success('Đã import thành công 15 sản phẩm hợp lệ vào hệ thống!');
                  setImportModalOpen(false);
                  setImportFileChosen(false);
                }}
              >
                Nhập 15 dòng hợp lệ
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          <p className="text-text-secondary">
            Hệ thống sẽ đối chiếu mã SKU, phân loại phẩm cấp (A1/A2/A3), kiểm tra quy cách đóng gói và độ dày.
          </p>

          <div
            onClick={() => setImportFileChosen(true)}
            className="cursor-pointer border-2 border-dashed border-border-divider hover:border-brand rounded-xl p-5 text-center transition-colors bg-bg-neutral-pill"
          >
            <UploadOutlined className="text-2xl text-brand mb-1.5" />
            <p className="font-semibold text-text-main">
              {importFileChosen ? 'danh_sach_gach_prime_2026.xlsx' : 'Nhấn để chọn file hoặc kéo thả tệp Excel vào đây'}
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Hỗ trợ tệp .xlsx, .xls tối đa 10MB (17 dòng dữ liệu được phát hiện)
            </p>
          </div>

          {importFileChosen && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b border-border-divider pb-2">
                <Button
                  variant={importActiveTab === 'valid' ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setImportActiveTab('valid')}
                  leftIcon={<CheckCircleOutlined />}
                >
                  Dữ liệu hợp lệ (15 dòng)
                </Button>
                <Button
                  variant={importActiveTab === 'errors' ? 'danger' : 'ghost'}
                  size="sm"
                  onClick={() => setImportActiveTab('errors')}
                  leftIcon={<CloseCircleOutlined />}
                  className={importActiveTab === 'errors' ? '' : 'text-status-error hover:bg-status-error/10'}
                >
                  Dòng lỗi / cảnh báo (2 dòng)
                </Button>
              </div>

              {importActiveTab === 'valid' ? (
                <div className="bg-white border border-border-divider rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between font-semibold text-text-main">
                    <span>Xem trước mẫu dữ liệu hợp lệ:</span>
                    <span className="text-brand font-mono">15/17 dòng</span>
                  </div>
                  <div className="text-[11px] text-text-secondary space-y-1">
                    <div>&bull; <strong>GK-PRI-600600-A1-09</strong>: Gạch lát Prime Vân Mây 600×600 (Hộp 4 viên = 1.44 m²)</div>
                    <div>&bull; <strong>GK-VIG-300600-A1-12</strong>: Gạch ốp Viglacera Trắng Trơn 300×600 (Hộp 8 viên = 1.44 m²)</div>
                    <div>&bull; <strong>GK-DONG-800800-A1-05</strong>: Gạch Đồng Tâm Hoàng Gia 800×800 (Hộp 3 viên = 1.92 m²)</div>
                  </div>
                </div>
              ) : (
                <div className="bg-status-error/5 border border-status-error/20 rounded-lg p-3 space-y-2">
                  <div className="flex justify-between font-semibold text-status-error">
                    <span>Chi tiết các dòng không hợp lệ:</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => message.info('Đang tải danh sách lỗi: loi_import_dong_7_14.xlsx')}
                    >
                      Tải file lỗi
                    </Button>
                  </div>
                  <div className="text-[11px] space-y-1 text-text-main">
                    <div className="p-1.5 bg-white rounded border border-status-error/20">
                      <strong>Dòng 7: SKU GK-VIG-300600-A1</strong> &bull; Lỗi: Thiếu quy cách đóng gói (Số viên/hộp = 0).
                    </div>
                    <div className="p-1.5 bg-white rounded border border-status-error/20">
                      <strong>Dòng 14: SKU GK-PRI-800800-A2</strong> &bull; Lỗi: Độ dày không hợp lệ (-9mm).
                    </div>
                  </div>
                  <p className="text-[11px] text-text-muted italic">
                    Hệ thống cho phép nạp 15 dòng hợp lệ và bỏ qua 2 dòng lỗi này để xử lý sau.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
};
