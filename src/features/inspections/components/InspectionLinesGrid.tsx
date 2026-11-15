import React from 'react';
import { DeleteOutlined, PlusOutlined, ScissorOutlined } from '@ant-design/icons';
import { Button, Input, Select, Table, Tag, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui';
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

  const columns: ColumnsType<InspectionLineItem> = [
    {
      title: '#',
      key: 'index',
      width: 50,
      align: 'center',
      render: (_, __, idx) => (
        <span className="font-mono text-slate-400 text-xs">{idx + 1}</span>
      ),
    },
    {
      title: 'Mặt hàng',
      key: 'poLineId',
      width: 220,
      render: (_, line, idx) => {
        const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
        if (readOnly) {
          return (
            <div>
              <div className="font-semibold text-slate-800 text-xs">
                {line.productNameSnapshot || poLine?.productNameSnapshot || '—'}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                {line.productSkuSnapshot || poLine?.productSkuSnapshot}
              </div>
            </div>
          );
        }
        return (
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
              });
            }}
            options={context?.lines?.filter(Boolean).map((p) => ({
              value: p._id,
              label: p.productNameSnapshot || p.productSkuSnapshot || p._id,
            }))}
          />
        );
      },
    },
    {
      title: 'ĐVT',
      key: 'uom',
      width: 80,
      render: (_, line) => {
        const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
        return (
          <span className="text-slate-600 text-xs">
            {line.enteredUomCodeSnapshot || poLine?.enteredUnit || poLine?.baseUnitSnapshot || '—'}
          </span>
        );
      },
    },
    {
      title: 'Còn phải giao',
      key: 'outstanding',
      width: 110,
      align: 'right',
      render: (_, line) => {
        const qtyInfo = context?.quantities?.find((q) => Boolean(q && q.lineId === line.poLineId));
        return (
          <span className="font-medium tabular-nums text-slate-700 text-xs">
            {qtyInfo?.outstandingQtyBase ?? '—'}
          </span>
        );
      },
    },
    {
      title: 'SL thực nhận *',
      key: 'enteredQty',
      width: 120,
      align: 'right',
      render: (_, line, idx) => {
        const lineErr = errors[idx];
        if (readOnly) {
          return (
            <span className="font-semibold tabular-nums text-slate-900 text-xs">
              {line.enteredQty}
            </span>
          );
        }
        return (
          <div>
            <Input
              type="number"
              min="0"
              step="any"
              size="small"
              value={line.enteredQty}
              onChange={(e) => handleUpdateLine(idx, { enteredQty: e.target.value })}
              status={lineErr?.enteredQty ? 'error' : undefined}
              className="w-full text-right font-semibold text-xs tabular-nums"
            />
            {lineErr?.enteredQty && (
              <span className="block text-[10px] text-red-600 mt-0.5">
                {lineErr.enteredQty}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Số lô / HSD *',
      key: 'lotId',
      width: 180,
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
                onChange={(val) => handleUpdateLine(idx, { lotId: val as string })}
                status={lineErr?.lotId ? 'error' : undefined}
                className="w-full font-mono text-xs"
                options={productBatches.map((b) => ({
                  value: b.id,
                  label: `${b.manufacturerLot} (${b.piecesPerCarton}/thùng)`,
                }))}
              />
              {lineErr?.lotId && (
                <span className="block text-[10px] text-red-600 mt-0.5">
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
              <span className="block text-[10px] text-red-600 mt-0.5">
                {lineErr.lotId}
              </span>
            )}
          </div>
        );
      },
    },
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
      render: (_, line, idx) => {
        if (readOnly) {
          return (
            <span className="text-slate-700 text-xs">
              {PACKAGING_OPTIONS.find((o) => o.value === line.packagingCondition)?.label || line.packagingCondition}
            </span>
          );
        }
        return (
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
        );
      },
    },
    {
      title: 'Quyết định',
      key: 'ownershipDecision',
      width: 160,
      render: (_, line, idx) => {
        if (readOnly) {
          const decisionLabel = DECISION_OPTIONS.find((o) => o.value === line.ownershipDecision)?.label || line.ownershipDecision;
          const color = line.ownershipDecision === 'ACCEPT' ? 'success' : line.ownershipDecision === 'CUSTODY' ? 'warning' : 'error';
          return <Tag color={color}>{decisionLabel}</Tag>;
        }
        return (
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

        if (!isAccept) {
          return (
            <Tag color="warning" className="text-xs">
              Kho tạm giữ
            </Tag>
          );
        }

        if (readOnly) {
          return (
            <span className="text-slate-800 font-medium text-xs">
              {context?.locations?.find((l) => Boolean(l && l._id === line.destinationLocationId))?.code ||
                line.destinationLocationId ||
                '—'}
            </span>
          );
        }

        return (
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
              <span className="block text-[10px] text-red-600 mt-0.5">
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
      width: 180,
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
      render: (_, line, idx) => (
        <div className="flex items-center justify-center gap-1">
          <Tooltip title="Tách dòng này thành phần đạt và phần lỗi">
            <Button
              size="small"
              variant="outline"
              title="Tách dòng này thành phần đạt và phần lỗi"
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
    <div className="w-full space-y-3">
      <Table<InspectionLineItem>
        rowKey={(record) => record.id || record._id || `${record.poLineId}-${record.qualityCode}-${record.ownershipDecision}`}
        columns={columns}
        dataSource={lines}
        pagination={false}
        scroll={{ x: 'max-content' }}
        size="small"
        bordered
        summary={() => (
          <Table.Summary fixed>
            <Table.Summary.Row className="bg-slate-50 font-bold text-slate-900">
              <Table.Summary.Cell index={0} colSpan={4} align="right">
                Tổng cộng:
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">
                <span className="tabular-nums font-bold text-slate-900">
                  {totalReceived.toLocaleString('vi-VN')}
                </span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={2} colSpan={3}>
                <span className="text-xs font-normal text-slate-600">
                  Đạt nhập kho:{' '}
                  <strong className="text-emerald-700">{totalAccepted.toLocaleString('vi-VN')}</strong> | Tạm
                  giữ: <strong className="text-amber-700">{totalCustody.toLocaleString('vi-VN')}</strong>
                </span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={3} colSpan={readOnly ? 3 : 4} />
            </Table.Summary.Row>
          </Table.Summary>
        )}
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
