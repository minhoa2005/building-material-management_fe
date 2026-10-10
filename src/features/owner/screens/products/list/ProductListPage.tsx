import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarcodeOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  ExportOutlined,
  EyeOutlined,
  InboxOutlined,
  PlusOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  SearchFilterInput,
  Switch,
  Table,
  Tag,
  Tooltip,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useCurrentRole } from '@shared/hooks';
import { downloadCsv } from '@shared/lib/download';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileProductDetail } from '@features/owner/ownerTypes';
import {
  ProductBarcodeModal,
  ProductImportModal,
  ProductKpiStrip,
  ProductQuickViewDrawer,
  ProductSearchDrawer,
  ProductToggleStatusModal,
} from './components';

export const ProductListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentRole = useCurrentRole();
  const isAccountant = currentRole === 'accountant';
  const isSales = currentRole === 'sales';
  const isWarehouse = currentRole === 'warehouse';
  const canManage = currentRole === 'owner';
  const latestPurchases = useMemo(() => {
    const latest: Record<string, { unitPrice: number; supplierName: string }> = {};
    const orders = purchaseOrderStore.getOrders()
      .filter((order) => order.status !== 'draft' && order.status !== 'cancelled')
      .sort((a, b) => b.orderedAt.localeCompare(a.orderedAt));
    orders.forEach((order) => order.items.forEach((item) => {
      latest[item.productId] ??= { unitPrice: item.unitPrice, supplierName: order.supplierName };
    }));
    return latest;
  }, []);

  // Load products state
  const [products, setProducts] = useState<TileProductDetail[]>(() => ownerStore.getProducts());
  const lots = useMemo(() => ownerStore.getLots(), []);

  // Search & Filter state (300ms debounce on text/barcode search)
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDimension, setSelectedDimension] = useState<string>('all');
  const [selectedSurface, setSelectedSurface] = useState<string>('all');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('all');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [belowMinOnly, setBelowMinOnly] = useState<boolean>(() => {
    return searchParams.get('belowMin') === 'true';
  });
  const [inStockOnly, setInStockOnly] = useState<boolean>(() => isSales);
  const [activeOnly, setActiveOnly] = useState<boolean>(() => isSales);
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);

  // Multi-selection state for Sales
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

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

  // Draft filter state for AdvancedSearchDrawer
  const [draftCategory, setDraftCategory] = useState<string>('all');
  const [draftDimension, setDraftDimension] = useState<string>('all');
  const [draftSurface, setDraftSurface] = useState<string>('all');
  const [draftMaterial, setDraftMaterial] = useState<string>('all');
  const [draftGrade, setDraftGrade] = useState<string>('all');
  const [draftSupplier, setDraftSupplier] = useState<string>('all');
  const [draftStatus, setDraftStatus] = useState<string>('all');
  const [draftBelowMin, setDraftBelowMin] = useState<boolean>(false);
  const [draftInStockOnly, setDraftInStockOnly] = useState<boolean>(() => isSales);
  const [draftActiveOnly, setDraftActiveOnly] = useState<boolean>(() => isSales);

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
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const matchSku = p.sku.toLowerCase().includes(q);
        const matchName = p.name.toLowerCase().includes(q);
        const matchBarcode = p.barcode?.toLowerCase().includes(q);
        if (!matchSku && !matchName && !matchBarcode) return false;
      }

      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;

      if (selectedDimension !== 'all') {
        const dimStr = `${p.dimensions.length}×${p.dimensions.width}`;
        if (dimStr !== selectedDimension) return false;
      }

      if (selectedSurface !== 'all' && p.surface !== selectedSurface) return false;

      if (selectedMaterial !== 'all' && p.material !== selectedMaterial) return false;

      if (selectedGrade !== 'all' && p.grade !== selectedGrade) return false;

      if (selectedSupplier !== 'all' && p.defaultSupplier !== selectedSupplier) return false;

      if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;

      if (belowMinOnly && p.currentStockSqm >= p.minStockSqm) return false;

      if (inStockOnly && p.currentStockSqm <= 0) return false;

      if (activeOnly && p.status !== 'active') return false;

      return true;
    });
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedDimension,
    selectedSurface,
    selectedMaterial,
    selectedGrade,
    selectedSupplier,
    selectedStatus,
    belowMinOnly,
    inStockOnly,
    activeOnly,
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

  const executeToggle = useCallback((productId: string) => {
    if (!canManage) return;
    const updated = ownerStore.toggleProductStatus(productId);
    if (updated) {
      setProducts(ownerStore.getProducts());
      message.success(
        `Đã ${updated.status === 'active' ? 'bật lại kinh doanh' : 'ngừng kinh doanh'} cho SKU ${updated.sku}`,
      );
    }
    setConfirmToggleModal({ open: false, product: null });
  }, [canManage]);

  const handleToggleBusiness = useCallback((product: TileProductDetail) => {
    if (!canManage) return;
    if (product.status === 'active' && product.currentStockSqm > 0) {
      setConfirmToggleModal({ open: true, product });
    } else {
      executeToggle(product.id);
    }
  }, [canManage, executeToggle]);

  const handleExportExcel = useCallback(() => {
    downloadCsv([
      ['Mã SP', 'Tên mẫu', 'Nhóm hàng', 'Kích thước', 'Phân loại', 'Quy cách', 'Giá mua gần nhất (đ/m²)', 'NCC gần nhất', 'Trạng thái'],
      ...filteredProducts.map((product) => {
        const box = product.packaging.find((pkg) => pkg.name === 'Hộp');
        return [product.sku, product.name, product.category, `${product.dimensions.length} × ${product.dimensions.width} mm`, product.grade,
          box ? `Hộp ${box.factor} viên · ${box.sqm} m²` : 'Chưa có quy cách', latestPurchases[product.id]?.unitPrice ?? '',
          latestPurchases[product.id]?.supplierName ?? '', product.status === 'active' ? 'Đang kinh doanh' : 'Ngừng'];
      }),
    ], 'san-pham.csv');
  }, [filteredProducts, latestPurchases]);

  const clearAllFilters = useCallback(() => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedDimension('all');
    setSelectedSurface('all');
    setSelectedMaterial('all');
    setSelectedGrade('all');
    setSelectedSupplier('all');
    setSelectedStatus('all');
    setBelowMinOnly(false);
    setInStockOnly(isSales);
    setActiveOnly(isSales);
    setDraftCategory('all');
    setDraftDimension('all');
    setDraftSurface('all');
    setDraftMaterial('all');
    setDraftGrade('all');
    setDraftSupplier('all');
    setDraftStatus('all');
    setDraftBelowMin(false);
    setDraftInStockOnly(isSales);
    setDraftActiveOnly(isSales);
  }, [isSales]);

  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftCategory(selectedCategory);
    setDraftDimension(selectedDimension);
    setDraftSurface(selectedSurface);
    setDraftMaterial(selectedMaterial);
    setDraftGrade(selectedGrade);
    setDraftSupplier(selectedSupplier);
    setDraftStatus(selectedStatus);
    setDraftBelowMin(belowMinOnly);
    setDraftInStockOnly(inStockOnly);
    setDraftActiveOnly(activeOnly);
    setAdvancedSearchOpen(true);
  }, [
    selectedCategory,
    selectedDimension,
    selectedSurface,
    selectedMaterial,
    selectedGrade,
    selectedSupplier,
    selectedStatus,
    belowMinOnly,
    inStockOnly,
    activeOnly,
  ]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setSelectedCategory(draftCategory);
    setSelectedDimension(draftDimension);
    setSelectedSurface(draftSurface);
    setSelectedMaterial(draftMaterial);
    setSelectedGrade(draftGrade);
    setSelectedSupplier(draftSupplier);
    setSelectedStatus(draftStatus);
    setBelowMinOnly(draftBelowMin);
    setInStockOnly(draftInStockOnly);
    setActiveOnly(draftActiveOnly);
    setAdvancedSearchOpen(false);
  }, [
    draftCategory,
    draftDimension,
    draftSurface,
    draftMaterial,
    draftGrade,
    draftSupplier,
    draftStatus,
    draftBelowMin,
    draftInStockOnly,
    draftActiveOnly,
  ]);

  const handleResetAdvancedSearch = useCallback(() => {
    setSelectedCategory('all');
    setSelectedDimension('all');
    setSelectedSurface('all');
    setSelectedMaterial('all');
    setSelectedGrade('all');
    setSelectedSupplier('all');
    setSelectedStatus('all');
    setBelowMinOnly(false);
    setInStockOnly(isSales);
    setActiveOnly(isSales);
    setDraftCategory('all');
    setDraftDimension('all');
    setDraftSurface('all');
    setDraftMaterial('all');
    setDraftGrade('all');
    setDraftSupplier('all');
    setDraftStatus('all');
    setDraftBelowMin(false);
    setDraftInStockOnly(isSales);
    setDraftActiveOnly(isSales);
  }, [isSales]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'all') count++;
    if (selectedDimension !== 'all') count++;
    if (selectedSurface !== 'all') count++;
    if (selectedMaterial !== 'all') count++;
    if (selectedGrade !== 'all') count++;
    if (selectedSupplier !== 'all') count++;
    if (selectedStatus !== 'all') count++;
    if (belowMinOnly) count++;
    if (isSales ? !inStockOnly : inStockOnly) count++;
    if (isSales ? !activeOnly : activeOnly) count++;
    return count;
  }, [
    selectedCategory,
    selectedDimension,
    selectedSurface,
    selectedMaterial,
    selectedGrade,
    selectedSupplier,
    selectedStatus,
    belowMinOnly,
    inStockOnly,
    activeOnly,
    isSales,
  ]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  }, []);

  const handleBarcodeSearch = useCallback((code: string) => {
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
  }, [products]);

  // Columns definition according to M-O02 and M-K02
  const columns: ColumnsType<TileProductDetail> = useMemo(
    () => {
      if (isAccountant) {
        return [
          {
            title: 'Mã · Tên sản phẩm', key: 'product', width: 270,
            sorter: (a, b) => a.sku.localeCompare(b.sku),
            render: (_, record) => (
              <Button variant="link" onClick={() => navigate(`/products/${record.id}`)} className="!h-auto !p-0 text-left whitespace-normal">
                <span><strong className="block font-mono">{record.sku}</strong>{record.name}</span>
              </Button>
            ),
          },
          { title: 'Nhóm hàng', dataIndex: 'category', key: 'category', width: 130 },
          {
            title: 'Kích thước · Phân loại', key: 'dimensions', width: 160,
            render: (_, record) => <span>{record.dimensions.length} × {record.dimensions.width} mm<br />{record.grade}</span>,
          },
          {
            title: 'Quy cách', key: 'packaging', width: 170,
            render: (_, record) => {
              const box = record.packaging.find((pkg) => pkg.name === 'Hộp');
              return box ? `Hộp ${box.factor} viên · ${box.sqm} m²` : 'Chưa có quy cách';
            },
          },
          {
            title: 'Giá mua gần nhất (đ/m²)', key: 'purchasePrice', width: 170, align: 'right',
            sorter: (a, b) => (latestPurchases[a.id]?.unitPrice ?? 0) - (latestPurchases[b.id]?.unitPrice ?? 0),
            render: (_, record) => latestPurchases[record.id] ? formatVND(latestPurchases[record.id].unitPrice) : '—',
          },
          {
            title: 'NCC gần nhất', key: 'supplier', width: 190,
            render: (_, record) => latestPurchases[record.id]?.supplierName ?? '—',
          },
          {
            title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 150,
            render: (status: string) => <Tag color={status === 'active' ? undefined : 'default'}>{status === 'active' ? 'Đang kinh doanh' : 'Ngừng'}</Tag>,
          },
        ];
      }

      if (isWarehouse) {
        return [
          {
            title: 'Mã SP',
            dataIndex: 'sku',
            key: 'sku',
            width: 140,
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
            title: 'Tên mẫu',
            dataIndex: 'name',
            key: 'name',
            width: 250,
            render: (name: string, record) => (
              <div>
                <span
                  onClick={() => navigate(`/products/${record.id}`)}
                  className="font-semibold text-text-main hover:text-brand cursor-pointer hover:underline text-xs block"
                >
                  {name}
                </span>
                <span className="text-[11px] text-text-muted">{record.brand}</span>
              </div>
            ),
          },
          {
            title: 'Nhóm hàng',
            dataIndex: 'category',
            key: 'category',
            width: 140,
          },
          {
            title: 'Kích thước',
            key: 'dimensions',
            width: 130,
            render: (_, record) => (
              <span className="font-mono text-xs font-medium text-text-main whitespace-nowrap">
                {record.dimensions.length} × {record.dimensions.width} mm
              </span>
            ),
          },
          {
            title: 'Phân loại',
            dataIndex: 'grade',
            key: 'grade',
            width: 110,
            render: (grade: string) => (
              <span
                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
                  grade === 'A1'
                    ? 'bg-brand/10 text-brand border-brand/20'
                    : 'bg-bg-neutral-pill text-text-secondary border-border-divider'
                }`}
              >
                Loại {grade === 'A1' ? '1 (A1)' : grade === 'A2' ? '2 (A2)' : '3 (A3)'}
              </span>
            ),
          },
          {
            title: 'Quy cách',
            key: 'packaging',
            width: 170,
            render: (_, record) => {
              const boxPkg = record.packaging.find((p) => p.name === 'Hộp');
              if (!boxPkg) return <span className="text-text-muted text-xs">Chưa có quy cách</span>;
              return (
                <div className="text-xs text-text-main">
                  Hộp <strong>{boxPkg.factor} viên</strong> · {boxPkg.sqm} m²
                </div>
              );
            },
          },
          {
            title: 'Tổng tồn khả dụng',
            key: 'currentStockSqm',
            width: 170,
            sorter: (a, b) => a.currentStockSqm - b.currentStockSqm,
            render: (_, record) => (
              <div className="text-xs">
                <span className="font-bold text-text-main text-sm">
                  {record.currentStockSqm.toLocaleString()} m²
                </span>
                <span className="block text-[11px] font-normal text-text-muted">
                  ({record.currentBoxes.toLocaleString()} hộp)
                </span>
              </div>
            ),
          },
          {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            width: 130,
            render: (status: 'active' | 'inactive') => (
              <Tag color={status === 'active' ? 'success' : 'default'}>
                {status === 'active' ? 'Đang kinh doanh' : 'Ngừng'}
              </Tag>
            ),
          },
        ];
      }

      if (isSales) {
        return [
          {
            title: 'Mã SP',
            dataIndex: 'sku',
            key: 'sku',
            width: 140,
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
            width: 250,
            render: (name: string, record) => (
              <div>
                <span
                  onClick={() => navigate(`/products/${record.id}`)}
                  className="font-semibold text-text-main hover:text-brand cursor-pointer hover:underline text-xs block"
                >
                  {name}
                </span>
                <span className="text-[11px] text-text-muted">{record.brand}</span>
              </div>
            ),
          },
          {
            title: 'Kích thước',
            key: 'dimensions',
            width: 120,
            render: (_, record) => (
              <span className="font-mono text-xs font-medium text-text-main whitespace-nowrap">
                {record.dimensions.length} × {record.dimensions.width} mm
              </span>
            ),
          },
          {
            title: 'Bề mặt / Chất liệu',
            key: 'surfaceMaterial',
            width: 160,
            render: (_, record) => (
              <span className="text-xs text-text-main">
                Men {record.surface} · {record.material}
              </span>
            ),
          },
          {
            title: 'Phân loại',
            dataIndex: 'grade',
            key: 'grade',
            width: 110,
            render: (grade: string) => (
              <span
                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap ${
                  grade === 'A1'
                    ? 'bg-brand/10 text-brand border-brand/20'
                    : 'bg-bg-neutral-pill text-text-secondary border-border-divider'
                }`}
              >
                Loại {grade === 'A1' ? '1 (A1)' : grade === 'A2' ? '2 (A2)' : '3 (A3)'}
              </span>
            ),
          },
          {
            title: 'Quy cách',
            key: 'packaging',
            width: 160,
            render: (_, record) => {
              const boxPkg = record.packaging.find((p) => p.name === 'Hộp');
              if (!boxPkg) return <span className="text-text-muted text-xs">Chưa có quy cách</span>;
              return (
                <div className="text-xs text-text-main">
                  Hộp <strong>{boxPkg.factor} viên</strong> ({boxPkg.sqm} m²)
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
                      ({record.currentBoxes.toLocaleString()} hộp) · 2 kho
                    </span>
                  </div>
                </Tooltip>
              );
            },
          },
          {
            title: 'Lô lớn nhất',
            key: 'largestLot',
            width: 170,
            render: (_, record) => {
              const productLots = lots.filter(
                (l) => l.productId === record.id && l.qualityStatus !== 'quarantine',
              );
              const largestLot = [...productLots].sort((a, b) => b.remainingSqm - a.remainingSqm)[0];
              if (!largestLot) return <span className="text-text-muted text-xs">—</span>;
              return (
                <div className="text-xs">
                  <span className="font-mono font-bold text-text-main">{largestLot.lotNumber}</span>
                  <span className="text-text-muted text-[11px] ml-1">({largestLot.colorTone})</span>
                  <div className="text-brand font-semibold">{largestLot.remainingSqm.toLocaleString()} m²</div>
                </div>
              );
            },
          },
          {
            title: 'Giá đ/m²',
            dataIndex: 'refPrice',
            key: 'refPrice',
            width: 130,
            align: 'right',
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
            render: (status: 'active' | 'inactive') => (
              <Tag color={status === 'active' ? 'success' : 'default'}>
                {status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
              </Tag>
            ),
          },
          {
            title: 'Thao tác',
            key: 'actions',
            width: 130,
            render: (_, record) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/issue-requests/create?productId=${record.id}`)}
                className="text-brand text-xs !px-2"
                leftIcon={<ExportOutlined />}
              >
                Tạo YCXK
              </Button>
            ),
          },
        ];
      }

      return [
      {
        title: 'Mã SP',
        dataIndex: 'sku',
        key: 'sku',
        width: 140,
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
            {canManage && <Switch
              checked={status === 'active'}
              onChange={() => handleToggleBusiness(record)}
              size="small"
            />}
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
        width: 270,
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
            {canManage && <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/products/${record.id}?mode=edit`)}
              title="Chi tiết & Lịch sử"
              leftIcon={<EditOutlined />}
              className="!px-2 text-xs"
            >
              Sửa
            </Button>}
            {canManage && <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/products/${record.id}/packaging`)}
              title="Cấu hình quy cách đóng gói"
              leftIcon={<InboxOutlined />}
              className="!px-2 text-xs"
            >
              Quy cách
            </Button>}
          </div>
        ),
      },
      ];
    },
    [isAccountant, isSales, isWarehouse, lots, canManage, latestPurchases, navigate, formatVND, handleToggleBusiness],
  );

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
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
            {isSales && selectedRowKeys.length > 0 && (
              <Button
                variant="primary"
                leftIcon={<ExportOutlined />}
                onClick={() =>
                  navigate(`/issue-requests/create?productIds=${selectedRowKeys.join(',')}`)
                }
              >
                Thêm vào yêu cầu xuất ({selectedRowKeys.length})
              </Button>
            )}
            {!isAccountant && (
              <Button
                variant="outline"
                leftIcon={<BarcodeOutlined />}
                onClick={() => setBarcodeModalOpen(true)}
              >
                Quét Barcode
              </Button>
            )}
            {canManage && (
              <Button
                variant="outline"
                leftIcon={<UploadOutlined />}
                onClick={() => setImportModalOpen(true)}
              >
                Nhập Excel
              </Button>
            )}
            <Button
              variant="outline"
              leftIcon={<DownloadOutlined />}
              onClick={handleExportExcel}
            >
              Xuất Excel
            </Button>
            {canManage && (
              <Button
                variant="primary"
                leftIcon={<PlusOutlined />}
                onClick={() => navigate('/products/create')}
              >
                Tạo Sản Phẩm Mới
              </Button>
            )}
          </div>
        </div>

        {/* KPI METRIC STRIP (60-30-10) */}
        <ProductKpiStrip
          kpiMetrics={kpiMetrics}
          belowMinOnly={belowMinOnly}
          onToggleBelowMin={() => setBelowMinOnly((prev) => !prev)}
          formatVND={formatVND}
        />

        {/* Filter Card */}
        <Card className="border-border-divider">
          <div className="flex flex-col gap-3">
            {/* Main Toolbar: Left = Info & Clear, Right = SearchFilterInput */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-text-muted whitespace-nowrap">
                  Tìm thấy <strong className="text-brand font-bold">{filteredProducts.length}</strong> / {products.length} sản phẩm
                </span>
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
              </div>

              <div className="flex items-center justify-end">
                <div className="w-full sm:w-[380px]">
                  <SearchFilterInput
                    placeholder="Tìm theo mã SKU, tên mẫu gạch, barcode..."
                    value={searchInput}
                    onChange={setSearchInput}
                    onOpenFilter={handleOpenAdvancedSearch}
                    hasActiveFilter={activeAdvancedCount > 0}
                    width="100%"
                  />
                </div>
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

                {selectedSurface !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedSurface('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Bề mặt: Men {selectedSurface}
                  </Tag>
                )}

                {selectedMaterial !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedMaterial('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Chất liệu: {selectedMaterial}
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

                {inStockOnly && (
                  <Tag
                    closable
                    onClose={() => setInStockOnly(false)}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Chỉ còn hàng khả dụng
                  </Tag>
                )}

                {activeOnly && (
                  <Tag
                    closable
                    onClose={() => setActiveOnly(false)}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Đang kinh doanh
                  </Tag>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Advanced Search Drawer */}
        <ProductSearchDrawer
          open={advancedSearchOpen}
          onClose={() => setAdvancedSearchOpen(false)}
          onApply={handleApplyAdvancedSearch}
          onReset={handleResetAdvancedSearch}
          draftCategory={draftCategory}
          setDraftCategory={setDraftCategory}
          draftDimension={draftDimension}
          setDraftDimension={setDraftDimension}
          draftSurface={draftSurface}
          setDraftSurface={setDraftSurface}
          draftMaterial={draftMaterial}
          setDraftMaterial={setDraftMaterial}
          draftGrade={draftGrade}
          setDraftGrade={setDraftGrade}
          draftSupplier={draftSupplier}
          setDraftSupplier={setDraftSupplier}
          draftStatus={draftStatus}
          setDraftStatus={setDraftStatus}
          draftBelowMin={draftBelowMin}
          setDraftBelowMin={setDraftBelowMin}
          draftInStockOnly={draftInStockOnly}
          setDraftInStockOnly={setDraftInStockOnly}
          draftActiveOnly={draftActiveOnly}
          setDraftActiveOnly={setDraftActiveOnly}
          dimensionOptions={dimensionOptions}
          supplierOptions={supplierOptions}
          lowStockCount={kpiMetrics.lowStockCount}
          isSales={isSales}
        />

        {/* Products Table */}
        <Card className="border-border-divider p-0 overflow-hidden">
          <Table<TileProductDetail>
            columns={columns}
            dataSource={filteredProducts}
            rowKey="id"
            rowSelection={
              isSales
                ? {
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys(keys),
                  }
                : undefined
            }
            pagination={{ pageSize: 10, showTotal: (total) => `Tổng cộng ${total} sản phẩm` }}
            scroll={{ x: 'max-content' }}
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
                    ) : !isAccountant && !isSales ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate('/products/create')}
                      >
                        + Tạo sản phẩm đầu tiên
                      </Button>
                    ) : null}
                  </div>
                </div>
              ),
            }}
          />
        </Card>

        {/* QUICK VIEW DRAWER / MODAL */}
        <ProductQuickViewDrawer
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          lots={lots}
          formatVND={formatVND}
        />

        {/* BARCODE SCANNER MODAL */}
        <ProductBarcodeModal
          open={barcodeModalOpen}
          onClose={() => {
            setBarcodeModalOpen(false);
            setScanResultProduct(null);
            setScannedBarcode('');
          }}
          scannedBarcode={scannedBarcode}
          setScannedBarcode={setScannedBarcode}
          scanResultProduct={scanResultProduct}
          onSearch={handleBarcodeSearch}
        />

        {/* Confirmation Modal when turning off business with remaining stock */}
        <ProductToggleStatusModal
          open={canManage && confirmToggleModal.open}
          product={confirmToggleModal.product}
          onClose={() => setConfirmToggleModal({ open: false, product: null })}
          onConfirm={executeToggle}
        />

        {/* Modal Import Excel with 2-Stage Verification */}
        <ProductImportModal
          open={canManage && importModalOpen}
          onClose={() => {
            setImportModalOpen(false);
            setImportFileChosen(false);
          }}
          importFileChosen={importFileChosen}
          setImportFileChosen={setImportFileChosen}
          importActiveTab={importActiveTab}
          setImportActiveTab={setImportActiveTab}
          onSuccess={() => {
            message.success('Đã import thành công 15 sản phẩm hợp lệ vào hệ thống!');
            setImportModalOpen(false);
            setImportFileChosen(false);
          }}
        />
      </div>
  );
};
