import React from 'react';
import { DeleteOutlined, PlusOutlined, ScissorOutlined } from '@ant-design/icons';
import { Button } from '@shared/ui';
import type {
  InspectionContextResponse,
  InspectionLineItem,
} from '../api/inspectionsApi';

export interface InspectionLinesGridProps {
  lines: InspectionLineItem[];
  context?: InspectionContextResponse;
  readOnly?: boolean;
  onChange: (lines: InspectionLineItem[]) => void;
  errors?: Record<number, { enteredQty?: string; lotId?: string; destinationLocationId?: string }>;
}

const QUALITY_OPTIONS = [
  { value: 'GOOD', label: 'Đạt chuẩn' },
  { value: 'DAMAGED', label: 'Hư hỏng - Lỗi' },
  { value: 'PENDING', label: 'Chờ kiểm tra' },
  { value: 'BLOCKED', label: 'Niêm phong cách ly' },
];

const PACKAGING_OPTIONS = [
  { value: 'SEALED', label: 'Nguyên đai kiện' },
  { value: 'OPENED', label: 'Đã khui mở' },
  { value: 'TORN', label: 'Rách vỡ bao bì' },
  { value: 'UNKNOWN', label: 'Chưa xác định' },
];

const DECISION_OPTIONS = [
  { value: 'ACCEPT', label: 'Nhận nhập kho' },
  { value: 'CUSTODY', label: 'Tạm giữ chờ xử lý' },
  { value: 'REJECT', label: 'Từ chối nhận' },
];

