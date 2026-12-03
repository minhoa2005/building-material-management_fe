import { exactOrZero } from "@shared/lib/exactDecimal";
import { useState } from "react";
import {
  AppstoreOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { Button, Input, Select, Table, type ColumnsType } from "@shared/ui";
import type {
  LineSuggestionState,
  ReplenishmentOptionProduct,
  ReplenishmentOptionUnit,
  ReplenishmentSourceOption,
  SourceSelectionResult,
  DraftLine,
  DraftLineField,
} from "@shared/types/replenishments/replenishment.types";
import { ReplenishmentLotSelect } from "./ReplenishmentLotSelect";
import {
  formatDecimalNumber,
  normalizeQuantity,
  quantityBreakdown,
  savedFactor,
} from "./replenishmentUtils";
import { useGetReplenishmentLotOptionsInfiniteQuery } from "../api/replenishmentsApi";
import { ReplenishmentSourceSelectModal } from "./ReplenishmentSourceSelectModal";
import { FieldError } from "@shared/components/FieldError";
import { formatMetreDimensions } from "@shared/lib/units";

function QuantitySuggestionHint({
  state,
  product,
  onApply,
  disabled,
}: {
  state?: LineSuggestionState;
  product?: ReplenishmentOptionProduct;
  onApply: (suggestedQtyBase: string) => void;
  disabled: boolean;
}) {
  if (!state) return null;

  if (state.loading) {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Đang tính đề xuất...
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Chưa lấy được đề xuất
      </div>
    );
  }

  const suggestion = state.suggestion;
  if (!suggestion) return null;

  if (suggestion.status === "NO_THRESHOLD") {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Chưa cài tồn tối thiểu
      </div>
    );
  }

  if (suggestion.status === "SOURCE_UNAVAILABLE") {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Không tính được từ nguồn
      </div>
    );
  }

  if (suggestion.status === "PRODUCT_INACTIVE") {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Sản phẩm ngừng hoạt động
      </div>
    );
  }

  if (suggestion.suggestedQtyBase === null) return null;

  const numericQty = exactOrZero(suggestion.suggestedQtyBase);
  if (!numericQty.gt(0)) {
    return (
      <div className="mt-1 text-(length:--font-size-sm) text-text-secondary">
        Chưa cần nhập thêm
      </div>
    );
  }

  const baseUnitOption = product?.units?.find(
    (u) => u.code === product.baseUnit,
  );
  const baseUnitLabel = baseUnitOption?.name || product?.baseUnit || "";
  const formattedQty = formatDecimalNumber(suggestion.suggestedQtyBase);
  const displayText = baseUnitLabel
    ? `${formattedQty} ${baseUnitLabel}`
    : formattedQty;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 text-(length:--font-size-sm) text-text-secondary tabular-nums">
      <span>
        Đề xuất{" "}
        <strong className="font-semibold text-text-main">{displayText}</strong>
      </span>
      <span aria-hidden="true">·</span>
      <Button
        variant="link"
        size="small"
        htmlType="button"
        disabled={disabled}
        onClick={() => onApply(suggestion.suggestedQtyBase!)}
        aria-label={`Áp dụng đề xuất ${displayText}`}
        className="h-auto! min-h-0! px-0! py-0! text-(length:--font-size-sm) font-medium text-brand hover:text-brand-hover"
      >
        Áp dụng
      </Button>
    </div>
  );
}

