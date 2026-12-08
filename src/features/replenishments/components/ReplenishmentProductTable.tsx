import { useState } from "react";
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { exactOrZero } from "@shared/lib/exactDecimal";
import { unitSelectOptions, useUnitName, useUomCatalog } from "@shared/lib/useUnitName";
import {
  AppstoreOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { Button, Input, Select, Table, Tooltip, type ColumnsType } from "@shared/ui";
import type {
  LineSuggestionState,
  ReplenishmentOptionProduct,
  ReplenishmentOptionUnit,
  DraftLine,
  DraftLineField,
} from "@shared/types/replenishments/replenishment.types";
import { ReplenishmentLotSelect } from "./ReplenishmentLotSelect";
import {
  formatDecimalNumber,
  formatRoundingNote,
  draftQuantityBreakdown,
  matchesRoundingNote,
  normalizedDraftQuantity,
  suggestedDraftQuantity,
  withLotPiecesPerCarton,
  type SuggestionRoundingNote,
} from "./replenishmentUtils";
import { useGetReplenishmentLotOptionsInfiniteQuery } from "../api/replenishmentsApi";
import { FieldError } from "@shared/components/FieldError";
import { useIsMobile } from "@shared/hooks";
import { formatMetreDimensions } from "@shared/lib/units";
import { ReplenishmentProductMobileCards } from "./ReplenishmentProductMobileCards";

export interface AppliedSuggestion {
  suggestedQtyBase: string;
  enteredQty: string;
  enteredUnit: string;
  rounded: boolean;
  lotId: string;
}

function useDraftLineWithLot(
  line: DraftLine | undefined,
  warehouseId: string | undefined,
  requestId: string | undefined,
  allowed: boolean,
): DraftLine | undefined {
  const lots = useGetReplenishmentLotOptionsInfiniteQuery(
    {
      productId: line?.productId ?? "",
      warehouseId: warehouseId ?? "",
      ...(requestId ? { requestId } : {}),
    },
    { skip: !allowed || !line?.productId || !warehouseId || !line?.lotId },
  );
  if (!line) return undefined;
  const lot = line.lotId
    ? (lots.currentData ?? lots.data)?.pages
        ?.flatMap((page) => page?.data?.items ?? [])
        .find((item) => item.id === line.lotId)
    : undefined;
  return withLotPiecesPerCarton(line, lot);
}

export function QuantitySuggestionHint({
  state,
  line,
  product,
  warehouseId,
  requestId,
  allowed,
  onApply,
  disabled,
}: {
  state?: LineSuggestionState;
  line?: DraftLine;
  product?: ReplenishmentOptionProduct;
  warehouseId?: string;
  requestId?: string;
  allowed: boolean;
  onApply: (applied: AppliedSuggestion) => void;
  disabled: boolean;
}) {
  const unitName = useUnitName();
  const current = useDraftLineWithLot(line, warehouseId, requestId, allowed);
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
  const baseUnitLabel = unitName(product?.baseUnit) || baseUnitOption?.name || "";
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
        onClick={() => {
          const suggestedQtyBase = suggestion.suggestedQtyBase!;
          const result = current
            ? suggestedDraftQuantity(current, product, suggestedQtyBase)
            : {
                enteredQty: suggestedQtyBase,
                enteredUnit: product?.baseUnit ?? "",
                rounded: false,
              };
          onApply({
            suggestedQtyBase,
            enteredQty: result.enteredQty,
            enteredUnit: result.enteredUnit,
            rounded: result.rounded,
            lotId: current?.lotId ?? "",
          });
        }}
        aria-label={`Áp dụng đề xuất ${displayText}`}
        className="h-auto! min-h-0! px-0! py-0! text-(length:--font-size-sm) font-medium text-brand hover:text-brand-hover"
      >
        Áp dụng
      </Button>
    </div>
  );
}

/** Displays a compact inline rounding label with the full D11 explanation in a hover/focus/click tooltip. */
export function QuantityRoundingNote({
  note,
  line,
  product,
  warehouseId,
}: {
  note?: SuggestionRoundingNote;
  line: DraftLine;
  product?: ReplenishmentOptionProduct;
  warehouseId?: string;
}) {
  const unitName = useUnitName();
  if (!note || !matchesRoundingNote(note, line, warehouseId)) return null;
  const fullNote = formatRoundingNote(note, product, unitName);
  return (
    <div className="mt-1">
      <Tooltip title={fullNote} trigger={["hover", "focus", "click"]}>
        <Button
          variant="link"
          size="small"
          htmlType="button"
          aria-label={fullNote}
          leftIcon={<InfoCircleOutlined aria-hidden="true" />}
          className="h-auto! min-h-0! px-0! py-0! gap-1! text-(length:--font-size-sm)! text-text-secondary! hover:text-brand!"
        >
          Đã làm tròn lên
        </Button>
      </Tooltip>
    </div>
  );
}

