import React, { useState } from "react";
import {
  EyeOutlined,
  InfoCircleOutlined,
  ThunderboltOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { Button, EmptyState, Input, Table, Tag } from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { formatProductSpecSummary } from "@shared/components";
import type { UnitDescriptor } from "@shared/lib";
import type {
  ReplenishmentItem,
  ReplenishmentOrder,
} from "@features/replenishments/types";
import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentOptionUnit,
  ReplenishmentWorkflowStatus,
} from "@features/replenishments/replenishmentTypes";
import {
  baseToUnitQty,
  formatDateTime,
  formatDecimalNumber,
  formatQuantity,
  normalizeQuantity,
  quantityBreakdown,
  triggerTypeMeta,
} from "../../components/replenishmentUtils";

interface ProductLookupEntry {
  sku?: string;
  name?: string;
  imageUrl?: string;
  lengthMm?: string;
  widthMm?: string;
  baseUnit?: string;
  units?: ReplenishmentOptionUnit[];
}

function getLineUnitSpec(
  line: ReplenishmentLineDetail,
  lookupUnits?: ReplenishmentOptionUnit[],
): UnitDescriptor {
  const code = line.enteredUom?.code || line.enteredUnit || line.baseUom?.code || "";
  const isBase = Boolean(line.baseUom?.code && code === line.baseUom.code);
  const matched = lookupUnits?.find((u) => u.code === code);
  const areaMm2 = line.enteredUom?.areaMm2 ?? matched?.areaMm2 ?? null;
  const isCarton =
    line.enteredUom?.isCarton ?? matched?.isCarton ?? (!isBase && areaMm2 == null && Number(line.conversionSnapshot || 1) > 1);
  return {
    code,
    name: line.enteredUom?.name || matched?.name || code,
    basePerUnit: line.conversionSnapshot || matched?.basePerUnit || "1",
    areaMm2,
    isCarton,
    isBase,
  };
}

function getLineUnitsForBreakdown(
  line: ReplenishmentLineDetail,
  lookupUnits?: ReplenishmentOptionUnit[],
): UnitDescriptor[] {
  const result: UnitDescriptor[] = [];
  const seen = new Set<string>();
  const addUnit = (u: UnitDescriptor) => {
    const key = u.code || u.name || "";
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(u);
  };
  if (line.baseUom?.code || line.baseUom?.name) {
    addUnit({
      code: line.baseUom.code,
      name: line.baseUom.name || line.baseUom.code,
      basePerUnit: "1",
      isBase: true,
    });
  }
  const unitSpec = getLineUnitSpec(line, lookupUnits);
  if (unitSpec.code) {
    addUnit(unitSpec);
  }
  (lookupUnits || []).forEach((u) =>
    addUnit({
      ...u,
      isBase: Boolean(line.baseUom?.code && u.code === line.baseUom.code),
    }),
  );
  return result;
}

export interface ReplenishmentLinesTabProps {
  detailData: ReplenishmentDetail | null;
  storeOrder?: ReplenishmentOrder;
  normalizedStatus: ReplenishmentWorkflowStatus;
  canApprove: boolean;
  approvedQtys: Record<string, number>;
  setApprovedQtys: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  lineReasons: Record<string, string>;
  setLineReasons: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  productLookupMap: Map<string, ProductLookupEntry>;
  baseUomName: string;
  approvedLineBase: (line: ReplenishmentLineDetail) => number;
  onMatchAll: () => void;
  onResetAllToZero: () => void;
  onOpenSourceModal: (line: ReplenishmentLineDetail) => void;
  onNavigatePurchaseOrder: (poId: string) => void;
}