/** Quantity breakdown line under the quantity input, derived from base pieces. */
function QuantityConversionHint({
  line,
  baseUnit,
  units,
  wholeBaseUnits,
  warehouseId,
  requestId,
  allowed,
}: {
  line?: DraftLine;
  baseUnit?: string;
  units?: ReplenishmentOptionUnit[];
  wholeBaseUnits?: boolean;
  warehouseId?: string;
  requestId?: string;
  allowed: boolean;
}) {
  const lots = useGetReplenishmentLotOptionsInfiniteQuery(
    {
      productId: line?.productId ?? "",
      warehouseId: warehouseId ?? "",
      ...(requestId ? { requestId } : {}),
    },
    { skip: !allowed || !line?.productId || !warehouseId || !line?.lotId },
  );
  const lot = line?.lotId
    ? (lots.currentData ?? lots.data)?.pages
        ?.flatMap((page) => page?.data?.items ?? [])
        .find((item) => item.id === line.lotId)
    : undefined;

  const unit = units?.find((u) => u.code === line?.enteredUnit);
  if (!unit || !line?.enteredQty?.trim()) return null;

  const saved = savedFactor(line);
  const lotPerCarton =
    saved && unit.isCarton
      ? saved
      : line?.lotId
        ? (lot?.piecesPerCarton ?? null)
        : undefined;
  const effectiveFactor =
    saved ??
    (unit.isCarton && line?.lotId
      ? lot?.piecesPerCarton
        ? String(lot.piecesPerCarton)
        : ""
      : unit.basePerUnit);
  if (!effectiveFactor) return null;

  const isBase = baseUnit
    ? unit.code === baseUnit
    : !unit.isCarton &&
      unit.areaMm2 == null &&
      exactOrZero(unit.basePerUnit).eq(1);
  const norm = normalizeQuantity(
    line.enteredQty,
    { ...unit, basePerUnit: effectiveFactor, isBase },
    wholeBaseUnits,
  );
  if (norm.error || !exactOrZero(norm.qtyBase).gt(0)) return null;

  const breakdown = quantityBreakdown(
    norm.qtyBase,
    units,
    lotPerCarton,
    wholeBaseUnits,
  );
  if (!breakdown) return null;

  return (
    <div className="mt-2 text-(length:--font-size-sm) text-text-secondary tabular-nums">
      {breakdown}
    </div>
  );
}

export interface ReplenishmentProductTableProps {
  lines: DraftLine[];
  products: ReplenishmentOptionProduct[];
  sources: ReplenishmentSourceOption[];
  warehouseId?: string;
  requestId?: string;
  authorized: boolean;
  invalidLineNos?: number[];
  suggestionsByKey?: Record<string, LineSuggestionState>;
  disabled?: boolean;
  errors?: Record<string, Partial<Record<DraftLineField, string>>>;
  onChange: (lines: DraftLine[]) => void;
  onQtyInteraction?: (key: string) => void;
}