export const InspectionLinesGrid: React.FC<InspectionLinesGridProps> = ({
  lines,
  context,
  readOnly = false,
  onChange,
  errors = {},
}) => {
  const receivingLocations = (context?.locations ?? [])
    .filter((location): location is NonNullable<typeof location> => Boolean(location && location.kind === 'RECEIVING'))
    .map(location => ({ value: location._id, label: location.name ? `${location.name} · ${location.code}` : location.code }));
  const defaultReceivingLocationId = receivingLocations[0]?.value || '';

  const handleUpdateLine = (index: number, patch: Partial<InspectionLineItem>) => {
    const updated = [...lines];
    const current = updated[index];
    if (!current) return;

    const next = { ...current, ...patch };

    // Smart logic: if quality changed
    if (patch.qualityCode) {
      if (patch.qualityCode === 'GOOD') {
        next.ownershipDecision = 'ACCEPT';
        if (!next.destinationLocationId) {
          next.destinationLocationId = defaultReceivingLocationId;
        }
      } else {
        next.ownershipDecision = 'CUSTODY';
        next.destinationLocationId = undefined;
      }
    }

    // Smart logic: if decision changed
    if (patch.ownershipDecision) {
      if (patch.ownershipDecision === 'ACCEPT' && !next.destinationLocationId) {
        next.destinationLocationId = defaultReceivingLocationId;
      }
    }

    updated[index] = next;
    onChange(updated);
  };

  const handleRemoveLine = (index: number) => {
    const updated = lines.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleSplitLine = (index: number) => {
    const current = lines[index];
    if (!current) return;

    const currentQty = parseFloat(current.enteredQty) || 0;
    if (currentQty < 2) return;
    const splitQty = Math.floor(currentQty / 2);
    const remainQty = Number((currentQty - splitQty).toFixed(6));

    const updated = [...lines];
    updated[index] = {
      ...current,
      enteredQty: String(remainQty),
    };

    updated.splice(index + 1, 0, {
      ...current,
      id: undefined,
      _id: undefined,
      enteredQty: String(splitQty),
      qualityCode: 'DAMAGED',
      ownershipDecision: 'CUSTODY',
      packagingCondition: current.packagingCondition,
      destinationLocationId: undefined,
    });

    onChange(updated);
  };

  const handleAddLine = () => {
    if (!context?.lines || context.lines.length === 0) return;
    const firstPoLine = context.lines[0];
    const availableBatches =
      context.batches?.filter((b) => b.productId === firstPoLine.productId) || [];

    const newLine: InspectionLineItem = {
      poLineId: firstPoLine._id,
      lotId: availableBatches[0]?.id || '',
      enteredQty: '1',
      qualityCode: 'GOOD',
      ownershipDecision: 'ACCEPT',
      packagingCondition: 'SEALED',
      destinationLocationId: defaultReceivingLocationId,
    };

    onChange([...lines, newLine]);
  };

  const totalReceived = lines.reduce(
    (sum, l) => sum + (parseFloat(l.enteredQty) || 0),
    0
  );
  const totalAccepted = lines
    .filter((l) => l.ownershipDecision === 'ACCEPT')
    .reduce((sum, l) => sum + (parseFloat(l.enteredQty) || 0), 0);
  const totalCustody = lines
    .filter((l) => l.ownershipDecision === 'CUSTODY')
    .reduce((sum, l) => sum + (parseFloat(l.enteredQty) || 0), 0);

  return (
    <div className="w-full space-y-3">
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[980px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
              <th className="py-2.5 px-3 w-10 text-center">#</th>
              <th className="py-2.5 px-3 w-48">Mặt hàng</th>
              <th className="py-2.5 px-3 w-20">ĐVT</th>
              <th className="py-2.5 px-3 w-24 text-right">Còn phải giao</th>
              <th className="py-2.5 px-3 w-28 text-right">SL thực nhận *</th>
              <th className="py-2.5 px-3 w-40">Số lô / HSD *</th>
              <th className="py-2.5 px-3 w-32">Chất lượng</th>
              <th className="py-2.5 px-3 w-32">Bao bì</th>
              <th className="py-2.5 px-3 w-36">Quyết định</th>
              <th className="py-2.5 px-3 w-40">Bãi tiếp nhận</th>
              <th className="py-2.5 px-3 w-40">Ghi chú</th>
              {!readOnly && <th className="py-2.5 px-3 w-20 text-center">Thao tác</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((line, idx) => {
              const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
              const qtyInfo = context?.quantities?.find((q) => Boolean(q && q.lineId === line.poLineId));
              const productBatches =
                context?.batches?.filter((b) => Boolean(b && b.productId === poLine?.productId)) || [];

              const lineErr = errors[idx];

              const isAccept = line.ownershipDecision === 'ACCEPT';

              return (
                <tr key={line.id || line._id || idx} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                  
                  {/* Mặt hàng */}
                  <td className="py-2 px-3">
                    {readOnly ? (
                      <div>
                        <div className="font-semibold text-slate-800">
                          {line.productNameSnapshot || poLine?.productNameSnapshot || '—'}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {line.productSkuSnapshot || poLine?.productSkuSnapshot}
                        </div>
                      </div>
                    ) : (
                      <select
                        aria-label="Chọn mặt hàng"
                        disabled={Boolean(line.id)}
                        value={line.poLineId}
                        onChange={(e) => {
                          const newPoLineId = e.target.value;
                          const newPoLine = context?.lines?.find((l) => Boolean(l && l._id === newPoLineId));
                          const batches =
                            context?.batches?.filter((b) => Boolean(b && b.productId === newPoLine?.productId)) || [];
                          handleUpdateLine(idx, {
                            poLineId: newPoLineId,
                            lotId: batches[0]?.id || '',
                          });
                        }}
                        className="w-full text-xs rounded border border-slate-300 py-1 px-2 font-medium text-slate-800 focus:border-brand focus:outline-hidden"
                      >
                        {context?.lines?.filter(Boolean).map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.productNameSnapshot || p.productSkuSnapshot || p._id}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>

                  {/* ĐVT */}
                  <td className="py-2 px-3 text-slate-600">
                    {line.enteredUomCodeSnapshot || poLine?.enteredUnit || poLine?.baseUnitSnapshot || '—'}
                  </td>

                  {/* Còn phải giao */}
                  <td className="py-2 px-3 text-right font-medium tabular-nums text-slate-700">
                    {qtyInfo?.outstandingQtyBase ?? '—'}
                  </td>

                  {/* SL thực nhận */}
                  <td className="py-2 px-3 text-right">
                    {readOnly ? (
                      <span className="font-semibold tabular-nums text-slate-900">
                        {line.enteredQty}
                      </span>
                    ) : (
                      <div>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.enteredQty}
                          onChange={(e) => handleUpdateLine(idx, { enteredQty: e.target.value })}
                          className={`w-full text-right font-semibold text-xs tabular-nums rounded border py-1 px-2 focus:outline-hidden ${
                            lineErr?.enteredQty
                              ? 'border-red-500 bg-red-50 text-red-900'
                              : 'border-slate-300 text-slate-900 focus:border-brand'
                          }`}
                        />
                        {lineErr?.enteredQty && (
                          <span className="block text-[10px] text-red-600 mt-0.5">
                            {lineErr.enteredQty}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Số lô / HSD */}
                  <td className="py-2 px-3">
                    {readOnly ? (
                      <span className="font-mono text-slate-700">
                        {line.lotLabelSnapshot || line.lotId || '—'}
                      </span>
                    ) : productBatches.length > 0 ? (
                      <select
                        aria-label="Chọn số lô"
                        value={line.lotId}
                        onChange={(e) => handleUpdateLine(idx, { lotId: e.target.value })}
                        className="w-full text-xs rounded border border-slate-300 py-1 px-2 font-mono text-slate-800 focus:border-brand focus:outline-hidden"
                      >
                        {productBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.manufacturerLot} ({b.piecesPerCarton}/thùng)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Nhập mã lô..."
                        value={line.lotId}
                        onChange={(e) => handleUpdateLine(idx, { lotId: e.target.value })}
                        className="w-full text-xs rounded border border-slate-300 py-1 px-2 font-mono text-slate-800 focus:border-brand focus:outline-hidden"
                      />
                    )}
                  </td>

                  {/* Chất lượng */}
                  <td className="py-2 px-3">
                    {readOnly ? (
                      <span className="font-medium text-slate-800">
                        {QUALITY_OPTIONS.find((o) => o.value === line.qualityCode)?.label || line.qualityCode}
                      </span>
                    ) : (
                      <select
                        aria-label="Chất lượng"
                        value={line.qualityCode}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            qualityCode: e.target.value as InspectionLineItem['qualityCode'],
                          })
                        }
                        className="w-full text-xs rounded border border-slate-300 py-1 px-2 text-slate-800 focus:border-brand focus:outline-hidden"
                      >
                        {QUALITY_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>

                  {/* Bao bì */}
                  <td className="py-2 px-3">
                    {readOnly ? (
                      <span className="text-slate-700">
                        {PACKAGING_OPTIONS.find((o) => o.value === line.packagingCondition)?.label || line.packagingCondition}
                      </span>
                    ) : (
                      <select
                        aria-label="Tình trạng bao bì"
                        value={line.packagingCondition}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            packagingCondition: e.target.value as InspectionLineItem['packagingCondition'],
                          })
                        }
                        className="w-full text-xs rounded border border-slate-300 py-1 px-2 text-slate-800 focus:border-brand focus:outline-hidden"
                      >
                        {PACKAGING_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>

                  {/* Quyết định */}
                  <td className="py-2 px-3">
                    {readOnly ? (
                      <span
                        className={`font-semibold text-xs ${
                          line.ownershipDecision === 'ACCEPT'
                            ? 'text-emerald-700'
                            : line.ownershipDecision === 'CUSTODY'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {DECISION_OPTIONS.find((o) => o.value === line.ownershipDecision)?.label ||
                          line.ownershipDecision}
                      </span>
                    ) : (
                      <select
                        aria-label="Quyết định xử lý"
                        value={line.ownershipDecision}
                        onChange={(e) =>
                          handleUpdateLine(idx, {
                            ownershipDecision: e.target.value as InspectionLineItem['ownershipDecision'],
                          })
                        }
                        className={`w-full text-xs font-semibold rounded border py-1 px-2 focus:outline-hidden ${
                          line.ownershipDecision === 'ACCEPT'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : line.ownershipDecision === 'CUSTODY'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-red-300 bg-red-50 text-red-800'
                        }`}
                      >
                        {DECISION_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>

                  {/* Vị trí tiếp nhận */}
                  <td className="py-2 px-3">
                    {isAccept ? (
                      readOnly ? (
                        <span className="text-slate-800 font-medium">
                          {context?.locations?.find((l) => Boolean(l && l._id === line.destinationLocationId))?.code ||
                            line.destinationLocationId ||
                            '—'}
                        </span>
                      ) : (
                        <select
                          aria-label="Vị trí tiếp nhận"
                          value={line.destinationLocationId || ''}
                          onChange={(e) => handleUpdateLine(idx, { destinationLocationId: e.target.value })}
                          className="w-full text-xs rounded border border-slate-300 py-1 px-2 text-slate-800 focus:border-brand focus:outline-hidden"
                        >
                          <option value="">-- Chọn bãi tiếp nhận --</option>
                          {receivingLocations.map((loc) => (
                            <option key={loc.value} value={loc.value}>
                              {loc.label}
                            </option>
                          ))}
                        </select>
                      )
                    ) : (
                      <span className="text-[11px] text-amber-700 italic bg-amber-50 px-2 py-0.5 rounded border border-amber-200 block text-center">
                        Kho tạm giữ
                      </span>
                    )}
                  </td>

                  <td className="py-2 px-3">
                    {readOnly ? line.handlingNote || '—' : <input aria-label="Ghi chú dòng kiểm" maxLength={2000}
                      className="w-full rounded border border-slate-300 px-2 py-1"
                      value={line.handlingNote ?? ''} onChange={e => handleUpdateLine(idx, { handlingNote: e.target.value })} />}
                  </td>
                  {/* Thao tác */}
                  {!readOnly && (
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          title="Tách dòng này thành phần đạt và phần lỗi"
                          onClick={() => handleSplitLine(idx)}
                          disabled={Number(line.enteredQty) < 2}
                          className="p-1 rounded text-slate-500 hover:text-brand hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <ScissorOutlined />
                        </button>
                        <button
                          type="button"
                          title="Xóa dòng"
                          onClick={() => handleRemoveLine(idx)}
                          disabled={lines.length <= 1}
                          className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 cursor-pointer"
                        >
                          <DeleteOutlined />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>

          {/* Dòng tổng cộng */}
          <tfoot>
            <tr className="border-t-2 border-slate-300 bg-slate-100/80 font-bold text-slate-900">
              <td colSpan={4} className="py-2.5 px-3 text-right">
                Tổng cộng:
              </td>
              <td className="py-2.5 px-3 text-right tabular-nums text-slate-900 font-bold">
                {totalReceived.toLocaleString('vi-VN')}
              </td>
              <td colSpan={3} className="py-2.5 px-3 text-xs font-normal text-slate-600">
                Đạt nhập kho:{' '}
                <strong className="text-emerald-700">{totalAccepted.toLocaleString('vi-VN')}</strong> | Tạm
                giữ: <strong className="text-amber-700">{totalCustody.toLocaleString('vi-VN')}</strong>
              </td>
              <td colSpan={readOnly ? 3 : 4}></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Toolbar dưới bảng */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <Button
              size="small"
              variant="outline"
              leftIcon={<PlusOutlined />}
              onClick={handleAddLine}
            >
              Thêm dòng
            </Button>
            <Button
              size="small"
              variant="outline"
              leftIcon={<DeleteOutlined />}
              onClick={() => onChange([])}
              disabled={lines.length === 0}
            >
              Xóa hết
            </Button>
          </div>
          <span className="text-xs text-slate-500">Tổng số: {lines.length} dòng</span>
        </div>
      )}
    </div>
  );
};
