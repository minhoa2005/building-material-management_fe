import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Tabs, message } from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileProductDetail } from '@features/owner/ownerTypes';
import {
  ProductDetailHeader,
  ProductDetailSidebar,
  ProductInfoTab,
  ProductLotsTab,
  ProductMovementsTab,
  ProductPackagingTab,
  ProductPurchaseHistoryTab,
  ProductToggleConfirmModal,
} from './components';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Role detection
  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('tile_erp_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const userRole = currentUser?.role || 'owner';
  const canEdit = userRole === 'owner' || userRole === 'admin';
  const canViewCost = userRole === 'owner' || userRole === 'admin' || userRole === 'accountant';

  // Load product
  const [product, setProduct] = useState<TileProductDetail | undefined>(() => {
    return id ? ownerStore.getProductById(id) : undefined;
  });

  // Edit Mode state (activates if query param mode=edit)
  const isEditModeRequested =
    searchParams.get('mode') === 'edit' || searchParams.get('edit') === 'true';
  const [isEditing, setIsEditing] = useState<boolean>(isEditModeRequested && canEdit);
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

  const allLots = useMemo(
    () => (product ? ownerStore.getLots().filter((l) => l.productId === product.id) : []),
    [product],
  );

  const hasInventory = product ? product.currentStockSqm > 0 || allLots.length > 0 : false;
  const hasPackaging = product?.packaging && product.packaging.length > 1;
  const boxPkg = product?.packaging.find((p) => p.name === 'Hộp');
  const isLowStock = product ? product.currentStockSqm < product.minStockSqm : false;
  const piecesPerSqm =
    product && product.sqmPerPiece > 0 ? (1 / product.sqmPerPiece).toFixed(1) : '—';
  const totalStockValue = product ? product.currentStockSqm * product.refPrice : 0;

  const handleStartEdit = useCallback(() => {
    if (!canEdit || !product) return;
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
  }, [canEdit, product, setSearchParams]);

  const handleCancelEdit = useCallback(() => {
    if (!product) return;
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
  }, [product, setSearchParams]);

  const handleSaveEdit = useCallback(() => {
    if (!product) return;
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
      oddLotThreshold:
        editForm.oddLotThreshold !== undefined
          ? Number(editForm.oddLotThreshold)
          : product.oddLotThreshold,
      description: editForm.description,
      priceHistory: history,
    };

    ownerStore.saveProduct(updated);
    setProduct(updated);
    setIsEditing(false);
    setSearchParams({});
    message.success('Đã lưu thay đổi thông tin sản phẩm thành công!');
  }, [editForm, product, setSearchParams]);

  const handleToggleBusiness = useCallback(() => {
    if (!product) return;
    const updated = ownerStore.toggleProductStatus(product.id);
    if (updated) {
      setProduct({ ...updated });
      setToggleModalOpen(false);
      message.success(
        `Đã chuyển trạng thái sang ${updated.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}`,
      );
    }
  }, [product]);

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  }, []);

  // Mock purchase history
  const purchaseHistory = useMemo(
    () => [
      {
        key: 'po-1',
        date: '15/08/2026',
        poCode: 'PO-PRI-2026-0812',
        supplier: product?.defaultSupplier || '',
        qty: '1.000 hộp (1.440 m²)',
        unitPrice: 175000,
        receiptCode: 'PNK-2026-0815',
        creator: 'Nguyễn Kế Toán',
      },
      {
        key: 'po-2',
        date: '10/06/2026',
        poCode: 'PO-PRI-2026-0604',
        supplier: product?.defaultSupplier || '',
        qty: '800 hộp (1.152 m²)',
        unitPrice: 172000,
        receiptCode: 'PNK-2026-0610',
        creator: 'Nguyễn Kế Toán',
      },
    ],
    [product?.defaultSupplier],
  );

  // Mock stock movements
  const stockMovements = useMemo(
    () => [
      {
        key: 'mv-1',
        date: '02/10/2026 14:30',
        docType: 'Phiếu xuất bán (PXK-0842)',
        typeKey: 'export',
        warehouse: 'Kho Hà Nội',
        inQty: '—',
        outQty: '50 hộp (72 m²)',
        balance: `${product?.currentBoxes || 0} hộp (${product?.currentStockSqm || 0} m²)`,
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
        balance: `${(product?.currentBoxes || 0) + 50} hộp`,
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
    ],
    [product?.currentBoxes, product?.currentStockSqm],
  );

  const tabItems = useMemo(
    () => {
      if (!product) return [];
      return [
        {
          key: 'info',
          label: 'Thông Tin Sản Phẩm & Giá Bán',
          children: (
            <ProductInfoTab
              product={product}
              isEditing={isEditing}
              canEdit={canEdit}
              canViewCost={canViewCost}
              editForm={editForm}
              setEditForm={setEditForm}
              onStartEdit={handleStartEdit}
              onCancelEdit={handleCancelEdit}
              onSaveEdit={handleSaveEdit}
              formatVND={formatVND}
            />
          ),
        },
        {
          key: 'packaging',
          label: 'Quy Cách & Quy Đổi',
          children: (
            <ProductPackagingTab
              product={product}
              onConfigurePackaging={() => navigate(`/products/${product.id}/packaging`)}
            />
          ),
        },
        {
          key: 'inventory',
          label: 'Tồn Theo Lô & Kệ (Toàn Bộ Kho)',
          children: (
            <ProductLotsTab
              lots={allLots}
              warehouseFilter={inventoryWarehouseFilter}
              onWarehouseFilterChange={setInventoryWarehouseFilter}
            />
          ),
        },
        ...(canViewCost
          ? [
              {
                key: 'purchase',
                label: 'Lịch Sử Mua Hàng (PO & NCC)',
                children: (
                  <ProductPurchaseHistoryTab
                    purchaseHistory={purchaseHistory}
                    formatVND={formatVND}
                  />
                ),
              },
            ]
          : []),
        {
          key: 'movements',
          label: 'Biến Động Thẻ Kho (Audit Trail)',
          children: (
            <ProductMovementsTab
              stockMovements={stockMovements}
              docTypeFilter={movementDocTypeFilter}
              onDocTypeFilterChange={setMovementDocTypeFilter}
            />
          ),
        },
      ];
    },
    [
      product,
      isEditing,
      canEdit,
      canViewCost,
      editForm,
      handleStartEdit,
      handleCancelEdit,
      handleSaveEdit,
      formatVND,
      allLots,
      inventoryWarehouseFilter,
      purchaseHistory,
      stockMovements,
      movementDocTypeFilter,
      navigate,
    ],
  );

  // If product not found
  if (!product) {
    return (
      <div className="w-full p-12 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy sản phẩm</h2>
        <p className="text-xs text-text-muted mb-4">
          Sản phẩm với mã này có thể đã bị xoá hoặc không tồn tại trong hệ thống.
        </p>
        <Button variant="primary" onClick={() => navigate('/products')}>
          Về danh sách sản phẩm
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
        {/* Header & Hero */}
        <ProductDetailHeader
          product={product}
          isEditing={isEditing}
          canEdit={canEdit}
          editName={editForm.name}
          hasPackaging={Boolean(hasPackaging)}
          onBack={() => navigate('/products')}
          onStartEdit={handleStartEdit}
          onCancelEdit={handleCancelEdit}
          onSaveEdit={handleSaveEdit}
          onConfigurePackaging={() => navigate(`/products/${product.id}/packaging`)}
          onToggleStatus={() => setToggleModalOpen(true)}
          onCreateNewGrade={() => navigate('/products/create')}
        />

        {/* Main 12-Column Responsive Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN (8 SPANS) — TABS CONTENT */}
          <div className="lg:col-span-8 space-y-5">
            <Tabs activeKey={activeTab} onChange={(k) => setActiveTab(k)} items={tabItems} />
          </div>

          {/* RIGHT COLUMN (4 SPANS) — SIDEBAR */}
          <ProductDetailSidebar
            product={product}
            isLowStock={isLowStock}
            boxPkg={boxPkg}
            piecesPerSqm={piecesPerSqm}
            totalStockValue={totalStockValue}
            formatVND={formatVND}
            onNavigatePackaging={() => navigate(`/products/${product.id}/packaging`)}
          />
        </div>

        {/* Confirmation Dialog for Business Status Toggle */}
        <ProductToggleConfirmModal
          open={toggleModalOpen}
          product={product}
          hasInventory={hasInventory}
          onClose={() => setToggleModalOpen(false)}
          onConfirm={handleToggleBusiness}
        />
      </div>
  );
};