export const ReplenishmentProductTable = ({
  lines,
  products,
  sources,
  warehouseId,
  requestId,
  authorized,
  invalidLineNos,
  suggestionsByKey,
  disabled = false,
  errors = {},
  onChange,
  onQtyInteraction,
}: ReplenishmentProductTableProps) => {
  const [selectedRowKey, setSelectedRowKey] = useState<string>();
  const rowKey = (line: DraftLine, index: number) =>
    line._rowKey ?? line.id ?? String(index);
  const selectedLine = lines.find(
    (line, index) => rowKey(line, index) === selectedRowKey,
  );
  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    if (disabled) return;
    onChange(
      lines.map((line, index) =>
        rowKey(line, index) === key ? { ...line, ...patch } : line,
      ),
    );
  };
  const errorFor = (line: DraftLine, index: number, field: DraftLineField) =>
    errors[rowKey(line, index)]?.[field];

  const handleSelectSource = (selection: SourceSelectionResult | null) => {
    if (selectedRowKey === undefined) return;
    if (selection) {
      updateLine(selectedRowKey, {
        sourceChoice: `${selection.source.documentType || "stocktakes"}:${selection.source.documentId}:${selection.source.itemId || ""}`,
        source: selection.source,
        sourceDocInfo: selection.docInfo,
      });
    } else {
      clearSource(selectedRowKey);
    }
  };

  const clearSource = (key: string) =>
    updateLine(key, {
      sourceChoice: "MANUAL_OTHER",
      source: { triggerType: "MANUAL_OTHER" },
      sourceDocInfo: undefined,
    });

  if (lines.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border-divider p-8 text-center bg-white">
        <div className="mx-auto w-10 h-10 rounded-full bg-bg-app flex items-center justify-center text-text-tertiary mb-2">
          <AppstoreOutlined className="text-xl" />
        </div>
        <p className="text-sm font-medium text-text-secondary">
          Chưa có sản phẩm nào được chọn
        </p>
      </div>
    );
  }

  const columns: ColumnsType<DraftLine> = [
    {
      title: (
        <span>
          Sản phẩm <span className="text-text-error ml-0.5">*</span>
        </span>
      ),
      key: "product",
      width: 260,
      render: (_, line, index) => {
        const product = products.find((p) => p.id === line?.productId);
        const imageUrl = product?.imageUrls?.[0];
        const dimensions =
          product?.lengthMm && product?.widthMm
            ? formatMetreDimensions(product.lengthMm, product.widthMm)
            : null;

        return (
          <div className="space-y-1">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 flex-shrink-0 rounded-sm border border-border-divider overflow-hidden bg-bg-app flex items-center justify-center">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={product?.name || "Sản phẩm"}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <AppstoreOutlined className="text-(length:--font-size-lg) text-text-secondary" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div
                  className="font-medium text-text-main leading-normal break-words"
                  title={
                    product?.sku
                      ? `${product.sku} - ${product?.name || `Mặt hàng ${index + 1}`}`
                      : product?.name
                  }
                >
                  <span>{product?.sku || "---"}</span>
                  {" - "}
                  <span>{product?.name || `Mặt hàng ${index + 1}`}</span>
                </div>
                {dimensions && (
                  <div className="text-(length:--font-size-sm) text-text-secondary">
                    KT: {dimensions}
                  </div>
                )}
                <div className="text-(length:--font-size-sm) text-text-secondary">
                  Đơn vị gốc:{" "}
                  <strong className="text-text-secondary font-medium">
                    {product?.baseUnit || "---"}
                  </strong>
                </div>
              </div>
            </div>
            <FieldError error={errorFor(line, index, "productId")} />
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Nguồn nhu cầu <span className="text-text-error ml-0.5">*</span>
        </span>
      ),
      key: "source",
      width: 220,
      render: (_, line, index) => {
        const effectiveLine = line;
        const key = rowKey(line, index);
        const error = errorFor(line, index, "source");
        const docInfo = effectiveLine?.sourceDocInfo;
        const matchingPreloadedDoc = sources.find(
          (s) =>
            effectiveLine?.sourceChoice &&
            effectiveLine.sourceChoice.includes(s.id),
        );
        const [choiceDocType, choiceDocId] = (
          effectiveLine?.sourceChoice || ""
        ).split(":");
        const hasChoiceDoc = Boolean(
          choiceDocId &&
          choiceDocType &&
          choiceDocType !== "MANUAL_OTHER" &&
          !choiceDocType.startsWith("MANUAL_"),
        );

        const docNo =
          docInfo?.documentNo ||
          matchingPreloadedDoc?.documentNo ||
          (effectiveLine?.source?.documentId
            ? `CT-${effectiveLine.source.documentId.slice(-6)}`
            : hasChoiceDoc
              ? `CT-${choiceDocId.slice(-6)}`
              : undefined);

        const hasLinkedDoc =
          Boolean(docNo) ||
          Boolean(
            effectiveLine?.source &&
            effectiveLine.source.triggerType &&
            effectiveLine.source.triggerType !== "MANUAL_OTHER" &&
            effectiveLine.source.documentId,
          ) ||
          hasChoiceDoc;

        const isSavedDocumentLine = Boolean(
          effectiveLine?.id &&
          (effectiveLine?.source?.documentId ||
            effectiveLine?.sourceDocInfo?.documentNo ||
            hasChoiceDoc),
        );

        const itemLabel =
          docInfo?.itemLabel ||
          matchingPreloadedDoc?.items?.find(
            (i) => i.productId === effectiveLine?.productId,
          )?.label;

        return (
          <div className="space-y-1">
            {hasLinkedDoc && docNo ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Button
                    type="default"
                    size="middle"
                    disabled={disabled || isSavedDocumentLine}
                    onClick={() => setSelectedRowKey(key)}
                    className="flex-1 min-w-0 text-(length:--font-size-sm) font-semibold text-text-main hover:text-brand hover:border-brand flex items-center justify-start gap-2 px-3 bg-bg-card shadow-2xs border-solid border-border-divider disabled:bg-neutral-bg disabled:text-text-secondary"
                    title={
                      isSavedDocumentLine
                        ? "Không đổi nguồn của dòng đã lưu; xóa dòng và thêm dòng mới"
                        : "Nhấn để đổi chứng từ nguồn"
                    }
                    aria-label={`Chứng từ nguồn ${docNo}`}
                  >
                    <span className="truncate">{docNo}</span>
                  </Button>
                  {!isSavedDocumentLine && (
                    <Button
                      danger
                      type="default"
                      size="middle"
                      icon={<DeleteOutlined />}
                      disabled={disabled}
                      onClick={() => clearSource(key)}
                      className="flex-shrink-0 text-text-error border-text-error/30 hover:bg-text-error/10 hover:border-text-error"
                      aria-label="Xóa chứng từ nguồn"
                      title="Xóa liên kết chứng từ (Đặt về thủ công)"
                    />
                  )}
                </div>
                {isSavedDocumentLine && (
                  <div className="text-(length:--font-size-sm) text-text-main italic px-1">
                    Dòng đã lưu: xóa dòng để đổi nguồn
                  </div>
                )}
                {itemLabel && (
                  <div
                    className="text-(length:--font-size-sm) text-text-secondary truncate px-1"
                    title={itemLabel}
                  >
                    {itemLabel}
                  </div>
                )}
              </div>
            ) : (
              <FieldError error={error} compact>
                {(aria) => (
                  <Button
                    type="dashed"
                    icon={<PlusOutlined />}
                    size="middle"
                    disabled={disabled || !line?.productId}
                    onClick={() => setSelectedRowKey(key)}
                    className="w-full text-(length:--font-size-sm) text-brand font-medium hover:text-brand-hover hover:border-brand flex items-center justify-center gap-2"
                    {...aria}
                    aria-label="Nguồn nhu cầu"
                  >
                    Chọn chứng từ
                  </Button>
                )}
              </FieldError>
            )}
            {hasLinkedDoc && docNo && <FieldError error={error} />}
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Số lượng <span className="text-text-error ml-0.5">*</span>
        </span>
      ),
      key: "enteredQty",
      width: 184,
      render: (_, line, index) => {
        const product = products.find((p) => p.id === line?.productId);
        const key = rowKey(line, index);
        const suggestionState = suggestionsByKey?.[key];
        const error = errorFor(line, index, "enteredQty");
        return (
          <div>
            <FieldError error={error} compact>
              {(aria) => (
                <Input
                  {...aria}
                  aria-label="Số lượng yêu cầu"
                  inputMode="decimal"
                  placeholder="0"
                  className="w-full"
                  value={line.enteredQty}
                  disabled={disabled}
                  status={error ? "error" : undefined}
                  onChange={(event) => {
                    onQtyInteraction?.(key);
                    updateLine(key, { enteredQty: event.target.value });
                  }}
                  onBlur={() => {
                    onQtyInteraction?.(key);
                    const unit = product?.units?.find(
                      (u) => u.code === line.enteredUnit,
                    );
                    if (!unit || !line.enteredQty.trim()) return;
                    const result = normalizeQuantity(
                      line.enteredQty,
                      {
                        ...unit,
                        basePerUnit:
                          savedFactor(line) ??
                          (unit.isCarton
                            ? line.selectedLotPiecesPerCarton
                            : undefined) ??
                          unit.basePerUnit,
                        isBase: unit.code === product?.baseUnit,
                      },
                      product?.wholeBaseUnits,
                    );
                    if (!result.error && result.enteredQty !== line.enteredQty)
                      updateLine(key, { enteredQty: result.enteredQty });
                  }}
                />
              )}
            </FieldError>
            <QuantityConversionHint
              line={line}
              baseUnit={product?.baseUnit}
              units={product?.units}
              wholeBaseUnits={product?.wholeBaseUnits}
              warehouseId={warehouseId}
              requestId={requestId}
              allowed={authorized}
            />
            <QuantitySuggestionHint
              state={suggestionState}
              product={product}
              disabled={disabled}
              onApply={(enteredQty) =>
                updateLine(key, {
                  enteredQty,
                  enteredUnit: product?.baseUnit ?? line.enteredUnit,
                })
              }
            />
          </div>
        );
      },
    },
    {
      title: (
        <span>
          Đơn vị nhập <span className="text-text-error ml-0.5">*</span>
        </span>
      ),
      key: "enteredUnit",
      width: 150,
      render: (_, line, index) => {
        const product = products.find((p) => p.id === line?.productId);

        const availableUnits: ReplenishmentOptionUnit[] = (() => {
          if (product?.units && product.units.length > 0) {
            return product.units;
          }
          if (product?.baseUnit) {
            return [
              {
                id: product.baseUnit,
                code: product.baseUnit,
                name: product.baseUnit,
                basePerUnit: "1",
              },
            ];
          }
          return [];
        })();

        const unitOptions = availableUnits.map((u) => ({
          value: u.code,
          label: u.code,
        }));

        if (
          line?.enteredUnit &&
          !unitOptions.some((opt) => opt.value === line.enteredUnit)
        ) {
          unitOptions.unshift({
            value: line.enteredUnit,
            label: line.enteredUnit,
          });
        }

        const error = errorFor(line, index, "enteredUnit");
        return (
          <FieldError error={error} compact>
            {(aria) => (
              <Select
                {...aria}
                aria-label="Đơn vị nhập"
                className="w-full"
                options={unitOptions}
                placeholder="Chọn đơn vị"
                value={line.enteredUnit || undefined}
                disabled={disabled || !line.productId}
                status={error ? "error" : undefined}
                onChange={(enteredUnit) => {
                  const nextUnit = availableUnits.find(
                    (unit) => unit.code === enteredUnit,
                  );
                  const next = { ...line, enteredUnit };
                  if (nextUnit && line.enteredQty.trim()) {
                    const result = normalizeQuantity(
                      line.enteredQty,
                      {
                        ...nextUnit,
                        basePerUnit:
                          savedFactor(next) ??
                          (nextUnit.isCarton
                            ? line.selectedLotPiecesPerCarton
                            : undefined) ??
                          nextUnit.basePerUnit,
                        isBase: nextUnit.code === product?.baseUnit,
                      },
                      product?.wholeBaseUnits,
                    );
                    if (!result.error) next.enteredQty = result.enteredQty;
                  }
                  updateLine(rowKey(line, index), next);
                }}
              />
            )}
          </FieldError>
        );
      },
    },
    {
      title: "Lô / Quy cách",
      key: "lotId",
      width: 180,
      render: (_, line, index) => {
        // Optional even for cartons: without a lot the BE uses the product-level, else newest lot, conversion.
        return (
          <FieldError error={errorFor(line, index, "lotId")} compact>
            {(aria) => (
              <ReplenishmentLotSelect
                {...aria}
                aria-label="Lô và quy cách thùng"
                productId={line.productId}
                warehouseId={warehouseId}
                requestId={requestId}
                allowed={authorized && !disabled}
                className="w-full text-(length:--font-size-sm)"
                value={line.lotId ?? ""}
                onChange={(lotId, selectedLotPiecesPerCarton) =>
                  updateLine(rowKey(line, index), {
                    lotId,
                    selectedLotPiecesPerCarton,
                  })
                }
              />
            )}
          </FieldError>
        );
      },
    },
    {
      title: "Lý do",
      key: "reasonNote",
      minWidth: 200,
      render: (_, line, index) => {
        const error = errorFor(line, index, "reasonNote");
        return (
          <FieldError error={error} compact>
            {(aria) => (
              <Input.TextArea
                {...aria}
                aria-label="Lý do cho dòng này"
                rows={2}
                maxLength={2000}
                disabled={disabled}
                value={line.reasonNote ?? ""}
                status={error ? "error" : undefined}
                placeholder="Lý do yêu cầu bổ sung (tùy chọn)..."
                className="text-(length:--font-size-sm)"
                onChange={(event) =>
                  updateLine(rowKey(line, index), {
                    reasonNote: event.target.value,
                  })
                }
              />
            )}
          </FieldError>
        );
      },
    },
    {
      title: "",
      key: "actions",
      width: 60,
      align: "center",
      render: (_, line, index) => (
        <Button
          variant="ghost"
          size="small"
          aria-label={`Xóa mặt hàng ${index + 1}`}
          leftIcon={<DeleteOutlined className="text-text-error" />}
          disabled={disabled}
          onClick={() =>
            onChange(
              lines.filter(
                (candidate, rowIndex) =>
                  rowKey(candidate, rowIndex) !== rowKey(line, index),
              ),
            )
          }
          className="hover:bg-error-bg text-text-error p-2"
        >
          <span className="sr-only">Xóa dòng</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-1">
      <div className="border border-border-divider bg-white rounded-md overflow-hidden shadow-2xs">
        <Table<DraftLine>
          dataSource={lines}
          columns={columns}
          rowKey={(line) => line._rowKey ?? line.id ?? line.productId}
          pagination={false}
          scroll={{ x: 1144 }}
          className="[&_tbody>tr>td.ant-table-cell]:align-top!"
          rowClassName={(_, index) =>
            invalidLineNos?.includes(index + 1)
              ? "bg-status-danger-light/70 border-l-4 border-status-danger"
              : ""
          }
        />
      </div>

      {/* Modal chọn chứng từ nguồn nhu cầu */}
      {selectedLine && (
        <ReplenishmentSourceSelectModal
          open
          onClose={() => setSelectedRowKey(undefined)}
          productId={selectedLine?.productId || ""}
          productName={
            products.find((p) => p.id === selectedLine?.productId)?.name ||
            "Sản phẩm"
          }
          productSku={
            products.find((p) => p.id === selectedLine?.productId)?.sku
          }
          warehouseId={warehouseId}
          requestId={requestId}
          currentSource={selectedLine?.source}
          currentSourceDocInfo={selectedLine?.sourceDocInfo}
          onSelectSource={handleSelectSource}
        />
      )}
    </div>
  );
};
