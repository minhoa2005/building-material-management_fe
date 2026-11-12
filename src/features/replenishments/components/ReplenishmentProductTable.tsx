import { Fragment, useState } from "react";
import {
  AppstoreOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  Button,
  Form,
  type FormInstance,
  Input,
  Select,
  Tag,
} from "@shared/ui";
import type { FormListFieldData } from "antd";
import type {
  CreateReplenishmentLineInput,
  ReplenishmentEvaluation,
  ReplenishmentOptionProduct,
  ReplenishmentOptionUnit,
  ReplenishmentSourceOption,
} from "../replenishmentTypes";
import { ReplenishmentLotSelect } from "./ReplenishmentLotSelect";
import {
  ReplenishmentSourceSelectModal,
  type SourceSelectionResult,
} from "./ReplenishmentSourceSelectModal";
import { useDoubleScroll } from "./useDoubleScroll";

interface DraftLine extends CreateReplenishmentLineInput {
  id?: string;
  sourceChoice?: string;
  sourceDocInfo?: {
    documentNo: string;
    documentType: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
}

export interface ReplenishmentProductTableProps {
  fields: FormListFieldData[];
  remove: (index: number | number[]) => void;
  form: FormInstance;
  lines: DraftLine[];
  products: ReplenishmentOptionProduct[];
  sources: ReplenishmentSourceOption[];
  evaluations?: ReplenishmentEvaluation[];
  warehouseId?: string;
  requestId?: string;
  authorized: boolean;
  invalidLineNos?: number[];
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
  onInvalidate,
}: ReplenishmentProductTableProps) => {
  const { topScrollRef, tableContainerRef, contentWidth, hasOverflow } =
    useDoubleScroll();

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

  if (fields.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-divider p-8 text-center bg-white">
        <div className="mx-auto w-10 h-10 rounded-full bg-[#f8f9fc] flex items-center justify-center text-text-tertiary mb-2">
          <AppstoreOutlined className="text-xl" />
        </div>
        <p className="text-sm font-medium text-text-secondary">
          Chưa có sản phẩm nào được chọn
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {/* Thanh cuộn ngang phụ trên đỉnh (Top Horizontal Scrollbar) */}
      {hasOverflow && (
        <div
          ref={topScrollRef}
          className="overflow-x-auto overflow-y-hidden h-2.5 bg-[#f8f9fc] rounded-t border-t border-x border-border-divider"
          aria-hidden="true"
        >
          <div style={{ width: `${contentWidth}px` }} className="h-1" />
        </div>
      )}

      {/* Container bảng dữ liệu hỗ trợ cuộn dọc & ngang */}
      <div
        ref={tableContainerRef}
        className={`overflow-x-auto overflow-y-auto max-h-[580px] border border-border-divider bg-white shadow-2xs`}
      >
        <table className="w-full min-w-[1080px] border-collapse text-left text-sm bg-white">
          <thead className="sticky top-0 bg-[#f8f9fc] z-10 border-b border-border-divider text-xs font-semibold text-text-secondary uppercase tracking-wider">
            <tr>
              <th scope="col" className="px-4 py-3 w-[260px]">
                Sản phẩm <span className="text-text-error ml-0.5">*</span>
              </th>
              <th scope="col" className="px-4 py-3 w-[220px]">
                Nguồn nhu cầu <span className="text-text-error ml-0.5">*</span>
              </th>
              <th scope="col" className="px-4 py-3 w-[120px]">
                Số lượng <span className="text-text-error ml-0.5">*</span>
              </th>
              <th scope="col" className="px-4 py-3 w-[149px]">
                Đơn vị nhập <span className="text-text-error ml-0.5">*</span>
              </th>
              <th scope="col" className="px-4 py-3 w-[180px]">
                Lô / Quy cách
              </th>

              <th scope="col" className="px-4 py-3 min-w-[200px]">
                Lý do
              </th>
              <th scope="col" className="px-3 py-3 w-[60px] text-center">
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-divider bg-white">
            {fields.map((field, index) => {
              const line = lines[index];
              const product = products.find((p) => p.id === line?.productId);
              const imageUrl = product?.imageUrls?.[0];
              const dimensions =
                product?.lengthMm && product?.widthMm
                  ? `${product.lengthMm} × ${product.widthMm} mm`
                  : null;

              // Danh sách đơn vị tính động từ danh mục sản phẩm và các quy đổi cấu hình (không hardcode)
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
                label:
                  u.name && u.name !== u.code
                    ? `${u.name} (${u.code})`
                    : u.name || u.code,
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

              const currentUnit = availableUnits.find(
                (u) => u.code === line?.enteredUnit,
              );
              const isCarton =
                line?.enteredUnit === "BOX" ||
                Boolean(
                  currentUnit?.name?.toLowerCase().includes("thùng") ||
                  currentUnit?.name?.toLowerCase().includes("hộp"),
                );

              const isInvalid = Boolean(invalidLineNos?.includes(index + 1));

              return (
                <Fragment key={field.key}>
                  <tr className={`transition-colors align-top ${isInvalid ? 'bg-red-50/70 border-l-4 border-l-red-500' : 'hover:bg-[#f6f5fe] bg-white'}`}>
                    {/* Cột 1: Sản phẩm */}
                    <td className="px-4 py-3.5">
                      <Form.Item
                        name={[field.name, "productId"]}
                        noStyle
                        hidden
                      >
                        <Input />
                      </Form.Item>
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 flex-shrink-0 rounded border border-border-divider overflow-hidden bg-[#f8f9fc] flex items-center justify-center">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={product?.name || "Sản phẩm"}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <AppstoreOutlined className="text-lg text-text-tertiary" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div
                            className="font-medium text-text-main line-clamp-2 leading-snug"
                            title={product?.name}
                          >
                            {product?.name || `Mặt hàng ${index + 1}`}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#f0f2f8] border border-border-divider text-text-main font-semibold">
                              {product?.sku || "---"}
                            </span>
                            {dimensions && (
                              <span className="text-xs text-text-secondary">
                                {dimensions}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-text-tertiary">
                            Đơn vị gốc:{" "}
                            <strong className="text-text-secondary font-medium">
                              {product?.baseUnit || "---"}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Cột 2: Nguồn nhu cầu - Nút icon '+' mở Modal chọn chứng từ */}
                    <td className="px-4 py-3.5">
                      <Form.Item name={[field.name, "id"]} noStyle hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, "sourceChoice"]}
                        rules={[
                          { required: true, message: "Chọn nguồn nhu cầu." },
                        ]}
                        className="mb-0"
                        hidden
                      >
                        <Input />
                      </Form.Item>

                      {(() => {
                        const formLine = form.getFieldValue(['lines', index]) || {};
                        const effectiveLine = { ...formLine, ...(line || {}) };
                        const docInfo = effectiveLine?.sourceDocInfo;
                        const matchingPreloadedDoc = sources.find(
                          (s) =>
                            effectiveLine?.sourceChoice &&
                            effectiveLine.sourceChoice.includes(s.id),
                        );
                        const [choiceDocType, choiceDocId] = (effectiveLine?.sourceChoice || '').split(':');
                        const hasChoiceDoc = Boolean(choiceDocId && choiceDocType && choiceDocType !== 'MANUAL_OTHER' && !choiceDocType.startsWith('MANUAL_'));

                        const docNo =
                          docInfo?.documentNo ||
                          matchingPreloadedDoc?.documentNo ||
                          (effectiveLine?.source?.documentId
                            ? `CT-${effectiveLine.source.documentId.slice(-6)}`
                            : hasChoiceDoc
                            ? `CT-${choiceDocId.slice(-6)}`
                            : undefined);

                        const docType =
                          docInfo?.documentType ||
                          matchingPreloadedDoc?.documentType ||
                          effectiveLine?.source?.documentType ||
                          (effectiveLine?.source?.triggerType === "SALES_SHORTAGE" || choiceDocType === 'sales_orders'
                            ? "sales_orders"
                            : "stocktakes");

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
                          (effectiveLine?.id || form.getFieldValue(['lines', index, 'id'])) &&
                            (effectiveLine?.source?.documentId ||
                              effectiveLine?.sourceDocInfo?.documentNo ||
                              hasChoiceDoc),
                        );

                        const itemLabel =
                          docInfo?.itemLabel ||
                          matchingPreloadedDoc?.items?.find(
                            (i) => i.productId === effectiveLine?.productId,
                          )?.label;

                        if (hasLinkedDoc && docNo) {
                          return (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <Button
                                  type="default"
                                  size="middle"
                                  disabled={isSavedDocumentLine}
                                  onClick={() => setSelectedLineForModal(index)}
                                  className="flex-1 min-w-0 font-mono text-xs font-semibold text-text-main hover:text-brand hover:border-brand flex items-center justify-between gap-1.5 px-2.5 bg-white shadow-2xs border-solid border-border-divider disabled:bg-gray-100 disabled:text-text-muted"
                                  title={
                                    isSavedDocumentLine
                                      ? 'Không đổi nguồn của dòng đã lưu; xóa dòng và thêm dòng mới'
                                      : 'Nhấn để đổi chứng từ nguồn'
                                  }
                                  aria-label={`Chứng từ nguồn ${docNo}`}
                                >
                                  <span className="truncate">{docNo}</span>
                                  <Tag
                                    color={
                                      docType === "stocktakes"
                                        ? "blue"
                                        : "purple"
                                    }
                                    className="m-0 text-[10px] px-1 py-0 font-normal flex-shrink-0"
                                  >
                                    {docType === "stocktakes"
                                      ? "Kiểm kê"
                                      : "Đơn bán"}
                                  </Tag>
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
                                <div className="text-[10px] text-amber-700 italic px-1">
                                  Dòng đã lưu: xóa dòng để đổi nguồn
                                </div>
                              )}
                              {itemLabel && (
                                <div
                                  className="text-[11px] text-text-secondary truncate px-1"
                                  title={itemLabel}
                                >
                                  {itemLabel}
                                </div>
                              )}
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-1">
                            <Button
                              type="dashed"
                              icon={<PlusOutlined />}
                              size="middle"
                              disabled={!line?.productId}
                              onClick={() => setSelectedLineForModal(index)}
                              className="w-full text-xs text-brand font-medium hover:text-brand-hover hover:border-brand flex items-center justify-center gap-1.5"
                              aria-label="Nguồn nhu cầu"
                            >
                              Chọn chứng từ
                            </Button>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Cột 3: Số lượng - Không hiển thị label lặp lại */}
                    <td className="px-4 py-3.5">
                      <Form.Item
                        name={[field.name, "enteredQty"]}
                        rules={[
                          { required: true, message: "Nhập số lượng." },
                          {
                            pattern: /^(?:[1-9]\d*|0)(?:\.\d{1,6})?$/,
                            message: "Nhập số dương, tối đa 6 số lẻ.",
                          },
                          {
                            validator: (_, value) =>
                              /^0(?:\.0+)?$/.test(String(value))
                                ? Promise.reject(
                                    new Error("Số lượng phải lớn hơn 0."),
                                  )
                                : Promise.resolve(),
                          },
                        ]}
                        className="mb-0"
                      >
                        <Input
                          aria-label="Số lượng yêu cầu"
                          inputMode="decimal"
                          placeholder="0"
                          className="w-full"
                        />
                      </Form.Item>
                    </td>

                    {/* Cột 4: Đơn vị nhập - Động theo sản phẩm, không hardcode */}
                    <td className="px-4 py-3.5">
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
                        />
                      </Form.Item>
                    </td>

                    {/* Cột 5: Lô / Quy cách - Cột riêng biệt, không hiển thị label lặp lại */}
                    <td className="px-4 py-3.5">
                      <Form.Item
                        name={[field.name, "lotId"]}
                        rules={
                          isCarton
                            ? [
                                {
                                  required: true,
                                  message:
                                    "Chọn lô để xác định số viên mỗi thùng.",
                                },
                              ]
                            : []
                        }
                        className="mb-0"
                      >
                        <ReplenishmentLotSelect
                          aria-label="Lô và quy cách thùng"
                          productId={line?.productId}
                          warehouseId={warehouseId}
                          requestId={requestId}
                          allowed={authorized}
                          className="w-full text-xs"
                        />
                      </Form.Item>
                    </td>

                    {/* Cột 6: Lý do - Không hiển thị label lặp lại, tùy chọn theo API mới */}
                    <td className="px-4 py-3.5">
                      <Form.Item
                        name={[field.name, "reasonNote"]}
                        rules={[
                          { max: 2000, message: "Lý do tối đa 2000 ký tự." },
                        ]}
                        className="mb-0"
                      >
                        <Input.TextArea
                          aria-label="Lý do cho dòng này"
                          rows={2}
                          maxLength={2000}
                          placeholder="Lý do yêu cầu bổ sung (tùy chọn)..."
                          className="text-xs"
                        />
                      </Form.Item>
                    </td>

                    {/* Cột 7: Thao tác */}
                    <td className="px-3 py-3.5 text-center">
                      <Button
                        variant="ghost"
                        size="small"
                        aria-label={`Xóa mặt hàng ${index + 1}`}
                        leftIcon={
                          <DeleteOutlined className="text-text-error" />
                        }
                        onClick={() => {
                          remove(field.name);
                          onInvalidate();
                        }}
                        className="hover:bg-error-bg text-text-error p-1.5"
                      >
                        <span className="sr-only">Xóa dòng</span>
                      </Button>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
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