/** Quantity breakdown line under the quantity input, derived from base pieces. */
export function QuantityConversionHint({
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
  const unitName = useUnitName();
  const current = useDraftLineWithLot(line, warehouseId, requestId, allowed);

  if (!current?.enteredQty?.trim()) return null;
  const product = { baseUnit, units, wholeBaseUnits };
  const norm = normalizedDraftQuantity(current, product);
  if (norm.error || !exactOrZero(norm.qtyBase).gt(0)) return null;

  const breakdown = draftQuantityBreakdown(current, norm.qtyBase, product, unitName);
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
  warehouseId?: string;
  requestId?: string;
  authorized: boolean;
  invalidLineNos?: number[];
  suggestionsByKey?: Record<string, LineSuggestionState>;
  disabled?: boolean;
  errors?: Record<string, Partial<Record<DraftLineField, string>>>;
  onChange: (lines: DraftLine[]) => void;
  onQtyBlur?: (key: string) => void;
}

export const ReplenishmentProductTable = ({
  lines,
  products,
  warehouseId,
  requestId,
  authorized,
  invalidLineNos,
  suggestionsByKey,
  disabled = false,
  errors = {},
  onChange,
  onQtyBlur,
}: ReplenishmentProductTableProps) => {
  const isCompact = useIsMobile(1023);
  const { unitName, lookupName } = useUomCatalog();
  const { code: packagingCode } = usePackagingUnit();
  const packagingLabelText = packagingCode ? unitName(packagingCode) : "";
  const [roundingNotes, setRoundingNotes] = useState<
    Record<string, SuggestionRoundingNote>
  >({});

  const rowKey = (line: DraftLine, index: number) =>
    line._rowKey ?? line.id ?? String(index);
  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    if (disabled) return;
    const nextLines = lines.map((line, index) =>
      rowKey(line, index) === key ? { ...line, ...patch } : line,
    );
    const updatedLine = nextLines.find(
      (line, index) => rowKey(line, index) === key,
    );
    setRoundingNotes((prev) => {
      if (!prev[key]) return prev;
      if (
        updatedLine &&
        matchesRoundingNote(prev[key], updatedLine, warehouseId)
      )
        return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    onChange(nextLines);
  };
  const applySuggestion = (key: string, applied: AppliedSuggestion) => {
    if (disabled) return;
    const target = lines.find((line, index) => rowKey(line, index) === key);
    if (!target) return;
    setRoundingNotes((prev) => {
      if (!applied.rounded) {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return {
        ...prev,
        [key]: {
          suggestedQtyBase: applied.suggestedQtyBase,
          enteredQty: applied.enteredQty,
          enteredUnit: applied.enteredUnit,
          lotId: applied.lotId,
          warehouseId: warehouseId ?? "",
          productId: target.productId,
        },
      };
    });
    onChange(
      lines.map((line, index) =>
        rowKey(line, index) === key
          ? {
              ...line,
              enteredQty: applied.enteredQty,
              enteredUnit: applied.enteredUnit,
            }
          : line,
      ),
    );
  };
  const removeLine = (key: string) => {
    if (disabled) return;
    setRoundingNotes((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    onChange(
      lines.filter((candidate, rowIndex) => rowKey(candidate, rowIndex) !== key),
    );
  };
  const errorFor = (line: DraftLine, index: number, field: DraftLineField) =>
    errors[rowKey(line, index)]?.[field];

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
                    {unitName(product?.baseUnit) || "---"}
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
                    updateLine(key, { enteredQty: event.target.value });
                  }}
                  onBlur={() => {
                    onQtyBlur?.(key);
                    const result = normalizedDraftQuantity(line, product, unitName);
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
              line={line}
              product={product}
              warehouseId={warehouseId}
              requestId={requestId}
              allowed={authorized}
              disabled={disabled}
              onApply={(applied) => applySuggestion(key, applied)}
            />
            <QuantityRoundingNote
              note={roundingNotes[key]}
              line={line}
              product={product}
              warehouseId={warehouseId}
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
                name: unitName(product.baseUnit),
                basePerUnit: "1",
              },
            ];
          }
          return [];
        })();

        const unitOptions = unitSelectOptions(availableUnits, line?.enteredUnit, lookupName);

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
                  const next = { ...line, enteredUnit };
                  const result = normalizedDraftQuantity(next, product, unitName);
                  if (!result.error) next.enteredQty = result.enteredQty;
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
        const product = products.find((p) => p.id === line.productId);
        return (
          <FieldError error={errorFor(line, index, "lotId")} compact>
            {(aria) => (
              <ReplenishmentLotSelect
                {...aria}
                aria-label={packagingLabelText ? `Lô và quy cách ${packagingLabelText.toLocaleLowerCase('vi-VN')}` : 'Lô và quy cách đóng gói'}
                productId={line.productId}
                baseUnit={product?.baseUnit}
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
          onClick={() => removeLine(rowKey(line, index))}
          className="hover:bg-error-bg text-text-error p-2"
        >
          <span className="sr-only">Xóa dòng</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-1">
      {isCompact ? (
        <ReplenishmentProductMobileCards
          lines={lines}
          products={products}
          warehouseId={warehouseId}
          requestId={requestId}
          authorized={authorized}
          invalidLineNos={invalidLineNos}
          suggestionsByKey={suggestionsByKey}
          roundingNotes={roundingNotes}
          disabled={disabled}
          errors={errors}
          rowKey={rowKey}
          onUpdateLine={updateLine}
          onApplySuggestion={applySuggestion}
          onRemoveLine={removeLine}
          onQtyBlur={onQtyBlur}
        />
      ) : (
        <div className="border border-border-divider bg-white rounded-md overflow-hidden shadow-2xs">
          <Table<DraftLine>
            dataSource={lines}
            columns={columns}
            rowKey={(line) => line._rowKey ?? line.id ?? line.productId}
            pagination={false}
            scroll={{ x: "max-content" }}
            className="[&_tbody>tr>td.ant-table-cell]:align-top!"
            rowClassName={(_, index) =>
              invalidLineNos?.includes(index + 1)
                ? "bg-status-danger-light/70"
                : ""
            }
          />
        </div>
      )}
    </div>
  );
};
