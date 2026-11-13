import React from 'react';
import { DeleteOutlined, PlusOutlined, ScissorOutlined } from '@ant-design/icons';
import { Button, Input, Select, Table, Tag, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui';
import type {
  InspectionContextResponse,
  InspectionLineItem,
} from '../api/inspectionsApi';
import {
  cartonUnitOf,
  formatQty,
  lineQuantities,
  lineUnit,
  splitLoose,
  sumQuantities,
} from './inspectionQuantities';

export interface InspectionLinesGridProps {
  lines: InspectionLineItem[];
  context?: InspectionContextResponse;
  readOnly?: boolean;
  /** Compare counts with the PO's outstanding quantity; off once posting has consumed it. */
  compareWithPo?: boolean;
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
  compareWithPo = true,
  onChange,
  errors = {},
}) => {
  const receivingLocations = (context?.locations ?? [])
    .filter((location): location is NonNullable<typeof location> => Boolean(location && location.kind === 'RECEIVING'))
    .map(location => ({ value: location._id, label: location.name ? `${location.name} · ${location.code}` : location.code }));
  const defaultReceivingLocationId = receivingLocations[0]?.value || '';
  // Each line is counted in one unit (carton or base); loose pieces live on their own line.
  const baseUnitOf = (poLineId: string) => lineQuantities(context, { poLineId, lotId: '', enteredQty: '0' }).baseUnit;
  const perCartonOf = (lotId: string) => context?.batches?.find((b) => b?.id === lotId)?.piecesPerCarton;
  const isCartonLine = (line: InspectionLineItem) => {
    const cartonUnit = cartonUnitOf(context, baseUnitOf(line.poLineId));
    return Boolean(cartonUnit) && lineUnit(context, line) === cartonUnit;
  };

  const replaceLine = (index: number, rows: InspectionLineItem[]) =>
    onChange([...lines.slice(0, index), ...rows, ...lines.slice(index + 1)]);

  // Keep the total number of pieces, then re-express it in the chosen unit (cartons + a separate loose line).
  const handleUnitChange = (index: number, unit: string) => {
    const current = lines[index];
    const base = lineQuantities(context, current).base;
    if (!current || base === undefined) return;
    const rebased = { ...current, enteredQty: String(Number(base.toFixed(6))), enteredUnit: baseUnitOf(current.poLineId) };
    replaceLine(index, unit === rebased.enteredUnit ? [rebased] : splitLoose(context, rebased));
  };

  // A lot without carton size cannot be counted in cartons, so fall back to base units with the same total.
  const handleLotChange = (index: number, lotId: string) => {
    const current = lines[index];
    const noCarton = !context?.batches?.find((b) => b?.id === lotId)?.piecesPerCarton;
    const base = lineQuantities(context, current).base;
    if (current && noCarton && isCartonLine(current) && base !== undefined) {
      handleUpdateLine(index, { lotId, enteredQty: String(Number(base.toFixed(6))), enteredUnit: baseUnitOf(current.poLineId) });
    } else {
      handleUpdateLine(index, { lotId });
    }
  };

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
    // Split in the line's own unit, so a carton line stays whole cartons.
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
      enteredUnit: baseUnitOf(firstPoLine._id),
      qualityCode: 'GOOD',
      ownershipDecision: 'ACCEPT',
      packagingCondition: 'SEALED',
      destinationLocationId: defaultReceivingLocationId,
    };

    onChange([...lines, newLine]);
  };

  const columns: ColumnsType<InspectionLineItem> = [
    {
      title: '#',
      key: 'index',
      width: 40,
      align: 'center',
      render: (_, __, idx) => (
        <span className="font-mono text-slate-500 text-xs">{idx + 1}</span>
      ),
    },
    {
      title: 'Mặt hàng',
      key: 'poLineId',
      width: 180,
      render: (_, line, idx) => {
        const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
        if (readOnly) {
          return (
            <div>
              <div className="font-semibold text-slate-800 text-xs">
                {line.productNameSnapshot || poLine?.productNameSnapshot || '—'}
              </div>
              {(line.productSkuSnapshot || poLine?.productSkuSnapshot) && (
                <div className="font-mono text-xs text-slate-500">
                  {line.productSkuSnapshot || poLine?.productSkuSnapshot}
                </div>
              )}
              {poLine?.note && (
                <div className="text-xs text-slate-600 mt-0.5">
                  Ghi chú PO: {poLine.note}
                </div>
              )}
            </div>
          );
        }
        return (
          <div className="space-y-1">
            <Select
              aria-label="Chọn mặt hàng"
              disabled={Boolean(line.id)}
              value={line.poLineId}
              size="small"
              className="w-full text-xs font-medium"
              onChange={(newPoLineId) => {
                const newPoLine = context?.lines?.find((l) => Boolean(l && l._id === newPoLineId));
                const batches =
                  context?.batches?.filter((b) => Boolean(b && b.productId === newPoLine?.productId)) || [];
                handleUpdateLine(idx, {
                  poLineId: newPoLineId as string,
                  lotId: batches[0]?.id || '',
                  enteredUnit: baseUnitOf(newPoLineId as string),
                });
              }}
              options={context?.lines?.filter(Boolean).map((p) => {
                const baseLabel = p.productNameSnapshot || p.productSkuSnapshot || p._id;
                return {
                  value: p._id,
                  label: p.note ? `${baseLabel} · ${p.note}` : baseLabel,
                };
              })}
            />
            {poLine?.note && (
              <div className="text-xs text-slate-600 leading-tight">
                Ghi chú PO: {poLine.note}
              </div>
            )}
          </div>
        );
      },
    },
    {
      // Batches carry no expiry date; carton size is a property of the lot, so it stays on the lot label.
      title: 'Số lô *',
      key: 'lotId',
      width: 150,
      render: (_, line, idx) => {
        const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
        const productBatches =
          context?.batches?.filter((b) => Boolean(b && b.productId === poLine?.productId)) || [];
        const lineErr = errors[idx];

        if (readOnly) {
          return (
            <span className="font-mono text-slate-700 text-xs">
              {line.lotLabelSnapshot || line.lotId || '—'}
            </span>
          );
        }

        if (productBatches.length > 0) {
          return (
            <div>
              <Select
                aria-label="Chọn số lô"
                size="small"
                value={line.lotId}
                onChange={(val) => handleLotChange(idx, val as string)}
                status={lineErr?.lotId ? 'error' : undefined}
                className="w-full font-mono text-xs"
                options={productBatches.map((b) => ({
                  value: b.id,
                  label: `${b.manufacturerLot} (${b.piecesPerCarton}/thùng)`,
                }))}
              />
              {lineErr?.lotId && (
                <span className="block text-xs text-red-600 mt-0.5">
                  {lineErr.lotId}
                </span>
              )}
            </div>
          );
        }

        return (
          <div>
            <Input
              size="small"
              placeholder="Nhập mã lô..."
              value={line.lotId}
              onChange={(e) => handleUpdateLine(idx, { lotId: e.target.value })}
              status={lineErr?.lotId ? 'error' : undefined}
              className="w-full font-mono text-xs"
            />
            {lineErr?.lotId && (
              <span className="block text-xs text-red-600 mt-0.5">
                {lineErr.lotId}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thực nhận *',
      key: 'enteredQty',
      width: 110,
      align: 'right',
      render: (_, line, idx) => {
        const lineErr = errors[idx];
        return (
          <div className="space-y-1">
            {readOnly ? (
              <span className="font-semibold tabular-nums text-slate-900 text-xs">{line.enteredQty}</span>
            ) : (
              <Input
                aria-label="Thực nhận"
                inputMode="decimal"
                size="small"
                status={lineErr?.enteredQty ? 'error' : undefined}
                className="w-full text-right tabular-nums"
                value={line.enteredQty}
                onChange={(e) => handleUpdateLine(idx, { enteredQty: e.target.value })}
              />
            )}
            {lineErr?.enteredQty && (
              <span className="block text-xs text-red-600">
                {lineErr.enteredQty}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Đơn vị',
      key: 'enteredUnit',
      width: 100,
      render: (_, line, idx) => {
        const unit = lineUnit(context, line);
        if (readOnly) return <span className="text-xs text-slate-700">{unit || '—'}</span>;
        const baseUnit = baseUnitOf(line.poLineId);
        const cartonUnit = cartonUnitOf(context, baseUnit);
        const options = [...(cartonUnit && perCartonOf(line.lotId) ? [cartonUnit] : []), baseUnit]
          .map((value) => ({ value, label: value }));
        return (
          <Select
            aria-label="Đơn vị"
            size="small"
            value={unit}
            onChange={(val) => handleUnitChange(idx, val as string)}
            className="w-full text-xs"
            options={options}
          />
        );
      },
    },
    ...(compareWithPo ? [{
      title: <span className="whitespace-nowrap">Thực nhận / Đặt mua</span>,
      key: 'outstanding',
      width: 200,
      align: 'right' as const,
      render: (_: unknown, line: InspectionLineItem, idx: number) => {
        // One PO line can be split over several rows; show the comparison once, on its first row.
        const firstIdx = lines.findIndex((l) => l.poLineId === line.poLineId);
        if (firstIdx !== idx) {
          return <span className="text-xs text-slate-600">Gộp với dòng {firstIdx + 1}</span>;
        }
        const ordered = context?.quantities?.find((row) => row?.lineId === line.poLineId)?.orderedQtyBase;
        const matchingLines = lines.filter((l) => l.poLineId === line.poLineId);
        const actual = matchingLines.every((l) => lineQuantities(context, l).base !== undefined)
          ? sumQuantities(context, matchingLines).base : undefined;
        const orderedQty = ordered != null && ordered.trim() !== '' && Number.isFinite(Number(ordered))
          ? Number(ordered) : undefined;
        return (
          <span className="tabular-nums text-sm text-text-main">
            {formatQty(actual, 6)} / {formatQty(orderedQty, 6)} {baseUnitOf(line.poLineId)}
          </span>
        );
      },
    }] : []),
    {
      title: 'Chất lượng',
      key: 'qualityCode',
      width: 140,
      render: (_, line, idx) => {
        if (readOnly) {
          const qualityLabel = QUALITY_OPTIONS.find((o) => o.value === line.qualityCode)?.label || line.qualityCode;
          const color = line.qualityCode === 'GOOD' ? 'success' : line.qualityCode === 'DAMAGED' ? 'error' : line.qualityCode === 'BLOCKED' ? 'purple' : 'warning';
          return <Tag color={color}>{qualityLabel}</Tag>;
        }
        return (
          <Select
            aria-label="Chất lượng"
            size="small"
            value={line.qualityCode}
            onChange={(val) =>
              handleUpdateLine(idx, {
                qualityCode: val as InspectionLineItem['qualityCode'],
              })
            }
            className="w-full text-xs"
            options={QUALITY_OPTIONS}
          />
        );
      },
    },
    {
      title: 'Bao bì',
      key: 'packagingCondition',
      width: 140,
      render: (_, line, idx) => readOnly ? (
        <span className="text-slate-700 text-xs">
          {PACKAGING_OPTIONS.find((o) => o.value === line.packagingCondition)?.label || line.packagingCondition}
        </span>
      ) : (
        <Select
          aria-label="Tình trạng bao bì"
          size="small"
          value={line.packagingCondition}
          onChange={(val) =>
            handleUpdateLine(idx, {
              packagingCondition: val as InspectionLineItem['packagingCondition'],
            })
          }
          className="w-full text-xs"
          options={PACKAGING_OPTIONS}
        />
      ),
    },
    {
      title: 'Quyết định',
      key: 'ownershipDecision',
      width: 150,
      render: (_, line, idx) => {
        const isAccept = line.ownershipDecision === 'ACCEPT';
        const decisionLabel = DECISION_OPTIONS.find((o) => o.value === line.ownershipDecision)?.label || line.ownershipDecision;
        const decisionColor = isAccept ? 'success' : line.ownershipDecision === 'CUSTODY' ? 'warning' : 'error';
        return readOnly ? (
          <Tag color={decisionColor}>{decisionLabel}</Tag>
        ) : (
          <Select
            aria-label="Quyết định xử lý"
            size="small"
            value={line.ownershipDecision}
            onChange={(val) =>
              handleUpdateLine(idx, {
                ownershipDecision: val as InspectionLineItem['ownershipDecision'],
              })
            }
            className="w-full text-xs font-semibold"
            options={DECISION_OPTIONS}
          />
        );
      },
    },
    {
      title: 'Bãi tiếp nhận',
      key: 'destinationLocationId',
      width: 170,
      render: (_, line, idx) => {
        const isAccept = line.ownershipDecision === 'ACCEPT';
        const lineErr = errors[idx];

        return !isAccept ? (
          <Tag color="warning" className="text-xs">Kho tạm giữ</Tag>
        ) : readOnly ? (
          <div className="text-slate-800 font-medium text-xs">
            {context?.locations?.find((l) => Boolean(l && l._id === line.destinationLocationId))?.code ||
              line.destinationLocationId ||
              '—'}
          </div>
        ) : (
          <div>
            <Select
              aria-label="Vị trí tiếp nhận"
              size="small"
              value={line.destinationLocationId || undefined}
              placeholder="-- Chọn bãi tiếp nhận --"
              onChange={(val) => handleUpdateLine(idx, { destinationLocationId: (val as string) || undefined })}
              status={lineErr?.destinationLocationId ? 'error' : undefined}
              className="w-full text-xs"
              options={receivingLocations}
              allowClear
            />
            {lineErr?.destinationLocationId && (
              <span className="block text-xs text-red-600 mt-0.5">
                {lineErr.destinationLocationId}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'handlingNote',
      width: 140,
      render: (_, line, idx) => {
        if (readOnly) {
          return <span className="text-slate-600 text-xs italic">{line.handlingNote || '—'}</span>;
        }
        return (
          <Input
            aria-label="Ghi chú dòng kiểm"
            size="small"
            maxLength={2000}
            value={line.handlingNote ?? ''}
            placeholder="Ghi chú..."
            onChange={(e) => handleUpdateLine(idx, { handlingNote: e.target.value })}
            className="w-full text-xs"
          />
        );
      },
    },
  ];

  if (!readOnly) {
    columns.push({
      title: 'Thao tác',
      key: 'actions',
      width: 90,
      align: 'center',
      fixed: 'right',
      render: (_, line, idx) => (
        <div className="flex items-center justify-center gap-1">
          <Tooltip title="Tách dòng hàng">
            <Button
              size="small"
              variant="outline"
              title="Tách dòng hàng"
              icon={<ScissorOutlined />}
              onClick={() => handleSplitLine(idx)}
              disabled={Number(line.enteredQty) < 2}
              className="text-slate-500 hover:text-brand"
            />
          </Tooltip>
          <Tooltip title="Xóa dòng">
            <Button
              size="small"
              variant="danger-outline"
              title="Xóa dòng"
              icon={<DeleteOutlined />}
              onClick={() => handleRemoveLine(idx)}
              disabled={lines.length <= 1}
            />
          </Tooltip>
        </div>
      ),
    });
  }

  return (
    <div className="visible-table-scroll w-full min-w-0 space-y-3">
      <Table<InspectionLineItem>
        rowKey={(record) => record.id || record._id || `new-${lines.indexOf(record)}`}
        columns={columns}
        dataSource={lines}
        pagination={false}
        scroll={{ x: 'max-content' }}
        size="small"
        bordered
      />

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
              variant="danger-outline"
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
