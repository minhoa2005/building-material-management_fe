import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Checkbox, Dialog, Input, Select, Tag } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnApproveModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: {
    compensationType: 'refund' | 'exchange' | 'debt_deduction';
    notes: string;
    penaltyApplied: boolean;
    approvedQtys: Record<string, number>;
  }) => void;
  order: SupplierReturnOrder;
  isSubmitting?: boolean;
}

export const SupplierReturnApproveModal: React.FC<SupplierReturnApproveModalProps> = ({
  open,
  onClose,
  onConfirm,
  order,
  isSubmitting = false,
}) => {
  const [compensationType, setCompensationType] = useState<'refund' | 'exchange' | 'debt_deduction'>(
    () => order.compensationType || 'debt_deduction',
  );
  const [notes, setNotes] = useState(() => order.approvalNotes || order.notes || '');
  const [penaltyApplied, setPenaltyApplied] = useState(() => order.supplierDefectRate90d > 2.0);
  const [approvedQtys, setApprovedQtys] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    order.items.forEach((item) => {
      initial[item.id] = item.approvedQty ?? item.requestedQty;
    });
    return initial;
  });

  // Recalculate return value based on edited approvedQtys
  const approvedTotalValue = order.items.reduce((sum, item) => {
    const qty = approvedQtys[item.id] ?? item.requestedQty;
    const sqm = qty * (item.sqmPerBox || 1.44);
    return sum + Math.round(sqm * item.unitPrice);
  }, 0);

  const penaltyAmount = penaltyApplied ? Math.round(approvedTotalValue * 0.05) : 0;
  const finalSettlementValue = approvedTotalValue + penaltyAmount;

  const handleSubmit = () => {
    onConfirm({
      compensationType,
      notes,
      penaltyApplied,
      approvedQtys,
    });
  };

  const isHighDefect = order.supplierDefectRate90d > 2.0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Phê duyệt yêu cầu trả hàng NCC (UC-100)"
      icon={<SafetyCertificateOutlined className="text-brand" />}
      width={720}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Huỷ bỏ
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            loading={isSubmitting}
            leftIcon={<CheckCircleOutlined />}
          >
            Xác nhận phê duyệt ({formatCurrency(finalSettlementValue)})
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs">
        {/* 1. Khối tham chiếu đối tác (Reference Context) */}
        <div className="p-3.5 bg-bg-neutral/70 rounded-xl border border-border-divider space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-text-main text-sm">
              {order.supplierName} ({order.supplierCode || 'NCC'})
            </span>
            <Tag
              className={`rounded-full px-2.5 py-0.5 font-bold ${
                isHighDefect
                  ? 'bg-status-error/10 text-status-error border-status-error/30'
                  : 'bg-status-success/10 text-status-success border-status-success/30'
              }`}
            >
              {isHighDefect && <WarningOutlined className="mr-1" />}
              Lỗi 90d: {order.supplierDefectRate90d}%
            </Tag>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-text-secondary pt-1 border-t border-border-divider/50">
            <div>
              <span>Số lần trả trước: </span>
              <strong className="text-text-main font-mono">{order.previousReturnsCount} đợt</strong>
            </div>
            <div>
              <span>Kho: </span>
              <strong className="text-text-main">{order.warehouseName || 'Kho Hà Nội'}</strong>
            </div>
            {order.supplierTotalDebt !== undefined && (
              <div>
                <span>Công nợ: </span>
                <strong className="text-brand font-mono">
                  {formatCurrency(order.supplierTotalDebt)}
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* 2. Bảng điều chỉnh SL duyệt từng dòng (≤ đề xuất, ≤ tồn) */}
        <div className="space-y-2">
          <label className="block font-semibold text-text-main">
            Thẩm định & điều chỉnh số lượng duyệt từng dòng:
          </label>
          <div className="border border-border-divider rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-bg-neutral/60 border-b border-border-divider text-text-secondary">
                <tr>
                  <th className="py-2 px-3 text-left">Sản phẩm</th>
                  <th className="py-2 px-3 text-left">Mã Lô</th>
                  <th className="py-2 px-3 text-right">SL Đề xuất</th>
                  <th className="py-2 px-3 text-right">SL Duyệt (Hộp)</th>
                  <th className="py-2 px-3 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider/40">
                {order.items.map((item) => {
                  const currentApproved = approvedQtys[item.id] ?? item.requestedQty;
                  const itemVal = Math.round(
                    currentApproved * (item.sqmPerBox || 1.44) * item.unitPrice,
                  );
                  return (
                    <tr key={item.id} className="hover:bg-bg-neutral/30">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-text-main block">
                          {item.productName}
                        </span>
                        <span className="font-mono text-[10px] text-text-secondary">
                          {item.productSku}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-text-secondary">
                        {item.lotNumber}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {item.requestedQty} hộp
                      </td>
                      <td className="py-2.5 px-3 text-right w-32">
                        <Input
                          type="number"
                          min={0}
                          max={item.requestedQty}
                          value={currentApproved}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const clamped = isNaN(val)
                              ? 0
                              : Math.min(item.requestedQty, Math.max(0, val));
                            setApprovedQtys((prev) => ({ ...prev, [item.id]: clamped }));
                          }}
                          className="w-24 text-right font-mono font-bold text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-brand">
                        {formatCurrency(itemVal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Lựa chọn phương thức bồi hoàn & Điều khoản phạt */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Hình thức bồi thường đối tác <span className="text-status-error">*</span>:
            </label>
            <Select
              value={compensationType}
              onChange={(val) => setCompensationType(val as 'refund' | 'exchange' | 'debt_deduction')}
              className="w-full text-xs"
              options={[
                { label: 'Cấn trừ vào công nợ mua hàng (Khuyến nghị)', value: 'debt_deduction' },
                { label: 'Yêu cầu nhà cung cấp đổi hàng mới', value: 'exchange' },
                { label: 'Yêu cầu hoàn trả tiền mặt / chuyển khoản', value: 'refund' },
              ]}
            />
          </div>

          <div className="flex flex-col justify-end">
            <div className="p-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 flex items-center gap-2">
              <Checkbox
                checked={penaltyApplied}
                onChange={(e) => setPenaltyApplied(e.target.checked)}
              >
                <span className="text-xs font-semibold">
                  Áp dụng phạt 5% vi phạm chất lượng ({formatCurrency(penaltyAmount)})
                </span>
              </Checkbox>
            </div>
          </div>
        </div>

        {/* 4. Ghi chú phê duyệt */}
        <div>
          <label className="block font-semibold text-text-main mb-1">
            Ghi chú phê duyệt của Chủ cửa hàng:
          </label>
          <Input.TextArea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ghi chú thêm về phương thức đối soát, thời hạn giao bù gạch..."
            className="w-full text-xs"
          />
        </div>

        {/* 5. Tóm tắt số liệu */}
        <div className="p-3 bg-brand-light/30 border border-border-brand/40 rounded-xl flex justify-between items-center font-semibold">
          <span className="text-text-main">Tổng giá trị thanh toán / cấn trừ:</span>
          <span className="font-mono text-base font-black text-brand">
            {formatCurrency(finalSettlementValue)}
          </span>
        </div>
      </div>
    </Dialog>
  );
};

