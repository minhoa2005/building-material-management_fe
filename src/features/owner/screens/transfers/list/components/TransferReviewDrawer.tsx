import React from 'react';
import {
  AlertOutlined,
  ArrowRightOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  FileDoneOutlined,
  PictureOutlined,
  SwapOutlined,
  TruckOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Input, Select, Tabs } from '@shared/ui';
import type { StockTransfer } from '@features/owner/ownerTypes';

interface TransferReviewDrawerProps {
  open: boolean;
  onClose: () => void;
  transfer: StockTransfer | null;
  drawerTab: string;
  setDrawerTab: (tab: string) => void;
  resolutionChoice: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount';
  setResolutionChoice: (choice: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount') => void;
  drawerNotes: string;
  setDrawerNotes: (notes: string) => void;
  onConfirmApproval: () => void;
  onOpenReject: (transfer: StockTransfer) => void;
  onViewEvidencePhoto: (index: number) => void;
  formatVND: (num: number) => string;
  canApprove?: boolean;
}

export const TransferReviewDrawer: React.FC<TransferReviewDrawerProps> = React.memo(({
  open,
  onClose,
  transfer,
  drawerTab,
  setDrawerTab,
  resolutionChoice,
  setResolutionChoice,
  drawerNotes,
  setDrawerNotes,
  onConfirmApproval,
  onOpenReject,
  onViewEvidencePhoto,
  formatVND,
  canApprove = true,
}) => {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center justify-between gap-3 pr-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-brand text-base">
                {transfer?.code}
              </span>
              {transfer && (
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    transfer.status === 'discrepancy_pending'
                      ? 'bg-brand-light text-brand border border-border-brand/30'
                      : transfer.status === 'completed'
                      ? 'bg-brand-light text-brand border border-border-brand/30'
                      : 'bg-status-error/10 text-status-error border border-status-error/30'
                  }`}
                >
                  {transfer.status === 'discrepancy_pending'
                    ? 'Chênh lệch chờ duyệt'
                    : transfer.status === 'completed'
                    ? 'Đã hoàn tất'
                    : 'Yêu cầu đếm lại'}
                </span>
              )}
            </div>
            <div className="text-xs font-semibold text-text-secondary mt-0.5 flex items-center gap-1.5">
              <span>{transfer?.fromWarehouse}</span>
              <SwapOutlined className="text-brand" />
              <span>{transfer?.toWarehouse}</span>
            </div>
          </div>

          {transfer?.discrepancy && (
            <span className="px-2 py-1 rounded bg-status-error/15 text-status-error border border-status-error/30 text-xs font-bold flex items-center gap-1">
              <AlertOutlined /> Thiệt hại: {formatVND(transfer.discrepancy.diffValue)}
            </span>
          )}
        </div>
      }
      width={680}
      footer={
        canApprove && transfer?.status === 'discrepancy_pending' ? (
          <div className="flex items-center justify-between py-1">
            <Button
              variant="danger-outline"
              size="md"
              onClick={() => onOpenReject(transfer)}
            >
              Yêu cầu đếm lại
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="md" onClick={onClose}>
                Đóng
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={onConfirmApproval}
                leftIcon={<CheckCircleOutlined />}
                className="font-bold shadow-sm"
              >
                Phê duyệt hướng xử lý
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end py-1">
            <Button variant="outline" size="md" onClick={onClose}>
              Đóng
            </Button>
          </div>
        )
      }
    >
      {transfer && (
        <div className="space-y-4">
          {/* Discrepancy Banner */}
          {transfer.discrepancy && (
            <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
              <div className="font-bold text-status-error flex items-center gap-1.5">
                <WarningOutlined />
                Phát hiện chênh lệch {Math.abs(transfer.discrepancy.diffQty)} hộp gạch trên chuyến vận chuyển
              </div>
              <p className="text-text-secondary leading-relaxed text-[11px]">
                Nguyên nhân báo cáo: {transfer.discrepancy.reason}. Store Owner cần chỉ đạo hướng ghi nhận tổn thất tài chính và điều chỉnh sổ kho.
              </p>
            </div>
          )}

          {/* Drawer Subtabs */}
          <Tabs
            activeKey={drawerTab}
            onChange={setDrawerTab}
            items={[
              {
                key: 'overview',
                label: (
                  <span className="flex items-center gap-1.5">
                    <TruckOutlined /> 1. Chuyến Hàng & Gạch Lô
                  </span>
                ),
              },
              {
                key: 'evidence',
                label: (
                  <span className="flex items-center gap-1.5">
                    <CameraOutlined /> 2. Hiện Trường Vỡ Gạch
                  </span>
                ),
              },
              {
                key: 'resolution',
                label: (
                  <span className="flex items-center gap-1.5">
                    <SwapOutlined /> 3. Phân Trách Nhiệm & Sổ Kho
                  </span>
                ),
              },
              {
                key: 'audit_log',
                label: (
                  <span className="flex items-center gap-1.5">
                    <FileDoneOutlined /> 4. Nhật Ký Điều Vận
                  </span>
                ),
              },
            ]}
          />

          {/* TAB 1: OVERVIEW */}
          {drawerTab === 'overview' && (
            <div className="space-y-4 text-xs">
              {/* Logistics Info Card */}
              <div className="grid grid-cols-2 gap-3 p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider">
                <div>
                  <span className="text-text-muted">Phương tiện vận chuyển:</span>
                  <p className="font-semibold text-text-main text-sm">{transfer.vehiclePlate || '29C-842.15'}</p>
                  <p className="text-[11px] text-text-secondary">{transfer.vehicleType || 'Xe tải Isuzu 2.5T'}</p>
                </div>
                <div>
                  <span className="text-text-muted">Tài xế phụ trách:</span>
                  <p className="font-semibold text-text-main text-sm">{transfer.driverName || 'Nguyễn Văn Hùng'}</p>
                  <p className="text-[11px] text-text-secondary">SĐT: {transfer.driverPhone || '0912.834.567'}</p>
                </div>
                <div>
                  <span className="text-text-muted">Giờ xuất phát - Giờ đến:</span>
                  <p className="font-semibold text-text-main flex items-center">
                    {transfer.departureTime || '08:30'} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {transfer.arrivalTime || '09:45'} ({transfer.distanceKm || 24} km)
                  </p>
                </div>
                <div>
                  <span className="text-text-muted">Lịch sử tuyến 90 ngày:</span>
                  <p className="font-semibold text-text-main">
                    Lệch: {transfer.discrepancyHistoryCount90d} lần • Lũy kế: {formatVND(transfer.cumulativeDiscrepancyValue)}
                  </p>
                </div>
              </div>

              {/* Items in transfer */}
              <div>
                <h4 className="font-bold text-text-main mb-2">Danh sách gạch điều chuyển trên chuyến xe:</h4>
                <div className="space-y-3">
                  {(transfer.items || [
                    {
                      id: 'demo-1',
                      productSku: transfer.discrepancy?.productSku || 'GK-PRI-8080-A1',
                      productName: transfer.discrepancy?.productName || 'Gạch Lát Nền Prime Khắc Kim 80x80',
                      lotNumber: transfer.discrepancy?.lotNumber || 'LOT-PRI-202608-B08',
                      colorTone: transfer.discrepancy?.colorTone || 'B08',
                      calibre: transfer.discrepancy?.calibre || 'C2',
                      sqmPerBox: 1.92,
                      exportBoxes: transfer.discrepancy?.exportQty || 100,
                      importBoxes: transfer.discrepancy?.importQty || 96,
                      diffBoxes: transfer.discrepancy?.diffQty || -4,
                      totalSqm: 192.0,
                      unitPrice: 470400,
                      diffValue: transfer.discrepancy?.diffValue || 1881600,
                      palletNo: 'PL-PRI-08',
                      reason: transfer.discrepancy?.reason || 'Vỡ 4 hộp trên sàn xe',
                    },
                  ]).map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="font-bold text-text-main text-sm">{item.productName}</span>
                          <div className="text-text-muted font-mono text-[11px]">SKU: {item.productSku}</div>
                        </div>
                        {item.diffBoxes !== 0 && (
                          <span className="font-mono font-bold text-status-error text-sm">
                            Lệch: {formatVND(item.diffValue)}
                          </span>
                        )}
                      </div>

                      {/* Spec strip */}
                      <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                        <div>
                          <span className="text-text-muted block">Mã lô:</span>
                          <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Tone màu:</span>
                          <span className="font-semibold text-text-main">{item.colorTone || 'B08'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Cỡ Calibre:</span>
                          <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                        </div>
                        <div>
                          <span className="text-text-muted block">Pallet:</span>
                          <span className="font-mono text-text-secondary">{item.palletNo || 'PL-01'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-border-divider/50">
                        <div className="flex items-center gap-3">
                          <span>Xuất: <strong>{item.exportBoxes} hộp</strong></span>
                          <span>Nhận: <strong>{item.importBoxes} hộp</strong></span>
                          <span className={`font-mono font-bold ${item.diffBoxes < 0 ? 'text-status-error' : 'text-brand'}`}>
                            ({item.diffBoxes < 0 ? `Thiếu ${Math.abs(item.diffBoxes)}` : `Thừa ${item.diffBoxes}`} hộp)
                          </span>
                        </div>
                        <div className="text-text-muted">
                          Đơn giá: <span className="font-mono text-text-main">{formatVND(item.unitPrice)}</span>/hộp
                        </div>
                      </div>

                      {item.reason && (
                        <div className="text-[11px] p-2 bg-red-50/50 rounded border border-red-100 text-status-error">
                          <strong>Biên bản:</strong> {item.reason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EVIDENCE PHOTOS */}
          {drawerTab === 'evidence' && (
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-brand">
                  <CameraOutlined /> Ảnh Chụp Biên Bản Đồng Kiểm Hiện Trường
                </div>
                <p className="text-text-secondary">
                  Biên bản do thủ kho giao nhận và lái xe {transfer.driverName} đồng kiểm xác nhận lúc mở cửa bạt thùng xe.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(transfer.evidencePhotos || [
                  {
                    id: 'demo-p-1',
                    title: 'Đổ thùng vỡ góc pallet tại sàn xe',
                    description: 'Dây đai đứt làm đổ 4 hộp gạch xuống sàn xe vỡ nát góc',
                    tag: 'Vỡ do vận chuyển',
                  },
                  {
                    id: 'demo-p-2',
                    title: 'Biên bản đồng kiểm giao nhận',
                    description: 'Chữ ký của tài xế và thủ kho nhận hàng xác nhận thiếu 4 hộp',
                    tag: 'Biên bản hiện trường',
                  },
                ]).map((photo, idx) => (
                  <Button
                    key={photo.id}
                    variant="ghost"
                    onClick={() => onViewEvidencePhoto(idx)}
                    className="h-auto! p-3! block! group rounded-xl border border-border-divider bg-white hover:border-brand! hover:shadow-md transition-all text-left whitespace-normal w-full"
                  >
                    <div>
                      <div className="h-28 rounded-lg bg-bg-neutral flex flex-col items-center justify-center p-2 text-center group-hover:bg-brand-light/30 transition-colors">
                        <PictureOutlined className="text-3xl text-brand mb-1.5" />
                        <span className="text-[10px] text-text-muted font-mono">IMG-TRANSFER-00{idx + 1}.JPG</span>
                      </div>
                      <div className="mt-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-text-main text-xs">{photo.title}</span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-status-error rounded font-semibold">
                            {photo.tag}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-text-muted line-clamp-2">{photo.description}</p>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-brand font-medium">
                      <span>Phóng to xem chi tiết</span>
                      <CameraOutlined />
                    </div>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: RESOLUTION & ADJUSTMENT */}
          {drawerTab === 'resolution' && (
            <div className="space-y-4 text-xs">
              {/* Financial Impact */}
              <div className="p-4 rounded-xl border border-border-divider bg-white space-y-3 shadow-xs">
                <div className="font-bold text-text-main text-sm flex items-center justify-between border-b border-border-divider pb-2">
                  <span className="flex items-center gap-1.5">
                    <DollarOutlined className="text-brand" /> Dự Toán Tổn Thất & Hạch Toán Sổ Kho
                  </span>
                  <span className="text-text-muted text-xs font-normal">Đơn vị: VNĐ</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-text-secondary">
                    <span>Tổng giá trị chuyến hàng chuyển kho:</span>
                    <span className="font-mono font-bold text-text-main">
                      {formatVND(transfer.totalValue || 56400000)}
                    </span>
                  </div>

                  <div className="flex justify-between text-status-error font-semibold">
                    <span>Giá trị chênh lệch hư hao / thiếu (-):</span>
                    <span className="font-mono font-bold">
                      -{formatVND(transfer.discrepancy?.diffValue || 0)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-border-divider flex justify-between items-baseline">
                    <div>
                      <span className="font-bold text-brand text-sm">Mã phiếu điều chỉnh kho sinh tự động:</span>
                      <p className="text-[10px] text-text-muted">Hệ thống tự động đồng bộ sang module Điều Chỉnh Kho sau khi duyệt</p>
                    </div>
                    <span className="font-mono font-black text-brand text-base">
                      {transfer.createdAdjustmentCode || 'ĐCK-2026-TỰ ĐỘNG'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Resolution Selector */}
              {transfer.status === 'discrepancy_pending' && (
                <div className="space-y-3 p-3.5 rounded-xl border border-brand/30 bg-brand-light/20">
                  <label className="block font-bold text-brand text-sm">
                    Hướng phân định trách nhiệm cuối cùng (Store Owner):
                  </label>

                  <Select
                    value={resolutionChoice}
                    onChange={(v) =>
                      setResolutionChoice(
                        v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                      )
                    }
                    options={[
                      {
                        value: 'transit_damage',
                        label: 'Ghi nhận vỡ do vận chuyển (chuyển phần vỡ sang Khu Hàng Hư Hỏng, tài xế hỗ trợ 50%)',
                      },
                      {
                        value: 'source_loss',
                        label: 'Ghi nhận thất thoát kho nguồn (Kho xuất bốc thiếu, thủ kho xuất chịu phạt)',
                      },
                      {
                        value: 'dest_excess',
                        label: 'Ghi nhận thừa tại kho đích (nhập thêm vào tồn kho chi nhánh)',
                      },
                      {
                        value: 'tone_calibre_mismatch',
                        label: 'Sai Tone/Calibre (yêu cầu xe chuyển trả ngược lại kho tổng để đúng lô dự án)',
                      },
                      {
                        value: 'recount',
                        label: 'Yêu cầu kiểm đếm lại lần 2 (soi camera bốc dỡ)',
                      },
                    ]}
                    className="w-full"
                  />

                  <div>
                    <label className="block font-semibold text-text-main mb-1">
                      Ghi chú chỉ đạo Store Owner:
                    </label>
                    <Input.TextArea
                      value={drawerNotes}
                      onChange={(e) => setDrawerNotes(e.target.value)}
                      placeholder="VD: Lập biên bản tài xế hỗ trợ 50% chi phí, chuyển 4 hộp vào kho hàng hỏng..."
                      rows={2}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUDIT LOG */}
          {drawerTab === 'audit_log' && (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-4">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Lập lệnh điều chuyển kho</span>
                    <p className="text-text-muted text-[11px]">Thủ kho lập phiếu điều chuyển {transfer.code} từ {transfer.fromWarehouse}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    2
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Bốc xếp lên xe & Vận chuyển trên đường</span>
                    <p className="text-text-muted text-[11px]">Tài xế {transfer.driverName} điều khiển xe {transfer.vehiclePlate} ({transfer.distanceKm || 24} km)</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    3
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Giao nhận & Phát hiện chênh lệch</span>
                    <p className="text-text-muted text-[11px]">{transfer.arrivalTime || '09:45'} • Thủ kho {transfer.toWarehouse} lập biên bản chênh lệch</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      transfer.status === 'completed'
                        ? 'bg-brand text-white'
                        : transfer.status === 'rejected'
                        ? 'bg-status-error text-white'
                        : 'bg-brand-light text-brand border border-border-brand/30'
                    }`}
                  >
                    4
                  </span>
                  <div>
                    <span className="font-bold text-text-main">Phê duyệt của Store Owner</span>
                    <p className="text-text-muted text-[11px]">
                      {transfer.status === 'discrepancy_pending'
                        ? 'Đang chờ Store Owner phê duyệt phương án xử lý chênh lệch'
                        : transfer.status === 'completed'
                        ? `Đã hoàn tất xử lý: ${transfer.discrepancy?.resolvedType || 'Khớp 100%'}`
                        : `Đã yêu cầu đếm lại: ${transfer.rejectionReason}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
});

TransferReviewDrawer.displayName = 'TransferReviewDrawer';
