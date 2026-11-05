import React, { useEffect, useState } from 'react';
import { Alert, Button, Input, Select, Tag } from '@shared/ui';
import { useGetLotsQuery } from '@features/lots/api/lotsApi';
import type { IntakeLine, ReceivingContext } from '../../../../api/receivingApi';

export interface IntakeLineErrors {
  lotId?: string;
  enteredQty?: string;
  plannedReceiptLocationId?: string;
}

interface TripItemsTabProps {
  lines: IntakeLine[];
  context?: ReceivingContext;
  disabled: boolean;
  onChange: (lines: IntakeLine[]) => void;
  errors?: Record<number, IntakeLineErrors>;
}

interface LineAccordionItemProps {
  index: number;
  line: IntakeLine;
  context: ReceivingContext;
  disabled: boolean;
  isExpanded: boolean;
  errors?: IntakeLineErrors;
  onToggle: () => void;
  onUpdate: (updated: IntakeLine) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

const QUALITY_COLOR_MAP: Record<IntakeLine['qualityCode'], string> = {
  GOOD: 'green',
  DAMAGED: 'red',
  PENDING: 'gold',
  BLOCKED: 'default',
};

const QUALITY_LABEL_MAP: Record<IntakeLine['qualityCode'], string> = {
  GOOD: 'Đạt chuẩn',
  DAMAGED: 'Lỗi / Hỏng',
  PENDING: 'Chờ kiểm',
  BLOCKED: 'Niêm phong',
};

const DISPOSITION_COLOR_MAP: Record<IntakeLine['disposition'], string> = {
  ACCEPT: 'blue',
  PENDING: 'gold',
  REJECT: 'red',
};

const DISPOSITION_LABEL_MAP: Record<IntakeLine['disposition'], string> = {
  ACCEPT: 'Nhập kho',
  PENDING: 'Tạm giữ',
  REJECT: 'Từ chối',
};

const LineAccordionItem: React.FC<LineAccordionItemProps> = ({
  index,
  line,
  context,
  disabled,
  isExpanded,
  errors,
  onToggle,
  onUpdate,
  onRemove,
  onDuplicate,
}) => {
  const source = context.lines.find((row) => row._id === line.poLineId);
  const qtyInfo = context.quantities.find((q) => q.lineId === line.poLineId);

  const lotsQuery = useGetLotsQuery(
    { productId: source?.productId, limit: 100 },
    { skip: !source?.productId }
  );

  const change = (patch: Partial<IntakeLine>) => {
    onUpdate({ ...line, ...patch });
  };

  const defaultRecLoc =
    context.locations.find((loc) => loc.kind === 'RECEIVING')?._id ??
    context.locations[0]?._id ??
    '';

  const locations = (kind: string) => {
    const filtered = context.locations.filter((loc) => loc.kind === kind);
    const target = filtered.length > 0 ? filtered : context.locations;
    return target.map((loc) => ({
      value: loc._id,
      label: loc.name ? `${loc.name} (${loc.code})` : loc.code,
    }));
  };

  const lotsItems = lotsQuery.data?.data?.items ?? [];
  const selectedLot = lotsItems.find((l) => l.id === line.lotId);

  const lotsOptions = lotsItems.map((lot) => {
    const statusLabel =
      lot.identificationStatus === 'VERIFIED'
        ? 'Đã kiểm định'
        : (lot.identificationStatus || 'Đã kiểm');
    return {
      value: lot.id,
      label: `${lot.manufacturerLot || lot.id} · Màu: ${lot.tone || '—'} · Cỡ: ${
        lot.calibre || '—'
      } · ${statusLabel}`,
    };
  });

  const hasLineErrors = Boolean(errors && Object.keys(errors).length > 0);

  return (
    <div className={`rounded-lg border bg-white overflow-hidden shadow-2xs transition-all ${hasLineErrors ? 'border-red-300 ring-1 ring-red-200' : 'border-slate-200'}`}>
      {/* Accordion Header */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer select-none transition-colors border-b border-transparent data-[expanded=true]:border-slate-200/80"
        data-expanded={isExpanded}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Chevron expand/collapse icon */}
          <span className="flex items-center justify-center text-slate-500">
            <svg
              className={`h-4 w-4 transition-transform duration-200 ${
                isExpanded ? 'rotate-90' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </span>

          <Tag color="blue">Dòng #{index + 1}</Tag>
          <strong className="text-sm font-semibold text-slate-800">
            {source?.productNameSnapshot ?? line.poLineId}
          </strong>

          {/* Quick summary badges in header */}
          <span className="hidden sm:inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-mono">
            Lô: {selectedLot?.manufacturerLot || line.lotId || 'Chưa chọn'}
          </span>
          <span className="inline-flex items-center rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
            SL: {line.enteredQty || '0'}
          </span>
          <Tag color={QUALITY_COLOR_MAP[line.qualityCode]}>
            {QUALITY_LABEL_MAP[line.qualityCode] || line.qualityCode}
          </Tag>
          <Tag color={DISPOSITION_COLOR_MAP[line.disposition]}>
            {DISPOSITION_LABEL_MAP[line.disposition] || line.disposition}
          </Tag>
          {hasLineErrors && (
            <Tag color="error">Cần sửa lỗi</Tag>
          )}
        </div>

        {/* Action buttons (stop propagation so clicking buttons doesn't toggle accordion) */}
        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {!disabled && (
            <>
              <Button size="small" onClick={onDuplicate}>
                Nhân bản
              </Button>
              <Button size="small" danger onClick={onRemove}>
                Xóa
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Accordion Body (Form controls when expanded) */}
      {isExpanded && (
        <div className="p-4 space-y-4 bg-white border-t border-slate-100">
          {/* Headroom / Quota indicator for this PO line */}
          <div className="flex flex-wrap items-center gap-4 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span>
              Quy đổi: <strong>{source?.conversionSnapshot ?? '1'}</strong>
            </span>
            <span>
              Còn phải nhận:{' '}
              <strong className="text-slate-800">{qtyInfo?.outstandingQtyBase ?? '—'}</strong>
            </span>
            <span>
              Đang giữ ở phiếu nháp:{' '}
              <strong className="text-amber-700">{qtyInfo?.openDraftCommitmentQtyBase ?? '—'}</strong>
            </span>
            <span>
              Hạn mức nhận còn lại:{' '}
              <strong className="text-emerald-700">{qtyInfo?.acceptanceHeadroomQtyBase ?? '—'}</strong>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Lô hàng */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Lô hàng <span className="text-red-500">*</span>
              </label>
              <Select
                status={errors?.lotId ? 'error' : undefined}
                className="w-full"
                disabled={disabled}
                loading={lotsQuery.isFetching}
                placeholder="Chọn lô hàng..."
                value={line.lotId || undefined}
                onChange={(val: string) => change({ lotId: val })}
                options={lotsOptions}
              />
              {errors?.lotId && (
                <span className="mt-1 block text-xs text-red-500">{errors.lotId}</span>
              )}
            </div>

            {/* Số lượng */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Số lượng nhận <span className="text-red-500">*</span>
              </label>
              <Input
                status={errors?.enteredQty ? 'error' : undefined}
                disabled={disabled}
                placeholder="Nhập số lượng..."
                value={line.enteredQty}
                onChange={(e) => change({ enteredQty: e.target.value })}
              />
              {errors?.enteredQty && (
                <span className="mt-1 block text-xs text-red-500">{errors.enteredQty}</span>
              )}
            </div>

            {/* Đánh giá chất lượng */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Đánh giá chất lượng
              </label>
              <Select
                className="w-full"
                disabled={disabled}
                value={line.qualityCode}
                onChange={(qualityCode: IntakeLine['qualityCode']) =>
                  change({ qualityCode })
                }
                options={[
                  { value: 'GOOD', label: 'Đạt chuẩn' },
                  { value: 'DAMAGED', label: 'Hư hỏng / Lỗi' },
                  { value: 'PENDING', label: 'Chờ thẩm định kỹ thuật' },
                  { value: 'BLOCKED', label: 'Niêm phong / Không đạt' },
                ]}
              />
            </div>

            {/* Hướng xử lý */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Hướng xử lý
              </label>
              <Select
                className="w-full"
                disabled={disabled}
                value={line.disposition}
                onChange={(disposition: IntakeLine['disposition']) =>
                  change({
                    disposition,
                    keptOnSite: true,
                  })
                }
                options={[
                  { value: 'ACCEPT', label: 'Nhập kho chính thức' },
                  { value: 'PENDING', label: 'Lưu kho tạm / Chờ xử lý' },
                  { value: 'REJECT', label: 'Từ chối tiếp nhận' },
                ]}
              />
            </div>

            {/* Tình trạng bao bì */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Tình trạng bao bì
              </label>
              <Select
                className="w-full"
                disabled={disabled}
                value={line.packagingCondition}
                onChange={(packagingCondition: IntakeLine['packagingCondition']) =>
                  change({ packagingCondition })
                }
                options={[
                  { value: 'SEALED', label: 'Nguyên niêm phong' },
                  { value: 'OPENED', label: 'Đã mở bao bì' },
                  { value: 'TORN', label: 'Bao bì rách / móp' },
                  { value: 'UNKNOWN', label: 'Chưa xác định' },
                ]}
              />
            </div>

            {/* Vị trí tiếp nhận */}
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Khu vực tiếp nhận hàng <span className="text-red-500">*</span>
              </label>
              <Select
                status={errors?.plannedReceiptLocationId ? 'error' : undefined}
                className="w-full"
                disabled={disabled}
                placeholder="Chọn khu vực tiếp nhận..."
                value={line.plannedReceiptLocationId || defaultRecLoc}
                onChange={(plannedReceiptLocationId: string) =>
                  change({ plannedReceiptLocationId })
                }
                options={locations('RECEIVING')}
              />
              {errors?.plannedReceiptLocationId && (
                <span className="mt-1 block text-xs text-red-500">{errors.plannedReceiptLocationId}</span>
              )}
            </div>

            {/* Lưu tại kho khi từ chối */}
            {line.disposition === 'REJECT' && (
              <div>
                <label className="block mb-1 text-xs font-semibold text-slate-700">
                  Lưu hàng tại kho
                </label>
                <Select
                  className="w-full"
                  disabled={disabled}
                  value={String(line.keptOnSite)}
                  options={[
                    { value: 'true', label: 'Giữ hộ tại kho' },
                    { value: 'false', label: 'Đã trả về ngay xe' },
                  ]}
                  onChange={(v: string) =>
                    change({
                      keptOnSite: v === 'true',
                      holdingLocationId: v === 'true' ? line.holdingLocationId : undefined,
                    })
                  }
                />
              </div>
            )}

            {/* Vị trí giữ hộ */}
            {line.keptOnSite && line.disposition !== 'ACCEPT' && (
              <div>
                <label className="block mb-1 text-xs font-semibold text-slate-700">
                  Vị trí khu giữ hộ
                </label>
                <Select
                  className="w-full"
                  disabled={disabled}
                  placeholder="Chọn vị trí giữ hộ..."
                  value={line.holdingLocationId}
                  onChange={(holdingLocationId: string) => change({ holdingLocationId })}
                  options={locations('CUSTODY')}
                />
              </div>
            )}

            {/* Ghi chú xử lý */}
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Ghi chú xử lý / kiểm định
              </label>
              <Input
                disabled={disabled}
                placeholder="Ghi chú thêm nếu có..."
                value={line.handlingNote ?? ''}
                onChange={(e) => change({ handlingNote: e.target.value })}
              />
            </div>
          </div>

          {lotsQuery.error && (
            <div className="mt-2">
              <Alert
                type="error"
                showIcon
                message="Không thể tải danh sách lô cho sản phẩm này."
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const TripItemsTab: React.FC<TripItemsTabProps> = ({
  lines,
  context,
  disabled,
  onChange,
  errors,
}) => {
  // Set of keys for lines that are expanded in the accordion
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    // By default, expand all initial lines
    return new Set(lines.map((l, i) => l.clientLineKey ?? `${l.poLineId}-${i}`));
  });

  const getLineKey = (line: IntakeLine, index: number) =>
    line.clientLineKey ?? `${line.poLineId}-${index}`;

  // Automatically expand lines that have errors
  useEffect(() => {
    if (errors && Object.keys(errors).length > 0) {
      setExpandedKeys((prev) => {
        const next = new Set(prev);
        Object.keys(errors).forEach((idxStr) => {
          const idx = Number(idxStr);
          if (lines[idx]) {
            next.add(getLineKey(lines[idx], idx));
          }
        });
        return next;
      });
    }
  }, [errors, lines]);

  if (!context) {
    return <p className="text-sm text-slate-500">Đang tải cấu hình nguồn hàng...</p>;
  }

  const toggleLine = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    setExpandedKeys(new Set(lines.map(getLineKey)));
  };

  const handleCollapseAll = () => {
    setExpandedKeys(new Set());
  };

  const defaultReceivingLocationId =
    context.locations.find((l) => l.kind === 'RECEIVING')?._id ??
    context.locations[0]?._id ??
    '';

  const handleAddLine = (poLineId: string) => {
    const key = crypto.randomUUID();
    const newLine: IntakeLine = {
      clientLineKey: key,
      poLineId,
      lotId: '',
      enteredQty: '',
      qualityCode: 'GOOD',
      disposition: 'ACCEPT',
      keptOnSite: true,
      packagingCondition: 'SEALED',
      plannedReceiptLocationId: defaultReceivingLocationId,
    };
    onChange([...lines, newLine]);
    // Automatically expand newly added line
    setExpandedKeys((prev) => new Set(prev).add(key));
  };

  const handleDuplicate = (index: number) => {
    const target = lines[index];
    const newKey = crypto.randomUUID();
    const duplicated: IntakeLine = {
      ...target,
      clientLineKey: newKey,
      enteredQty: '',
      plannedReceiptLocationId: target.plannedReceiptLocationId || defaultReceivingLocationId,
    };
    const next = [...lines];
    next.splice(index + 1, 0, duplicated);
    onChange(next);
    // Automatically expand the duplicated line
    setExpandedKeys((prev) => new Set(prev).add(newKey));
  };

  const handleRemove = (index: number) => {
    onChange(lines.filter((_, i) => i !== index));
  };

  const handleUpdate = (index: number, updated: IntakeLine) => {
    onChange(lines.map((item, i) => (i === index ? updated : item)));
  };

  return (
    <div className="space-y-4">
      {/* Selector to add lines from PO */}
      {!disabled && (
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="text-xs font-semibold text-slate-800">
            Chi tiết mặt hàng kiểm đếm
          </div>
          <div className="w-full sm:w-80">
            <Select
              className="w-full"
              placeholder="+ Chọn mặt hàng PO để kiểm đếm"
              value={undefined}
              disabled={disabled || lines.length >= 100}
              options={context.lines.map((l) => ({
                value: l._id,
                label: l.productNameSnapshot ?? l._id,
              }))}
              onChange={handleAddLine}
            />
          </div>
        </div>
      )}

      {/* Accordion Controls Toolbar */}
      {lines.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
          <div className="text-slate-600">
            Danh sách kiểm đếm: <strong className="text-slate-800">{lines.length} dòng hàng</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="text-blue-600 hover:text-blue-800 font-medium hover:underline cursor-pointer"
              onClick={handleExpandAll}
            >
              Mở tất cả
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              className="text-slate-500 hover:text-slate-700 font-medium hover:underline cursor-pointer"
              onClick={handleCollapseAll}
            >
              Thu gọn tất cả
            </button>
          </div>
        </div>
      )}

      {/* Accordion List of Lines */}
      {lines.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center">
          <p className="text-slate-500 text-sm">Chưa có dòng kiểm đếm nào trong đợt này.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {lines.map((line, index) => {
            const key = getLineKey(line, index);
            return (
              <LineAccordionItem
                key={key}
                index={index}
                line={line}
                context={context}
                disabled={disabled}
                isExpanded={expandedKeys.has(key)}
                errors={errors?.[index]}
                onToggle={() => toggleLine(key)}
                onUpdate={(updated) => handleUpdate(index, updated)}
                onRemove={() => handleRemove(index)}
                onDuplicate={() => handleDuplicate(index)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
