import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Dialog, Button, message } from '@shared/ui';
import { InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { ownerStore } from '@shared/lib';
import type { SupplierReturnItem } from '../types';
import type { TileProductDetail } from '@features/products/types';
import type { TileLot } from '@features/lots/types';
import type { WarehouseLocation } from '@features/warehouses/types';
import {
  SupplierReturnHeader,
  SupplierReturnGeneralInfo,
  SupplierReturnItemsTable,
  SupplierReturnConfirmModal,
  MOCK_SOURCE_RECEIPTS,
  type ReturnItemDraft,
} from './components';

export const SupplierReturnCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Prefill params from /defective-goods/:id
  const prefillDefectiveId = searchParams.get('defectiveGoodId') || searchParams.get('defectiveId');
  const prefillSupplierId = searchParams.get('supplierId');
  const prefillProductId = searchParams.get('productId');
  const prefillLotNumber = searchParams.get('lotNumber');
  const prefillBoxes = searchParams.get('boxes');
  const prefillReason = searchParams.get('reason');

  // Load reference data from store
  const allSuppliers = useMemo(() => ownerStore.getSuppliers(), []);
  const activeSuppliers = useMemo(
    () => allSuppliers.filter((s) => s.status === 'active'),
    [allSuppliers],
  );
  const products: TileProductDetail[] = useMemo(() => ownerStore.getProducts(), []);
  const lots: TileLot[] = useMemo(() => ownerStore.getLots(), []);
  const locations: WarehouseLocation[] = useMemo(() => ownerStore.getLocations(), []);

  // Form State
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(() => {
    if (prefillSupplierId && activeSuppliers.some((s) => s.id === prefillSupplierId)) {
      return prefillSupplierId;
    }
    return activeSuppliers[0]?.id || '';
  });

  const [requestDate, setRequestDate] = useState<string>(() => {
    return new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD
  });

  const [returnReason, setReturnReason] = useState<string>(() => {
    if (prefillReason) return prefillReason;
    return 'Vỡ / mẻ';
  });

  const [selectedReceiptCode, setSelectedReceiptCode] = useState<string>(() => {
    if (!prefillProductId) {
      const initialReceipts = MOCK_SOURCE_RECEIPTS.filter(
        (r) => r.supplierId === (prefillSupplierId || activeSuppliers[0]?.id || ''),
      );
      return initialReceipts[0]?.receiptCode || '';
    }
    return '';
  });
  const [notes, setNotes] = useState<string>(() => {
    if (prefillDefectiveId) {
      return `Đề xuất trả từ hồ sơ hàng lỗi #${prefillDefectiveId}`;
    }
    return '';
  });

  // Source Receipts filtered by selected supplier
  const availableReceipts = useMemo(() => {
    return MOCK_SOURCE_RECEIPTS.filter((r) => r.supplierId === selectedSupplierId);
  }, [selectedSupplierId]);

  // Items lines state
  const [items, setItems] = useState<ReturnItemDraft[]>(() => {
    // Check if prefilled from defective goods
    if (prefillProductId) {
      const prod = products.find((p) => p.id === prefillProductId);
      const boxPkg = prod?.packaging?.find((pkg) => pkg.name === 'Hộp');
      const sqm = boxPkg?.sqm || 1.44;
      const bCount = parseInt(prefillBoxes || '10', 10) || 10;
      return [
        {
          id: `draft-line-${Date.now()}`,
          productId: prefillProductId,
          productSku: prod?.sku || 'SKU-TEMP',
          productName: prod?.name || 'Gạch Lát Nền Lỗi',
          lotNumber: prefillLotNumber || 'LOT-TEMP-01',
          locationId: 'loc-01',
          locationName: 'Khu Hàng Lỗi K2 (Bãi D)',
          sqmPerBox: sqm,
          stockQty: bCount + 20,
          requestedQty: bCount,
          unitPrice: prod?.refPrice || 240000,
          unit: `Hộp (${sqm} m²)`,
          reason: prefillReason || 'Hàng lỗi kiểm định KCS đề xuất trả NCC',
        },
      ];
    }

    // Default: try auto-loading from first receipt if exists
    const firstReceipt = MOCK_SOURCE_RECEIPTS.find(
      (r) => r.supplierId === (activeSuppliers[0]?.id || ''),
    );
    if (firstReceipt && firstReceipt.items.length > 0) {
      return firstReceipt.items.map((it, idx) => ({
        id: `draft-line-${idx + 1}`,
        productId: it.productId,
        productSku: it.productSku,
        productName: it.productName,
        lotNumber: it.lotNumber,
        locationId: it.locationId,
        locationName: it.locationName,
        colorTone: it.colorTone,
        calibre: it.calibre,
        sqmPerBox: it.sqmPerBox,
        stockQty: it.availableBoxes,
        requestedQty: Math.min(10, it.availableBoxes),
        unitPrice: it.unitPrice,
        unit: it.unit,
        reason: 'Sứt vỡ góc khi vận chuyển giao hàng',
      }));
    }

    return [];
  });

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tableError, setTableError] = useState<string>('');

  // Modals
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle supplier change
  const handleSupplierChange = (supId: string) => {
    setSelectedSupplierId(supId);
    setSelectedReceiptCode('');
    // Auto populate from the first receipt of the new supplier if available
    const newReceipts = MOCK_SOURCE_RECEIPTS.filter((r) => r.supplierId === supId);
    if (newReceipts.length > 0 && newReceipts[0].items.length > 0) {
      setSelectedReceiptCode(newReceipts[0].receiptCode);
      setItems(
        newReceipts[0].items.map((it, idx) => ({
          id: `draft-line-${Date.now()}-${idx}`,
          productId: it.productId,
          productSku: it.productSku,
          productName: it.productName,
          lotNumber: it.lotNumber,
          locationId: it.locationId,
          locationName: it.locationName,
          colorTone: it.colorTone,
          calibre: it.calibre,
          sqmPerBox: it.sqmPerBox,
          stockQty: it.availableBoxes,
          requestedQty: Math.min(10, it.availableBoxes),
          unitPrice: it.unitPrice,
          unit: it.unit,
          reason: 'Lô hàng giao bị lỗi quy cách',
        })),
      );
    } else {
      setItems([]);
    }

    if (errors.supplierId) {
      setErrors((prev) => ({ ...prev, supplierId: '' }));
    }
  };

  // Handle source receipt change
  const handleReceiptChange = (code: string) => {
    setSelectedReceiptCode(code);
    if (!code) {
      return;
    }
    const receipt = availableReceipts.find((r) => r.receiptCode === code);
    if (receipt) {
      setItems(
        receipt.items.map((it, idx) => ({
          id: `receipt-line-${Date.now()}-${idx}`,
          productId: it.productId,
          productSku: it.productSku,
          productName: it.productName,
          lotNumber: it.lotNumber,
          locationId: it.locationId,
          locationName: it.locationName,
          colorTone: it.colorTone,
          calibre: it.calibre,
          sqmPerBox: it.sqmPerBox,
          stockQty: it.availableBoxes,
          requestedQty: Math.min(10, it.availableBoxes),
          unitPrice: it.unitPrice,
          unit: it.unit,
          reason: 'Lỗi phát hiện sau khi nhập kho từ phiếu ' + code,
        })),
      );
      setTableError('');
    }
  };

  // Item lines operations
  const handleAddItem = () => {
    const defaultProd = products[0];
    const boxPkg = defaultProd?.packaging?.find((pkg) => pkg.name === 'Hộp');
    const sqm = boxPkg?.sqm || 1.44;
    const prodLots = lots.filter((l) => l.productId === defaultProd?.id);
    const firstLot = prodLots[0];

    const newItem: ReturnItemDraft = {
      id: `custom-line-${Date.now()}`,
      productId: defaultProd?.id || '',
      productSku: defaultProd?.sku || '',
      productName: defaultProd?.name || '',
      lotNumber: firstLot?.lotNumber || 'LOT-2026-A1',
      locationId: 'loc-01',
      locationName: firstLot?.locationName || 'Khu Hàng Lỗi K2',
      sqmPerBox: sqm,
      stockQty: firstLot?.remainingBoxes || 50,
      requestedQty: 1,
      unitPrice: defaultProd?.refPrice || 240000,
      unit: `Hộp (${sqm} m²)`,
      reason: '',
    };

    setItems((prev) => [...prev, newItem]);
    setTableError('');
  };

  const handleUpdateItem = (index: number, updates: Partial<ReturnItemDraft>) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...updates };
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Validation function
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!selectedSupplierId) {
      newErrors.supplierId = 'Vui lòng chọn nhà cung cấp.';
    }
    if (!requestDate) {
      newErrors.requestDate = 'Vui lòng chọn ngày yêu cầu.';
    }
    if (!returnReason) {
      newErrors.returnReason = 'Vui lòng chọn lý do trả hàng.';
    }
    if (notes.length > 500) {
      newErrors.notes = 'Ghi chú không được vượt quá 500 ký tự.';
    }

    if (items.length === 0) {
      setTableError('Yêu cầu trả hàng phải có ít nhất 1 dòng mặt hàng.');
      newErrors.items = 'Chưa có mặt hàng.';
    } else {
      // Validate line items
      let hasLineError = false;
      for (const item of items) {
        if (!item.productId) {
          setTableError('Vui lòng chọn đầy đủ sản phẩm cho tất cả các dòng.');
          hasLineError = true;
          break;
        }
        if (!item.lotNumber) {
          setTableError('Vui lòng chọn mã lô cho tất cả các dòng.');
          hasLineError = true;
          break;
        }
        if (!item.locationName) {
          setTableError('Vui lòng chọn vị trí lấy hàng cho tất cả các dòng.');
          hasLineError = true;
          break;
        }
        if (!item.requestedQty || item.requestedQty <= 0) {
          setTableError('Số lượng trả phải lớn hơn 0.');
          hasLineError = true;
          break;
        }
        if (item.requestedQty > item.stockQty) {
          setTableError(`Số lượng trả (${item.requestedQty} hộp) vượt quá tồn khả trả (${item.stockQty} hộp).`);
          hasLineError = true;
          break;
        }
        if (item.reason && item.reason.length > 200) {
          setTableError('Lý do dòng không được vượt quá 200 ký tự.');
          hasLineError = true;
          break;
        }
      }
      if (!hasLineError) {
        setTableError('');
      } else {
        newErrors.items = 'Lỗi dữ liệu dòng hàng.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Save as Draft
  const handleSaveDraft = async () => {
    if (!selectedSupplierId) {
      setErrors({ supplierId: 'Vui lòng chọn nhà cung cấp để lưu nháp.' });
      message.error('Vui lòng chọn nhà cung cấp.');
      return;
    }
    if (items.length === 0) {
      setTableError('Vui lòng thêm ít nhất 1 dòng hàng để lưu nháp.');
      message.error('Yêu cầu trả phải có ít nhất 1 dòng hàng.');
      return;
    }

    const supplier = allSuppliers.find((s) => s.id === selectedSupplierId);
    if (!supplier) return;

    setIsSubmitting(true);
    try {
      const returnItems: SupplierReturnItem[] = items.map((it, idx) => ({
        id: `ret-item-${Date.now()}-${idx}`,
        productId: it.productId,
        productSku: it.productSku,
        productName: it.productName,
        lotNumber: it.lotNumber,
        locationName: it.locationName,
        colorTone: it.colorTone,
        calibre: it.calibre,
        sqmPerBox: it.sqmPerBox,
        boxesCount: it.requestedQty,
        totalSqm: Number((it.requestedQty * it.sqmPerBox).toFixed(2)),
        stockQty: it.stockQty,
        requestedQty: it.requestedQty,
        unit: it.unit,
        unitPrice: it.unitPrice,
        reason: it.reason || returnReason,
      }));

      ownerStore.createSupplierReturn({
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierCode: supplier.code,
        status: 'draft',
        returnReason,
        requestDate,
        sourceReceiptCode: selectedReceiptCode || undefined,
        notes,
        items: returnItems,
      });

      message.success('Đã lưu nháp yêu cầu trả hàng NCC thành công!');
      navigate('/supplier-returns');
    } catch {
      message.error('Có lỗi xảy ra khi lưu nháp.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open confirm modal for Send for Approval
  const handleOpenSubmit = () => {
    if (validateForm()) {
      setConfirmModalOpen(true);
    } else {
      message.error('Vui lòng kiểm tra lại các trường thông tin bắt buộc.');
    }
  };

  // Confirm Send for Approval
  const handleConfirmSubmit = async () => {
    const supplier = allSuppliers.find((s) => s.id === selectedSupplierId);
    if (!supplier) return;

    setIsSubmitting(true);
    try {
      const returnItems: SupplierReturnItem[] = items.map((it, idx) => ({
        id: `ret-item-${Date.now()}-${idx}`,
        productId: it.productId,
        productSku: it.productSku,
        productName: it.productName,
        lotNumber: it.lotNumber,
        locationName: it.locationName,
        colorTone: it.colorTone,
        calibre: it.calibre,
        sqmPerBox: it.sqmPerBox,
        boxesCount: it.requestedQty,
        totalSqm: Number((it.requestedQty * it.sqmPerBox).toFixed(2)),
        stockQty: it.stockQty,
        requestedQty: it.requestedQty,
        unit: it.unit,
        unitPrice: it.unitPrice,
        reason: it.reason || returnReason,
      }));

      ownerStore.createSupplierReturn({
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierCode: supplier.code,
        status: 'pending',
        returnReason,
        requestDate,
        sourceReceiptCode: selectedReceiptCode || undefined,
        notes,
        items: returnItems,
      });

      setConfirmModalOpen(false);
      message.success('Đã gửi duyệt yêu cầu trả hàng NCC thành công (Chờ duyệt)!');
      navigate('/supplier-returns');
    } catch {
      message.error('Có lỗi xảy ra khi gửi duyệt.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Cancel
  const handleCancel = () => {
    if (items.length > 0 || notes.trim()) {
      setCancelModalOpen(true);
    } else {
      navigate('/supplier-returns');
    }
  };

  const selectedSupplier = allSuppliers.find((s) => s.id === selectedSupplierId);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header with Breadcrumbs & Action Buttons */}
      <SupplierReturnHeader
        onCancel={handleCancel}
        onSaveDraft={handleSaveDraft}
        onSubmit={handleOpenSubmit}
        isSubmitting={isSubmitting}
      />

      {/* Prefill from Defective Goods Alert Banner */}
      {prefillDefectiveId && (
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined className="text-brand" />}
          message="Khởi tạo từ hồ sơ hàng lỗi KCS"
          description={
            <span>
              Đang tạo yêu cầu xuất trả nhà cung cấp từ đề xuất hàng lỗi{' '}
              <strong>#{prefillDefectiveId}</strong>. Các thông tin mã sản phẩm, lô hàng và số lượng
              lỗi đã được tự động nạp vào bảng.
            </span>
          }
          className="border-brand/30 bg-brand-light"
        />
      )}

      {/* 2. General Information Section */}
      <SupplierReturnGeneralInfo
        suppliers={activeSuppliers}
        selectedSupplierId={selectedSupplierId}
        onSupplierChange={handleSupplierChange}
        requestDate={requestDate}
        onRequestDateChange={setRequestDate}
        returnReason={returnReason}
        onReturnReasonChange={setReturnReason}
        sourceReceipts={availableReceipts}
        selectedReceiptCode={selectedReceiptCode}
        onReceiptChange={handleReceiptChange}
        notes={notes}
        onNotesChange={setNotes}
        errors={errors}
      />

      {/* 3. Items Lines Section */}
      <SupplierReturnItemsTable
        items={items}
        onAddItem={handleAddItem}
        onUpdateItem={handleUpdateItem}
        onRemoveItem={handleRemoveItem}
        products={products}
        lots={lots}
        locations={locations}
        tableError={tableError}
      />

      {/* Confirm Submission Dialog */}
      <SupplierReturnConfirmModal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        supplier={selectedSupplier}
        requestDate={requestDate}
        returnReason={returnReason}
        sourceReceiptCode={selectedReceiptCode}
        items={items}
        isSubmitting={isSubmitting}
      />

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Xác nhận huỷ thao tác"
        icon={<WarningOutlined className="text-status-warning" />}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button variant="outline" onClick={() => setCancelModalOpen(false)}>
              Tiếp tục soạn
            </Button>
            <Button variant="danger" onClick={() => navigate('/supplier-returns')}>
              Huỷ và rời đi
            </Button>
          </div>
        }
      >
        <p className="text-xs text-text-secondary py-2">
          Dữ liệu yêu cầu trả hàng đang nhập chưa được lưu. Bạn có chắc chắn muốn huỷ và quay về danh
          sách trả hàng?
        </p>
      </Dialog>
    </div>
  );
};

