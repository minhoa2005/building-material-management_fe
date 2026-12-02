import { exactOrZero } from '@shared/lib/exactDecimal';
import { useState } from "react";
import {
  AppstoreOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  Button,
  Form,
  type FormInstance,
  type FormListFieldData,
  Input,
  Select,
  Table,
  type ColumnsType,
} from "@shared/ui";
import type {
  CreateReplenishmentLineInput,
  LineSuggestionState,
  ReplenishmentOptionProduct,
  ReplenishmentOptionUnit,
  ReplenishmentSourceOption,
  SavedLineConversion,
} from "../replenishmentTypes";
import { ReplenishmentLotSelect } from "./ReplenishmentLotSelect";
import {
  formatDecimalNumber,
  normalizeQuantity,
  quantityBreakdown,
  savedFactor,
} from "./replenishmentUtils";
import { useGetReplenishmentLotOptionsInfiniteQuery } from "../api/replenishmentsApi";
import {
  ReplenishmentSourceSelectModal,
  type SourceSelectionResult,
} from "./ReplenishmentSourceSelectModal";
import { formatMetreDimensions } from "@shared/lib/units";

interface DraftLine extends CreateReplenishmentLineInput {
  id?: string;
  _rowKey?: string;
  sourceChoice?: string;
  savedConversion?: SavedLineConversion;
  sourceDocInfo?: {
    documentNo: string;
    documentType: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
}

function QuantitySuggestionHint({
  state,
  product,
  onApply,
}: {
  state?: LineSuggestionState;
  product?: ReplenishmentOptionProduct;
  onApply: (suggestedQtyBase: string) => void;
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
    : !unit.isCarton && unit.areaMm2 == null && exactOrZero(unit.basePerUnit).eq(1);
  const norm = normalizeQuantity(
    line.enteredQty,
    { ...unit, basePerUnit: effectiveFactor, isBase },
    wholeBaseUnits,
  );
  if (norm.error || !(exactOrZero(norm.qtyBase).gt(0))) return null;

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
  fields: FormListFieldData[];
  remove: (index: number | number[]) => void;
  form: FormInstance;
  lines: DraftLine[];
  products: ReplenishmentOptionProduct[];
  sources: ReplenishmentSourceOption[];
  warehouseId?: string;
  requestId?: string;
  authorized: boolean;
  invalidLineNos?: number[];
  suggestionsByKey?: Record<string, LineSuggestionState>;
  onInvalidate: () => void;
}

export const ReplenishmentProductTable = ({
  fields,
  remove,
  form,
  lines,
  products,
  sources,
  warehouseId,
  requestId,
  authorized,
  invalidLineNos,
  suggestionsByKey,
  onInvalidate,
}: ReplenishmentProductTableProps) => {
  const [selectedLineForModal, setSelectedLineForModal] = useState<
    number | null
  >(null);

  const handleSelectSource = (selection: SourceSelectionResult | null) => {
    if (selectedLineForModal === null) return;
    const currentLines = form.getFieldValue("lines") || [];
    const updated = [...currentLines];
    if (!selection) {
      updated[selectedLineForModal] = {
        ...updated[selectedLineForModal],
        sourceChoice: "MANUAL_OTHER",
        source: { triggerType: "MANUAL_OTHER" },
        sourceDocInfo: undefined,
      };
    } else {
      const choiceKey = `${selection.source.documentType || "stocktakes"}:${selection.source.documentId}:${selection.source.itemId || ""}`;
      updated[selectedLineForModal] = {
        ...updated[selectedLineForModal],
        sourceChoice: choiceKey,
        source: selection.source,
        sourceDocInfo: selection.docInfo,
      };
    }
    form.setFieldsValue({ lines: updated });
    onInvalidate();
  };

  const handleClearSource = (index: number) => {
    const currentLines = form.getFieldValue("lines") || [];
    const updated = [...currentLines];
    updated[index] = {
      ...updated[index],
      sourceChoice: "MANUAL_OTHER",
      source: { triggerType: "MANUAL_OTHER" },
      sourceDocInfo: undefined,
    };
    form.setFieldsValue({ lines: updated });
    onInvalidate();
  };

  const handleApplySuggestion = (
    index: number,
    suggestedQtyBase: string,
    product?: ReplenishmentOptionProduct,
  ) => {
    form.setFieldValue(["lines", index, "enteredQty"], suggestedQtyBase);
    if (product?.baseUnit) {
      form.setFieldValue(["lines", index, "enteredUnit"], product.baseUnit);
    }
    void form.validateFields([["lines", index, "enteredQty"]]);
    onInvalidate();
  };

  if (fields.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border-divider p-8 text-center bg-white">
        <div className="mx-auto w-10 h-10 rounded-full bg-[#f8f9fc] flex items-center justify-center text-text-tertiary mb-2">
          <AppstoreOutlined className="text-xl" />
        </div>
        <p className="text-sm font-medium text-text-secondary">
          Chưa có sản phẩm nào được chọn
        </p>
      </div>
    );
  }

  const columns: ColumnsType<FormListFieldData> = [
    {
      title: (
        <span>
          Sản phẩm <span className="text-text-error ml-0.5">*</span>
        </span>
      ),
      key: "product",
      width: 260,
      render: (_, field, index) => {
        const line = lines[index];
        const product = products.find((p) => p.id === line?.productId);
        const imageUrl = product?.imageUrls?.[0];
        const dimensions =
          product?.lengthMm && product?.widthMm
            ? formatMetreDimensions(product.lengthMm, product.widthMm)
            : null;

        return (
          <div className="space-y-1">
            <Form.Item name={[field.name, "_rowKey"]} noStyle hidden>
              <Input />
            </Form.Item>
            <Form.Item name={[field.name, "productId"]} noStyle hidden>
              <Input />
            </Form.Item>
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
      render: (_, field, index) => {
        const line = lines[index];
        const formLine = form.getFieldValue(["lines", index]) || {};
        const effectiveLine = { ...formLine, ...(line || {}) };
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
          (effectiveLine?.id || form.getFieldValue(["lines", index, "id"])) &&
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
            <Form.Item name={[field.name, "id"]} noStyle hidden>
              <Input />
            </Form.Item>
            <Form.Item
              name={[field.name, "sourceChoice"]}
              rules={[{ required: true, message: "Chọn nguồn nhu cầu." }]}
              className="mb-0"
              hidden
            >
              <Input />
            </Form.Item>

            {hasLinkedDoc && docNo ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Button
                    type="default"
                    size="middle"
                    disabled={isSavedDocumentLine}
                    onClick={() => setSelectedLineForModal(index)}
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
                      onClick={() => handleClearSource(index)}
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
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                size="middle"
                disabled={!line?.productId}
                onClick={() => setSelectedLineForModal(index)}
                className="w-full text-(length:--font-size-sm) text-brand font-medium hover:text-brand-hover hover:border-brand flex items-center justify-center gap-2"
                aria-label="Nguồn nhu cầu"
              >
                Chọn chứng từ
              </Button>
            )}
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
      render: (_, field, index) => {
        const line = lines[index];
        const product = products.find((p) => p.id === line?.productId);
        const rowKey = line?._rowKey || line?.id || String(field.key);
        const suggestionState = suggestionsByKey?.[rowKey];
        return (
          <div>
            <div>
              <Form.Item
                name={[field.name, "enteredQty"]}
                rules={[
                  { required: true, message: "Nhập số lượng." },
                  {
                    validator: (_, value) => {
                      if (
                        value === undefined ||
                        value === null ||
                        String(value).trim() === ""
                      ) {
                        return Promise.resolve();
                      }
                      const unitCode =
                        form.getFieldValue(["lines", index, "enteredUnit"]) ??
                        line?.enteredUnit;
                      const unit = product?.units?.find(
                        (u) => u.code === unitCode,
                      );
                      const saved = savedFactor(
                        form.getFieldValue(["lines", index]) ?? line,
                      );
                      const res = normalizeQuantity(
                        String(value),
                        unit
                          ? {
                              ...unit,
                              basePerUnit: saved ?? unit.basePerUnit,
                              isBase: unit.code === product?.baseUnit,
                            }
                          : {
                              code: unitCode,
                              isBase:
                                !unitCode || unitCode === product?.baseUnit,
                              basePerUnit: "1",
                            },
                        product?.wholeBaseUnits,
                      );
                      return res.error
                        ? Promise.reject(new Error(res.error))
                        : Promise.resolve();
                    },
                  },
                ]}
                className="mb-0"
              >
                <Input
                  aria-label="Số lượng yêu cầu"
                  inputMode="decimal"
                  placeholder="0"
                  className="w-full"
                  onBlur={(e) => {
                    const raw = e.target.value;
                    const unitCode =
                      form.getFieldValue(["lines", index, "enteredUnit"]) ??
                      line?.enteredUnit;
                    const unit = product?.units?.find(
                      (u) => u.code === unitCode,
                    );
                    if (!unit || !raw.trim()) return;
                    const saved = savedFactor(
                      form.getFieldValue(["lines", index]) ?? line,
                    );
                    const res = normalizeQuantity(
                      raw,
                      {
                        ...unit,
                        basePerUnit: saved ?? unit.basePerUnit,
                        isBase: unit.code === product?.baseUnit,
                      },
                      product?.wholeBaseUnits,
                    );
                    if (!res.error && res.enteredQty !== raw) {
                      form.setFieldValue(
                        ["lines", index, "enteredQty"],
                        res.enteredQty,
                      );
                      onInvalidate();
                    }
                  }}
                />
              </Form.Item>
            </div>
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
              onApply={(qty) => handleApplySuggestion(index, qty, product)}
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
      render: (_, field, index) => {
        const line = lines[index];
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

        return (
          <Form.Item
            name={[field.name, "enteredUnit"]}
            rules={[{ required: true, message: "Chọn đơn vị." }]}
            className="mb-0"
          >
            <Select
              aria-label="Đơn vị nhập"
              className="w-full"
              options={unitOptions}
              placeholder="Chọn đơn vị"
              disabled={!line?.productId}
              onChange={(nextUnitCode) => {
                const raw = form.getFieldValue([
                  "lines",
                  field.name,
                  "enteredQty",
                ]);
                const nextUnit = availableUnits.find(
                  (u) => u.code === nextUnitCode,
                );
                if (raw && String(raw).trim() && nextUnit) {
                  const saved = savedFactor({
                    ...form.getFieldValue(["lines", field.name]),
                    enteredUnit: nextUnitCode,
                  });
                  const res = normalizeQuantity(
                    String(raw),
                    {
                      ...nextUnit,
                      basePerUnit: saved ?? nextUnit.basePerUnit,
                      isBase: nextUnit.code === product?.baseUnit,
                    },
                    product?.wholeBaseUnits,
                  );
                  if (!res.error && res.enteredQty !== String(raw)) {
                    form.setFieldValue(
                      ["lines", field.name, "enteredQty"],
                      res.enteredQty,
                    );
                  }
                  queueMicrotask(() => {
                    void form.validateFields([
                      ["lines", field.name, "enteredQty"],
                    ]);
                  });
                }
                onInvalidate();
              }}
            />
          </Form.Item>
        );
      },
    },
    {
      title: "Lô / Quy cách",
      key: "lotId",
      width: 180,
      render: (_, field, index) => {
        const line = lines[index];
        // Optional even for cartons: without a lot the BE uses the product-level, else newest lot, conversion.
        return (
          <Form.Item name={[field.name, "lotId"]} className="mb-0">
            <ReplenishmentLotSelect
              aria-label="Lô và quy cách thùng"
              productId={line?.productId}
              warehouseId={warehouseId}
              requestId={requestId}
              allowed={authorized}
              className="w-full text-(length:--font-size-sm)"
            />
          </Form.Item>
        );
      },
    },
    {
      title: "Lý do",
      key: "reasonNote",
      minWidth: 200,
      render: (_, field) => (
        <Form.Item
          name={[field.name, "reasonNote"]}
          rules={[{ max: 2000, message: "Lý do tối đa 2000 ký tự." }]}
          className="mb-0"
        >
          <Input.TextArea
            aria-label="Lý do cho dòng này"
            rows={2}
            maxLength={2000}
            placeholder="Lý do yêu cầu bổ sung (tùy chọn)..."
            className="text-(length:--font-size-sm)"
          />
        </Form.Item>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 60,
      align: "center",
      render: (_, field, index) => (
        <Button
          variant="ghost"
          size="small"
          aria-label={`Xóa mặt hàng ${index + 1}`}
          leftIcon={<DeleteOutlined className="text-text-error" />}
          onClick={() => {
            remove(field.name);
            onInvalidate();
          }}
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
        <Table<FormListFieldData>
          dataSource={fields}
          columns={columns}
          rowKey={(field) => String(field.key)}
          pagination={false}
          scroll={{ x: 1144 }}
          className="[&_tbody>tr>td.ant-table-cell]:align-top!"
          rowClassName={(_, index) =>
            invalidLineNos?.includes(index + 1)
              ? "bg-status-danger-light/70 border-l-4 border-l-red-500"
              : ""
          }
        />
      </div>

      {/* Modal chọn chứng từ nguồn nhu cầu */}
      {selectedLineForModal !== null && (
        <ReplenishmentSourceSelectModal
          open={selectedLineForModal !== null}
          onClose={() => setSelectedLineForModal(null)}
          productId={lines[selectedLineForModal]?.productId || ""}
          productName={
            products.find(
              (p) => p.id === lines[selectedLineForModal]?.productId,
            )?.name || "Sản phẩm"
          }
          productSku={
            products.find(
              (p) => p.id === lines[selectedLineForModal]?.productId,
            )?.sku
          }
          warehouseId={warehouseId}
          requestId={requestId}
          currentSource={lines[selectedLineForModal]?.source}
          currentSourceDocInfo={lines[selectedLineForModal]?.sourceDocInfo}
          onSelectSource={handleSelectSource}
        />
      )}
    </div>
  );
};
