import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Drawer, Input } from '@shared/ui';
import type { ReplenishmentOrder } from '@features/owner/ownerTypes';

interface ReplenishmentReviewDrawerProps {
  open: boolean;
  onClose: () => void;
  selectedOrder: ReplenishmentOrder | null;
  drawerApprovedQtys: Record<string, number>;
  onQtyChange: (itemId: string, qty: number) => void;
  drawerNotes: string;
  onNotesChange: (notes: string) => void;
  drawerEstimatedCost: number;
  onFillAllSuggested: () => void;
  onOpenReject: (order: ReplenishmentOrder) => void;
  onConfirmApprove: () => void;
  formatVND: (num: number) => string;
}

export const ReplenishmentReviewDrawer: React.FC<ReplenishmentReviewDrawerProps> = React.memo(
  ({
    open,
    onClose,
    selectedOrder,
    drawerApprovedQtys,
    onQtyChange,
    drawerNotes,
    onNotesChange,
    drawerEstimatedCost,
    onFillAllSuggested,
    onOpenReject,
    onConfirmApprove,
    formatVND,
  }) => {
    return (
      <Drawer
        open={open}
        onClose={onClose}
        width={660}
        title={
          selectedOrder ? (
            <div className="flex items-center justify-between gap-3 w-full pr-6">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-black text-brand">
                    {selectedOrder.code}
                  </span>
                  {selectedOrder.priority === 'urgent' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-status-error/10 text-status-error border border-status-error/30">
                      Cấp bách (Đứt hàng)
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-light text-brand">
                      {selectedOrder.priority === 'high' ? 'Ưu tiên cao' : 'Tiêu chuẩn'}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-text-muted">
                  {selectedOrder.warehouseName} &bull; Tạo bởi: {selectedOrder.createdBy} ({selectedOrder.createdAt})
                </div>
              </div>
            </div>
          ) : (
            'Chi tiết yêu cầu bổ sung'
          )
        }
        footer={
          selectedOrder && (
            <div className="flex items-center justify-between gap-2">
              <div>
                {selectedOrder.status === 'pending' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<ThunderboltOutlined />}
                    onClick={onFillAllSuggested}
                    className="text-xs text-brand hover:bg-brand-light"
                  >
                    Áp dụng đề xuất
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedOrder.status === 'pending' ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenReject(selectedOrder)}
                      className="text-status-error hover:!text-status-error border-status-error/40 text-xs"
                    >
                      Từ chối
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<CheckCircleOutlined />}
                      onClick={onConfirmApprove}
                      className="text-xs"
                    >
                      Duyệt &amp; Chuyển PO ({formatVND(drawerEstimatedCost)})
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={onClose}>
                    Đóng
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            {/* Top Status Box */}
            {selectedOrder.status === 'pending' && selectedOrder.daysPending > 2 && (
              <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-brand flex items-center gap-1.5">
                  <ClockCircleOutlined />
                  Yêu cầu đã chờ phê duyệt {selectedOrder.daysPending} ngày (Quá hạn SLA 48h)
                </div>
                <p className="text-text-secondary leading-relaxed text-[11px]">
                  Kho hàng đang có nguy cơ cạn kiệt lượng gạch khả dụng. Đề nghị Store Owner phê duyệt sớm để kịp tiến độ đặt nhà máy.
                </p>
              </div>
            )}

            {selectedOrder.status === 'approved' && (
              <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-brand flex items-center gap-1.5">
                  <CheckCircleOutlined />
                  Yêu cầu bổ sung ĐÃ ĐƯỢC PHÊ DUYỆT
                </div>
                <div className="text-[11px] text-text-secondary">
                  <p className="mt-0.5">
                    Mã PO kế toán: <strong className="text-brand font-mono">{selectedOrder.accountingPOCode || 'PO-2026-CHỜ-LẬP'}</strong>
                  </p>
                  {selectedOrder.approvalNotes && (
                    <p className="mt-0.5 text-text-muted">
                      Ý kiến chỉ đạo: {selectedOrder.approvalNotes}
                    </p>
                  )}
                </div>
              </div>
            )}

            {selectedOrder.status === 'rejected' && (
              <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-status-error flex items-center gap-1.5">
                  <CloseCircleOutlined />
                  Yêu cầu bổ sung ĐÃ BỊ TỪ CHỐI
                </div>
                <p className="text-[11px] text-status-error">
                  Lý do: <strong>{selectedOrder.rejectionReason || 'Không chấp thuận'}</strong>
                </p>
              </div>
            )}

            {/* Warehouse & Order Overview Strip */}
            <div className="rounded-xl border border-border-divider p-3.5 bg-bg-neutral/40 grid grid-cols-3 gap-3">
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Nhà máy cung ứng:</span>
                <span className="font-bold text-brand text-xs block mt-0.5">
                  {selectedOrder.supplierName || 'Prime Group'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Dự kiến giao hàng:</span>
                <span className="font-bold text-text-main text-xs block mt-0.5">
                  {selectedOrder.expectedDeliveryDate || 'Sau 5-7 ngày'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Dự toán kinh phí:</span>
                <span className="font-bold text-status-success text-xs font-mono block mt-0.5">
                  {formatVND(drawerEstimatedCost)}
                </span>
              </div>
            </div>

            {/* Note from Warehouse */}
            {selectedOrder.notes && (
              <div className="bg-brand-light/40 p-3 rounded-lg border border-border-brand/30 text-brand text-xs">
                <strong>Ghi chú từ kho:</strong> {selectedOrder.notes}
              </div>
            )}

            {/* Items Breakdown Table */}
            <div className="space-y-2">
              <span className="font-bold text-text-main text-sm block">
                Danh Sách Mặt Hàng Gạch Đề Xuất Bổ Sung ({selectedOrder.items.length} SKU)
              </span>

              <div className="space-y-3">
                {selectedOrder.items.map((item, idx) => {
                  const approvedQty = drawerApprovedQtys[item.id] ?? item.requestedQty;
                  const itemCost = approvedQty * (item.sqmPerBox || 1.44) * (item.estUnitPrice || 200000);
                  const isCritical = (item.daysUntilStockout || 99) <= 7;

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-border-divider/60 pb-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-text-main text-xs">
                              {idx + 1}. {item.productName}
                            </span>
                            {isCritical && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-status-error text-white">
                                Cạn tồn trong {item.daysUntilStockout} ngày
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-text-muted font-mono">
                            <span>SKU: {item.productSku}</span>
                            <span>&bull;</span>
                            <span>Quy cách: {item.unit}</span>
                            {item.colorTone && (
                              <>
                                <span>&bull;</span>
                                <span className="text-brand font-sans">{item.colorTone}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-text-muted block">Đơn giá dự kiến:</span>
                          <span className="font-mono font-bold text-text-main text-xs">
                            {formatVND(item.estUnitPrice || 200000)}/m²
                          </span>
                        </div>
                      </div>

                      {/* Stats Strip for this SKU */}
                      <div className="grid grid-cols-4 gap-2 text-center bg-bg-neutral/30 p-2 rounded-lg border border-border-divider/50 text-[11px]">
                        <div>
                          <span className="text-text-muted block text-[10px]">Tồn hiện tại:</span>
                          <strong className="text-text-main font-mono">{item.currentStockSqm} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Tồn an toàn (ROP):</span>
                          <strong className="text-brand font-mono">{item.minStockSqm} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Đang về (PO):</span>
                          <strong className="text-text-secondary font-mono">{item.incomingPOQty} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Bán 30 ngày:</span>
                          <strong className="text-text-main font-mono">{item.avgSale30Days} m²</strong>
                        </div>
                      </div>

                      {/* Approval input controls */}
                      <div className="flex items-center justify-between pt-1">
                        <div className="text-xs">
                          <span className="text-text-muted">Kho đề xuất: </span>
                          <strong className="text-text-main font-mono">{item.requestedQty} hộp</strong>{' '}
                          <span className="text-text-muted font-mono">
                            ({Number((item.requestedQty * (item.sqmPerBox || 1.44)).toFixed(1))} m²)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-brand">SL Store Owner duyệt:</span>
                          {selectedOrder.status === 'pending' ? (
                            <div className="w-24">
                              <Input
                                type="number"
                                min={0}
                                max={item.requestedQty * 2}
                                value={approvedQty}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  onQtyChange(item.id, val);
                                }}
                                className="!text-right !font-mono !font-bold"
                              />
                            </div>
                          ) : (
                            <span className="font-mono font-bold text-status-success text-sm">
                              {approvedQty} hộp
                            </span>
                          )}
                          <span className="text-xs text-text-muted">hộp</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-border-divider/50 text-text-secondary">
                        <span>
                          Quy đổi diện tích:{' '}
                          <strong className="text-text-main font-mono">
                            {Number((approvedQty * (item.sqmPerBox || 1.44)).toFixed(1))} m²
                          </strong>
                        </span>
                        <span>
                          Thành tiền dự kiến:{' '}
                          <strong className="text-brand font-mono font-bold">
                            {formatVND(itemCost)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Store Owner Direction / Notes */}
            {selectedOrder.status === 'pending' && (
              <div className="space-y-1.5 pt-2">
                <label className="block text-xs font-bold text-text-main">
                  Ý kiến chỉ đạo / Ghi chú cho Kế toán lập PO &amp; Thủ kho:
                </label>
                <Input.TextArea
                  value={drawerNotes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  placeholder="VD: Duyệt đúng số lượng để gom đủ tải xe; Lưu ý yêu cầu nhà máy giao trước ngày 12/10..."
                  rows={3}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>
    );
  },
);

ReplenishmentReviewDrawer.displayName = 'ReplenishmentReviewDrawer';