export const ReplenishmentLinesTab: React.FC<ReplenishmentLinesTabProps> = ({
  detailData,
  storeOrder,
  normalizedStatus,
  canApprove,
  approvedQtys,
  setApprovedQtys,
  lineReasons,
  setLineReasons,
  productLookupMap,
  baseUomName,
  approvedLineBase,
  onMatchAll,
  onResetAllToZero,
  onOpenSourceModal,
  onNavigatePurchaseOrder,
}) => {
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [draftErrors, setDraftErrors] = useState<Record<string, string | undefined>>({});

  const linePurchaseSummary = (lineId: string) => {
    const links = (detailData?.purchaseLineLinks || []).filter(
      (link) => link.replenishmentLineId === lineId,
    );
    const linkedBase = links.reduce(
      (sum, link) => sum + Number(link.linkedQtyBase || 0),
      0,
    );
    const receivedBase = links.reduce(
      (sum, link) => sum + Number(link.receivedQtyBase || 0),
      0,
    );
    return { linkedBase, receivedBase };
  };

  const activeApproveDecision =
    detailData?.latestDecision?.decision === "APPROVE"
      ? detailData.latestDecision
      : detailData?.approvalHistory?.find((item) => item.decision === "APPROVE");

  const lineApprovalReason = (line: ReplenishmentLineDetail): string | null => {
    if (!activeApproveDecision?.lines || line.approvedQtyBase == null) return null;
    const requestedBase = Number(line.qtyBase || 0);
    const approvedBase = Number(line.approvedQtyBase);
    if (!Number.isFinite(requestedBase) || !Number.isFinite(approvedBase)) return null;
    if (approvedBase >= requestedBase) return null;
    const matched = activeApproveDecision.lines.find((entry) => entry.lineId === line.id);
    const trimmed = matched?.reason?.trim();
    return trimmed || null;
  };

  const detailColumns: ColumnsType<ReplenishmentLineDetail> = [
    {
      title: "#",
      dataIndex: "lineNo",
      key: "lineNo",
      width: 48,
      align: "center",
      render: (val) => (
        <span className="font-semibold text-text-secondary tabular-nums">
          {val}
        </span>
      ),
    },
    {
      title: "Tên hàng hoá",
      key: "product",
      width: 260,
      render: (_, line) => {
        const fallbackProd = productLookupMap.get(line.product.id);
        const sku = line.product.sku || fallbackProd?.sku;
        const name =
          line.product.name || fallbackProd?.name || "Sản phẩm không rõ";
        const imageUrl = line.product.imageUrl || fallbackProd?.imageUrl;
        const specParts = formatProductSpecSummary(
          fallbackProd
            ? {
                lengthMm: fallbackProd.lengthMm,
                widthMm: fallbackProd.widthMm,
                baseUnit: fallbackProd.baseUnit,
              }
            : null,
          {
            piecesPerCarton: line.packagingSnapshot?.baseUnitsPerPackage ?? null,
            packageUnit: line.packagingSnapshot?.packageUnit || "Thùng",
            baseUnit: line.baseUom?.code || fallbackProd?.baseUnit || "Viên",
          },
        );
        return (
          <div className="flex items-center gap-3 py-1 min-w-0">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={name}
                className="w-10 h-10 rounded-md object-cover border border-border-divider shrink-0 bg-bg-card"
              />
            ) : (
              <div className="w-10 h-10 rounded-md border border-border-divider bg-bg-app flex items-center justify-center text-text-secondary shrink-0 text-(length:--font-size-sm) font-semibold">
                {sku ? sku.slice(0, 3) : "SP"}
              </div>
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="font-medium text-text-main text-(length:--font-size-md) break-words">
                {sku ? (
                  <>
                    <span>{sku}</span>
                    {" - "}
                    <span>{name}</span>
                  </>
                ) : (
                  <span>{name}</span>
                )}
              </div>
              {specParts.length > 0 && (
                <div className="text-(length:--font-size-sm) text-text-secondary break-words">
                  {specParts.join(", ")}
                </div>
              )}
              {line.product.isActive === false && (
                <Tag color="error" className="text-(length:--font-size-sm) text-text-main!">
                  Ngưng kinh doanh
                </Tag>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: "Nguồn & ghi chú",
      key: "source",
      width: 240,
      render: (_, line) => {
        const trigger = line.source?.triggerType
          ? triggerTypeMeta[line.source.triggerType]
          : null;
        return (
          <div className="space-y-2 py-1 text-(length:--font-size-sm) break-words">
            <div className="flex flex-wrap items-center gap-2">
              {trigger ? (
                <Tag
                  color={trigger.tagColor}
                  className="text-(length:--font-size-sm) font-semibold px-2 py-0.5 text-text-main!"
                >
                  {trigger.label}
                </Tag>
              ) : (
                <Tag className="text-(length:--font-size-sm) font-medium text-text-main!">Chưa xác định</Tag>
              )}
              <button
                type="button"
                onClick={() => onOpenSourceModal(line)}
                className="p-0 text-(length:--font-size-sm) font-semibold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer bg-transparent border-0"
              >
                <InfoCircleOutlined />
                <span>Xem chi tiết</span>
              </button>
            </div>
            {line.reasonNote && (
              <div className="text-text-main font-medium">
                {line.reasonNote}
              </div>
            )}
            {line.quantityAdjustmentReason && (
              <div className="text-(length:--font-size-sm) text-text-main bg-status-warning-light p-2 rounded-md border border-status-warning-border">
                <span className="font-semibold text-text-main">
                  Lý do sửa lượng:{" "}
                </span>
                {line.quantityAdjustmentReason}
              </div>
            )}
            {line.independentNeedReason && (
              <div className="text-(length:--font-size-sm) text-text-main bg-status-info-light p-2 rounded-md border border-status-info-border">
                <span className="font-semibold text-status-info">
                  Giải trình cảnh báo:{" "}
                </span>
                {line.independentNeedReason}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Tồn khả dụng tại kho",
      key: "currentStock",
      width: 155,
      align: "right",
      render: (_, line) => (
        <div className="space-y-0.5 py-1 text-right">
          <div className="font-semibold text-text-main text-(length:--font-size-md) tabular-nums">
            {formatDecimalNumber(line.currentStock?.availableQtyBase)}{" "}
            {line.currentStock?.baseUom?.name || line.baseUom?.name || ""}
          </div>
          {line.currentStock?.computedAt && (
            <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
              Tính lúc: {formatDateTime(line.currentStock.computedAt)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Lượng yêu cầu",
      key: "requestedQty",
      width: 195,
      align: "right",
      render: (_, line) => {
        const lookupUnits = productLookupMap.get(line.product.id)?.units;
        const unitSpec = getLineUnitSpec(line, lookupUnits);
        const lineUnits = getLineUnitsForBreakdown(line, lookupUnits);
        const perCarton = Number(line.packagingSnapshot?.baseUnitsPerPackage) || undefined;
        const displayEnteredQty = line.qtyBase
          ? baseToUnitQty(line.qtyBase, unitSpec, line.product.wholeBaseUnits)
          : line.enteredQty;
        const breakdown = quantityBreakdown(
          line.qtyBase,
          lineUnits,
          perCarton,
          line.product.wholeBaseUnits,
        );
        return (
          <div className="space-y-0.5 py-1 text-right">
            <div className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
              {formatDecimalNumber(displayEnteredQty)}{" "}
              {line.enteredUom?.name || line.enteredUom?.code || ""}
            </div>
            {breakdown && (
              <div className="font-semibold text-brand text-(length:--font-size-sm) tabular-nums">
                {breakdown}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Lượng duyệt",
      key: "approvedQty",
      width: 220,
      align: "right",
      render: (_, line) => {
        const lookupUnits = productLookupMap.get(line.product.id)?.units;
        const unitSpec = getLineUnitSpec(line, lookupUnits);
        const lineUnits = getLineUnitsForBreakdown(line, lookupUnits);
        const perCarton = Number(line.packagingSnapshot?.baseUnitsPerPackage) || undefined;
        const baseUomLabel =
          line.baseUom?.name || line.baseUom?.code || "ĐV chuẩn";
        const unitLabel = line.enteredUom?.name || line.enteredUom?.code || "";

        if (canApprove) {
          const reqBase = Number(line.qtyBase || 0);
          const currentBase = approvedQtys[line.id] ?? reqBase;
          const displayReqQty = line.qtyBase
            ? baseToUnitQty(line.qtyBase, unitSpec, line.product.wholeBaseUnits)
            : line.enteredQty;
          const defaultEnteredStr = Number.isNaN(currentBase)
            ? ""
            : currentBase === 0
              ? "0"
              : baseToUnitQty(currentBase, unitSpec, line.product.wholeBaseUnits);
          const inputValue =
            draftInputs[line.id] !== undefined
              ? draftInputs[line.id]
              : defaultEnteredStr;
          const draftErr = draftErrors[line.id];
          const isModified = !Number.isNaN(currentBase) && currentBase !== reqBase;
          const approvalBreakdown =
            !Number.isNaN(currentBase) && currentBase > 0
              ? quantityBreakdown(
                  currentBase,
                  lineUnits,
                  perCarton,
                  line.product.wholeBaseUnits,
                )
              : null;

          return (
            <div className="space-y-2 py-1 flex flex-col items-end">
              <div className="flex items-center justify-end gap-2">
                <Input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Số lượng duyệt ${line.product.sku || productLookupMap.get(line.product.id)?.sku || line.product.name}`}
                  max={Number(displayReqQty || line.enteredQty || 0)}
                  value={inputValue}
                  status={
                    draftErr ||
                    Number.isNaN(currentBase) ||
                    currentBase > reqBase
                      ? "error"
                      : undefined
                  }
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDraftInputs((prev) => ({ ...prev, [line.id]: raw }));
                    const trimmed = raw.trim().replace(/,/g, ".");
                    if (trimmed === "") {
                      setDraftErrors((prev) => ({ ...prev, [line.id]: undefined }));
                      setApprovedQtys((prev) => ({
                        ...prev,
                        [line.id]: Number.NaN,
                      }));
                      return;
                    }
                    if (/^0(?:\.0+)?$/.test(trimmed)) {
                      setDraftErrors((prev) => ({ ...prev, [line.id]: undefined }));
                      setApprovedQtys((prev) => ({ ...prev, [line.id]: 0 }));
                      return;
                    }
                    const norm = normalizeQuantity(
                      raw,
                      unitSpec,
                      line.product.wholeBaseUnits,
                    );
                    if (norm.error) {
                      setDraftErrors((prev) => ({
                        ...prev,
                        [line.id]: norm.error,
                      }));
                      setApprovedQtys((prev) => ({
                        ...prev,
                        [line.id]: Number.NaN,
                      }));
                    } else {
                      setDraftErrors((prev) => ({ ...prev, [line.id]: undefined }));
                      setApprovedQtys((prev) => ({
                        ...prev,
                        [line.id]: Number(norm.qtyBase),
                      }));
                    }
                  }}
                  onBlur={() => {
                    const raw = draftInputs[line.id];
                    if (raw === undefined) return;
                    const trimmed = raw.trim().replace(/,/g, ".");
                    if (/^0(?:\.0+)?$/.test(trimmed)) {
                      setApprovedQtys((prev) => ({ ...prev, [line.id]: 0 }));
                      setDraftInputs((prev) => {
                        const next = { ...prev };
                        delete next[line.id];
                        return next;
                      });
                      setDraftErrors((prev) => {
                        const next = { ...prev };
                        delete next[line.id];
                        return next;
                      });
                      return;
                    }
                    const norm = normalizeQuantity(
                      raw,
                      unitSpec,
                      line.product.wholeBaseUnits,
                    );
                    if (!norm.error) {
                      setApprovedQtys((prev) => ({
                        ...prev,
                        [line.id]: Number(norm.qtyBase),
                      }));
                      setDraftInputs((prev) => {
                        const next = { ...prev };
                        delete next[line.id];
                        return next;
                      });
                      setDraftErrors((prev) => {
                        const next = { ...prev };
                        delete next[line.id];
                        return next;
                      });
                    }
                  }}
                  className="w-28 font-semibold text-right tabular-nums"
                />
                <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">
                  {unitLabel}
                </span>
              </div>
              {approvalBreakdown && (
                <div className="text-(length:--font-size-sm) text-text-secondary font-medium tabular-nums text-right">
                  {approvalBreakdown}
                </div>
              )}
              {isModified && (
                <div className="text-(length:--font-size-sm) text-text-main font-medium tabular-nums">
                  Khác đề xuất ({formatDecimalNumber(displayReqQty)} {unitLabel})
                </div>
              )}
              {draftErr ? (
                <div className="text-(length:--font-size-sm) text-status-danger">
                  {draftErr}
                </div>
              ) : Number.isNaN(currentBase) ? (
                <div className="text-(length:--font-size-sm) text-status-danger">
                  Nhập lượng duyệt
                </div>
              ) : null}
              {!Number.isNaN(currentBase) && currentBase > reqBase && (
                <div className="text-(length:--font-size-sm) text-status-danger">
                  Không vượt lượng đề nghị
                </div>
              )}
              {!Number.isNaN(currentBase) && currentBase < reqBase && (
                <Input
                  size="small"
                  maxLength={2000}
                  placeholder="Lý do duyệt giảm (bắt buộc)"
                  aria-label={`Lý do duyệt giảm dòng ${line.lineNo}`}
                  value={lineReasons[line.id] ?? ""}
                  status={lineReasons[line.id]?.trim() ? undefined : "error"}
                  onChange={(e) =>
                    setLineReasons((prev) => ({
                      ...prev,
                      [line.id]: e.target.value,
                    }))
                  }
                />
              )}
            </div>
          );
        }

        if (line.approvedQtyBase != null) {
          const approvedNum = Number(line.approvedQtyBase);
          const { linkedBase, receivedBase } = linePurchaseSummary(line.id);
          const remainingBase = Math.max(0, approvedNum - linkedBase);
          const reductionReason = lineApprovalReason(line);
          const approvedInUnit = baseToUnitQty(
            line.approvedQtyBase,
            unitSpec,
            line.product.wholeBaseUnits,
          );
          const renderLinePurchaseStatus = () => {
            if (approvedNum <= 0) return null;
            if (normalizedStatus !== "APPROVED" && normalizedStatus !== "CLOSED") {
              return null;
            }
            if (linkedBase <= 0) {
              return normalizedStatus === "CLOSED"
                ? "Không lập PO (đã đóng)"
                : "Chờ lập đơn mua";
            }
            if (linkedBase >= approvedNum && receivedBase >= approvedNum) {
              return `Đã nhận đủ (${formatDecimalNumber(receivedBase)} / ${formatDecimalNumber(approvedNum)} ${baseUomLabel})`;
            }
            const parts = [
              `Đã lập PO: ${formatDecimalNumber(linkedBase)} / ${formatDecimalNumber(approvedNum)} ${baseUomLabel}`,
            ];
            if (receivedBase > 0) {
              parts.push(`Đã nhận: ${formatDecimalNumber(receivedBase)} ${baseUomLabel}`);
            }
            if (remainingBase > 0) {
              parts.push(
                normalizedStatus === "CLOSED"
                  ? "Đã đóng phần còn lại"
                  : `Còn chờ đặt: ${formatDecimalNumber(remainingBase)} ${baseUomLabel}`,
              );
            }
            return parts.join(" · ");
          };
          const purchaseStatusText = renderLinePurchaseStatus();
          return (
            <div className="space-y-2 py-1 text-right">
              <div className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
                {line.enteredUnit && line.enteredUnit !== line.baseUom?.code ? (
                  <>
                    {formatDecimalNumber(approvedInUnit)}{" "}
                    <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">
                      {unitLabel} ({formatDecimalNumber(line.approvedQtyBase)}{" "}
                      {baseUomLabel})
                    </span>
                  </>
                ) : (
                  <>
                    {formatDecimalNumber(line.approvedQtyBase)}{" "}
                    <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">
                      {baseUomLabel}
                    </span>
                  </>
                )}
              </div>
              {purchaseStatusText && (
                <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                  {purchaseStatusText}
                </div>
              )}
              {reductionReason && (
                <div className="text-left text-(length:--font-size-sm) text-text-main bg-status-warning-light p-2 rounded-md border border-status-warning-border break-words whitespace-pre-wrap">
                  <span className="font-semibold text-text-main">
                    Lý do duyệt giảm:{" "}
                  </span>
                  {reductionReason}
                </div>
              )}
            </div>
          );
        }

        return <span className="text-text-secondary text-(length:--font-size-sm)">Chưa duyệt</span>;
      },
    },
  ];

  const legacyColumns: ColumnsType<ReplenishmentItem> = [
    {
      title: "Tên hàng hoá",
      key: "product",
      width: 260,
      render: (_, line) => (
        <div className="space-y-1 py-1">
          <div className="font-medium text-text-main text-(length:--font-size-md) break-words">
            {line.productSku ? `${line.productSku} - ${line.productName}` : line.productName}
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary">
            {line.colorTone || "Chưa yêu cầu tone"},{" "}
            {line.calibre || "Chưa yêu cầu cỡ"}
          </div>
        </div>
      ),
    },
    {
      title: "Tồn kho",
      key: "stock",
      width: 170,
      align: "right",
      render: (_, line) => (
        <div className="space-y-0.5 py-1 text-(length:--font-size-md) text-right tabular-nums">
          <div className="font-semibold text-text-main">
            Tồn: {line.currentStockSqm} m²
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary">
            Tối thiểu: {line.minStockSqm} m²
          </div>
        </div>
      ),
    },
    {
      title: "SL đề xuất",
      key: "requested",
      width: 180,
      align: "right",
      render: (_, line) => (
        <div className="font-semibold text-text-main text-(length:--font-size-md) text-right tabular-nums">
          {formatQuantity(line, line.requestedQty)}
        </div>
      ),
    },
    {
      title: "SL đã duyệt",
      key: "approved",
      width: 220,
      align: "right",
      render: (_, line) =>
        canApprove ? (
          <div className="space-y-2 py-1 flex flex-col items-end">
            <Input
              type="number"
              min={0}
              step={1}
              aria-label={`Số lượng duyệt ${line.productSku}`}
              value={approvedQtys[line.id] ?? line.requestedQty}
              onChange={(event) => {
                const quantity = Number(event.target.value);
                if (Number.isInteger(quantity) && quantity >= 0) {
                  setApprovedQtys((previous) => ({
                    ...previous,
                    [line.id]: quantity,
                  }));
                }
              }}
              className="w-28 font-semibold text-right tabular-nums"
            />
            <div className="text-(length:--font-size-sm) text-text-secondary font-medium tabular-nums">
              {formatQuantity(line, approvedQtys[line.id] ?? line.requestedQty)}
            </div>
          </div>
        ) : line.approvedQty === undefined ? (
          <span className="text-text-secondary text-(length:--font-size-sm)">Chưa duyệt</span>
        ) : (
          <span className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
            {formatQuantity(line, line.approvedQty)}
          </span>
        ),
    },
    {
      title: "NCC đề xuất",
      dataIndex: "supplierName",
      key: "supplier",
      width: 190,
      render: (value?: string) => (
        <span className="font-medium text-text-main text-(length:--font-size-md)">
          {value || "Chưa chọn"}
        </span>
      ),
    },
    {
      title: "Ghi chú / Đơn mua",
      key: "notes",
      width: 180,
      render: (_, line) => (
        <div className="space-y-2 py-1">
          <div className="text-(length:--font-size-sm) text-text-main">{line.notes || "—"}</div>
          {line.purchaseOrderId && (
            <Button
              variant="link"
              size="sm"
              leftIcon={<EyeOutlined />}
              onClick={() => onNavigatePurchaseOrder(line.purchaseOrderId!)}
              className="p-0 text-(length:--font-size-sm) font-semibold text-brand"
            >
              Xem đơn
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="visible-table-scroll w-full min-w-0 space-y-4 pt-1">
      {canApprove && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            size="small"
            icon={<ThunderboltOutlined />}
            onClick={() => {
              setDraftInputs({});
              setDraftErrors({});
              onMatchAll();
            }}
          >
            Duyệt gợi ý
          </Button>
          <Button
            size="small"
            icon={<UndoOutlined />}
            onClick={() => {
              setDraftInputs({});
              setDraftErrors({});
              onResetAllToZero();
            }}
          >
            Đặt về 0
          </Button>
        </div>
      )}

      {detailData?.lines ? (
        <Table<ReplenishmentLineDetail>
          columns={detailColumns}
          dataSource={detailData.lines}
          rowKey="id"
          pagination={false}
          scroll={{ x: "max-content" }}
          className="[&_tbody>tr>td.ant-table-cell]:align-top!"
          locale={{
            emptyText: <EmptyState description="Chưa có dòng hàng nào" />,
          }}
          summary={(pageData) => {
            let totalReq = 0;
            let totalApp = 0;
            pageData.forEach((l) => {
              const requestedBase = Number(l.qtyBase || l.enteredQty || 0);
              totalReq += requestedBase;
              const lineAppBase =
                approvedQtys[l.id] !== undefined
                  ? Number.isNaN(approvedQtys[l.id])
                    ? 0
                    : approvedQtys[l.id]
                  : canApprove
                    ? requestedBase
                    : approvedLineBase(l) || 0;
              totalApp += lineAppBase;
            });
            return (
              <Table.Summary fixed>
                <Table.Summary.Row className="bg-bg-app font-semibold text-(length:--font-size-md)">
                  <Table.Summary.Cell index={0} align="center">
                    Σ
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1}>
                    <span className="font-semibold text-text-main tabular-nums">
                      Tổng cộng: {pageData.length} mặt hàng
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} />
                  <Table.Summary.Cell index={3} />
                  <Table.Summary.Cell index={4} align="right">
                    <span className="text-text-main font-semibold tabular-nums">
                      Tổng yêu cầu: {formatDecimalNumber(totalReq)}{" "}
                      {baseUomName}
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    <span className="text-text-main font-semibold tabular-nums">
                      Tổng duyệt: {formatDecimalNumber(totalApp)} {baseUomName}
                    </span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
        />
      ) : storeOrder ? (
        <Table<ReplenishmentItem>
          columns={legacyColumns}
          dataSource={storeOrder.items}
          rowKey="id"
          pagination={false}
          scroll={{ x: "max-content" }}
          locale={{ emptyText: <EmptyState description="Chưa có dòng hàng" /> }}
          summary={(pageData) => {
            let totalReq = 0;
            let totalApp = 0;
            pageData.forEach((item) => {
              totalReq += item.requestedQty * (item.sqmPerBox || 1);
              totalApp +=
                (approvedQtys[item.id] ??
                  item.approvedQty ??
                  item.requestedQty) * (item.sqmPerBox || 1);
            });
            return (
              <Table.Summary fixed>
                <Table.Summary.Row className="bg-bg-app font-semibold text-(length:--font-size-md)">
                  <Table.Summary.Cell index={0}>
                    <span className="font-semibold text-text-main tabular-nums">
                      Tổng cộng: {pageData.length} mặt hàng
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} />
                  <Table.Summary.Cell index={2} align="right">
                    <span className="text-text-main font-semibold tabular-nums">
                      Tổng yêu cầu: {formatDecimalNumber(totalReq)} m²
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <span className="text-text-main font-semibold tabular-nums">
                      Tổng duyệt: {formatDecimalNumber(totalApp)} m²
                    </span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} />
                  <Table.Summary.Cell index={5} />
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
        />
      ) : null}
    </div>
  );
};
