import React from 'react';
import {
  EyeOutlined,
  PlusOutlined,
  PrinterOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import { Button, Checkbox, Dialog, Input, Select, message } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

export type LabelType = 'pallet' | 'box' | 'odd_lot' | 'quarantine';
export type LabelSourceMode = 'existing' | 'new';

interface LotBarcodeLabelModalProps {
  open: boolean;
  onClose: () => void;
  lots: TileLot[];
  labelSourceMode: LabelSourceMode;
  setLabelSourceMode: (mode: LabelSourceMode) => void;
  selectedLotForLabel: string;
  onSelectLotForLabel: (lotId: string) => void;
  labelType: LabelType;
  setLabelType: (type: LabelType) => void;
  labelProductName: string;
  setLabelProductName: (val: string) => void;
  labelProductSku: string;
  setLabelProductSku: (val: string) => void;
  labelLotNumber: string;
  setLabelLotNumber: (val: string) => void;
  labelFactoryBatchCode: string;
  setLabelFactoryBatchCode: (val: string) => void;
  labelColorTone: string;
  setLabelColorTone: (val: string) => void;
  labelHexColor: string;
  labelCalibre: string;
  setLabelCalibre: (val: string) => void;
  labelActualSizeMm: string;
  setLabelActualSizeMm: (val: string) => void;
  labelGrade: 'A1' | 'A2' | 'B';
  setLabelGrade: (val: 'A1' | 'A2' | 'B') => void;
  labelSupplierName: string;
  setLabelSupplierName: (val: string) => void;
  labelNominalSize: string;
  labelSqmPerBox: number;
  labelLocationName: string;
  setLabelLocationName: (val: string) => void;
  labelCopies: number;
  setLabelCopies: (copies: number) => void;
  labelIncludeQr: boolean;
  setLabelIncludeQr: (include: boolean) => void;
  labelIncludeSpecs: boolean;
  setLabelIncludeSpecs: (include: boolean) => void;
  labelIncludeWorkerNote: boolean;
  setLabelIncludeWorkerNote: (include: boolean) => void;
  labelSaveToLots: boolean;
  setLabelSaveToLots: (save: boolean) => void;
  labelInitialBoxes: number;
  setLabelInitialBoxes: (boxes: number) => void;
  onPrint: () => void;
}

export const LotBarcodeLabelModal: React.FC<LotBarcodeLabelModalProps> = React.memo(({
  open,
  onClose,
  lots,
  labelSourceMode,
  setLabelSourceMode,
  selectedLotForLabel,
  onSelectLotForLabel,
  labelType,
  setLabelType,
  labelProductName,
  setLabelProductName,
  labelProductSku,
  setLabelProductSku,
  labelLotNumber,
  setLabelLotNumber,
  labelFactoryBatchCode,
  setLabelFactoryBatchCode,
  labelColorTone,
  setLabelColorTone,
  labelHexColor,
  labelCalibre,
  setLabelCalibre,
  labelActualSizeMm,
  setLabelActualSizeMm,
  labelGrade,
  setLabelGrade,
  labelSupplierName,
  setLabelSupplierName,
  labelNominalSize,
  labelSqmPerBox,
  labelLocationName,
  setLabelLocationName,
  labelCopies,
  setLabelCopies,
  labelIncludeQr,
  setLabelIncludeQr,
  labelIncludeSpecs,
  setLabelIncludeSpecs,
  labelIncludeWorkerNote,
  setLabelIncludeWorkerNote,
  labelSaveToLots,
  setLabelSaveToLots,
  labelInitialBoxes,
  setLabelInitialBoxes,
  onPrint,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Trình Tạo & Cấu Hình Tem Mã Vạch Gạch Ốp Lát"
      width={960}
      footer={
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-divider">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                message.info('Đã tải file nhãn tem định dạng ZPL / PDF cho máy in mã vạch chuyên dụng!');
              }}
            >
              Tải file ZPL/PDF
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                message.success(`Đã in thử 1 bản mẫu ${labelType.toUpperCase()}! Vui lòng kiểm tra máy in tem.`);
              }}
            >
              In thử 1 bản
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button
              variant="primary"
              leftIcon={<PrinterOutlined />}
              onClick={onPrint}
            >
              {labelSourceMode === 'new' && labelSaveToLots
                ? `Lưu Lô & In ${labelCopies} Tem`
                : `Gửi Lệnh In (${labelCopies} Tem)`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 py-2 text-xs">
        {/* CỘT TRÁI (6 PHẦN): FORM THIẾT LẬP THÔNG SỐ TEM */}
        <div className="md:col-span-6 space-y-4 max-h-[72vh] overflow-y-auto pr-2">
          {/* 1. Chọn nguồn dữ liệu */}
          <div className="bg-bg-neutral-pill p-3 rounded-xl border border-border-divider space-y-2">
            <span className="font-bold text-text-main text-xs block">1. Nguồn Dữ Liệu Tạo Tem:</span>
            <div className="flex items-center gap-2">
              <Button
                variant={labelSourceMode === 'existing' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setLabelSourceMode('existing')}
                className="rounded-lg text-xs! py-1! flex-1"
              >
                Chọn từ Lô có sẵn
              </Button>
              <Button
                variant={labelSourceMode === 'new' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setLabelSourceMode('new')}
                className="rounded-lg text-xs! py-1! flex-1"
              >
                <PlusOutlined /> Tạo tem Lô mới nhập
              </Button>
            </div>

            {labelSourceMode === 'existing' && (
              <div className="pt-1">
                <Select
                  value={selectedLotForLabel}
                  onChange={(val) => onSelectLotForLabel(val as string)}
                  options={lots.map((l) => ({
                    value: l.id,
                    label: `${l.lotNumber} - ${l.productName} (${l.colorTone})`,
                  }))}
                  className="w-full h-9! text-xs"
                />
              </div>
            )}
          </div>

          {/* 2. Chọn loại tem */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-text-main">
              2. Chọn Quy Cách & Loại Tem In:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div
                onClick={() => {
                  setLabelType('pallet');
                  setLabelCopies(1);
                }}
                className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                  labelType === 'pallet'
                    ? 'border-brand bg-brand-light/30 ring-1 ring-brand text-brand font-bold'
                    : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                }`}
              >
                <span className="block text-xs">Tem Pallet (Khổ A5)</span>
                <span className="block text-[10px] text-text-muted mt-0.5">Dán pallet nguyên kiện</span>
              </div>

              <div
                onClick={() => {
                  setLabelType('box');
                  setLabelCopies(32);
                }}
                className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                  labelType === 'box'
                    ? 'border-brand bg-brand-light/30 ring-1 ring-brand text-brand font-bold'
                    : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                }`}
              >
                <span className="block text-xs">Tem Thùng (100x75 mm)</span>
                <span className="block text-[10px] text-text-muted mt-0.5">Dán từng hộp gạch</span>
              </div>

              <div
                onClick={() => {
                  setLabelType('odd_lot');
                  setLabelCopies(10);
                }}
                className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                  labelType === 'odd_lot'
                    ? 'border-brand bg-brand-light ring-1 ring-brand text-brand font-bold'
                    : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                }`}
              >
                <span className="block text-xs">Tem Lô Lẻ (Thanh Lý)</span>
                <span className="block text-[10px] text-text-muted mt-0.5">Tag giảm giá xả kho</span>
              </div>

              <div
                onClick={() => {
                  setLabelType('quarantine');
                  setLabelCopies(1);
                }}
                className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                  labelType === 'quarantine'
                    ? 'border-status-error bg-status-error/10 ring-1 ring-status-error text-status-error font-bold'
                    : 'border-border-divider bg-white text-text-main hover:border-status-error/40'
                }`}
              >
                <span className="block text-xs">Tem Phong Toả KCS</span>
                <span className="block text-[10px] text-text-muted mt-0.5">Cảnh báo chặn xuất kho</span>
              </div>
            </div>
          </div>

          {/* 3. Thông số sản phẩm & Tone/Cỡ */}
          <div className="space-y-3 pt-1 border-t border-border-divider">
            <div>
              <label className="block font-semibold text-text-main mb-1">Tên sản phẩm gạch:</label>
              <Input
                value={labelProductName}
                onChange={(e) => setLabelProductName(e.target.value)}
                placeholder="VD: Gạch Lát Nền Prime Khắc Kim 80x80"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-text-main mb-1">Mã SKU:</label>
                <Input
                  value={labelProductSku}
                  onChange={(e) => setLabelProductSku(e.target.value)}
                  placeholder="VD: GK-PRI-8080-A1"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Nhà máy sản xuất:</label>
                <Input
                  value={labelSupplierName}
                  onChange={(e) => setLabelSupplierName(e.target.value)}
                  placeholder="VD: Tập đoàn Prime Group"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-text-main mb-1">Mã Lô (Lot Number):</label>
                <Input
                  value={labelLotNumber}
                  onChange={(e) => setLabelLotNumber(e.target.value)}
                  placeholder="VD: LOT-PRI-202610-A01"
                  className="font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Mẻ nung nhà máy:</label>
                <Input
                  value={labelFactoryBatchCode}
                  onChange={(e) => setLabelFactoryBatchCode(e.target.value)}
                  placeholder="VD: #M-PR-9988"
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-text-main mb-1">Tone màu gạch:</label>
                <Input
                  value={labelColorTone}
                  onChange={(e) => setLabelColorTone(e.target.value)}
                  placeholder="VD: Tone A1 (Trắng Khói)"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Cỡ gạch (Calibre):</label>
                <Input
                  value={labelCalibre}
                  onChange={(e) => setLabelCalibre(e.target.value)}
                  placeholder="VD: Cỡ 01 (799x799 mm)"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-text-main mb-1">Phẩm cấp:</label>
                <Select
                  value={labelGrade}
                  onChange={(val) => setLabelGrade(val as 'A1' | 'A2' | 'B')}
                  options={[
                    { value: 'A1', label: 'A1 (Loại 1)' },
                    { value: 'A2', label: 'A2 (Loại 2)' },
                    { value: 'B', label: 'B (Thứ phẩm)' },
                  ]}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Kích thước đo mm:</label>
                <Input
                  value={labelActualSizeMm}
                  onChange={(e) => setLabelActualSizeMm(e.target.value)}
                  placeholder="799x799 mm"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Vị trí kệ kho:</label>
                <Input
                  value={labelLocationName}
                  onChange={(e) => setLabelLocationName(e.target.value)}
                  placeholder="Kệ A1-02"
                />
              </div>
            </div>
          </div>

          {/* 4. Tùy chọn in & số lượng bản in */}
          <div className="space-y-2 pt-2 border-t border-border-divider">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-text-main">Số lượng tem cần in:</label>
              <div className="flex items-center gap-1.5 w-32">
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={labelCopies}
                  onChange={(e) => setLabelCopies(parseInt(e.target.value, 10) || 1)}
                  className="text-right! font-mono! font-bold!"
                />
                <span className="text-text-muted">bản</span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <Checkbox
                checked={labelIncludeQr}
                onChange={(e) => setLabelIncludeQr(e.target.checked)}
              >
                <span className="text-xs text-text-main">
                  In kèm mã QR Code truy xuất nguồn gốc mẻ nung
                </span>
              </Checkbox>
              <Checkbox
                checked={labelIncludeSpecs}
                onChange={(e) => setLabelIncludeSpecs(e.target.checked)}
              >
                <span className="text-xs text-text-main">
                  In thông số quy cách đóng gói (m²/hộp & kg/hộp)
                </span>
              </Checkbox>
              <Checkbox
                checked={labelIncludeWorkerNote}
                onChange={(e) => setLabelIncludeWorkerNote(e.target.checked)}
              >
                <span className="text-xs text-text-secondary">
                  In khuyến cáo kỹ thuật thợ ốp lát (Trộn đều 3-4 thùng)
                </span>
              </Checkbox>
            </div>

            {labelSourceMode === 'new' && (
              <div className="bg-brand-light/30 p-2.5 rounded-lg border border-border-brand/40 space-y-2 mt-2">
                <Checkbox
                  checked={labelSaveToLots}
                  onChange={(e) => setLabelSaveToLots(e.target.checked)}
                >
                  <span className="text-xs font-bold text-brand">
                    Đồng thời lưu lô mới này vào hệ thống Quản lý lô kho
                  </span>
                </Checkbox>
                {labelSaveToLots && (
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-text-muted">Số lượng hộp nhập kho ban đầu:</span>
                    <div className="w-24">
                      <Input
                        type="number"
                        min={1}
                        value={labelInitialBoxes}
                        onChange={(e) => setLabelInitialBoxes(parseInt(e.target.value, 10) || 1)}
                        className="text-right! font-mono!"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI (6 PHẦN): BẢN XEM TRƯỚC TRỰC TIẾP THỜI GIAN THỰC (LIVE PREVIEW) */}
        <div className="md:col-span-6 bg-bg-neutral/40 rounded-xl p-4 border border-border-divider flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-border-divider/60">
              <span className="font-bold text-text-main text-xs uppercase tracking-wider flex items-center gap-1.5">
                <EyeOutlined className="text-brand" /> Bản xem trước tem in thực tế
              </span>
              <span className="font-mono text-[11px] text-text-muted">
                {labelType === 'pallet'
                  ? 'Khổ A5 (148x210mm)'
                  : labelType === 'box'
                    ? 'Khổ 100x75mm'
                    : labelType === 'odd_lot'
                      ? 'Khổ 80x50mm'
                      : 'Khổ 100x75mm'}
              </span>
            </div>

            {/* KHUNG TEM MÔ PHỎNG DYNAMIC THEO LOẠI */}
            <div className="mt-3 bg-white border-2 border-text-main rounded-xl p-4 shadow-sm text-text-main space-y-3">
              {/* 1. Header tem */}
              <div
                className={`flex items-start justify-between border-b-2 pb-2.5 ${
                  labelType === 'quarantine'
                    ? 'border-status-error bg-status-error/10 -m-4 p-4 rounded-t-lg'
                    : 'border-text-main'
                }`}
              >
                <div>
                  <h4 className="font-black text-sm uppercase tracking-wide leading-tight">
                    {labelSupplierName || 'NHÀ MÁY GẠCH ỐP LÁT'}
                  </h4>
                  <p className="text-[10px] text-text-secondary mt-0.5">TIÊU CHUẨN ISO 13006 / TCVN 7745</p>
                </div>
                <div className="text-right">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                      labelType === 'quarantine'
                        ? 'bg-status-error text-white'
                        : labelType === 'odd_lot'
                          ? 'bg-brand text-white'
                          : 'bg-black text-white'
                    }`}
                  >
                    {labelType === 'pallet'
                      ? 'PALLET LABEL'
                      : labelType === 'box'
                        ? 'BOX LABEL'
                        : labelType === 'odd_lot'
                          ? 'LÔ LẺ XẢ KHO'
                          : 'PHONG TOẢ KCS'}
                  </span>
                  <p className="text-[9px] text-text-muted font-mono mt-0.5">
                    NSX: {new Date().toLocaleDateString('vi-VN')}
                  </p>
                </div>
              </div>

              {/* 2. Banner đặc biệt nếu là lô lẻ hoặc phong toả */}
              {labelType === 'odd_lot' && (
                <div className="bg-brand-light border border-border-brand/40 rounded p-1.5 text-center text-brand font-bold text-xs">
                  TEM LÔ LẺ THANH LÝ &bull; CHIẾT KHẤU ĐẶC BIỆT -20%
                </div>
              )}

              {labelType === 'quarantine' && (
                <div className="bg-status-error/10 border border-status-error/40 rounded p-1.5 text-center text-status-error font-bold text-xs">
                  CHẶN XUẤT BÁN &bull; ĐANG KIỂM ĐỊNH LẠI
                </div>
              )}

              {/* 3. Tên sản phẩm & SKU */}
              <div>
                <span className="text-[10px] text-text-muted block font-semibold uppercase">
                  Sản phẩm & Mã SKU:
                </span>
                <h3 className="text-base font-black leading-snug text-text-main">
                  {labelProductName || 'Gạch Lát Nền'}
                </h3>
                <div className="flex items-center gap-2 mt-0.5 text-xs font-mono">
                  <span>SKU: <strong>{labelProductSku || 'GK-SKU'}</strong></span>
                  <span>&bull;</span>
                  <span>Mẻ nung: <strong>{labelFactoryBatchCode || '#M-STD'}</strong></span>
                </div>
              </div>

              {/* 4. 3 Ô THÔNG TIN CỐT LÕI (TONE - CỠ - PHẨM CẤP) */}
              <div className="grid grid-cols-3 gap-2">
                <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                  <span className="text-[9px] font-black uppercase text-text-secondary block">TONE MÀU</span>
                  <div className="flex items-center justify-center gap-1 mt-0.5">
                    <span
                      className="w-3 h-3 rounded-full border border-gray-400 shrink-0"
                      style={{ backgroundColor: labelHexColor }}
                    />
                    <span className="text-sm font-black text-brand truncate">
                      {labelColorTone || 'Tone A1'}
                    </span>
                  </div>
                </div>

                <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                  <span className="text-[9px] font-black uppercase text-text-secondary block">CỠ (CALIBRE)</span>
                  <span className="text-sm font-black text-text-main block mt-0.5 truncate">
                    {labelCalibre || 'Cỡ 01'}
                  </span>
                  <span className="text-[9px] font-mono text-text-muted block">
                    {labelActualSizeMm || '799x799'}
                  </span>
                </div>

                <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                  <span className="text-[9px] font-black uppercase text-text-secondary block">PHẨM CẤP</span>
                  <span className="text-sm font-black text-status-success block mt-0.5">
                    {labelGrade || 'A1'}
                  </span>
                  <span className="text-[9px] text-text-muted block">Loại 1 TCVN</span>
                </div>
              </div>

              {/* 5. Barcode & QR Code Layout */}
              <div className="border border-border-standard rounded-lg p-2.5 bg-white flex items-center justify-between gap-3">
                <div className="flex-1 text-center space-y-1">
                  {/* SVG barcode simulation */}
                  <div className="flex justify-center items-center h-10 gap-0.5 overflow-hidden">
                    {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 3, 1, 2, 4].map(
                      (w, idx) => (
                        <div key={`bar-${idx}-${w}`} className="bg-black h-full" style={{ width: `${w}px` }} />
                      ),
                    )}
                  </div>
                  <span className="font-mono font-bold tracking-widest text-[11px] block">
                    *{labelLotNumber || 'LOT-PREVIEW'}*
                  </span>
                </div>

                {labelIncludeQr && (
                  <div className="shrink-0 p-1.5 border border-border-divider rounded bg-gray-50 text-center">
                    <QrcodeOutlined className="text-3xl text-text-main block" />
                    <span className="text-[8px] font-mono text-text-muted block mt-0.5">SCAN QR</span>
                  </div>
                )}
              </div>

              {/* 6. Footer specs */}
              {labelIncludeSpecs && (
                <div className="grid grid-cols-3 gap-1.5 text-[10px] text-text-secondary border-t border-border-divider pt-2">
                  <div>Kích thước: <strong>{labelNominalSize}</strong></div>
                  <div>Quy cách: <strong>{labelSqmPerBox} m²/hộp</strong></div>
                  <div>Vị trí: <strong className="font-mono">{labelLocationName}</strong></div>
                </div>
              )}

              {labelIncludeWorkerNote && (
                <p className="text-[9px] text-text-muted bg-gray-50 p-1.5 rounded border border-gray-200">
                  Khuyến cáo thợ ốp lát: Trộn đều gạch từ 3-4 thùng trong cùng lô khi thi công để màu sắc và mạch ron hài hòa.
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 text-center text-[11px] text-text-muted">
            Định dạng tem tương thích máy in mã vạch Zebra, Godex, Xprinter khổ decal cuộn & giấy A5.
          </div>
        </div>
      </div>
    </Dialog>
  );
});

LotBarcodeLabelModal.displayName = 'LotBarcodeLabelModal';
