import React from 'react';
import {
  AlertOutlined,
  BranchesOutlined,
  PlusOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Input,
  Select,
  Tag,
} from '@shared/ui';
import type {
  GoodsReceiptItem,
  InspectionResult,
  ReceiptDefectResolution,
  ReceiptDefectSeverity,
  ReceiptDefectType,
  ReceiptDiscrepancyReason,
  ReceiptDiscrepancyResolution,
} from '@features/receipts/goodsReceiptTypes';
import {
  INSPECTION_RESULT_LABELS,
  RECEIPT_DEFECT_RESOLUTION_LABELS,
  RECEIPT_DEFECT_SEVERITY_LABELS,
  RECEIPT_DEFECT_TYPE_LABELS,
  RECEIPT_DISCREPANCY_REASON_LABELS,
  RECEIPT_DISCREPANCY_RESOLUTION_LABELS,
} from '@features/receipts/goodsReceiptTypes';
import type { WarehouseLocation } from '@features/warehouses/types';


export interface ReceiptItemRowExpansionProps {
  item: GoodsReceiptItem;
  canEdit: boolean;
  locations: WarehouseLocation[];
  onUpdate: (updates: Partial<GoodsReceiptItem>) => void;
  onSplitLine: () => void;
  onRequestCreateLot: () => void;
}

