import { exactOrZero, parseExactDecimal } from "@shared/lib/exactDecimal";
import { useUnitName } from "@shared/lib/useUnitName";
import React from "react";
import { DeleteOutlined, ScissorOutlined } from "@ant-design/icons";
import { Button, EmptyState, Input, Select } from "@shared/ui";
import { FieldError } from "@shared/components/FieldError";
import { ProductSpecificationCell, formatProductSpecSummary } from "@shared/components";
import type {
  InspectionContextResponse,
  InspectionDraftLine,
  InspectionRowErrors,
} from "@shared/types/inspections/inspection.types";
import {
  cartonUnitOf,
  defaultInspectionUnit,
  formatPoLineQty,
  formatQty,
  inspectionRowKey,
  inspectionUnitOptions,
  lineQuantities,
  lineUnit,
  looseCartonWarning,
  sumQuantities,
} from "./inspectionQuantities";

export interface InspectionLinesMobileCardsProps {
  lines: InspectionDraftLine[];
  context?: InspectionContextResponse;
  readOnly: boolean;
  compareWithPo: boolean;
  maxLines?: number;
  errors: InspectionRowErrors;
  quantityErrors?: Record<string, string>;
  onUpdateLine: (index: number, patch: Partial<InspectionDraftLine>) => void;
  onUnitChange: (index: number, unit: string) => void;
  onSplitLine: (index: number) => void;
  onRemoveLine: (index: number) => void;
  onOpenLotPicker: (rowKey: string) => void;
}

