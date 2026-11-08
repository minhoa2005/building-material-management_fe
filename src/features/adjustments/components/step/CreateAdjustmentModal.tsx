import React, { useState, useEffect } from 'react';
import {
  CloseOutlined,
  PlusCircleOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select, message } from '@shared/ui';
import { ownerStore } from '@shared/lib';
import type { AdjustmentItem, StockAdjustment } from '@features/adjustments/types';

export interface CreateAdjustmentModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  prefill?: {
    warehouseName?: string;
    zone?: string;
    sourceDocType?: StockAdjustment['sourceDocType'];
    sourceDoc?: string;
    productSku?: string;
    lotNumber?: string;
    colorTone?: string;
    calibre?: string;
    locationCode?: string;
    boxes?: number;
    reason?: string;
    reasonCategory?: NonNullable<StockAdjustment['reasonCategory']>;
  };
}

export const CreateAdjustmentModal: React.FC<CreateAdjustmentModalProps> = ({
  open,
  onClose,
  onCreated,
  prefill,
}) => {
  const warehouses = ownerStore.getWarehouses();
  const products = ownerStore.getProducts();

  const [createWarehouse, setCreateWarehouse] = useState(warehouses[0]?.name || 'Kho Hà Nội (Kho Tổng)');
  const [createZone, setCreateZone] = useState('Khu K1 (Gạch lát nền)');
  const [createSourceType, setCreateSourceType] = useState<StockAdjustment['sourceDocType']>('defect_note');
  const [createSourceDoc, setCreateSourceDoc] = useState('BBHL-2026-8801');
  const [createCreatedBy, setCreateCreatedBy] = useState('Nguyễn Văn Hùng (Thủ kho Hà Nội)');
  const [createDepartment, setCreateDepartment] = useState('Ban Quản trị Kho Tổng');
  const [createReasonCat, setCreateReasonCat] = useState<NonNullable<StockAdjustment['reasonCategory']>>('forklift_breakage');
  const [createNotes, setCreateNotes] = useState('');

  // Line items state for create modal
  const [newItemSku, setNewItemSku] = useState(products[0]?.sku || 'GK-PRI-8080-A1');
  const [newItemLot, setNewItemLot] = useState('LOT-202610-A01');
  const [newItemTone, setNewItemTone] = useState('B08');
  const [newItemCalibre, setNewItemCalibre] = useState('C2');
  const [newItemLocation, setNewItemLocation] = useState('K1-A-01-05');
  const [newItemBookQty, setNewItemBookQty] = useState('50');
  const [newItemActualQty, setNewItemActualQty] = useState('46');
  const [newItemReason, setNewItemReason] = useState('Vỡ góc 4 hộp do va chạm xe nâng khi xếp dỡ');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open || !prefill) return;
    const timer = setTimeout(() => {
      if (prefill.warehouseName) setCreateWarehouse(prefill.warehouseName);
      if (prefill.zone) setCreateZone(prefill.zone);
      if (prefill.sourceDocType) setCreateSourceType(prefill.sourceDocType);
      if (prefill.sourceDoc) setCreateSourceDoc(prefill.sourceDoc);
      if (prefill.productSku) setNewItemSku(prefill.productSku);
      if (prefill.lotNumber) setNewItemLot(prefill.lotNumber);
      if (prefill.colorTone) setNewItemTone(prefill.colorTone);
      if (prefill.calibre) setNewItemCalibre(prefill.calibre);
      if (prefill.locationCode) setNewItemLocation(prefill.locationCode);
      if (prefill.boxes !== undefined) {
        setNewItemBookQty(prefill.boxes.toString());
        setNewItemActualQty('0');
      }
      if (prefill.reason) setNewItemReason(prefill.reason);
      if (prefill.reasonCategory) setCreateReasonCat(prefill.reasonCategory);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, prefill]);

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!createWarehouse.trim()) {
      newErrors.warehouse = 'Vui lòng chọn kho hàng phát sinh.';
    }
    const bQty = parseInt(newItemBookQty, 10);
    const aQty = parseInt(newItemActualQty, 10);
    if (isNaN(bQty) || bQty < 0) {
      newErrors.bookQty = 'Số lượng tồn sổ sách phải là số nguyên ≥ 0.';
    }
    if (isNaN(aQty) || aQty < 0) {
      newErrors.actualQty = 'Số lượng thực tế kiểm đếm phải là số nguyên ≥ 0.';
    }
    if (!isNaN(bQty) && !isNaN(aQty) && bQty !== aQty && !newItemReason.trim()) {
      newErrors.reason = 'Vui lòng nhập lý do chi tiết cho phần chênh lệch.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    const selProd = products.find((p) => p.sku === newItemSku) || products[0];
    const dQty = aQty - bQty;
    const sqmPerBox = selProd?.packaging?.[0]?.sqm || 1.44;
    const diffSqm = Math.round(dQty * sqmPerBox * 100) / 100;
    const costPrice = Math.round((selProd?.refPrice || 250000) * sqmPerBox);
    const impactVal = dQty * costPrice;

    const newItem: AdjustmentItem = {
      id: `adj-i-new-${Date.now().toString().slice(-4)}`,
      productSku: selProd.sku,
      productName: selProd.name,
      lotNumber: newItemLot.trim() || 'LOT-202610-A01',
      colorTone: newItemTone.trim() || 'B08',
      calibre: newItemCalibre.trim() || 'C2',
      locationCode: newItemLocation.trim() || 'K1-A-01-05',
      sqmPerBox,
      bookQty: bQty,
      actualQty: aQty,
      diffQty: dQty,
      diffSqm,
      costPrice,
      impactValue: impactVal,
      diffHistory90d: 'Phát sinh mới',
      reason: newItemReason.trim() || 'Hao hụt ghi nhận tại chỗ',
    };

    const newAdjustment = ownerStore.createAdjustment({
      sourceDoc: createSourceDoc.trim() || 'BB-2026-OCT-01',
      sourceDocType: createSourceType,
      warehouseName: createWarehouse,
      warehouseZone: createZone.trim() || 'Toàn kho',
      totalIncreaseQty: dQty > 0 ? dQty : 0,
      totalDecreaseQty: dQty < 0 ? Math.abs(dQty) : 0,
      totalImpactValue: impactVal,
      totalImpactSqm: diffSqm,
      notes: createNotes.trim() || `Lập biên bản bởi ${createCreatedBy}`,
      createdBy: createCreatedBy.trim(),
      department: createDepartment.trim(),
      reasonCategory: createReasonCat,
      severity: Math.abs(impactVal) >= 2000000 ? 'critical' : Math.abs(impactVal) >= 500000 ? 'medium' : 'low',
      evidencePhotos: [
        {
          id: `ev-new-${Date.now().toString().slice(-4)}`,
          title: `Biên bản hiện trường ${selProd.sku}`,
          description: newItemReason.trim() || 'Ảnh chụp kiện gạch nứt vỡ bốc xếp',
          tag: 'Ảnh hiện trường',
        },
      ],
      items: [newItem],
    });

    message.success(`Đã lập thành công phiếu điều chỉnh ${newAdjustment.code}! Đang chờ duyệt.`);
    onClose();
    onCreated();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <PlusCircleOutlined className="text-brand" />
          Lập phiếu điều chỉnh tồn kho mới
        </span>
      }
      width={680}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" size="sm" onClick={onClose} leftIcon={<CloseOutlined />}>
            Huỷ
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit} leftIcon={<PlusCircleOutlined />}>
            Lập phiếu & Gửi phê duyệt
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs max-h-[75vh] overflow-y-auto pr-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-text-main mb-1">Kho hàng phát sinh *:</label>
            <Select
              status={errors.warehouse ? 'error' : undefined}
              value={createWarehouse}
              onChange={(v) => {
                setCreateWarehouse(v as string);
                if (errors.warehouse) setErrors((prev) => ({ ...prev, warehouse: '' }));
              }}
              options={warehouses.map((w) => ({ value: w.name, label: w.name }))}
              className="w-full"
            />
            {errors.warehouse && (
              <span className="mt-1 block text-xs text-status-error">{errors.warehouse}</span>
            )}
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Phân khu kệ kho:</label>
            <Input
              value={createZone}
              onChange={(e) => setCreateZone(e.target.value)}
              placeholder="VD: Khu K1 (Gạch lát nền)"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-text-main mb-1">Loại chứng từ nguồn:</label>
            <Select
              value={createSourceType}
              onChange={(v) => setCreateSourceType(v as StockAdjustment['sourceDocType'])}
              options={[
                { value: 'defect_note', label: 'Biên bản hàng hỏng tại kho' },
                { value: 'stocktake', label: 'Kiểm kê kho' },
                { value: 'transfer_discrepancy', label: 'Chênh lệch chuyển kho' },
                { value: 'manual', label: 'Điều chỉnh kiểm đếm đột xuất' },
              ]}
              className="w-full"
            />
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Mã chứng từ tham chiếu:</label>
            <Input
              value={createSourceDoc}
              onChange={(e) => setCreateSourceDoc(e.target.value)}
              placeholder="VD: BBHL-2026-1005"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-text-main mb-1">Người lập biên bản:</label>
            <Input
              value={createCreatedBy}
              onChange={(e) => setCreateCreatedBy(e.target.value)}
              placeholder="Họ tên nhân viên lập"
            />
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Bộ phận công tác:</label>
            <Input
              value={createDepartment}
              onChange={(e) => setCreateDepartment(e.target.value)}
              placeholder="VD: Tổ Quản lý Kho Tổng"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">Nhóm nguyên nhân chính *:</label>
          <Select
            value={createReasonCat}
            onChange={(v) => setCreateReasonCat(v as NonNullable<StockAdjustment['reasonCategory']>)}
            options={[
              { value: 'forklift_breakage', label: 'Vỡ do xe nâng va chạm bốc xếp' },
              { value: 'moisture_damage', label: 'Ẩm ướt rạn men / dột kho / ngấm sàn' },
              { value: 'transit_loss', label: 'Sự cố xe tải trung chuyển đổ vỡ' },
              { value: 'count_error', label: 'Sai sót kiểm đếm nhập xuất kho' },
              { value: 'normal_tolerance', label: 'Hao hụt tự nhiên trong định mức (≤ 1.5%)' },
            ]}
            className="w-full"
          />
        </div>

        {/* Dòng sản phẩm gạch chi tiết */}
        <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-3">
          <span className="font-bold text-text-main text-xs uppercase block">
            Dòng Gạch Điều Chỉnh
          </span>

          <div>
            <label className="block font-semibold text-text-muted mb-1">Sản phẩm gạch:</label>
            <Select
              value={newItemSku}
              onChange={(v) => setNewItemSku(v as string)}
              options={products.map((p) => ({
                value: p.sku,
                label: `${p.name} (${p.sku})`,
              }))}
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block font-semibold text-text-muted mb-1">Lô sản xuất:</label>
              <Input
                value={newItemLot}
                onChange={(e) => setNewItemLot(e.target.value)}
                placeholder="Lô hàng"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-muted mb-1">Tone màu:</label>
              <Input
                value={newItemTone}
                onChange={(e) => setNewItemTone(e.target.value)}
                placeholder="VD: B08"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-muted mb-1">Calibre:</label>
              <Input
                value={newItemCalibre}
                onChange={(e) => setNewItemCalibre(e.target.value)}
                placeholder="VD: C2"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-muted mb-1">Vị trí kệ:</label>
              <Input
                value={newItemLocation}
                onChange={(e) => setNewItemLocation(e.target.value)}
                placeholder="K1-A-01"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-muted mb-1">Tồn sổ sách (hộp):</label>
              <Input
                type="number"
                status={errors.bookQty ? 'error' : undefined}
                value={newItemBookQty}
                onChange={(e) => {
                  setNewItemBookQty(e.target.value);
                  if (errors.bookQty) setErrors((prev) => ({ ...prev, bookQty: '' }));
                }}
              />
              {errors.bookQty && (
                <span className="mt-1 block text-xs text-status-error">{errors.bookQty}</span>
              )}
            </div>
            <div>
              <label className="block font-semibold text-text-muted mb-1">Tồn thực tế kiểm đếm (hộp):</label>
              <Input
                type="number"
                status={errors.actualQty ? 'error' : undefined}
                value={newItemActualQty}
                onChange={(e) => {
                  setNewItemActualQty(e.target.value);
                  if (errors.actualQty) setErrors((prev) => ({ ...prev, actualQty: '' }));
                }}
              />
              {errors.actualQty && (
                <span className="mt-1 block text-xs text-status-error">{errors.actualQty}</span>
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-muted mb-1">Lý do chi tiết dòng hàng:</label>
            <Input
              status={errors.reason ? 'error' : undefined}
              value={newItemReason}
              onChange={(e) => {
                setNewItemReason(e.target.value);
                if (errors.reason) setErrors((prev) => ({ ...prev, reason: '' }));
              }}
              placeholder="VD: Vỡ 4 hộp do va chạm góc kệ khi nâng hàng"
            />
            {errors.reason && (
              <span className="mt-1 block text-xs text-status-error">{errors.reason}</span>
            )}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">Ghi chú hiện trường bổ sung:</label>
          <Input.TextArea
            value={createNotes}
            onChange={(e) => setCreateNotes(e.target.value)}
            placeholder="Ghi chú thêm về điều kiện kho bãi hoặc hiện trường..."
            rows={2}
          />
        </div>
      </div>
    </Dialog>
  );
};


