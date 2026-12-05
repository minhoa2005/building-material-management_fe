import {
  AppstoreOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { Button, Input, Select } from "@shared/ui";
import { FieldError } from "@shared/components/FieldError";
import { formatMetreDimensions } from "@shared/lib/units";
import type {
  DraftLine,
  DraftLineField,
  LineSuggestionState,
  ReplenishmentOptionProduct,
  ReplenishmentOptionUnit,
  ReplenishmentSourceOption,
} from "@shared/types/replenishments/replenishment.types";
import { ReplenishmentLotSelect } from "./ReplenishmentLotSelect";
import {
  QuantityConversionHint,
  QuantitySuggestionHint,
} from "./ReplenishmentProductTable";
import { normalizedDraftQuantity } from "./replenishmentUtils";

export interface ReplenishmentProductMobileCardsProps {
  lines: DraftLine[];
  products: ReplenishmentOptionProduct[];
  sources: ReplenishmentSourceOption[];
  warehouseId?: string;
  requestId?: string;
  authorized: boolean;
  invalidLineNos?: number[];
  suggestionsByKey?: Record<string, LineSuggestionState>;
  disabled: boolean;
  errors: Record<string, Partial<Record<DraftLineField, string>>>;
  rowKey: (line: DraftLine, index: number) => string;
  onUpdateLine: (key: string, patch: Partial<DraftLine>) => void;
  onRemoveLine: (key: string) => void;
  onOpenSourceSelect: (key: string) => void;
  onClearSource: (key: string) => void;
  onQtyBlur?: (key: string) => void;
}

export function ReplenishmentProductMobileCards({
  lines,
  products,
  sources,
  warehouseId,
  requestId,
  authorized,
  invalidLineNos,
  suggestionsByKey,
  disabled,
  errors,
  rowKey,
  onUpdateLine,
  onRemoveLine,
  onOpenSourceSelect,
  onClearSource,
  onQtyBlur,
}: ReplenishmentProductMobileCardsProps) {
  return (
    <div className="space-y-3">
      {lines.map((line, index) => {
        const key = rowKey(line, index);
        const product = products.find((p) => p.id === line?.productId);
        const imageUrl = product?.imageUrls?.[0];
        const dimensions =
          product?.lengthMm && product?.widthMm
            ? formatMetreDimensions(product.lengthMm, product.widthMm)
            : null;
        const isInvalid = Boolean(invalidLineNos?.includes(index + 1));
        const lineErrors = errors[key] ?? {};
        const suggestionState = suggestionsByKey?.[key];

        // Source resolution matching desktop table logic
        const docInfo = line?.sourceDocInfo;
        const matchingPreloadedDoc = sources.find(
          (s) => line?.sourceChoice && line.sourceChoice.includes(s.id),
        );
        const [choiceDocType, choiceDocId] = (line?.sourceChoice || "").split(":");
        const hasChoiceDoc = Boolean(
          choiceDocId &&
            choiceDocType &&
            choiceDocType !== "MANUAL_OTHER" &&
            !choiceDocType.startsWith("MANUAL_"),
        );
        const docNo =
          docInfo?.documentNo ||
          matchingPreloadedDoc?.documentNo ||
          (line?.source?.documentId
            ? `CT-${line.source.documentId.slice(-6)}`
            : hasChoiceDoc
              ? `CT-${choiceDocId.slice(-6)}`
              : undefined);
        const hasLinkedDoc =
          Boolean(docNo) ||
          Boolean(
            line?.source &&
              line.source.triggerType &&
              line.source.triggerType !== "MANUAL_OTHER" &&
              line.source.documentId,
          ) ||
          hasChoiceDoc;
        const isSavedDocumentLine = Boolean(
          line?.id &&
            (line?.source?.documentId ||
              line?.sourceDocInfo?.documentNo ||
              hasChoiceDoc),
        );
        const itemLabel =
          docInfo?.itemLabel ||
          matchingPreloadedDoc?.items?.find((i) => i.productId === line?.productId)
            ?.label;

        const availableUnits: ReplenishmentOptionUnit[] = (() => {
          if (product?.units && product.units.length > 0) return product.units;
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

        return (
          <article
            key={key}
            className={`rounded-lg border p-4 space-y-3 bg-bg-card ${
              isInvalid
                ? "border-status-danger bg-status-danger-light/40"
                : "border-border-divider"
            }`}
          >
            {/* Header: Product info + Remove button */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 shrink-0 rounded-sm border border-border-divider overflow-hidden bg-bg-app flex items-center justify-center">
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
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-semibold text-text-main text-(length:--font-size-md) leading-snug break-words">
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
                    <strong className="font-medium text-text-main">
                      {product?.baseUnit || "---"}
                    </strong>
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="middle"
                aria-label={`Xóa mặt hàng ${index + 1}`}
                leftIcon={<DeleteOutlined className="text-text-error" />}
                disabled={disabled}
                onClick={() => onRemoveLine(key)}
                className="shrink-0 min-w-10 min-h-10 hover:bg-error-bg text-text-error"
              >
                <span className="sr-only">Xóa dòng</span>
              </Button>
            </div>
            <FieldError error={lineErrors.productId} />

            {/* Source demand */}
            <div className="space-y-1">
              <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                Nguồn nhu cầu <span className="text-text-error">*</span>
              </span>
              {hasLinkedDoc && docNo ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Button
                      type="default"
                      size="middle"
                      disabled={disabled || isSavedDocumentLine}
                      onClick={() => onOpenSourceSelect(key)}
                      className="flex-1 min-w-0 text-(length:--font-size-sm) font-semibold text-text-main hover:text-brand hover:border-brand flex items-center justify-start gap-2 px-3 bg-bg-card shadow-2xs border-solid border-border-divider disabled:bg-neutral-bg disabled:text-text-secondary"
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
                        onClick={() => onClearSource(key)}
                        className="shrink-0 min-w-10 text-text-error border-text-error/30 hover:bg-text-error/10 hover:border-text-error"
                        aria-label="Xóa chứng từ nguồn"
                      />
                    )}
                  </div>
                  {isSavedDocumentLine && (
                    <div className="text-(length:--font-size-sm) text-text-main italic">
                      Dòng đã lưu: xóa dòng để đổi nguồn
                    </div>
                  )}
                  {itemLabel && (
                    <div className="text-(length:--font-size-sm) text-text-secondary break-words">
                      {itemLabel}
                    </div>
                  )}
                </div>
              ) : (
                <FieldError error={lineErrors.source} compact>
                  {(aria) => (
                    <Button
                      type="dashed"
                      icon={<PlusOutlined />}
                      size="middle"
                      disabled={disabled || !line?.productId}
                      onClick={() => onOpenSourceSelect(key)}
                      className="w-full text-(length:--font-size-sm) text-brand font-medium hover:text-brand-hover hover:border-brand flex items-center justify-center gap-2"
                      {...aria}
                      aria-label="Nguồn nhu cầu"
                    >
                      Chọn chứng từ
                    </Button>
                  )}
                </FieldError>
              )}
              {hasLinkedDoc && docNo && <FieldError error={lineErrors.source} />}
            </div>

            {/* Quantity + Unit 2-column grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                  Số lượng <span className="text-text-error">*</span>
                </span>
                <FieldError error={lineErrors.enteredQty} compact>
                  {(aria) => (
                    <Input
                      {...aria}
                      aria-label="Số lượng yêu cầu"
                      inputMode="decimal"
                      placeholder="0"
                      className="w-full"
                      value={line.enteredQty}
                      disabled={disabled}
                      status={lineErrors.enteredQty ? "error" : undefined}
                      onChange={(event) => {
                        onUpdateLine(key, { enteredQty: event.target.value });
                      }}
                      onBlur={() => {
                        onQtyBlur?.(key);
                        const result = normalizedDraftQuantity(line, product);
                        if (!result.error && result.enteredQty !== line.enteredQty)
                          onUpdateLine(key, { enteredQty: result.enteredQty });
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
                    onUpdateLine(key, {
                      enteredQty,
                      enteredUnit: product?.baseUnit ?? line.enteredUnit,
                    })
                  }
                />
              </div>

              <div className="space-y-1">
                <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                  Đơn vị nhập <span className="text-text-error">*</span>
                </span>
                <FieldError error={lineErrors.enteredUnit} compact>
                  {(aria) => (
                    <Select
                      {...aria}
                      aria-label="Đơn vị nhập"
                      className="w-full"
                      options={unitOptions}
                      placeholder="Chọn đơn vị"
                      value={line.enteredUnit || undefined}
                      disabled={disabled || !line.productId}
                      status={lineErrors.enteredUnit ? "error" : undefined}
                      onChange={(enteredUnit) => {
                        const next = { ...line, enteredUnit };
                        const result = normalizedDraftQuantity(next, product);
                        if (!result.error) next.enteredQty = result.enteredQty;
                        onUpdateLine(key, next);
                      }}
                    />
                  )}
                </FieldError>
              </div>
            </div>

            {/* Lot / Packaging */}
            <div className="space-y-1">
              <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                Lô / Quy cách
              </span>
              <FieldError error={lineErrors.lotId} compact>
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
                      onUpdateLine(key, {
                        lotId,
                        selectedLotPiecesPerCarton,
                      })
                    }
                  />
                )}
              </FieldError>
            </div>

            {/* Reason note */}
            <div className="space-y-1">
              <span className="block text-(length:--font-size-sm) font-medium text-text-secondary">
                Lý do
              </span>
              <FieldError error={lineErrors.reasonNote} compact>
                {(aria) => (
                  <Input.TextArea
                    {...aria}
                    aria-label="Lý do cho dòng này"
                    rows={2}
                    maxLength={2000}
                    disabled={disabled}
                    value={line.reasonNote ?? ""}
                    status={lineErrors.reasonNote ? "error" : undefined}
                    placeholder="Lý do yêu cầu bổ sung (tùy chọn)..."
                    className="text-(length:--font-size-sm)"
                    onChange={(event) =>
                      onUpdateLine(key, {
                        reasonNote: event.target.value,
                      })
                    }
                  />
                )}
              </FieldError>
            </div>
          </article>
        );
      })}
    </div>
  );
}