export const ReceiptItemRowExpansion: React.FC<ReceiptItemRowExpansionProps> = ({
  item,
  canEdit,
  locations,
  onUpdate,
  onSplitLine,
  onRequestCreateLot,
}) => {
  const isToneMismatch = Boolean(
    item.expectedTone &&
      item.colorTone &&
      item.expectedTone.toLowerCase() !== item.colorTone.toLowerCase(),
  );

  const diffBoxes = item.receivedBoxes - item.expectedBoxes;
  const hasDiscrepancy = diffBoxes !== 0;

  // Filter locations: active & has capacity
  const validLocations = locations.filter((loc) => {
    if (loc.status !== 'active') return false;
    if (loc.fillPercent >= 100) return false;
    return true;
  });

  const handleReceivedBoxesChange = (val: number) => {
    const boxes = Math.max(0, val);
    const passed = item.inspectionResult === 'passed' ? boxes : Math.min(item.passedBoxes, boxes);
    onUpdate({
      receivedBoxes: boxes,
      passedBoxes: passed,
    });
  };

  const handleInspectionResultChange = (res: InspectionResult) => {
    let passed = item.passedBoxes;
    if (res === 'passed') {
      passed = item.receivedBoxes;
    } else if (res === 'failed') {
      passed = 0;
    } else if (res === 'partial' && passed >= item.receivedBoxes) {
      passed = Math.max(0, item.receivedBoxes - 1);
    }
    onUpdate({
      inspectionResult: res,
      passedBoxes: passed,
    });
  };

  return (
    <div className='p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-4'>
      {/* 1. UC-36: Nhập thực nhận & Lô & Quy cách */}
      <Card
        size='small'
        className='border-slate-200 bg-white shadow-sm'
        title={<span className='font-semibold text-slate-800 text-xs uppercase'>UC-36: Thực nhận & Lô hàng</span>}
        extra={
          canEdit && !item.isSplitLine ? (
            <Button
              size='small'
              icon={<BranchesOutlined />}
              onClick={onSplitLine}
            >
              Tách dòng theo lô
            </Button>
          ) : null
        }
      >
        <div className='grid grid-cols-1 md:grid-cols-4 gap-3 text-xs'>
          <div>
            <label className='block font-medium text-slate-700 mb-1'>SL thực nhận (hộp):</label>
            <Input
              type='number'
              min={0}
              disabled={!canEdit}
              value={item.receivedBoxes}
              onChange={(e) => handleReceivedBoxesChange(Number(e.target.value) || 0)}
              className='w-full'
            />
            <span className='text-[11px] text-slate-500 mt-0.5 block'>
              = {item.receivedSqm} m² ({item.receivedBoxes * item.piecesPerBox} viên)
            </span>
          </div>

          <div>
            <div className='flex items-center justify-between mb-1'>
              <label className='font-medium text-slate-700'>Mã Lô hàng:</label>
              {canEdit && (
                <Button
                  type='link'
                  size='small'
                  icon={<PlusOutlined />}
                  onClick={onRequestCreateLot}
                  className='p-0! h-auto! text-[11px]'
                >
                  + Tạo lô
                </Button>
              )}
            </div>
            <Input
              disabled={!canEdit}
              placeholder='Nhập hoặc chọn mã lô'
              value={item.lotNumber}
              onChange={(e) => onUpdate({ lotNumber: e.target.value })}
              className='w-full'
            />
          </div>

          <div>
            <label className='block font-medium text-slate-700 mb-1'>Tone màu / Cỡ:</label>
            <div className='flex gap-1.5'>
              <Input
                disabled={!canEdit}
                placeholder='Tone (VD: T01)'
                value={item.colorTone}
                onChange={(e) => onUpdate({ colorTone: e.target.value })}
                className='w-1/2'
              />
              <Input
                disabled={!canEdit}
                placeholder='Cỡ (VD: C2)'
                value={item.calibre}
                onChange={(e) => onUpdate({ calibre: e.target.value })}
                className='w-1/2'
              />
            </div>
            {isToneMismatch && (
              <span className='text-[11px] text-amber-700 flex items-center gap-1 mt-0.5'>
                <WarningOutlined /> Khác tone PO: <strong>{item.expectedTone}</strong>
              </span>
            )}
          </div>

          <div>
            <label className='block font-medium text-slate-700 mb-1'>Vị trí cất đạt (bắt buộc):</label>
            <Select
              disabled={!canEdit}
              placeholder='Chọn vị trí xếp hàng'
              value={item.storageLocationId}
              onChange={(val) => {
                const loc = locations.find((l) => l.id === val);
                onUpdate({
                  storageLocationId: val,
                  storageLocationCode: loc?.code,
                  storageLocationName: loc ? `${loc.code} (${loc.zone})` : undefined,
                });
              }}
              className='w-full'
              options={validLocations.map((loc) => ({
                value: loc.id,
                label: `${loc.code} - ${loc.zone} (${loc.fillPercent}% tải)`,
              }))}
            />
          </div>
        </div>
      </Card>

      {/* 2. UC-37: Kết quả kiểm tra KCS */}
      <Card
        size='small'
        className='border-slate-200 bg-white shadow-sm'
        title={<span className='font-semibold text-slate-800 text-xs uppercase'>UC-37: Kết quả kiểm hàng KCS</span>}
      >
        <div className='grid grid-cols-1 md:grid-cols-3 gap-3 text-xs'>
          <div>
            <label className='block font-medium text-slate-700 mb-1'>Kết quả kiểm định:</label>
            <Select
              disabled={!canEdit}
              value={item.inspectionResult}
              onChange={handleInspectionResultChange}
              className='w-full'
              options={[
                { value: 'pending', label: INSPECTION_RESULT_LABELS.pending },
                { value: 'passed', label: INSPECTION_RESULT_LABELS.passed },
                { value: 'partial', label: INSPECTION_RESULT_LABELS.partial },
                { value: 'failed', label: INSPECTION_RESULT_LABELS.failed },
              ]}
            />
          </div>

          <div>
            <label className='block font-medium text-slate-700 mb-1'>SL đạt KCS (hộp):</label>
            <Input
              type='number'
              min={0}
              max={item.receivedBoxes}
              disabled={!canEdit || item.inspectionResult === 'passed' || item.inspectionResult === 'failed'}
              value={item.passedBoxes}
              onChange={(e) => {
                const passed = Math.min(item.receivedBoxes, Math.max(0, Number(e.target.value) || 0));
                onUpdate({ passedBoxes: passed });
              }}
              className='w-full'
            />
            <span className='text-[11px] text-slate-500 mt-0.5 block'>
              = {item.passedSqm} m² đạt tiêu chuẩn
            </span>
          </div>

          <div>
            <label className='block font-medium text-slate-700 mb-1'>SL lỗi / cách ly (hộp):</label>
            <Input
              type='number'
              disabled
              value={item.defectBoxes}
              className='w-full bg-slate-50'
            />
            <span className='text-[11px] text-rose-600 mt-0.5 block'>
              = {item.defectSqm} m² (Hệ thống tự tính)
            </span>
          </div>
        </div>
      </Card>

      {/* 3. UC-38: Ghi nhận hàng lỗi (Bắt buộc khi không Đạt) */}
      {(item.inspectionResult === 'failed' || item.inspectionResult === 'partial') && (
        <Card
          size='small'
          className='border-rose-200 bg-rose-50/30 shadow-sm'
          title={
            <span className='font-semibold text-rose-800 text-xs uppercase flex items-center gap-1.5'>
              <AlertOutlined /> UC-38: Chi tiết hàng lỗi & Hướng xử lý
            </span>
          }
        >
          <div className='grid grid-cols-1 md:grid-cols-4 gap-3 text-xs'>
            <div>
              <label className='block font-medium text-slate-700 mb-1'>Loại lỗi:</label>
              <Select
                disabled={!canEdit}
                placeholder='Chọn loại lỗi'
                value={item.defectType}
                onChange={(val: ReceiptDefectType) => onUpdate({ defectType: val })}
                className='w-full'
                options={Object.entries(RECEIPT_DEFECT_TYPE_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Mức độ lỗi:</label>
              <Select
                disabled={!canEdit}
                placeholder='Chọn mức độ'
                value={item.defectSeverity}
                onChange={(val: ReceiptDefectSeverity) => onUpdate({ defectSeverity: val })}
                className='w-full'
                options={Object.entries(RECEIPT_DEFECT_SEVERITY_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Hướng xử lý:</label>
              <Select
                disabled={!canEdit}
                placeholder='Chọn hướng xử lý'
                value={item.defectResolution}
                onChange={(val: ReceiptDefectResolution) => onUpdate({ defectResolution: val })}
                className='w-full'
                options={Object.entries(RECEIPT_DEFECT_RESOLUTION_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Vị trí cách ly hư hỏng:</label>
              <Select
                disabled={!canEdit || item.defectResolution !== 'quarantine_storage'}
                placeholder='Chọn khu cách ly'
                value={item.defectLocationId}
                onChange={(val) => {
                  const loc = locations.find((l) => l.id === val);
                  onUpdate({
                    defectLocationId: val,
                    defectLocationCode: loc?.code,
                    defectLocationName: loc ? `${loc.code} (${loc.zone})` : undefined,
                  });
                }}
                className='w-full'
                options={locations.map((loc) => ({
                  value: loc.id,
                  label: `${loc.code} (${loc.type})`,
                }))}
              />
            </div>

            <div className='md:col-span-4'>
              <label className='block font-medium text-slate-700 mb-1'>Mô tả chi tiết lỗi (≤ 500 ký tự):</label>
              <Input
                disabled={!canEdit}
                maxLength={500}
                placeholder='Mô tả vết nứt, mẻ cạnh, lệch màu hoặc hiện trạng bao bì...'
                value={item.defectDescription}
                onChange={(e) => onUpdate({ defectDescription: e.target.value })}
                className='w-full'
              />
            </div>
          </div>
        </Card>
      )}

      {/* 4. UC-39: Khối ghi nhận chênh lệch (Tự bật khi SL thực nhận ≠ PO) */}
      {hasDiscrepancy && (
        <Card
          size='small'
          className='border-amber-200 bg-amber-50/30 shadow-sm'
          title={
            <span className='font-semibold text-amber-800 text-xs uppercase flex items-center gap-1.5'>
              <WarningOutlined /> UC-39: Ghi nhận chênh lệch với Đơn đặt hàng (PO)
            </span>
          }
        >
          <div className='grid grid-cols-1 md:grid-cols-4 gap-3 text-xs'>
            <div>
              <label className='block font-medium text-slate-700 mb-1'>Lệch số lượng:</label>
              <Tag color={diffBoxes > 0 ? 'blue' : 'warning'} className='text-xs font-bold py-1 px-2 block text-center'>
                {diffBoxes > 0 ? `Giao thừa +${diffBoxes}` : `Giao thiếu ${diffBoxes}`} hộp
              </Tag>
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Nguyên nhân chênh lệch:</label>
              <Select
                disabled={!canEdit}
                placeholder='Chọn nguyên nhân'
                value={item.discrepancyReason}
                onChange={(val: ReceiptDiscrepancyReason) => onUpdate({ discrepancyReason: val })}
                className='w-full'
                options={Object.entries(RECEIPT_DISCREPANCY_REASON_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Hướng xử lý chênh lệch:</label>
              <Select
                disabled={!canEdit}
                placeholder='Chọn giải pháp'
                value={item.discrepancyResolution}
                onChange={(val: ReceiptDiscrepancyResolution) => onUpdate({ discrepancyResolution: val })}
                className='w-full'
                options={Object.entries(RECEIPT_DISCREPANCY_RESOLUTION_LABELS).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>

            <div>
              <label className='block font-medium text-slate-700 mb-1'>Ghi chú biên bản chênh lệch:</label>
              <Input
                disabled={!canEdit}
                maxLength={500}
                placeholder='Ghi chú đối soát với bên vận chuyển / NCC...'
                value={item.discrepancyNotes}
                onChange={(e) => onUpdate({ discrepancyNotes: e.target.value })}
                className='w-full'
              />
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};


