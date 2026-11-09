import React from 'react';
import type { IntakeLine, ReceivingContext, ReceivingDocument } from '../../../../api/receivingApi';

interface ConfirmInspectionModalProps {
  open: boolean;
  document: ReceivingDocument;
  lines: IntakeLine[];
  context?: ReceivingContext;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ConfirmInspectionModal: React.FC<ConfirmInspectionModalProps> = ({
  open,
  document,
  lines,
  context,
  loading,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;

  // Breakdown lines by disposition
  const acceptLines = lines.filter((l) => l.disposition === 'ACCEPT');
  const custodyLines = lines.filter(
    (l) =>
      l.disposition === 'PENDING' ||
      (l.disposition === 'REJECT' && l.keptOnSite)
  );
  const returnedLines = lines.filter(
    (l) => l.disposition === 'REJECT' && !l.keptOnSite
  );

  const getProductName = (poLineId: string) => {
    const found = context?.lines.find((l) => l._id === poLineId);
    return found?.productNameSnapshot ?? poLineId;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-800">
              Xác nhận chốt kiểm đếm đợt hàng
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-600">
              {document.documentNo}
            </span>
          </div>
          <button
            type="button"
            className="text-slate-400 hover:text-slate-600 text-lg p-1"
            disabled={loading}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* Warning & Instructions */}
        <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 space-y-1">
          <p className="font-semibold text-amber-950">
            Lưu ý quan trọng trước khi chốt kiểm:
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
            <li>
              Kết quả kiểm đếm sẽ được <strong>khóa cố định</strong> và không thể chỉnh sửa đè.
            </li>
            <li>
              Hệ thống sẽ <strong>tự động tạo Phiếu nhập kho nháp (DRAFT)</strong> cho phần nhận mua và Phiếu giữ hộ cho phần lưu tạm.
            </li>
            <li>
              Thao tác này <strong>CHƯA ghi tăng tồn kho sở hữu</strong> cho đến khi Thủ kho thực hiện Ghi nhận nhập kho (Post GR) ở bước tiếp theo.
            </li>
          </ul>
        </div>

        {/* Flat Breakdown Table */}
        <div className="overflow-x-auto border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-3 py-2">Nhập vào Cửa hàng</th>
                <th className="px-3 py-2">Kho giữ hộ NCC</th>
                <th className="px-3 py-2">Trả về xe ngay</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-2 font-bold tabular-nums text-slate-900">
                  {acceptLines.length} dòng
                </td>
                <td className="px-3 py-2 font-bold tabular-nums text-slate-900">
                  {custodyLines.length} dòng
                </td>
                <td className="px-3 py-2 font-bold tabular-nums text-slate-900">
                  {returnedLines.length} dòng
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Summary Table */}
        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Chi tiết các dòng kiểm đếm ({lines.length})
          </h4>
          <div className="max-h-48 overflow-y-auto border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2">Mặt hàng</th>
                  <th className="px-3 py-2">Mã lô</th>
                  <th className="px-3 py-2">Bao bì</th>
                  <th className="px-3 py-2 text-right">Số lượng</th>
                  <th className="px-3 py-2">Hướng xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((line, idx) => {
                  const packagingLabel =
                    line.packagingCondition === 'SEALED'
                      ? 'Nguyên niêm phong'
                      : line.packagingCondition === 'OPENED'
                      ? 'Đã mở'
                      : line.packagingCondition === 'TORN'
                      ? 'Rách / móp'
                      : 'Chưa xác định';
                  const dispLabel =
                    line.disposition === 'ACCEPT'
                      ? 'Nhập kho'
                      : line.disposition === 'PENDING'
                      ? 'Tạm giữ'
                      : 'Từ chối';
                  return (
                    <tr key={line.clientLineKey ?? idx}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {getProductName(line.poLineId)}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {line.lotId || 'Chưa gán'}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{packagingLabel}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                        {line.enteredQty}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            line.disposition === 'ACCEPT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : line.disposition === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {dispLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={loading}
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            type="button"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
            disabled={loading || lines.length === 0}
            onClick={onConfirm}
          >
            {loading ? 'Đang chốt kiểm...' : 'Xác nhận chốt kiểm'}
          </button>
        </div>
      </div>
    </div>
  );
};
