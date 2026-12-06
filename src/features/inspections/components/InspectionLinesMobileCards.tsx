import { exactOrZero, parseExactDecimal } from "@shared/lib/exactDecimal";
import { useUnitName } from "@shared/lib/useUnitName";
import React from "react";
import { DeleteOutlined, ScissorOutlined } from "@ant-design/icons";
import { Button, EmptyState, Input, Select, Tag } from "@shared/ui";
import { FieldError } from "@shared/components/FieldError";
import { ProductSpecificationCell, formatProductSpecSummary } from "@shared/components";
import type {
  InspectionContextResponse,
  InspectionDraftLine,
  InspectionLineItem,
  InspectionRowErrors,
} from "@shared/types/inspections/inspection.types";
import {
  cartonUnitOf,
  defaultInspectionUnit,
  formatPoLineQty,
  packagingLabels,
  formatQty,
  inspectionRowKey,
  lineQuantities,
  lineUnit,
  looseUnitError,
  sumQuantities,
} from "./inspectionQuantities";

const QUALITY_LABELS: Record<InspectionLineItem["qualityCode"], string> = {
  GOOD: "Đạt chuẩn",
  DAMAGED: "Hư hỏng - Lỗi",
  PENDING: "Cần xử lý",
  BLOCKED: "Cách ly",
};

const QUALITY_OPTIONS = [
  { value: "GOOD", label: QUALITY_LABELS.GOOD },
  { value: "PENDING", label: QUALITY_LABELS.PENDING },
];

// Decision 3: carton labels follow the carton unit's catalogue name ("Hộp nguyên", "Hộp mở/rách").
const packagingLabelsFor = (cartonName: string): Record<InspectionLineItem["packagingCondition"], string> => ({
  ...packagingLabels(cartonName),
  TORN: "Rách vỡ bao bì",
  UNKNOWN: "Chưa rõ",
});
const packagingOptionsFor = (labels: ReturnType<typeof packagingLabelsFor>) =>
  (["SEALED", "OPENED", "LOOSE"] as const).map((value) => ({ value, label: labels[value] }));

const DECISION_LABELS: Record<InspectionLineItem["ownershipDecision"], string> = {
  ACCEPT: "Nhận hàng",
  CUSTODY: "Tạm giữ",
  REJECT: "Từ chối",
};

const CUSTODY_OPTION = { value: "CUSTODY", label: DECISION_LABELS.CUSTODY };
const DECISION_OPTIONS = [
  { value: "ACCEPT", label: DECISION_LABELS.ACCEPT },
  CUSTODY_OPTION,
];

export interface InspectionLinesMobileCardsProps {
  lines: InspectionDraftLine[];
  context?: InspectionContextResponse;
  readOnly: boolean;
  compareWithPo: boolean;
  maxLines?: number;
  receivingLocations: Array<{ value: string; label: string }>;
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
  receivingLocations,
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
  const PACKAGING_LABELS = packagingLabelsFor(unitName(cartonUnitOf(context, "")) || "Bao bì");
  const PACKAGING_OPTIONS = packagingOptionsFor(PACKAGING_LABELS);
  const baseUnitOf = (poLineId: string) =>
    lineQuantities(context, { poLineId, lotId: "", enteredQty: "0" }).baseUnit;
  const perCartonOf = (lotId: string) =>
    context?.batches?.find((b) => b?.id === lotId)?.piecesPerCarton;

