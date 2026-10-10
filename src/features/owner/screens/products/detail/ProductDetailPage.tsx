import React, { useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  EditOutlined,
  HistoryOutlined,
  InboxOutlined,
  LockOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Dialog,
  Input,
  Select,
  Table,
  Tabs,
  Tag,
  Tooltip,
  message,
} from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileProductDetail, TileLot, TileCategory } from '@features/owner/ownerTypes';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Load product
  const [product, setProduct] = useState<TileProductDetail | undefined>(() => {
    return id ? ownerStore.getProductById(id) : undefined;
  });

  // Edit Mode state (activates if query param mode=edit)
  const isEditModeRequested = searchParams.get('mode') === 'edit' || searchParams.get('edit') === 'true';
  const [isEditing, setIsEditing] = useState<boolean>(isEditModeRequested);
  const [editForm, setEditForm] = useState<Partial<TileProductDetail>>(() => {
    if (!product) return {};
    return {
      name: product.name,
      category: product.category,
      brand: product.brand,
      defaultSupplier: product.defaultSupplier,
      refPrice: product.refPrice,
      minStockSqm: product.minStockSqm,
      maxStockSqm: product.maxStockSqm,
      oddLotThreshold: product.oddLotThreshold,
      description: product.description || '',
      barcode: product.barcode || '',
    };
  });
  const [activeTab, setActiveTab] = useState('info');

  // Filter state for inventory tab
  const [inventoryWarehouseFilter, setInventoryWarehouseFilter] = useState<string>('all');
  const [movementDocTypeFilter, setMovementDocTypeFilter] = useState<string>('all');

  // Modal confirm toggle business
  const [toggleModalOpen, setToggleModalOpen] = useState(false);

  // If product not found
  if (!product) {
    return (
      <div className="w-full p-12 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy sản phẩm</h2>
        <p className="text-xs text-text-muted mb-4">Sản phẩm với mã này có thể đã bị xoá hoặc không tồn tại trong hệ thống.</p>
        <Button variant="primary" onClick={() => navigate('/products')}>
          Về danh sách sản phẩm
        </Button>
      </div>
    );
  }

  const allLots = ownerStore.getLots().filter((l) => l.productId === product.id);
  const filteredLots = inventoryWarehouseFilter === 'all'
    ? allLots
    : allLots.filter((l) => l.warehouseName.includes(inventoryWarehouseFilter));

  const hasInventory = product.currentStockSqm > 0 || allLots.length > 0;
  const hasPackaging = product.packaging && product.packaging.length > 1;
  const boxPkg = product.packaging.find((p) => p.name === 'Hộp');
  const isLowStock = product.currentStockSqm < product.minStockSqm;
  const length = product.dimensions.length;
  const width = product.dimensions.width;
  const piecesPerSqm = product.sqmPerPiece > 0 ? (1 / product.sqmPerPiece).toFixed(1) : '—';
  const totalStockValue = product.currentStockSqm * product.refPrice;

  const handleStartEdit = () => {
    setEditForm({
      name: product.name,
      category: product.category,
      brand: product.brand,
      defaultSupplier: product.defaultSupplier,
      refPrice: product.refPrice,
      minStockSqm: product.minStockSqm,
      maxStockSqm: product.maxStockSqm,
      oddLotThreshold: product.oddLotThreshold,
      description: product.description || '',
      barcode: product.barcode || '',
    });
    setIsEditing(true);
    setSearchParams({ mode: 'edit' });
  };

  const handleCancelEdit = () => {
    setEditForm({
      name: product.name,
      category: product.category,
      brand: product.brand,
      defaultSupplier: product.defaultSupplier,
      refPrice: product.refPrice,
      minStockSqm: product.minStockSqm,
      maxStockSqm: product.maxStockSqm,
      oddLotThreshold: product.oddLotThreshold,
      description: product.description || '',
      barcode: product.barcode || '',
    });
    setIsEditing(false);
    setSearchParams({});
  };

  const handleSaveEdit = () => {
    if (!editForm.name?.trim()) {
      message.error('Tên sản phẩm không được để trống!');
      return;
    }
    if (editForm.refPrice === undefined || Number(editForm.refPrice) < 0) {
      message.error('Giá bán tham chiếu phải lớn hơn hoặc bằng 0 đ/m²!');
      return;
    }
    if (editForm.minStockSqm === undefined || Number(editForm.minStockSqm) < 0) {
      message.error('Tồn tối thiểu an toàn phải lớn hơn hoặc bằng 0 m²!');
      return;
    }
    if (
      editForm.maxStockSqm !== undefined &&
      editForm.minStockSqm !== undefined &&
      Number(editForm.maxStockSqm) <= Number(editForm.minStockSqm)
    ) {
      message.error('Tồn tối đa sức chứa phải lớn hơn tồn tối thiểu an toàn!');
      return;
    }

    const priceChanged = editForm.refPrice !== undefined && editForm.refPrice !== product.refPrice;
    const history = product.priceHistory ? [...product.priceHistory] : [];
    if (priceChanged && typeof editForm.refPrice === 'number') {
      history.unshift({
        date: new Date().toLocaleDateString('vi-VN'),
        oldPrice: product.refPrice,
        newPrice: editForm.refPrice,
        changedBy: 'Trần Văn Minh (Chủ CH)',
      });
    }

    const updated: TileProductDetail = {
      ...product,
      name: editForm.name.trim(),
      category: editForm.category || product.category,
      brand: editForm.brand?.trim() || product.brand,
      defaultSupplier: editForm.defaultSupplier?.trim() || product.defaultSupplier,
      barcode: editForm.barcode?.trim() || product.barcode,
      refPrice: Number(editForm.refPrice),
      minStockSqm: Number(editForm.minStockSqm),
      maxStockSqm: Number(editForm.maxStockSqm),
      oddLotThreshold: editForm.oddLotThreshold !== undefined ? Number(editForm.oddLotThreshold) : product.oddLotThreshold,
      description: editForm.description,
      priceHistory: history,
    };

    ownerStore.saveProduct(updated);
    setProduct(updated);
    setIsEditing(false);
    setSearchParams({});
    message.success('Đã lưu thay đổi thông tin sản phẩm thành công!');
  };

  const handleToggleBusiness = () => {
    const updated = ownerStore.toggleProductStatus(product.id);
    if (updated) {
      setProduct({ ...updated });
      setToggleModalOpen(false);
      message.success(
        `Đã chuyển trạng thái sang ${updated.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}`,
      );
    }
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  // Mock purchase history
  const purchaseHistory = [
    {
      key: 'po-1',
      date: '15/08/2026',
      poCode: 'PO-PRI-2026-0812',
      supplier: product.defaultSupplier,
      qty: '1.000 hộp (1.440 m²)',
      unitPrice: 175000,
      receiptCode: 'PNK-2026-0815',
      creator: 'Nguyễn Kế Toán',
    },
    {
      key: 'po-2',
      date: '10/06/2026',
      poCode: 'PO-PRI-2026-0604',
      supplier: product.defaultSupplier,
      qty: '800 hộp (1.152 m²)',
      unitPrice: 172000,
      receiptCode: 'PNK-2026-0610',
      creator: 'Nguyễn Kế Toán',
    },
  ];

  // Mock stock movements
  const stockMovements = [
    {
      key: 'mv-1',
      date: '02/10/2026 14:30',
      docType: 'Phiếu xuất bán (PXK-0842)',
      typeKey: 'export',
      warehouse: 'Kho Hà Nội',
      inQty: '—',
      outQty: '50 hộp (72 m²)',
      balance: `${product.currentBoxes} hộp (${product.currentStockSqm} m²)`,
      performer: 'Vũ Nam (Kho)',
    },
    {
      key: 'mv-2',
      date: '28/09/2026 10:15',
      docType: 'Điều chuyển kho nội bộ (CK-2026-0928)',
      typeKey: 'transfer',
      warehouse: 'Kho Hà Nội → Kho Đông Anh',
      inQty: '—',
      outQty: '100 hộp (144 m²)',
      balance: `${product.currentBoxes + 50} hộp`,
      performer: 'Trần Văn Minh (Chủ CH)',
    },
    {
      key: 'mv-3',
      date: '15/08/2026 09:15',
      docType: 'Phiếu nhập kho NCC (PNK-0815)',
      typeKey: 'import',
      warehouse: 'Kho Hà Nội',
      inQty: '1.000 hộp (1.440 m²)',
      outQty: '—',
      balance: '1.000 hộp (1.440 m²)',
      performer: 'Nguyễn Văn Hùng (Thủ kho)',
    },
  ];

  const filteredMovements = movementDocTypeFilter === 'all'
    ? stockMovements
    : stockMovements.filter((m) => m.typeKey === movementDocTypeFilter);

  // Financial margin computation
  const latestCostPrice = 175000;
  const currentSellPrice = isEditing && typeof editForm.refPrice === 'number' ? editForm.refPrice : product.refPrice;
  const marginPerSqm = currentSellPrice - latestCostPrice;
  const marginPercent = latestCostPrice > 0 ? Math.round((marginPerSqm / latestCostPrice) * 1000) / 10 : 0;

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Top Bar Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-divider/70 pb-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/products')}
            leftIcon={<ArrowLeftOutlined />}
            className="!px-2 font-medium"
          >
            Quay lại danh sách sản phẩm
          </Button>
          <span className="text-text-muted">&bull;</span>
          <span className="font-mono text-xs font-semibold text-text-muted">
            ID: {product.id}
          </span>
        </div>

        {/* Global Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {isEditing ? (
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<CloseOutlined />}
                onClick={handleCancelEdit}
              >
                Huỷ bỏ
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<SaveOutlined />}
                onClick={handleSaveEdit}
              >
                Lưu thay đổi
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<EditOutlined />}
                onClick={handleStartEdit}
              >
                Chỉnh sửa thông tin
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<SettingOutlined />}
                onClick={() => navigate(`/products/${product.id}/packaging`)}
              >
                Cấu hình quy cách
              </Button>
              <Button
                variant={product.status === 'active' ? 'danger-outline' : 'outline'}
                size="sm"
                onClick={() => setToggleModalOpen(true)}
              >
                {product.status === 'active' ? 'Ngừng kinh doanh' : 'Kinh doanh lại'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<PlusOutlined />}
                onClick={() => navigate('/products/create')}
              >
                Tạo SKU phẩm cấp khác
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main 12-Column Responsive Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* =====================================================================
            LEFT COLUMN (8 SPANS) — PRODUCT HEADER & TAB CONTENT
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-5">
          {/* PRODUCT HERO CARD */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="h-16 w-16 rounded-xl bg-brand-light border border-brand/20 flex flex-col items-center justify-center font-bold text-brand shrink-0">
                <span className="text-sm font-extrabold">{product.dimensions.length}×{product.dimensions.width}</span>
                <span className="text-[10px] text-brand/80 font-normal">mm</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded">
                    {product.sku}
                  </span>
                  <Tag className="rounded-full bg-brand/10 border-brand/20 text-brand text-xs font-semibold px-2.5 py-0.5">
                    Loại {product.grade}
                  </Tag>
                  <Tag
                    className={`rounded-full text-xs font-semibold px-2.5 py-0.5 ${
                      product.status === 'active'
                        ? 'bg-status-success/10 border-status-success/30 text-status-success'
                        : 'bg-status-error/10 border-status-error/30 text-status-error'
                    }`}
                  >
                    {product.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}
                  </Tag>
                  {!hasPackaging && (
                    <Tag className="rounded-full bg-status-error/15 border-status-error/30 text-status-error text-xs font-semibold">
                      Chưa có quy cách
                    </Tag>
                  )}
                  {isEditing && (
                    <Tag className="rounded-full bg-brand text-white text-xs font-bold animate-pulse">
                      Đang ở chế độ chỉnh sửa
                    </Tag>
                  )}
                </div>

                <h1 className="mt-2 text-xl font-black text-text-main truncate">
                  {isEditing ? editForm.name || product.name : product.name}
                </h1>

                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                  <span className="font-semibold text-text-secondary">{product.brand}</span>
                  <span>&bull;</span>
                  <span>{product.category}</span>
                  <span>&bull;</span>
                  <span>Kích thước {product.dimensions.length}×{product.dimensions.width} mm</span>
                  <span>&bull;</span>
                  <span>Xương {product.material}</span>
                  <span>&bull;</span>
                  <span>Men {product.surface}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* 5 TABS NAVIGATION */}
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              {
                key: 'info',
                label: 'Thông Tin Sản Phẩm & Giá Bán',
                children: (
                  <div className="space-y-4 pt-2">
                    {/* EDIT MODE FORM */}
                    {isEditing ? (
                      <div className="space-y-4">
                        {/* Nhóm 1: Định danh */}
                        <Card className="border-border-divider shadow-xs">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-text-main mb-3 flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-brand" />
                            Nhóm 1: Thông Tin Định Danh &amp; Phân Loại
                          </h2>

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 text-xs">
                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1 flex items-center gap-1">
                                <LockOutlined className="text-text-muted" /> Mã sản phẩm (SKU)
                              </label>
                              <Tooltip title="Mã SKU là mã định danh hệ thống, cố định để tham chiếu xuất nhập kho">
                                <Input
                                  value={product.sku}
                                  disabled
                                  className="bg-bg-neutral-pill font-mono font-bold text-text-muted cursor-not-allowed"
                                />
                              </Tooltip>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Tên mẫu sản phẩm <span className="text-status-error">*</span>
                              </label>
                              <Input
                                value={editForm.name}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                                placeholder="Nhập tên mẫu sản phẩm..."
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Nhóm hàng gạch <span className="text-status-error">*</span>
                              </label>
                              <Select
                                value={editForm.category}
                                onChange={(val) => setEditForm((prev) => ({ ...prev, category: val as TileCategory }))}
                                options={[
                                  { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                                  { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                                  { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                                  { value: 'Gạch trang trí', label: 'Gạch trang trí' },
                                ]}
                                className="w-full"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Mã vạch (Barcode EAN-13)
                              </label>
                              <Input
                                value={editForm.barcode}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, barcode: e.target.value }))}
                                placeholder="VD: 8935001234567"
                                className="font-mono"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Thương hiệu
                              </label>
                              <Input
                                value={editForm.brand}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, brand: e.target.value }))}
                                placeholder="VD: Prime, Viglacera..."
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Nhà cung cấp mặc định
                              </label>
                              <Input
                                value={editForm.defaultSupplier}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, defaultSupplier: e.target.value }))}
                                placeholder="VD: Nhà máy Prime Vĩnh Phúc..."
                              />
                            </div>
                          </div>
                        </Card>

                        {/* Nhóm 2: Kỹ thuật & Kích thước (Locked) */}
                        <Card className="border-border-divider shadow-xs bg-bg-neutral/20">
                          <div className="flex items-center justify-between mb-3 border-b border-border-divider/50 pb-2">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-text-muted" />
                              Nhóm 2: Thuộc Tính Kỹ Thuật &amp; Kích Thước (Đã khoá)
                            </h2>
                            <span className="text-[11px] text-text-muted italic flex items-center gap-1">
                              <LockOutlined /> Khoá do sản phẩm đã phát sinh số liệu tồn kho
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 text-xs">
                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Kích thước quy cách (D×R mm)
                              </label>
                              <Input
                                value={`${product.dimensions.length} × ${product.dimensions.width} mm`}
                                disabled
                                className="bg-bg-neutral-pill font-mono cursor-not-allowed"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Bề mặt men
                              </label>
                              <Input
                                value={`Men ${product.surface}`}
                                disabled
                                className="bg-bg-neutral-pill cursor-not-allowed"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Chất liệu xương
                              </label>
                              <Input
                                value={`Xương ${product.material}`}
                                disabled
                                className="bg-bg-neutral-pill cursor-not-allowed"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Phân loại phẩm cấp
                              </label>
                              <Input
                                value={`Loại ${product.grade} (A${product.grade.replace('A', '')})`}
                                disabled
                                className="bg-bg-neutral-pill cursor-not-allowed font-semibold text-brand"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Đơn vị tính cơ bản
                              </label>
                              <Input
                                value="Viên (Cố định hệ thống)"
                                disabled
                                className="bg-bg-neutral-pill cursor-not-allowed"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-muted mb-1">
                                Định mức diện tích (m²/viên)
                              </label>
                              <Input
                                value={`${product.sqmPerPiece} m²/viên`}
                                disabled
                                className="bg-bg-neutral-pill font-mono font-bold text-brand cursor-not-allowed"
                              />
                            </div>
                          </div>
                        </Card>

                        {/* Nhóm 3: Giá bán & Tồn an toàn */}
                        <Card className="border-border-divider shadow-xs">
                          <h2 className="text-xs font-bold uppercase tracking-wider text-text-main mb-3 flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-brand" />
                            Nhóm 3: Thiết Lập Giá Bán &amp; Ngưỡng Tồn Kho An Toàn
                          </h2>

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Giá bán tham chiếu (đ/m²) <span className="text-status-error">*</span>
                              </label>
                              <Input
                                type="number"
                                value={editForm.refPrice}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, refPrice: Number(e.target.value) }))}
                                className="font-mono font-bold text-brand"
                              />
                              <span className="text-[10px] text-text-muted mt-0.5 block">Không hồi tố các đơn đã lập</span>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Tồn tối thiểu an toàn (m²) <span className="text-status-error">*</span>
                              </label>
                              <Input
                                type="number"
                                value={editForm.minStockSqm}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, minStockSqm: Number(e.target.value) }))}
                                className="font-mono"
                              />
                              <span className="text-[10px] text-text-muted mt-0.5 block">Cảnh báo khi tồn kho thấp hơn</span>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Tồn tối đa sức chứa (m²) <span className="text-status-error">*</span>
                              </label>
                              <Input
                                type="number"
                                value={editForm.maxStockSqm}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, maxStockSqm: Number(e.target.value) }))}
                                className="font-mono"
                              />
                              <span className="text-[10px] text-text-muted mt-0.5 block">Ngưỡng giới hạn nhập kho</span>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Ngưỡng cảnh báo lô lẻ (m²) <span className="text-status-error">*</span>
                              </label>
                              <Input
                                type="number"
                                value={editForm.oddLotThreshold}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, oddLotThreshold: Number(e.target.value) }))}
                                className="font-mono"
                              />
                              <span className="text-[10px] text-text-muted mt-0.5 block">Cảnh báo lượng tồn vụn vặt</span>
                            </div>

                            <div className="sm:col-span-2 lg:col-span-4">
                              <label className="block text-[11px] font-semibold text-text-main mb-1">
                                Mô tả chi tiết / Ghi chú kỹ thuật thi công
                              </label>
                              <Input.TextArea
                                value={editForm.description}
                                onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                                placeholder="Ghi chú về bề mặt, công năng sử dụng, hướng dẫn lát nền..."
                                rows={2}
                              />
                            </div>
                          </div>
                        </Card>

                        {/* Bottom action save/cancel bar */}
                        <div className="flex items-center justify-end gap-3 pt-2">
                          <Button variant="outline" onClick={handleCancelEdit}>
                            Huỷ bỏ
                          </Button>
                          <Button variant="primary" leftIcon={<SaveOutlined />} onClick={handleSaveEdit}>
                            Lưu thay đổi thông tin
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* READ-ONLY VIEW MODE (High-End Key-Value ERP Dashboard) */
                      <div className="space-y-4">
                        {/* Specs Grid Card */}
                        <Card className="border-border-divider shadow-xs">
                          <div className="flex items-center justify-between border-b border-border-divider/50 pb-2.5 mb-3.5">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-brand" />
                              Thông Số Kỹ Thuật &amp; Thuộc Tính Sản Phẩm
                            </h2>
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={<EditOutlined />}
                              onClick={handleStartEdit}
                              className="text-xs !h-7 font-medium"
                            >
                              Sửa mục này
                            </Button>
                          </div>

                          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 text-xs">
                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Mã SKU</span>
                              <span className="mt-1 font-mono font-black text-brand text-sm block">{product.sku}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Nhóm hàng</span>
                              <span className="mt-1 font-bold text-text-main text-sm block">{product.category}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Kích thước quy cách</span>
                              <span className="mt-1 font-mono font-bold text-text-main text-sm block">
                                {product.dimensions.length} × {product.dimensions.width} mm
                              </span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Phẩm cấp chất lượng</span>
                              <span className="mt-1 font-bold text-brand text-sm block">
                                Loại {product.grade} (A{product.grade.replace('A', '')})
                              </span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Bề mặt men</span>
                              <span className="mt-1 font-bold text-text-main text-sm block">Men {product.surface}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Chất liệu xương</span>
                              <span className="mt-1 font-bold text-text-main text-sm block">Xương {product.material}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">ĐVT cơ bản</span>
                              <span className="mt-1 font-bold text-text-main text-sm block">Viên</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Định mức m²/viên</span>
                              <span className="mt-1 font-mono font-bold text-brand text-sm block">{product.sqmPerPiece} m²/viên</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Thương hiệu</span>
                              <span className="mt-1 font-bold text-text-main text-sm block">{product.brand}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Mã vạch Barcode</span>
                              <span className="mt-1 font-mono font-medium text-text-main text-xs block">{product.barcode || '—'}</span>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-2.5 border border-border-divider/40 sm:col-span-2">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Nhà cung cấp mặc định</span>
                              <span className="mt-1 font-medium text-text-main text-sm block">{product.defaultSupplier}</span>
                            </div>
                          </div>
                        </Card>

                        {/* Financial Pricing & Stock Thresholds Card */}
                        <Card className="border-border-divider shadow-xs">
                          <div className="flex items-center justify-between border-b border-border-divider/50 pb-2.5 mb-3.5">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full bg-brand" />
                              Giá Bán Tham Chiếu &amp; Ngưỡng Tồn Kho An Toàn
                            </h2>
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={<EditOutlined />}
                              onClick={handleStartEdit}
                              className="text-xs !h-7 font-medium"
                            >
                              Sửa giá &amp; ngưỡng
                            </Button>
                          </div>

                          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
                            <div className="rounded-lg bg-brand-light/60 p-3 border border-brand/20">
                              <span className="text-[11px] font-semibold text-brand uppercase block">Giá bán tham chiếu</span>
                              <div className="mt-1 flex items-baseline gap-1">
                                <span className="text-lg font-black text-brand font-mono">{formatVND(product.refPrice)}</span>
                                <span className="text-[11px] text-text-muted">/ m²</span>
                              </div>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Tồn tối thiểu an toàn</span>
                              <div className="mt-1 flex items-baseline gap-1">
                                <span className="text-base font-extrabold text-text-main font-mono">{product.minStockSqm.toLocaleString()}</span>
                                <span className="text-[11px] text-text-muted">m²</span>
                              </div>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Tồn tối đa sức chứa</span>
                              <div className="mt-1 flex items-baseline gap-1">
                                <span className="text-base font-extrabold text-text-main font-mono">{product.maxStockSqm.toLocaleString()}</span>
                                <span className="text-[11px] text-text-muted">m²</span>
                              </div>
                            </div>

                            <div className="rounded-lg bg-bg-neutral/40 p-3 border border-border-divider/40">
                              <span className="text-[11px] font-semibold text-text-muted uppercase block">Ngưỡng cảnh báo lô lẻ</span>
                              <div className="mt-1 flex items-baseline gap-1">
                                <span className="text-base font-extrabold text-text-main font-mono">{product.oddLotThreshold}</span>
                                <span className="text-[11px] text-text-muted">m²</span>
                              </div>
                            </div>
                          </div>

                          {/* Description row */}
                          <div className="mt-3.5 rounded-lg bg-bg-neutral/30 p-3 border border-border-divider/30 text-xs">
                            <span className="text-[11px] font-semibold text-text-muted uppercase block mb-1">
                              Mô tả chi tiết &amp; Ghi chú kỹ thuật thi công:
                            </span>
                            <p className="text-text-secondary leading-relaxed">
                              {product.description || 'Chưa có ghi chú mô tả kỹ thuật cho mã sản phẩm này.'}
                            </p>
                          </div>
                        </Card>

                        {/* Profit Margin Analysis Banner */}
                        <div className="rounded-xl bg-bg-neutral-pill p-4 border border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                          <div>
                            <span className="text-[11px] text-text-muted uppercase font-bold tracking-wider">
                              Phân tích biên độ lợi nhuận thương mại
                            </span>
                            <div className="mt-1 flex items-baseline gap-3">
                              <span className="text-sm font-bold text-text-main">
                                Giá vốn gần nhất: <strong>{formatVND(latestCostPrice)}</strong>
                              </span>
                              <ArrowRightOutlined className="text-[11px] text-text-muted" />
                              <span className="text-sm font-bold text-brand">
                                Giá bán: <strong>{formatVND(currentSellPrice)}</strong>
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="text-[11px] text-text-muted">Chênh lệch gộp:</span>
                              <div className="font-bold text-brand font-mono text-sm">+{formatVND(marginPerSqm)}</div>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg font-bold bg-brand text-white text-xs">
                              +{marginPercent}% Gross Margin
                            </span>
                          </div>
                        </div>

                        {/* Lịch sử đổi giá tham chiếu */}
                        {product.priceHistory && product.priceHistory.length > 0 && (
                          <Card className="border-border-divider shadow-xs">
                            <h3 className="text-xs font-bold uppercase text-text-muted mb-2.5 flex items-center gap-1.5">
                              <HistoryOutlined /> Lịch sử thay đổi giá bán tham chiếu
                            </h3>
                            <div className="divide-y divide-border-divider/50 text-xs">
                              {product.priceHistory.map((item, idx) => (
                                <div key={idx} className="py-2.5 flex justify-between items-center text-text-secondary">
                                  <span>
                                    Ngày {item.date} &bull; Người đổi: <strong>{item.changedBy}</strong>
                                  </span>
                                  <span className="font-mono flex items-center gap-1.5">
                                    {formatVND(item.oldPrice)} <ArrowRightOutlined className="text-[10px] text-text-muted" />{' '}
                                    <strong className="text-brand">{formatVND(item.newPrice)}</strong>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </Card>
                        )}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: 'packaging',
                label: 'Quy Cách & Quy Đổi',
                children: (
                  <div className="space-y-4 pt-2">
                    <Card className="border-border-divider shadow-xs">
                      <div className="flex items-center justify-between mb-3.5">
                        <div>
                          <h3 className="text-sm font-bold text-text-main">
                            Cấp Đóng Gói Hiện Tại &bull; 1 Viên = {product.sqmPerPiece} m²
                          </h3>
                          <p className="text-xs text-text-muted">Kho xuất nguyên hộp, không cắt lẻ gạch trong kho</p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(`/products/${product.id}/packaging`)}
                          rightIcon={<ArrowRightOutlined />}
                        >
                          Mở trang cấu hình chi tiết
                        </Button>
                      </div>

                      <Table
                        columns={[
                          { title: 'Tên Đơn Vị', dataIndex: 'name', key: 'name', render: (n) => <strong className="text-brand">{n}</strong> },
                          { title: 'Hệ Số Quy Đổi Về Viên', dataIndex: 'factor', key: 'factor', render: (f) => `${f} viên` },
                          { title: 'm²/Đơn Vị', dataIndex: 'sqm', key: 'sqm', render: (val) => `${val} m²` },
                          {
                            title: 'Khối Lượng Ước Tính',
                            dataIndex: 'weightKg',
                            key: 'weightKg',
                            render: (w) => (w ? `${w} kg` : '—'),
                          },
                          {
                            title: 'Đơn Vị Nhập Mặc Định',
                            dataIndex: 'isDefaultImport',
                            key: 'isDefaultImport',
                            render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
                          },
                          {
                            title: 'Đơn Vị Xuất Mặc Định',
                            dataIndex: 'isDefaultExport',
                            key: 'isDefaultExport',
                            render: (val) => (val ? <CheckCircleOutlined className="text-brand" /> : '—'),
                          },
                        ]}
                        dataSource={product.packaging}
                        rowKey="id"
                        pagination={false}
                      />
                    </Card>
                  </div>
                ),
              },
              {
                key: 'inventory',
                label: 'Tồn Theo Lô & Kệ (Toàn Bộ Kho)',
                children: (
                  <div className="space-y-4 pt-2">
                    <Card className="border-border-divider shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-bold text-text-main">
                            Phạm vi xem: Mọi kho trên toàn hệ thống (Độc quyền Store Owner)
                          </h3>
                          <p className="text-xs text-text-muted">
                            Mỗi lô gạch bắt buộc phải cùng Tone màu và Cỡ hạt calibre
                          </p>
                        </div>

                        {/* Filter warehouse */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-text-muted">Lọc kho:</span>
                          <Select
                            value={inventoryWarehouseFilter}
                            onChange={(v) => setInventoryWarehouseFilter(v as string)}
                            options={[
                              { value: 'all', label: 'Tất cả các kho' },
                              { value: 'Hà Nội', label: 'Kho Hà Nội' },
                              { value: 'Đông Anh', label: 'Kho Đông Anh' },
                            ]}
                            className="w-44"
                          />
                        </div>
                      </div>

                      <Table
                        columns={[
                          {
                            title: 'Mã Lô',
                            dataIndex: 'lotNumber',
                            key: 'lotNumber',
                            render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
                          },
                          { title: 'Tone Màu', dataIndex: 'colorTone', key: 'colorTone' },
                          { title: 'Cỡ Gạch (Calibre)', dataIndex: 'calibre', key: 'calibre' },
                          { title: 'Kho Lưu Trữ', dataIndex: 'warehouseName', key: 'warehouseName' },
                          {
                            title: 'Vị Trí Kệ',
                            dataIndex: 'locationName',
                            key: 'locationName',
                            render: (loc) => (
                              <span className="font-mono text-xs px-2 py-0.5 rounded bg-bg-neutral-pill border border-border-divider">
                                {loc}
                              </span>
                            ),
                          },
                          {
                            title: 'Tồn Khả Dụng',
                            key: 'stock',
                            render: (_, record: TileLot) => (
                              <span className="font-semibold text-text-main">
                                {record.remainingBoxes} hộp ({record.remainingSqm} m²)
                              </span>
                            ),
                          },
                          {
                            title: 'Trạng Thái Chất Lượng',
                            dataIndex: 'qualityStatus',
                            key: 'qualityStatus',
                            render: (st: string) => {
                              if (st === 'quarantine') {
                                return <span className="text-status-error font-semibold">Phong toả</span>;
                              }
                              if (st === 'monitoring') {
                                return <span className="text-text-secondary font-semibold">Theo dõi</span>;
                              }
                              return <span className="text-status-success font-semibold">Bình thường</span>;
                            },
                          },
                        ]}
                        dataSource={filteredLots}
                        rowKey="id"
                        pagination={false}
                      />
                    </Card>
                  </div>
                ),
              },
              {
                key: 'purchase',
                label: 'Lịch Sử Mua Hàng (PO & NCC)',
                children: (
                  <div className="space-y-4 pt-2">
                    <Card className="border-border-divider shadow-xs">
                      <div className="mb-3.5">
                        <h3 className="text-sm font-bold text-text-main">Đơn mua hàng (PO) đã nhập kho</h3>
                        <p className="text-xs text-text-muted">Theo dõi lịch sử đơn giá và số lượng nhập từ nhà cung cấp</p>
                      </div>
                      <Table
                        columns={[
                          { title: 'Ngày Nhập', dataIndex: 'date', key: 'date', width: 120 },
                          {
                            title: 'Số Đơn PO',
                            dataIndex: 'poCode',
                            key: 'poCode',
                            width: 170,
                            render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
                          },
                          { title: 'Nhà Cung Cấp', dataIndex: 'supplier', key: 'supplier' },
                          { title: 'Số Lượng', dataIndex: 'qty', key: 'qty', width: 180 },
                          {
                            title: 'Đơn Giá Mua (đ/m²)',
                            dataIndex: 'unitPrice',
                            key: 'unitPrice',
                            width: 160,
                            render: (p) => <span className="font-mono font-semibold">{formatVND(p)}</span>,
                          },
                          { title: 'Số Phiếu Nhập Kho', dataIndex: 'receiptCode', key: 'receiptCode', width: 160 },
                          { title: 'Người Tạo', dataIndex: 'creator', key: 'creator', width: 150 },
                        ]}
                        dataSource={purchaseHistory}
                        rowKey="key"
                        pagination={false}
                      />
                    </Card>
                  </div>
                ),
              },
              {
                key: 'movements',
                label: 'Biến Động Thẻ Kho (Audit Trail)',
                children: (
                  <div className="space-y-4 pt-2">
                    <Card className="border-border-divider shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-bold text-text-main">Nhật ký nhập - xuất - chuyển kho</h3>
                          <p className="text-xs text-text-muted">Mọi biến động đều được lưu vết chi tiết theo chứng từ</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs text-text-muted">Loại chứng từ:</span>
                          <Select
                            value={movementDocTypeFilter}
                            onChange={(v) => setMovementDocTypeFilter(v as string)}
                            options={[
                              { value: 'all', label: 'Tất cả loại giao dịch' },
                              { value: 'export', label: 'Xuất bán khách hàng' },
                              { value: 'import', label: 'Nhập mua từ NCC' },
                              { value: 'transfer', label: 'Điều chuyển kho' },
                            ]}
                            className="w-52"
                          />
                        </div>
                      </div>

                      <Table
                        columns={[
                          { title: 'Ngày Giờ', dataIndex: 'date', key: 'date', width: 140 },
                          { title: 'Chứng Từ Gốc', dataIndex: 'docType', key: 'docType' },
                          { title: 'Kho Giao Dịch', dataIndex: 'warehouse', key: 'warehouse' },
                          {
                            title: 'SL Nhập (+)',
                            dataIndex: 'inQty',
                            key: 'inQty',
                            width: 150,
                            render: (v) => (
                              <span className={v !== '—' ? 'text-status-success font-semibold' : 'text-text-muted'}>
                                {v}
                              </span>
                            ),
                          },
                          {
                            title: 'SL Xuất (-)',
                            dataIndex: 'outQty',
                            key: 'outQty',
                            width: 150,
                            render: (v) => (
                              <span className={v !== '—' ? 'text-status-error font-semibold' : 'text-text-muted'}>
                                {v}
                              </span>
                            ),
                          },
                          {
                            title: 'Tồn Sau GD',
                            dataIndex: 'balance',
                            key: 'balance',
                            width: 180,
                            render: (v) => <span className="font-semibold text-brand font-mono">{v}</span>,
                          },
                          { title: 'Người Thực Hiện', dataIndex: 'performer', key: 'performer', width: 160 },
                        ]}
                        dataSource={filteredMovements}
                        rowKey="key"
                        pagination={false}
                      />
                    </Card>
                  </div>
                ),
              },
            ]}
          />
        </div>

        {/* =====================================================================
            RIGHT COLUMN (4 SPANS) — LIVE VISUALIZER & VALUATION & QUICK ACTIONS
            ===================================================================== */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          {/* CARD 1: MÔ PHỎNG HÌNH HỌC & BỀ MẶT VIÊN GẠCH */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Mô Phỏng Hình Học &amp; Tỷ Lệ Thực Tế
            </span>

            {/* Visualizer Box */}
            <div className="h-44 rounded-xl bg-bg-neutral-pill/60 border border-border-divider flex items-center justify-center p-3 relative shadow-inner">
              <div
                className="border-2 border-brand bg-brand-light/40 rounded flex flex-col items-center justify-center transition-all duration-300 relative shadow-xs"
                style={{
                  width: `${Math.min(180, Math.max(70, Math.round((width / Math.max(length, width)) * 160)))}px`,
                  height: `${Math.min(130, Math.max(60, Math.round((length / Math.max(length, width)) * 120)))}px`,
                }}
              >
                {/* Surface texture effect */}
                <div
                  className={`absolute inset-0 rounded pointer-events-none ${
                    product.surface === 'Bóng'
                      ? 'bg-gradient-to-tr from-transparent via-white/40 to-transparent'
                      : product.surface === 'Nhám'
                        ? 'bg-[radial-gradient(#00000015_1px,transparent_1px)] [background-size:6px_6px]'
                        : 'opacity-20 bg-gray-400'
                  }`}
                />
                <span className="font-mono text-xs font-black text-brand relative z-10">
                  {length}×{width}
                </span>
                <span className="text-[10px] text-brand/80 font-semibold relative z-10">
                  {product.surface} &bull; {product.material}
                </span>
                <span className="absolute -bottom-2.5 right-1 text-[9px] bg-white border border-brand/30 px-1 rounded text-brand font-bold z-20">
                  Dày {product.dimensions.thickness || 9}mm
                </span>
              </div>
            </div>

            {/* Geometry Details */}
            <div className="mt-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-text-secondary">
                <span className="text-text-muted">Kích thước chuẩn:</span>
                <span className="font-mono font-semibold">{length} × {width} mm</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span className="text-text-muted">Định mức diện tích:</span>
                <span className="font-mono font-bold text-brand">{product.sqmPerPiece} m² / viên</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span className="text-text-muted">Mật độ quy đổi:</span>
                <span className="font-mono">1 m² ≈ {piecesPerSqm} viên</span>
              </div>
            </div>
          </Card>

          {/* CARD 2: TỒN KHO & ĐỊNH GIÁ TOÀN HỆ THỐNG */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Tồn Kho Khả Dụng &amp; Định Giá
            </span>

            <div className="rounded-xl bg-bg-neutral/50 p-3.5 border border-border-divider/70">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng tồn toàn kho</span>
                <Tag
                  className={`rounded-full text-[10px] font-bold px-2 py-0.2 ${
                    isLowStock
                      ? 'bg-status-error/10 border-status-error/30 text-status-error'
                      : 'bg-status-success/10 border-status-success/30 text-status-success'
                  }`}
                >
                  {isLowStock ? 'Dưới tồn tối thiểu' : 'Tồn kho an toàn'}
                </Tag>
              </div>

              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-brand font-mono">
                  {product.currentStockSqm.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-text-muted">m²</span>
                <span className="text-xs text-text-muted">
                  (≈ {product.currentBoxes.toLocaleString()} hộp)
                </span>
              </div>

              <div className="mt-2.5 pt-2.5 border-t border-border-divider/50 flex justify-between text-xs">
                <span className="text-text-muted">Tổng giá trị tồn kho:</span>
                <span className="font-mono font-bold text-text-main">{formatVND(totalStockValue)}</span>
              </div>
            </div>

            {/* Warehouse Distribution */}
            <div className="mt-3 space-y-2 text-xs">
              <span className="text-[11px] font-semibold text-text-muted block">Phân bổ theo địa điểm kho:</span>
              <div className="flex justify-between items-center text-text-secondary">
                <span>Kho Tổng Hà Nội (70%):</span>
                <span className="font-mono font-semibold">
                  {Math.round(product.currentStockSqm * 0.7).toLocaleString()} m²
                </span>
              </div>
              <div className="flex justify-between items-center text-text-secondary">
                <span>Kho Đông Anh (30%):</span>
                <span className="font-mono font-semibold">
                  {Math.max(0, Math.round(product.currentStockSqm * 0.3)).toLocaleString()} m²
                </span>
              </div>
            </div>
          </Card>

          {/* CARD 3: TÓM TẮT ĐÓNG GÓI & LIÊN KẾT NHANH */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-2.5">
              <InboxOutlined className="text-brand" />
              Quy Cách Đóng Gói
            </span>

            {boxPkg ? (
              <div className="space-y-2 text-xs text-text-secondary">
                <div className="flex justify-between">
                  <span className="text-text-muted">Đơn vị xuất kho:</span>
                  <span className="font-bold text-brand">Hộp ({boxPkg.factor} viên)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Diện tích mỗi hộp:</span>
                  <span className="font-mono font-semibold">{boxPkg.sqm} m²</span>
                </div>
                {boxPkg.weightKg && (
                  <div className="flex justify-between">
                    <span className="text-text-muted">Khối lượng kiện:</span>
                    <span className="font-mono">{boxPkg.weightKg} kg/hộp</span>
                  </div>
                )}
                <div className="pt-2 border-t border-border-divider/50">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/products/${product.id}/packaging`)}
                    rightIcon={<ArrowRightOutlined />}
                    className="w-full text-xs"
                  >
                    Xem chi tiết quy cách đóng gói
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-center py-2 space-y-2">
                <p className="text-status-error font-medium">Sản phẩm chưa được cấu hình quy cách đóng gói!</p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(`/products/${product.id}/packaging`)}
                  rightIcon={<ArrowRightOutlined />}
                  className="w-full text-xs"
                >
                  Cấu hình quy cách ngay
                </Button>
              </div>
            )}
          </Card>

          {/* CARD 4: THÔNG TIN HỆ THỐNG */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-2">
              Thông Tin Hệ Thống
            </span>
            <div className="space-y-1.5 text-[11px] text-text-muted">
              <div className="flex justify-between">
                <span>Mã nội bộ:</span>
                <span className="font-mono font-semibold text-text-main">{product.id}</span>
              </div>
              <div className="flex justify-between">
                <span>Ngày tạo danh mục:</span>
                <span className="text-text-main">{product.createdAt}</span>
              </div>
              <div className="flex justify-between">
                <span>Người phụ trách:</span>
                <span className="text-text-main">Trần Văn Minh (Chủ CH)</span>
              </div>
              <div className="flex justify-between">
                <span>Trạng thái:</span>
                <span className={product.status === 'active' ? 'text-status-success font-semibold' : 'text-status-error font-semibold'}>
                  {product.status === 'active' ? 'Đang kinh doanh' : 'Tạm dừng kinh doanh'}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Confirmation Dialog for Business Status Toggle */}
      <Dialog
        open={toggleModalOpen}
        onClose={() => setToggleModalOpen(false)}
        title="Xác nhận đổi trạng thái kinh doanh"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setToggleModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleToggleBusiness}>
              Đồng ý thay đổi
            </Button>
          </div>
        }
      >
        <div className="py-2 text-xs text-text-main space-y-2">
          {product.status === 'active' && hasInventory && (
            <p className="text-status-error font-semibold flex items-center gap-1.5">
              <WarningOutlined />
              Sản phẩm vẫn còn tồn {product.currentStockSqm.toLocaleString()} m². Khi ngừng kinh doanh, hệ thống sẽ chặn nhập mới nhưng vẫn cho phép kho xuất bán số hàng còn lại.
            </p>
          )}
          <p>
            Bạn có chắc muốn chuyển trạng thái sản phẩm <strong>{product.sku}</strong> sang{' '}
            <strong>{product.status === 'active' ? 'Ngừng kinh doanh' : 'Đang kinh doanh'}</strong>?
          </p>
        </div>
      </Dialog>
    </div>
  );
};
