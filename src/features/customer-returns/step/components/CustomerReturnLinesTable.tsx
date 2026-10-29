import React from 'react';
import { Select, Input, Tag, Checkbox } from '@shared/ui';
import { ExclamationCircleOutlined, LockOutlined } from '@ant-design/icons';
import type { ReturnFormLineItem } from '../hooks/useCustomerReturnCreate';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_CONDITION_LABELS,
  PROPOSED_HANDLING_LABELS,
  type CustomerReturnReason,
  type CustomerReturnCondition,
  type ProposedHandling,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

const formatNumber = (val: number | string | undefined | null) => {
  if (val === undefined || val === null || val === '') return '0';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  return Number.isNaN(num) ? '0' : num.toLocaleString('vi-VN');
};

interface CustomerReturnLinesTableProps {
  lineItems: ReturnFormLineItem[];
  onUpdateLineItem: (index: number, updates: Partial<ReturnFormLineItem>) => void;
  error?: string;
}

export const CustomerReturnLinesTable: React.FC<CustomerReturnLinesTableProps> = React.memo(({
  lineItems,
  onUpdateLineItem,
  error,
}) => {
  if (lineItems.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-divider bg-bg-card p-8 text-center text-xs text-text-muted">
        Vui lòng chọn Yêu cầu xuất kho gốc ở Nhóm 1 để nạp danh sách sản phẩm và các lô gạch đã xuất.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border-divider bg-bg-card p-5 space-y-4">
      <div className="flex flex-col gap-1 border-b border-border-divider pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-text-main uppercase tracking-wide">
            Nhóm 2 — Bảng Dòng Hàng Trả
          </h2>
          <p className="text-xs text-text-muted">
            Chọn các sản phẩm khách trả lại, nhập số hộp nguyên và viên lẻ, đánh giá tình trạng thực tế
          </p>
        </div>
        <span className="text-xs font-semibold text-brand">
          Đang chọn {lineItems.filter((i) => i.selected).length}/{lineItems.length} mặt hàng
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-status-danger font-medium flex items-center gap-1.5">
          <ExclamationCircleOutlined />
          {error}
        </div>
      )}

      {/* Main Table */}
      <div className="overflow-x-auto rounded-lg border border-border-divider bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-divider bg-slate-100/70 text-[11px] font-semibold text-text-secondary">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center">Chọn</th>
              <th className="py-2.5 px-3 min-w-[200px]">Sản phẩm & Lô gạch xuất</th>
              <th className="py-2.5 px-3 text-right w-24">Đã xuất</th>
              <th className="py-2.5 px-3 text-right w-24">Đã trả</th>
              <th className="py-2.5 px-3 min-w-[190px]">SL Trả (Hộp + Viên lẻ)</th>
              <th className="py-2.5 px-3 min-w-[150px]">Lý do trả</th>
              <th className="py-2.5 px-3 min-w-[160px]">Tình trạng</th>
              <th className="py-2.5 px-3 min-w-[160px]">Hướng xử lý</th>
              <th className="py-2.5 px-3 text-right w-24">Đơn giá</th>
              <th className="py-2.5 px-3 text-right w-28">Thành tiền</th>
              <th className="py-2.5 px-3 min-w-[160px]">Ghi chú dòng</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-divider">
            {lineItems.map((item, index) => {
              const effectiveBoxes = item.returnBoxes + item.returnLoosePieces / item.piecesPerBox;
              const lineSqm = effectiveBoxes * item.sqmPerBox;
              const lineAmount = lineSqm * item.unitPrice;
              const isOverLimit = effectiveBoxes > item.maxReturnableBoxes + 0.001;

              // Rule: Hư hỏng locks handling to Chuyển hư hỏng
              const isHandlingLocked = item.condition === 'damaged';

              // Rule: Nhập lại khả dụng only when intact_unopened and 0 loose pieces
              const canRestock = item.condition === 'intact_unopened' && item.returnLoosePieces === 0;

              return (
                <tr
                  key={item.sourceLineId}
                  className={`transition-colors ${
                    item.selected ? 'bg-white hover:bg-slate-50/50' : 'bg-slate-50/60 opacity-60'
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="py-3 px-3 text-center align-top">
                    <Checkbox
                      checked={item.selected}
                      onChange={(e) =>
                        onUpdateLineItem(index, { selected: e.target.checked })
                      }
                      aria-label={`Chọn trả hàng ${item.productSku}`}
                    />
                  </td>

                  {/* Product SKU, Name, and Lot */}
                  <td className="py-3 px-3 align-top space-y-1">
                    <div className="font-mono font-bold text-brand">{item.productSku}</div>
                    <div className="font-medium text-text-main line-clamp-1">{item.productName}</div>
                    <div className="text-[11px] text-text-muted">
                      Lô xuất:{' '}
                      <strong className="text-text-secondary">
                        {item.lotNumber || 'Lô kho tự phân bổ'}
                      </strong>{' '}
                      {item.lotTone && <Tag className="text-[10px]">{item.lotTone}</Tag>}
                    </div>
                  </td>

                  {/* Issued Boxes (Read-only) */}
                  <td className="py-3 px-3 text-right align-top text-text-secondary font-medium">
                    {formatNumber(item.issuedBoxes)} hộp
                  </td>

                  {/* Previously Returned Boxes (Read-only) */}
                  <td className="py-3 px-3 text-right align-top text-text-muted">
                    {formatNumber(item.previouslyReturnedBoxes)} hộp
                  </td>

                  {/* Return Quantity: Boxes + Loose Pieces */}
                  <td className="py-3 px-3 align-top space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <span className="text-[10px] text-text-muted block">Hộp nguyên</span>
                        <Input
                          type="number"
                          disabled={!item.selected}
                          min={0}
                          max={Math.floor(item.maxReturnableBoxes)}
                          value={item.returnBoxes}
                          onChange={(e) =>
                            onUpdateLineItem(index, {
                              returnBoxes: Math.max(0, parseInt(e.target.value, 10) || 0),
                            })
                          }
                          className="h-8! text-xs font-semibold"
                          aria-label={`Hộp nguyên ${item.productSku}`}
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-text-muted block">
                          Viên lẻ (&lt;{item.piecesPerBox})
                        </span>
                        <Input
                          type="number"
                          disabled={!item.selected}
                          min={0}
                          max={item.piecesPerBox - 1}
                          value={item.returnLoosePieces}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            onUpdateLineItem(index, {
                              returnLoosePieces: Math.min(item.piecesPerBox - 1, val),
                            });
                          }}
                          className="h-8! text-xs"
                          aria-label={`Viên lẻ ${item.productSku}`}
                        />
                      </div>
                    </div>

                    <div className="text-[11px] flex items-center justify-between font-medium">
                      <span className="text-text-muted">
                        = {formatNumber(lineSqm.toFixed(2))} m²
                      </span>
                      <span className="text-text-secondary">
                        Tối đa: {formatNumber(item.maxReturnableBoxes)} hộp
                      </span>
                    </div>

                    {item.selected && isOverLimit && (
                      <span className="text-[11px] text-status-danger font-semibold block">
                        Vượt quá số lượng còn lại!
                      </span>
                    )}
                  </td>

                  {/* Line Reason */}
                  <td className="py-3 px-3 align-top">
                    <Select
                      disabled={!item.selected}
                      value={item.reason}
                      onChange={(val) =>
                        onUpdateLineItem(index, {
                          reason: val as CustomerReturnReason,
                        })
                      }
                      options={(
                        Object.keys(CUSTOMER_RETURN_REASON_LABELS) as CustomerReturnReason[]
                      ).map((key) => ({
                        value: key,
                        label: CUSTOMER_RETURN_REASON_LABELS[key],
                      }))}
                      className="w-full h-8! text-xs"
                      aria-label={`Lý do trả ${item.productSku}`}
                    />
                  </td>

                  {/* Line Condition (4 options) */}
                  <td className="py-3 px-3 align-top space-y-1">
                    <Select
                      disabled={!item.selected}
                      value={item.condition}
                      onChange={(val) =>
                        onUpdateLineItem(index, {
                          condition: val as CustomerReturnCondition,
                        })
                      }
                      options={(
                        Object.keys(CUSTOMER_RETURN_CONDITION_LABELS) as CustomerReturnCondition[]
                      ).map((key) => ({
                        value: key,
                        label: CUSTOMER_RETURN_CONDITION_LABELS[key],
                      }))}
                      className="w-full h-8! text-xs"
                      aria-label={`Tình trạng hàng ${item.productSku}`}
                    />
                  </td>

                  {/* Proposed Handling (3 options with rules) */}
                  <td className="py-3 px-3 align-top space-y-1">
                    <Select
                      disabled={!item.selected || isHandlingLocked}
                      value={item.proposedHandling}
                      onChange={(val) =>
                        onUpdateLineItem(index, {
                          proposedHandling: val as ProposedHandling,
                        })
                      }
                      options={[
                        {
                          value: 'restock',
                          label: PROPOSED_HANDLING_LABELS.restock,
                          disabled: !canRestock,
                        },
                        {
                          value: 'pending_inspection',
                          label: PROPOSED_HANDLING_LABELS.pending_inspection,
                        },
                        {
                          value: 'scrap',
                          label: PROPOSED_HANDLING_LABELS.scrap,
                        },
                      ]}
                      className="w-full h-8! text-xs"
                      aria-label={`Hướng xử lý đề xuất ${item.productSku}`}
                    />

                    {isHandlingLocked && (
                      <span className="text-[10px] text-amber-700 italic flex items-center gap-1">
                        <LockOutlined />
                        Khoá do hàng bị hư hỏng
                      </span>
                    )}

                    {!canRestock && item.proposedHandling !== 'scrap' && (
                      <span className="text-[10px] text-text-muted italic block">
                        * Có viên lẻ hoặc mở hộp: chỉ được Chờ xử lý
                      </span>
                    )}
                  </td>

                  {/* Unit Price (Read-only) */}
                  <td className="py-3 px-3 text-right align-top text-text-secondary">
                    {formatCurrency(item.unitPrice)}
                  </td>

                  {/* Line Total Amount */}
                  <td className="py-3 px-3 text-right align-top font-semibold text-brand">
                    {formatCurrency(lineAmount)}
                  </td>

                  {/* Line Notes */}
                  <td className="py-3 px-3 align-top">
                    <Input
                      disabled={!item.selected}
                      maxLength={200}
                      value={item.lineNotes}
                      onChange={(e) =>
                        onUpdateLineItem(index, { lineNotes: e.target.value })
                      }
                      placeholder="Ghi chú chi tiết dòng..."
                      className="w-full h-8! text-xs"
                      aria-label={`Ghi chú ${item.productSku}`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});

CustomerReturnLinesTable.displayName = 'CustomerReturnLinesTable';