  if (lines.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border-divider bg-bg-card p-6">
        <EmptyState description="Chưa có dòng hàng kiểm nào." />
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
        const cartonUnit = cartonUnitOf(context, baseUnit);
        const unitErr = looseUnitError(context, line) ?? rowErr?.enteredUnit;
        const hasLot = Boolean(line.lotId);
        const unitOptions = [
          ...(cartonUnit && (!hasLot || parseExactDecimal(perCartonOf(line.lotId))?.gt(0)) ? [cartonUnit] : []),
          baseUnit,
        ].map((value) => ({ value, label: unitName(value) }));

        const isAccept = line.ownershipDecision === "ACCEPT";
        const isCustody = line.ownershipDecision === "CUSTODY";
        const decisionLabel = DECISION_LABELS[line.ownershipDecision] ?? line.ownershipDecision;
        const hasInvalidDecision =
          line.ownershipDecision === "REJECT" ||
          (line.qualityCode !== "GOOD" && line.ownershipDecision !== "CUSTODY");
        const decisionErr = hasInvalidDecision ? rowErr?.ownershipDecision : undefined;
        const decisionColor = isAccept
          ? "success"
          : isCustody
            ? "warning"
            : "error";

        const qualityLabel = QUALITY_LABELS[line.qualityCode] ?? line.qualityCode;
        const qualityColor =
          line.qualityCode === "GOOD"
            ? "success"
            : line.qualityCode === "DAMAGED"
              ? "error"
              : line.qualityCode === "BLOCKED"
                ? "purple"
                : "warning";

        const firstIdx = lines.findIndex((l) => l.poLineId === line.poLineId);
        let poComparisonText: string | null = null;
        if (compareWithPo) {
          if (firstIdx !== idx) {
            poComparisonText = `Gộp với dòng ${firstIdx + 1}`;
          } else {
            const poQty = context?.quantities?.find((row) => row?.lineId === line.poLineId);
            const received = exactOrZero(poQty?.receivedQtyBase);
            const matchingLines = lines.filter(
              (l) => l.poLineId === line.poLineId && l.ownershipDecision === "ACCEPT",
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

        const splitLabel =
          line.ownershipDecision === "REJECT"
            ? "Chọn lại quyết định trước khi tách dòng"
            : "Tách dòng hàng";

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
                  <span className="truncate text-(length:--font-size-sm) text-text-secondary tabular-nums">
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
                    disabled={line.ownershipDecision === "REJECT" || lines.length >= maxLines}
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
                          ? `${batch.manufacturerLot} (${batch.piecesPerCarton}/thùng)`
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
                    {formatQty(line.enteredQty, 6)} {unit}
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

            {/* Chất lượng + Bao bì */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Chất lượng
                </div>
                {readOnly ? (
                  <Tag color={qualityColor} className="m-0 text-(length:--font-size-sm) text-text-main!">
                    {qualityLabel}
                  </Tag>
                ) : (
                  <Select
                    aria-label="Chất lượng"
                    disabled={!hasLot}
                    value={line.qualityCode}
                    labelRender={({ label }) => label ?? qualityLabel}
                    onChange={(val) =>
                      onUpdateLine(idx, {
                        qualityCode: val as InspectionLineItem["qualityCode"],
                      })
                    }
                    className="w-full"
                    options={QUALITY_OPTIONS}
                  />
                )}
              </div>

              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Bao bì
                </div>
                {readOnly ? (
                  <div className="text-(length:--font-size-md) text-text-main">
                    {PACKAGING_LABELS[line.packagingCondition] ?? line.packagingCondition}
                  </div>
                ) : (
                  <Select
                    aria-label="Tình trạng bao bì"
                    disabled={!hasLot}
                    value={line.packagingCondition}
                    labelRender={({ label }) => label ?? PACKAGING_LABELS[line.packagingCondition]}
                    onChange={(val) =>
                      onUpdateLine(idx, {
                        packagingCondition: val as InspectionLineItem["packagingCondition"],
                      })
                    }
                    className="w-full"
                    options={PACKAGING_OPTIONS}
                  />
                )}
              </div>
            </div>

            {/* Quyết định + Bãi tiếp nhận */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Quyết định
                </div>
                {readOnly ? (
                  <Tag color={decisionColor} className="m-0 text-(length:--font-size-sm) text-text-main!">
                    {decisionLabel}
                  </Tag>
                ) : (
                  <FieldError error={decisionErr}>
                    {(aria) => (
                      <Select
                        {...aria}
                        aria-label="Quyết định xử lý"
                        disabled={!hasLot}
                        value={line.ownershipDecision}
                        labelRender={({ label }) => label ?? decisionLabel}
                        onChange={(val) =>
                          onUpdateLine(idx, {
                            ownershipDecision: val as InspectionLineItem["ownershipDecision"],
                          })
                        }
                        status={decisionErr ? "error" : undefined}
                        className="w-full font-semibold"
                        options={line.qualityCode === "GOOD" ? DECISION_OPTIONS : [CUSTODY_OPTION]}
                      />
                    )}
                  </FieldError>
                )}
              </div>

              <div>
                <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">
                  Bãi tiếp nhận
                </div>
                {!isAccept ? (
                  <div className="pt-1">
                    {isCustody ? (
                      <Tag color="warning" className="m-0 text-(length:--font-size-sm) text-text-main!">
                        Kho tạm giữ
                      </Tag>
                    ) : (
                      <span className="text-(length:--font-size-sm) text-text-secondary">—</span>
                    )}
                  </div>
                ) : readOnly ? (
                  <div className="text-(length:--font-size-md) font-medium text-text-main">
                    {context?.locations?.find((l) => Boolean(l && l._id === line.destinationLocationId))?.code ||
                      line.destinationLocationId ||
                      "—"}
                  </div>
                ) : (
                  <FieldError error={rowErr?.destinationLocationId}>
                    {(aria) => (
                      <Select
                        {...aria}
                        aria-label="Vị trí tiếp nhận"
                        disabled={!hasLot}
                        value={line.destinationLocationId || undefined}
                        placeholder="-- Chọn bãi tiếp nhận --"
                        onChange={(val) =>
                          onUpdateLine(idx, {
                            destinationLocationId: (val as string) || undefined,
                          })
                        }
                        status={rowErr?.destinationLocationId ? "error" : undefined}
                        className="w-full"
                        options={receivingLocations}
                        allowClear
                      />
                    )}
                  </FieldError>
                )}
              </div>
            </div>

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
                        aria-label="Ghi chú dòng kiểm"
                        maxLength={2000}
                        value={line.handlingNote ?? ""}
                        placeholder="Ghi chú..."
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
