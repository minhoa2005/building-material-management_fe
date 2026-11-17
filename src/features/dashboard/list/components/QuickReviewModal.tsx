import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { ReplenishmentOrder } from '@features/replenishments/types';
import type { StockAdjustment } from '@features/adjustments/types';
import type { StockTransfer } from '@features/transfers/types';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface QuickReviewModalProps {
  quickReviewType: 'replenishments' | 'transfers' | 'adjustments' | 'returns' | null;
  onClose: () => void;
  replenishments: ReplenishmentOrder[];
  transfers: StockTransfer[];
  adjustments: StockAdjustment[];
  returns: SupplierReturnOrder[];
  formatVND: (num: number) => string;
}

export const QuickReviewModal: React.FC<QuickReviewModalProps> = React.memo(
  ({
    quickReviewType,
    onClose,
    replenishments,
    transfers,
    adjustments,
    returns,
    formatVND,
  }) => {
    const navigate = useNavigate();

    return (
      <Dialog
        open={Boolean(quickReviewType)}
        onClose={onClose}
        title={
          quickReviewType === 'replenishments'
            ? 'Duyệt nhanh yêu cầu bổ sung hàng tồn kho'
            : quickReviewType === 'transfers'
            ? 'Quyết định xử lý chênh lệch chuyển kho'
            : quickReviewType === 'adjustments'
            ? 'Phê duyệt điều chỉnh tồn kho sau kiểm kê'
            : 'Phê duyệt trả hàng nhà cung cấp'
        }
        width={620}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider w-full">
            <span className="text-xs text-text-muted">
              Nhấp xem toàn bộ chi tiết nếu cần điều chỉnh từng dòng hàng
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (quickReviewType === 'replenishments') navigate('/replenishments');
                  if (quickReviewType === 'transfers') navigate('/transfers');
                  if (quickReviewType === 'adjustments') navigate('/adjustments');
                  if (quickReviewType === 'returns') navigate('/supplier-returns');
                  onClose();
                }}
              >
                Mở Màn Phê Duyệt Chi Tiết
              </Button>
            </div>
          </div>
        }
      >
        <div className="py-2 text-xs space-y-3">
          {quickReviewType === 'replenishments' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Hiện có <strong>{replenishments.length} yêu cầu bổ sung</strong> đang chờ Chủ cửa hàng phê duyệt:
              </p>
              {replenishments.map((r) => (
                <div key={r.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{r.code}</span>
                    <p className="text-text-main font-semibold">{r.warehouseName}</p>
                    <p className="text-[11px] text-text-muted">{r.items.length} mặt hàng &bull; {r.createdBy}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      navigate(`/replenishments/${r.id}`);
                    }}
                  >
                    Xem &amp; Duyệt
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'transfers' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Phiếu chuyển kho có chênh lệch cần quyết định phương án:
              </p>
              {transfers.map((t) => (
                <div key={t.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{t.code}</span>
                    <p className="text-text-main font-semibold flex items-center">
                      {t.fromWarehouse} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {t.toWarehouse}
                    </p>
                    <p className="text-status-error font-semibold">Lệch: {t.discrepancy?.diffQty} hộp ({formatVND(t.discrepancy?.diffValue || 0)})</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      navigate('/transfers');
                    }}
                  >
                    Xử lý
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'adjustments' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Yêu cầu điều chỉnh sau kiểm kê chờ chốt tài khoản chi phí:
              </p>
              {adjustments.map((a) => (
                <div key={a.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{a.code}</span>
                    <p className="text-text-main font-semibold">{a.warehouseName}</p>
                    <p className="text-status-error font-semibold">Ảnh hưởng: {formatVND(a.totalImpactValue)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      // Adjustment screens are read-only live views; the mock ids do not exist there.
                      navigate('/adjustments');
                    }}
                  >
                    Xem
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quickReviewType === 'returns' && (
            <div className="space-y-2">
              <p className="text-text-secondary">
                Yêu cầu xuất trả hàng lỗi cho nhà cung cấp:
              </p>
              {returns.map((ret) => (
                <div key={ret.id} className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-brand">{ret.code}</span>
                    <p className="text-text-main font-semibold">NCC: {ret.supplierName}</p>
                    <p className="text-status-error font-semibold">Giá trị: {formatVND(ret.returnTotalValue)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      navigate('/supplier-returns');
                    }}
                  >
                    Duyệt
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Dialog>
    );
  },
);

QuickReviewModal.displayName = 'QuickReviewModal';