export const InspectionLinesMobileCards: React.FC<InspectionLinesMobileCardsProps> = ({
  lines,
  context,
  readOnly,
  compareWithPo,
  maxLines = 100,
  errors,
  quantityErrors,
  onUpdateLine,
  onUnitChange,
  onSplitLine,
  onRemoveLine,
  onOpenLotPicker,
}) => {
  const unitName = useUnitName();
  // shortcut: one carton unit per catalogue (plan decision 6); name labels per line once a second carton unit exists.
  const packagingName = unitName(cartonUnitOf(context, "")) || "Bao bì";
  const baseUnitOf = (poLineId: string) =>
    lineQuantities(context, { poLineId, lotId: "", enteredQty: "0" }).baseUnit;

  if (lines.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border-divider bg-bg-card p-6">
        <EmptyState description="Chưa có dòng hàng nào." />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {lines.map((line, idx) => {
        const key = inspectionRowKey(line, idx);
        const rowErr = errors[key];
        const qtyErr = readOnly ? undefined : quantityErrors?.[key];
        const poLine = context?.lines?.find((l) => Boolean(l && l._id === line.poLineId));
        const contextProduct = poLine
          ? context?.products?.find((p) => p.id === poLine.productId)
          : undefined;
        const batch = line.lotId
          ? context?.batches?.find((b) => b.id === line.lotId)
          : undefined;
        const resolvedSpec = line.productSpec ?? poLine?.productSpec ?? contextProduct ?? null;
        const resolvedLotSpec =
          line.lotSpec ??
          (batch
            ? {
                manufacturerLot: batch.manufacturerLot,
                tone: batch.tone ?? null,
                calibre: batch.calibre ?? null,
                piecesPerCarton: batch.piecesPerCarton,
              }
            : null);
        const editSpecParts = formatProductSpecSummary(resolvedSpec, {
          piecesPerCarton: resolvedLotSpec?.piecesPerCarton,
          baseUnit: resolvedSpec?.baseUnit || baseUnitOf(line.poLineId),
        });
        const q = lineQuantities(context, line);
        const unit = lineUnit(context, line);
        const baseUnit = baseUnitOf(line.poLineId);
        const unitErr = rowErr?.enteredUnit;
        const looseWarning = !readOnly && !qtyErr ? looseCartonWarning(context, line, unitName) : undefined;
        const hasLot = Boolean(line.lotId);
        const unitOptions = inspectionUnitOptions(context, line, unitName);

        const firstIdx = lines.findIndex((l) => l.poLineId === line.poLineId);
        const poQty = context?.quantities?.find((row) => row?.lineId === line.poLineId);
        const receivedText =
          firstIdx === idx && poQty?.receivedQtyBase != null
            ? formatPoLineQty(context, line.poLineId, poQty.receivedQtyBase, unitName)
            : null;
        let poComparisonText: string | null = null;
        if (compareWithPo) {
          if (firstIdx !== idx) {
            poComparisonText = `Gộp với dòng ${firstIdx + 1}`;
          } else {
            const received = exactOrZero(poQty?.receivedQtyBase);
            const matchingLines = lines.filter(
              (l) => l.poLineId === line.poLineId,
            );
            const current = matchingLines.every(
              (l) => lineQuantities(context, l).base !== undefined,
            )
              ? sumQuantities(context, matchingLines).base
              : undefined;
            const actual = current === undefined ? undefined : received.plus(current).toFixed();
            const orderedQty = parseExactDecimal(poQty?.orderedQtyBase)?.toFixed();
            poComparisonText = `${formatPoLineQty(context, line.poLineId, actual, unitName)} / ${formatPoLineQty(context, line.poLineId, orderedQty, unitName)}`;
          }
        }

        const splitLabel = "Tách dòng hàng";

        return (
          <article
            key={key}
            className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2 border-b border-border-divider pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-sm bg-bg-app px-1.5 text-(length:--font-size-sm) font-semibold text-text-secondary tabular-nums">
                  #{idx + 1}
                </span>
                {poComparisonText && (
                  <span className="min-w-0 break-words text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    Nhận/Đặt: <strong className="font-semibold text-text-main">{poComparisonText}</strong>
                  </span>
                )}
              </div>
              {!readOnly && (
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    icon={<ScissorOutlined />}
                    aria-label={splitLabel}
                    title={splitLabel}
                    disabled={lines.length >= maxLines}
                    onClick={() => onSplitLine(idx)}
                    className="!h-10 !w-10 !p-0 text-text-secondary hover:text-brand"
                  />
                  <Button
                    variant="danger-outline"
                    icon={<DeleteOutlined />}
                    aria-label={`Xóa dòng ${idx + 1}`}
                    title="Xóa dòng"
                    onClick={() => onRemoveLine(idx)}
                    disabled={lines.length <= 1}
                    className="!h-10 !w-10 !p-0"
                  />
                </div>
              )}
            </div>

            {/* Mặt hàng */}
            <div>
              <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                Mặt hàng
              </div>
              {readOnly ? (
                <ProductSpecificationCell
                  sku={line.productSkuSnapshot || poLine?.productSkuSnapshot || contextProduct?.sku}
                  name={line.productNameSnapshot || poLine?.productNameSnapshot || contextProduct?.name}
                  productSpec={resolvedSpec}
                  lotSpec={resolvedLotSpec}
                  packagingSnapshot={line.packagingSnapshot}
                  baseUnit={line.baseUnitSnapshot || resolvedSpec?.baseUnit || baseUnit}
                  note={poLine?.note ?? null}
                  noteLabel="Ghi chú đơn"
                  compact
                />
              ) : (
                <div className="space-y-1">
                  <FieldError error={rowErr?.poLineId}>
                    {(aria) => (
                      <Select
                        {...aria}
                        status={aria["aria-invalid"] ? "error" : undefined}
                        aria-label="Chọn mặt hàng"
                        disabled={Boolean(line.id)}
                        value={line.poLineId}
                        className="w-full"
                        onChange={(newPoLineId) => {
                          onUpdateLine(idx, {
                            poLineId: newPoLineId as string,
                            lotId: "",
                            enteredQty: "",
                            quantityTouched: undefined,
                            enteredUnit: defaultInspectionUnit(context, newPoLineId as string),
                          });
                        }}
                        options={context?.lines?.filter(Boolean).map((p) => {
                          const optionProduct = context?.products?.find((prod) => prod.id === p.productId);
                          const sku = p.productSkuSnapshot || p.productSpec?.sku || optionProduct?.sku;
                          const baseLabel =
                            p.productNameSnapshot || p.productSpec?.name || optionProduct?.name || sku || p._id;
                          const titledLabel = sku && sku !== baseLabel ? `${sku} - ${baseLabel}` : baseLabel;
                          return {
                            value: p._id,
                            label: p.note ? `${titledLabel}, ${p.note}` : titledLabel,
                          };
                        })}
                      />
                    )}
                  </FieldError>
                  {editSpecParts.length > 0 && (
                    <div className="text-(length:--font-size-sm) text-text-secondary leading-normal">
                      {editSpecParts.join(", ")}
                    </div>
                  )}
                  {poLine?.note && (
                    <div className="text-(length:--font-size-sm) text-text-secondary leading-normal">
                      Ghi chú đơn: {poLine.note}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Số lô */}
            <div>
              <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                Số lô {!readOnly && <span className="text-status-danger">*</span>}
              </div>
              {readOnly ? (
                <div className="text-(length:--font-size-md) font-medium text-text-main break-words">
                  {line.lotLabelSnapshot || line.lotId || "—"}
                </div>
              ) : (
                <FieldError error={rowErr?.lotId}>
                  {(aria) => (
                    <Button
                      {...aria}
                      variant="outline"
                      block
                      danger={Boolean(rowErr?.lotId)}
                      className="!justify-start text-(length:--font-size-md)"
                      onClick={() => onOpenLotPicker(key)}
                    >
                      <span className="truncate">
                        {batch
                          ? `${batch.manufacturerLot} (${batch.piecesPerCarton}/${packagingName.toLocaleLowerCase('vi')})`
                          : (line.lotId && line.lotLabelSnapshot) || "Chọn số lô..."}
                      </span>
                    </Button>
                  )}
                </FieldError>
              )}
            </div>

            {/* Thực nhận + Đơn vị */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Thực nhận {!readOnly && <span className="text-status-danger">*</span>}
                </div>
                {readOnly ? (
                  <div className="font-semibold tabular-nums text-text-main text-(length:--font-size-md)">
                    {formatQty(line.enteredQty, 6)} {unitName(unit)}
                  </div>
                ) : (
                  <FieldError error={qtyErr}>
                    {(aria) => (
                      <Input
                        {...aria}
                        aria-label="Thực nhận"
                        disabled={!hasLot}
                        inputMode="decimal"
                        placeholder="0"
                        status={qtyErr ? "error" : undefined}
                        className="w-full text-right tabular-nums"
                        value={line.enteredQty}
                        onBlur={() => onUpdateLine(idx, { quantityTouched: true })}
                        onChange={(e) => onUpdateLine(idx, { enteredQty: e.target.value })}
                      />
                    )}
                  </FieldError>
                )}
                {exactOrZero(q.sqm).gt(0) && (
                  <div className="mt-1 text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    {formatQty(q.sqm, 6)} m²
                  </div>
                )}
                {looseWarning && (
                  <div
                    role="status"
                    className="mt-1 rounded-sm border border-status-warning-border bg-status-warning-light px-2 py-1 text-left text-(length:--font-size-sm) text-text-main leading-snug"
                  >
                    {looseWarning}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Đơn vị
                </div>
                {readOnly ? (
                  <div className="text-(length:--font-size-md) text-text-main">{unitName(unit) || "—"}</div>
                ) : (
                  <FieldError error={unitErr}>
                    {(aria) => (
                      <Select
                        {...aria}
                        aria-label="Đơn vị"
                        disabled={!hasLot}
                        status={unitErr ? "error" : undefined}
                        value={unit}
                        onChange={(val) => onUnitChange(idx, val as string)}
                        className="w-full"
                        options={unitOptions}
                      />
                    )}
                  </FieldError>
                )}
              </div>
            </div>

            {receivedText !== null && (
              <div className="flex items-center justify-between text-(length:--font-size-sm)">
                <span className="text-text-secondary">Đã nhận</span>
                <span className="font-medium tabular-nums text-text-main">{receivedText}</span>
              </div>
            )}

            {/* Ghi chú */}
            {(!readOnly || line.handlingNote) && (
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Ghi chú
                </div>
                {readOnly ? (
                  <div className="text-(length:--font-size-sm) text-text-secondary italic break-words">
                    {line.handlingNote || "—"}
                  </div>
                ) : (
                  <FieldError error={rowErr?.handlingNote}>
                    {(aria) => (
                      <Input
                        {...aria}
                        status={aria["aria-invalid"] ? "error" : undefined}
                        aria-label="Ghi chú dòng nhập kho"
                        maxLength={2000}
                        value={line.handlingNote ?? ""}
                        placeholder="Ghi chú hàng hỏng/thiếu..."
                        onChange={(e) => onUpdateLine(idx, { handlingNote: e.target.value })}
                        className="w-full"
                      />
                    )}
                  </FieldError>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};
