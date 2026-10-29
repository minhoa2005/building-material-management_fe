import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Tabs, message } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import { PURCHASE_ORDER_STATUS_LABELS } from '@features/purchase-orders/purchaseOrderTypes';
import { ownerStore } from '@shared/lib';
import type { TileProductDetail } from '@features/products/types';
import {
  ProductDetailHeader,
  ProductDetailSidebar,
  ProductInfoTab,
  ProductLotsTab,
  ProductMovementsTab,
  ProductPackagingTab,
  ProductPurchaseHistoryTab,
  ProductSalesHistoryTab,
  ProductSalesInfoTab,
  ProductToggleConfirmModal,
} from './components';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Role detection
  const userRole = useCurrentRole();
  const isAccountant = userRole === 'accountant';
  const isSales = userRole === 'sales';
  const isWarehouse = userRole === 'warehouse';
  const canEdit = (userRole === 'owner' || userRole === 'admin') && !isAccountant && !isSales && !isWarehouse;
  const canViewCost = (userRole === 'owner' || userRole === 'admin' || isAccountant) && !isSales && !isWarehouse;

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
  const [activeTab, setActiveTab] = useState(isSales ? 'sales-info' : 'info');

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
    if (!canEdit || !product) return;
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
  }, [canEdit, editForm, product, setSearchParams]);

  const handleToggleBusiness = useCallback(() => {
    if (!canEdit || !product) return;
    const updated = ownerStore.toggleProductStatus(product.id);
    if (updated) {
      setProduct({ ...updated });
      setToggleModalOpen(false);
      message.success(
        `Đã chuyển trạng thái sang ${updated.status === 'active' ? 'Đang kinh doanh' : 'Ngừng kinh doanh'}`,
      );
    }
  }, [canEdit, product]);

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  }, []);

  const purchaseHistory = useMemo(() => purchaseOrderStore.getOrders().flatMap((order) =>
    order.items.filter((item) => item.productId === product?.id).map((item) => ({
      key: `${order.id}-${item.id}`,
      poId: order.id,
      date: order.orderedAt,
      poCode: order.code,
      supplier: order.supplierName,
      qty: `${item.qtyBoxes} hộp (${(item.qtyBoxes * item.sqmPerBox).toLocaleString('vi-VN')} m²)`,
      unitPrice: item.unitPrice,
      receivedQty: `${item.receivedBoxes} hộp (${(item.receivedBoxes * item.sqmPerBox).toLocaleString('vi-VN')} m²)`,
      status: PURCHASE_ORDER_STATUS_LABELS[order.status],
    })),
  ), [product?.id]);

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

      if (isSales) {
        return [
          {
            key: 'sales-info',
            label: 'Thông Tin Bán Hàng',
            children: (
              <ProductSalesInfoTab
                product={product}
                formatVND={formatVND}
              />
            ),
          },
          {
            key: 'sales-lots',
            label: 'Tồn Theo Lô',
            children: (
              <ProductLotsTab
                lots={allLots}
                warehouseFilter={inventoryWarehouseFilter}
                onWarehouseFilterChange={setInventoryWarehouseFilter}
                isSales={true}
                oddLotThreshold={product.oddLotThreshold}
              />
            ),
          },
          {
            key: 'sales-issue-history',
            label: 'Lịch Sử Xuất',
            children: (
              <ProductSalesHistoryTab
                product={product}
              />
            ),
          },
        ];
      }

      if (isWarehouse) {
        return [
          {
            key: 'info',
            label: 'Thông Tin',
            children: (
              <div className="space-y-6">
                <ProductInfoTab
                  product={product}
                  isEditing={false}
                  canEdit={false}
                  canViewCost={false}
                  editForm={editForm}
                  setEditForm={setEditForm}
                  onStartEdit={handleStartEdit}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdit={handleSaveEdit}
                  formatVND={formatVND}
                />
                <ProductPackagingTab
                  product={product}
                  canConfigure={false}
                  onConfigurePackaging={() => {}}
                />
              </div>
            ),
          },
          {
            key: 'inventory',
            label: 'Tồn Theo Lô & Vị Trí',
            children: (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-bg-neutral/40 p-3 rounded-lg border border-border-divider">
                  <span className="text-xs text-text-secondary">
                    Xem tồn chi tiết toàn kho và phân bổ vị trí kệ lưu trữ tại màn hình Tồn kho.
                  </span>
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => navigate('/inventory')}
                    className="p-0! text-brand font-semibold text-xs"
                  >
                    Mở màn hình Tồn kho &rarr;
                  </Button>
                </div>
                <ProductLotsTab
                  lots={allLots}
                  warehouseFilter={inventoryWarehouseFilter}
                  onWarehouseFilterChange={setInventoryWarehouseFilter}
                />
              </div>
            ),
          },
          {
            key: 'movements',
            label: 'Biến Động Gần Đây',
            children: (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-bg-neutral/40 p-3 rounded-lg border border-border-divider">
                  <span className="text-xs text-text-secondary">
                    Hiển thị 20 biến động mới nhất của sản phẩm. Xem đầy đủ lịch sử tại Biến động tồn kho.
                  </span>
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => navigate('/inventory/movements')}
                    className="p-0! text-brand font-semibold text-xs"
                  >
                    Xem lịch sử biến động &rarr;
                  </Button>
                </div>
                <ProductMovementsTab
                  stockMovements={stockMovements.slice(0, 20)}
                  docTypeFilter={movementDocTypeFilter}
                  onDocTypeFilterChange={setMovementDocTypeFilter}
                />
              </div>
            ),
          },
        ];
      }

      if (isAccountant) {
        return [
          {
            key: 'info',
            label: 'Thông Tin Chung',
            children: (
              <div className="space-y-6">
              <ProductInfoTab
                product={product}
                isEditing={false}
                canEdit={false}
                canViewCost={true}
                editForm={editForm}
                setEditForm={setEditForm}
                onStartEdit={handleStartEdit}
                onCancelEdit={handleCancelEdit}
                onSaveEdit={handleSaveEdit}
                formatVND={formatVND}
              />
              <ProductPackagingTab product={product} canConfigure={false} onConfigurePackaging={() => navigate(`/products/${product.id}/packaging`)} />
              </div>
            ),
          },
          {
            key: 'purchase',
            label: 'Lịch Sử Mua Hàng',
            children: (
              <ProductPurchaseHistoryTab
                purchaseHistory={purchaseHistory}
                formatVND={formatVND}
              />
            ),
          },
          {
            key: 'inventory',
            label: 'Tồn Kho (Chỉ Đọc)',
            children: (
              <ProductLotsTab
                lots={allLots}
                warehouseFilter={inventoryWarehouseFilter}
                onWarehouseFilterChange={setInventoryWarehouseFilter}
              />
            ),
          },
        ];
      }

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
              canConfigure={canEdit}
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
      isAccountant,
      isSales,
      isWarehouse,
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
    <div className="w-full min-w-0 space-y-6 p-6">
        {/* Header & Hero */}
        <ProductDetailHeader
          product={product}
          isEditing={isEditing}
          canEdit={canEdit}
          isSales={isSales}
          onCreateIssueRequest={() => navigate(`/issue-requests/create?productId=${product.id}`)}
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
          <div className="lg:col-span-8 min-w-0 space-y-6">
            <Tabs activeKey={activeTab} onChange={(k) => setActiveTab(k)} items={tabItems} />
          </div>

          {/* RIGHT COLUMN (4 SPANS) — SIDEBAR */}
          <ProductDetailSidebar
            product={product}
            canEdit={canEdit}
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
          open={canEdit && toggleModalOpen}
          product={product}
          hasInventory={hasInventory}
          onClose={() => setToggleModalOpen(false)}
          onConfirm={handleToggleBusiness}
        />
      </div>
  );
};


