import React from 'react';
import {
  AppstoreOutlined,
  BarcodeOutlined,
  ClockCircleOutlined,
  EditOutlined,
  PercentageOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Tabs, Timeline, message } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';

interface LotDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  detailLot: TileLot | null;
  oddLotThreshold: number;
  onOpenLabelModal: (lot: TileLot) => void;
  onOpenEditModal: (lot: TileLot) => void;
  onToggleQuarantine: (lot: TileLot) => void;
  canEdit?: boolean;
}

export const LotDetailDrawer: React.FC<LotDetailDrawerProps> = React.memo(({
  open,
  onClose,
  detailLot,
  oddLotThreshold,
  onOpenLabelModal,
  onOpenEditModal,
  onToggleQuarantine,
  canEdit = true,
}) => {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={620}
      title={
        detailLot ? (
          <div className="flex items-center justify-between gap-3 w-full pr-6">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-black text-brand">
                  {detailLot.lotNumber}
                </span>
                {detailLot.factoryBatchCode && (
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-bg-neutral-pill text-text-secondary border border-border-divider">
                    {detailLot.factoryBatchCode}
                  </span>
                )}
                {detailLot.qualityStatus === 'quarantine' ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-status-error/10 text-status-error border border-status-error/30">
                    Phong toả
                  </span>
                ) : (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-status-success/10 text-status-success border border-status-success/30">
                    Đạt KCS A1
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-text-main line-clamp-1">
                {detailLot.productName}
              </div>
            </div>
          </div>
        ) : (
          'Chi tiết lô hàng'
        )
      }
      footer={
        detailLot && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<BarcodeOutlined />}
                onClick={() => onOpenLabelModal(detailLot)}
              >
                Tạo & In tem
              </Button>
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<EditOutlined />}
                  onClick={() => onOpenEditModal(detailLot)}
                >
                  Chỉnh sửa
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {canEdit && (
                <Button
                  variant={detailLot.qualityStatus === 'quarantine' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => onToggleQuarantine(detailLot)}
                  className={
                    detailLot.qualityStatus === 'quarantine'
                      ? '!bg-status-success hover:!bg-status-success/90 !border-status-success text-white'
                      : 'text-status-error hover:!text-status-error border-status-error/40'
                  }
                >
                  {detailLot.qualityStatus === 'quarantine'
                    ? 'Giải toả KCS (Mở xuất bán)'
                    : 'Phong toả lô (Quarantine)'}
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={onClose}>
                Đóng
              </Button>
            </div>
          </div>
        )
      }
    >
      {detailLot && (
        <div className="space-y-4 text-xs">
          {/* Top Status Box if Quarantine or Odd Lot */}
          {detailLot.qualityStatus === 'quarantine' && (
            <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
              <div className="font-bold text-status-error flex items-center gap-1.5">
                <WarningOutlined />
                Lô hàng đang bị PHONG TOẢ (Quarantine)
              </div>
              <div className="text-[11px] text-text-secondary leading-relaxed">
                <p className="mt-0.5">
                  Lý do: <strong>{detailLot.quarantineReason || 'Chưa cập nhật lý do cụ thể'}</strong>
                </p>
                <p className="mt-0.5 text-text-muted">
                  Toàn bộ tồn kho của lô này đã bị khóa trên hệ thống bán hàng và xuất kho để tránh rủi ro khiếu nại công trình.
                </p>
              </div>
            </div>
          )}

          {(detailLot.isOddLot || detailLot.remainingSqm < oddLotThreshold) && (
            <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3.5 space-y-1 text-xs">
              <div className="font-bold text-brand flex items-center gap-1.5">
                <ShopOutlined />
                Lô lẻ còn {detailLot.remainingSqm} m² (dưới ngưỡng {oddLotThreshold} m²)
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed">
                Đề xuất áp dụng chiết khấu thanh lý {detailLot.salesDiscountSuggested || 15}% để bán trọn vẹn và giải phóng vị trí kệ lưu trữ.
              </p>
            </div>
          )}

          {/* TABBED DETAILS */}
          <Tabs
            defaultActiveKey="specs"
            items={[
              {
                key: 'specs',
                label: (
                  <span className="flex items-center gap-1.5">
                    <AppstoreOutlined /> Thông Số Kỹ Thuật & Cỡ/Tone
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    {/* Tone & Shade Block */}
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                      <div className="flex items-center justify-between border-b border-border-divider pb-2">
                        <span className="font-bold text-text-main text-sm flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-border-standard shadow-xs"
                            style={{ backgroundColor: detailLot.hexColor || '#E8D8C8' }}
                          />
                          Tone Màu & Sắc Độ Gạch
                        </span>
                        <span className="text-xs font-mono font-semibold text-brand">
                          {detailLot.hexColor || '#E8D8C8'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-text-muted block text-[11px]">Tên Tone màu:</span>
                          <span className="font-bold text-text-main text-sm">{detailLot.colorTone}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Độ biến thiên sắc độ:</span>
                          <span className="font-bold text-brand text-sm">
                            Cấp {detailLot.shadeVariation || 'V2'} -{' '}
                            {detailLot.shadeVariation === 'V1'
                              ? 'Đồng nhất màu'
                              : detailLot.shadeVariation === 'V2'
                                ? 'Biến đổi nhẹ'
                                : detailLot.shadeVariation === 'V3'
                                  ? 'Vân tự nhiên ngẫu nhiên'
                                  : 'Biến đổi sắc độ tự do'}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-text-secondary bg-bg-neutral-pill p-2 rounded-lg border border-border-divider">
                        Khuyến cáo thợ ốp lát: Trộn đều các hộp gạch từ 3-4 thùng khác nhau trong cùng lô này khi thi công để đảm bảo tính hài hòa tự nhiên trên toàn bộ bề mặt.
                      </p>
                    </div>

                    {/* Calibre & Dimensions Table */}
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                      <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                        Kích Thước Calibre & Dung Sai Thực Tế
                      </span>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                          <span className="text-text-muted block text-[10px] uppercase font-semibold">Cỡ gạch (Calibre)</span>
                          <span className="font-bold text-text-main text-sm mt-0.5 block">{detailLot.calibre}</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                          <span className="text-text-muted block text-[10px] uppercase font-semibold">Kích thước đo KCS</span>
                          <span className="font-bold text-brand font-mono text-sm mt-0.5 block">
                            {detailLot.actualSizeMm || '799x799 mm'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                          <span className="text-text-muted block text-[10px] uppercase font-semibold">Dung sai hình học</span>
                          <span className="font-bold text-text-main font-mono text-sm mt-0.5 block">
                            {detailLot.dimensionToleranceMm ? `${detailLot.dimensionToleranceMm > 0 ? `+${detailLot.dimensionToleranceMm}` : detailLot.dimensionToleranceMm} mm` : '±0.5 mm'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
                        <div>
                          <span className="text-text-muted block text-[11px]">Kích thước danh nghĩa:</span>
                          <span className="font-semibold text-text-main">{detailLot.nominalSize || '800x800 mm'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Bề mặt men:</span>
                          <span className="font-semibold text-text-main">{detailLot.surface || 'Men Matt'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Chất liệu xương:</span>
                          <span className="font-semibold text-text-main">{detailLot.material || 'Porcelain'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Packaging Specifications */}
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                      <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                        Quy Cách Đóng Gói & Trọng Lượng
                      </span>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <span className="text-text-muted block text-[11px]">Định mức diện tích:</span>
                          <span className="font-bold text-text-main">{detailLot.sqmPerBox || 1.44} m²/hộp</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Khối lượng hộp:</span>
                          <span className="font-bold text-text-main">{detailLot.weightKgPerBox || 32} kg/hộp</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Quy cách pallet:</span>
                          <span className="font-bold text-text-main">{detailLot.boxesPerPallet || 32} hộp/pallet</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'stock',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ShopOutlined /> Tồn Kho & Kệ Pallet
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-border-divider p-3.5 bg-white shadow-xs">
                        <span className="text-[11px] font-semibold text-text-muted uppercase">Tồn kho thực tế</span>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-2xl font-black text-brand">{detailLot.remainingBoxes}</span>
                          <span className="text-xs text-text-muted">hộp ({detailLot.remainingSqm} m²)</span>
                        </div>
                        <span className="text-[11px] text-text-secondary mt-1 block">
                          Số lượng nhập đầu: {detailLot.initialImportBoxes} hộp
                        </span>
                      </div>

                      <div className="rounded-xl border border-border-divider p-3.5 bg-white shadow-xs">
                        <span className="text-[11px] font-semibold text-status-success uppercase">Khả dụng xuất bán</span>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-2xl font-black text-status-success">
                            {Math.max(0, detailLot.remainingBoxes - (detailLot.reservedBoxes || 0))}
                          </span>
                          <span className="text-xs text-text-muted">hộp</span>
                        </div>
                        <span className="text-[11px] text-text-secondary mt-1 block">
                          Đang đặt trước / giữ hàng: <strong className="text-brand font-mono">{detailLot.reservedBoxes || 0} hộp</strong>
                        </span>
                      </div>
                    </div>

                    {/* Pallet Rack Location */}
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-2">
                      <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                        Vị Trí Kệ Kho & Quản Lý Pallet
                      </span>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-text-muted block text-[11px]">Kho lưu trữ:</span>
                          <span className="font-bold text-text-main text-xs">{detailLot.warehouseName}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Vị trí dãy / Kệ:</span>
                          <span className="font-bold text-brand font-mono text-xs">{detailLot.locationName}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Số lượng Pallet nguyên:</span>
                          <span className="font-bold text-text-main text-xs">
                            {detailLot.palletsCount || 1} Pallet ({detailLot.boxesPerPallet || 32} hộp/pallet)
                          </span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Thứ tự ưu tiên FIFO:</span>
                          <span className="font-bold text-brand text-xs">Ưu tiên #{detailLot.fifoPriority || 1}</span>
                        </div>
                      </div>
                    </div>

                    {/* Odd Lot Clearance Suggestion */}
                    {(detailLot.isOddLot || detailLot.remainingSqm < oddLotThreshold) && (
                      <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-4 space-y-2">
                        <span className="font-bold text-brand text-sm flex items-center gap-1.5">
                          <PercentageOutlined /> Chính sách xả kho lô lẻ
                        </span>
                        <p className="text-xs text-text-secondary">
                          Lô hàng này có diện tích còn lại dưới {oddLotThreshold} m². Hệ thống tự động kích hoạt mức chiết khấu <strong>{detailLot.salesDiscountSuggested || 15}%</strong> để nhân viên kinh doanh chào bán kèm đơn công trình lớn.
                        </p>
                        <div className="pt-1">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<PercentageOutlined />}
                            onClick={() => message.success(`Đã phát thông báo chào xả lô lẻ ${detailLot.lotNumber} với chiết khấu -${detailLot.salesDiscountSuggested || 15}%!`)}
                          >
                            Phát thông báo chào bán lô lẻ
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: 'trace',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ClockCircleOutlined /> Truy Vết & Lịch Sử Luân Chuyển
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs">
                      <span className="font-bold text-text-main text-sm block mb-3">
                        Nhật Ký Luân Chuyển Lô Hàng ({detailLot.lotNumber})
                      </span>

                      <Timeline
                        items={(detailLot.historyLogs || [
                          {
                            id: 'log-1',
                            timestamp: `${detailLot.firstImportDate} 08:30`,
                            type: 'import',
                            docCode: detailLot.importDocNumber,
                            description: `Nhập kho từ nhà máy ${detailLot.supplierName}. Số lượng ban đầu: ${detailLot.initialImportBoxes} hộp.`,
                            boxChange: detailLot.initialImportBoxes,
                            actor: 'Nguyễn Văn Minh (Thủ kho)',
                          },
                        ]).map((log) => ({
                          color: log.type === 'quarantine' ? '#cf1322' : '#11025e',
                          children: (
                            <div className="space-y-0.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-text-main">
                                  {log.type === 'import'
                                    ? 'Nhập kho ban đầu'
                                    : log.type === 'export'
                                      ? 'Xuất giao hàng'
                                      : log.type === 'quarantine'
                                        ? 'Phong toả kiểm tra'
                                        : 'Điều chuyển kệ'}
                                </span>
                                <span className="text-[11px] font-mono text-text-muted">{log.timestamp}</span>
                              </div>
                              <p className="text-text-secondary">{log.description}</p>
                              <div className="flex items-center gap-2 pt-0.5 text-[11px] text-text-muted">
                                <span>Chứng từ: <strong className="font-mono text-brand">{log.docCode}</strong></span>
                                <span>&bull;</span>
                                <span>Người thực hiện: {log.actor}</span>
                              </div>
                            </div>
                          ),
                        }))}
                      />
                    </div>
                  </div>
                ),
              },
              {
                key: 'kcs',
                label: (
                  <span className="flex items-center gap-1.5">
                    <SafetyCertificateOutlined /> Nghiệm Thu KCS & Phong Toả
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                      <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                        Hồ Sơ Nghiệm Thu Kỹ Thuật (KCS)
                      </span>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-text-muted block text-[11px]">Chuyên viên KCS nghiệm thu:</span>
                          <span className="font-bold text-text-main">{detailLot.inspectorName || 'Lê Văn Tiến (KCS Trưởng)'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Ngày nghiệm thu:</span>
                          <span className="font-mono font-bold text-text-main">{detailLot.inspectionDate || detailLot.firstImportDate}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Tiêu chuẩn áp dụng:</span>
                          <span className="font-semibold text-brand">TCVN 7745:2007 / ISO 13006</span>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[11px]">Phẩm cấp phân loại:</span>
                          <span className="font-bold text-status-success">{detailLot.grade || 'Loại A1 (Xuất sắc)'}</span>
                        </div>
                      </div>

                      {/* Criteria Grid */}
                      <div className="pt-2 border-t border-border-divider space-y-2">
                        <span className="font-semibold text-text-main text-xs block">Kết quả đo kiểm 4 chỉ tiêu cốt lõi:</span>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                            <span>1. Sai số kích thước dài/rộng:</span>
                            <strong className="text-status-success font-mono">ĐẠT (±0.2%)</strong>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                            <span>2. Độ cong vênh mặt gạch:</span>
                            <strong className="text-status-success font-mono">ĐẠT (&lt; 0.1mm)</strong>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                            <span>3. Độ hút nước (E):</span>
                            <strong className="text-status-success font-mono">ĐẠT (E &lt; 0.5%)</strong>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                            <span>4. Độ đồng đều men màu:</span>
                            <strong className="text-status-success font-mono">ĐẠT ({detailLot.shadeVariation || 'V2'})</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </Drawer>
  );
});

LotDetailDrawer.displayName = 'LotDetailDrawer';
