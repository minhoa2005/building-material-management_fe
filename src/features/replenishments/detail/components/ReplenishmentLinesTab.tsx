import { ExactDecimal, exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import React from "react";
import {
  EyeOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { Button, EmptyState, Table, Tag } from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import { useIsMobile } from "@shared/hooks";
import { formatProductSpecSummary } from "@shared/components";
import type {
  ReplenishmentItem,
  ReplenishmentOrder,
} from "@shared/types/replenishments/replenishment-legacy.types";
import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentOptionUnit,
  ReplenishmentWorkflowStatus,
} from "@shared/types/replenishments/replenishment.types";
import { formatCartons } from "@shared/components/CartonQtyInput";
import {
  formatDateTime,
  formatDecimalNumber,
  formatQuantity,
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

// QĐ-02: pieces per carton by the line's lot, else its packaging snapshot, else the newest lot in use.
const linePerCarton = (line: ReplenishmentLineDetail) =>
  line.lot?.piecesPerCarton ?? line.packagingSnapshot?.baseUnitsPerPackage ?? line.fallbackPiecesPerCarton ?? undefined;

export interface ReplenishmentLinesTabProps {
  detailData: ReplenishmentDetail | null;
  storeOrder?: ReplenishmentOrder;
  normalizedStatus: ReplenishmentWorkflowStatus;
  productLookupMap: Map<string, ProductLookupEntry>;
  baseUomName: string;
  onOpenSourceModal: (line: ReplenishmentLineDetail) => void;
  onNavigatePurchaseOrder: (poId: string) => void;
}

export const ReplenishmentLinesTab: React.FC<ReplenishmentLinesTabProps> = ({
  detailData,
  storeOrder,
  normalizedStatus,
  productLookupMap,
  baseUomName,
  onOpenSourceModal,
  onNavigatePurchaseOrder,
}) => {
  const isMobile = useIsMobile();
  const linePurchaseSummary = (lineId: string) => {
    const links = (detailData?.purchaseLineLinks || []).filter(
      (link) => link.replenishmentLineId === lineId,
    );
    const linkedBase = links.reduce(
      (sum, link) => sum.plus(exactOrZero(link.linkedQtyBase)),
      new ExactDecimal(0),
    );
    const receivedBase = links.reduce(
      (sum, link) => sum.plus(exactOrZero(link.receivedQtyBase)),
      new ExactDecimal(0),
    );
    return { linkedBase, receivedBase };
  };

  const activeApproveDecision =
    detailData?.latestDecision?.decision === "APPROVE"
      ? detailData.latestDecision
      : detailData?.approvalHistory?.find((item) => item.decision === "APPROVE");

  const lineApprovalReason = (line: ReplenishmentLineDetail): string | null => {
    if (!activeApproveDecision?.lines || line.approvedQtyBase == null) return null;
    const requestedBase = parseExactDecimal(line.qtyBase);
    const approvedBase = parseExactDecimal(line.approvedQtyBase);
    if (!requestedBase || !approvedBase?.lt(requestedBase)) return null;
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
            piecesPerCarton: linePerCarton(line) ?? null,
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
              {line.lot && (
                <div className="text-(length:--font-size-sm) text-text-main">
                  Lô: <span className="font-semibold">{line.lot.manufacturerLot}</span>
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
      render: (_, line) => (
        <div className="py-1 text-right font-bold text-text-main text-(length:--font-size-md) tabular-nums">
          {formatCartons(line.qtyBase || undefined, linePerCarton(line), line.baseUom?.name || line.baseUom?.code || "")}
        </div>
      ),
    },
    {
      title: "Lượng duyệt",
      key: "approvedQty",
      width: 220,
      align: "right",
      render: (_, line) => {
        const baseUomLabel =
          line.baseUom?.name || line.baseUom?.code || "ĐV chuẩn";
        const qty = (value: { toFixed(): string }) => formatCartons(value.toFixed(), linePerCarton(line), baseUomLabel);

        if (line.approvedQtyBase != null) {
          const approved = exactOrZero(line.approvedQtyBase);
          const { linkedBase, receivedBase } = linePurchaseSummary(line.id);
          const remainingBase = ExactDecimal.max(0, approved.minus(linkedBase));
          const reductionReason = lineApprovalReason(line);
          const renderLinePurchaseStatus = () => {
            if (!approved.gt(0)) return null;
            if (normalizedStatus !== "APPROVED" && normalizedStatus !== "CLOSED") {
              return null;
            }
            if (!linkedBase.gt(0)) {
              return normalizedStatus === "CLOSED"
                ? "Không lập PO (đã đóng)"
                : "Chờ lập đơn mua";
            }
            if (linkedBase.gte(approved) && receivedBase.gte(approved)) {
              return `Đã nhận đủ (${qty(receivedBase)} / ${qty(approved)})`;
            }
            const parts = [
              `Đã lập PO: ${qty(linkedBase)} / ${qty(approved)}`,
            ];
            if (receivedBase.gt(0)) {
              parts.push(`Đã nhận: ${qty(receivedBase)}`);
            }
            if (remainingBase.gt(0)) {
              parts.push(
                normalizedStatus === "CLOSED"
                  ? "Đã đóng phần còn lại"
                  : `Còn chờ đặt: ${qty(remainingBase)}`,
              );
            }
            return parts.join(" · ");
          };
          const purchaseStatusText = renderLinePurchaseStatus();
          return (
            <div className="space-y-2 py-1 text-right">
              <div className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
                {qty(approved)}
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
        line.approvedQty === undefined ? (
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

  if (isMobile) {
    if (detailData?.lines) {
      if (detailData.lines.length === 0) {
        return <EmptyState description="Chưa có dòng hàng nào" />;
      }
      const totalReq = detailData.lines
        .reduce(
          (sum, line) => sum.plus(exactOrZero(line.qtyBase || line.enteredQty)),
          new ExactDecimal(0),
        )
        .toFixed();
      const approvedLines = detailData.lines.filter(
        (line) => line.approvedQtyBase != null,
      );
      const totalApp = approvedLines
        .reduce(
          (sum, line) => sum.plus(exactOrZero(line.approvedQtyBase)),
          new ExactDecimal(0),
        )
        .toFixed();

      return (
        <div className="w-full min-w-0 space-y-3 pt-1">
          {detailData.lines.map((line) => {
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
                piecesPerCarton: linePerCarton(line) ?? null,
                packageUnit: line.packagingSnapshot?.packageUnit || "Thùng",
                baseUnit: line.baseUom?.code || fallbackProd?.baseUnit || "Viên",
              },
            );
            const trigger = line.source?.triggerType
              ? triggerTypeMeta[line.source.triggerType]
              : null;
            const baseUomLabel =
              line.baseUom?.name || line.baseUom?.code || "ĐV chuẩn";
            const qtyFmt = (value: { toFixed(): string }) =>
              formatCartons(value.toFixed(), linePerCarton(line), baseUomLabel);

            const approved =
              line.approvedQtyBase != null
                ? exactOrZero(line.approvedQtyBase)
                : null;
            const { linkedBase, receivedBase } = linePurchaseSummary(line.id);
            const remainingBase = approved
              ? ExactDecimal.max(0, approved.minus(linkedBase))
              : new ExactDecimal(0);
            const reductionReason = lineApprovalReason(line);

            const purchaseStatusText = (() => {
              if (!approved || !approved.gt(0)) return null;
              if (normalizedStatus !== "APPROVED" && normalizedStatus !== "CLOSED")
                return null;
              if (!linkedBase.gt(0)) {
                return normalizedStatus === "CLOSED"
                  ? "Không lập PO (đã đóng)"
                  : "Chờ lập đơn mua";
              }
              if (linkedBase.gte(approved) && receivedBase.gte(approved)) {
                return `Đã nhận đủ (${qtyFmt(receivedBase)} / ${qtyFmt(approved)})`;
              }
              const parts = [
                `Đã lập PO: ${qtyFmt(linkedBase)} / ${qtyFmt(approved)}`,
              ];
              if (receivedBase.gt(0))
                parts.push(`Đã nhận: ${qtyFmt(receivedBase)}`);
              if (remainingBase.gt(0)) {
                parts.push(
                  normalizedStatus === "CLOSED"
                    ? "Đã đóng phần còn lại"
                    : `Còn chờ đặt: ${qtyFmt(remainingBase)}`,
                );
              }
              return parts.join(" · ");
            })();

            return (
              <article
                key={line.id}
                className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-3"
              >
                <div className="flex items-start gap-3">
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
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-(length:--font-size-xs) text-text-secondary tabular-nums">
                      <span className="font-semibold">#{line.lineNo}</span>
                      {line.lot && (
                        <span>
                          · Lô:{" "}
                          <strong className="text-text-main">
                            {line.lot.manufacturerLot}
                          </strong>
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-text-main text-(length:--font-size-md) break-words">
                      {sku ? `${sku} - ${name}` : name}
                    </div>
                    {specParts.length > 0 && (
                      <div className="text-(length:--font-size-sm) text-text-secondary break-words">
                        {specParts.join(", ")}
                      </div>
                    )}
                    {line.product.isActive === false && (
                      <Tag
                        color="error"
                        className="m-0 text-(length:--font-size-sm) text-text-main!"
                      >
                        Ngưng kinh doanh
                      </Tag>
                    )}
                  </div>
                </div>

                <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-bg-app p-2.5 text-(length:--font-size-sm) tabular-nums">
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Lượng yêu cầu</dt>
                    <dd className="m-0 font-bold text-text-main">
                      {formatCartons(
                        line.qtyBase || undefined,
                        linePerCarton(line),
                        line.baseUom?.name || line.baseUom?.code || "",
                      )}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Lượng duyệt</dt>
                    <dd className="m-0 font-bold text-text-main">
                      {approved ? (
                        qtyFmt(approved)
                      ) : (
                        <span className="font-normal text-text-secondary">
                          Chưa duyệt
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="min-w-0 col-span-2">
                    <dt className="text-text-secondary">Tồn khả dụng tại kho</dt>
                    <dd className="m-0 font-semibold text-text-main">
                      {formatDecimalNumber(line.currentStock?.availableQtyBase)}{" "}
                      {line.currentStock?.baseUom?.name ||
                        line.baseUom?.name ||
                        ""}
                      {line.currentStock?.computedAt && (
                        <span className="block text-(length:--font-size-xs) font-normal text-text-secondary">
                          Tính lúc: {formatDateTime(line.currentStock.computedAt)}
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {purchaseStatusText && (
                  <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                    {purchaseStatusText}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-divider">
                  {trigger ? (
                    <Tag
                      color={trigger.tagColor}
                      className="m-0 text-(length:--font-size-sm) font-semibold px-2 py-0.5 text-text-main!"
                    >
                      {trigger.label}
                    </Tag>
                  ) : (
                    <Tag className="m-0 text-(length:--font-size-sm) font-medium text-text-main!">
                      Chưa xác định
                    </Tag>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenSourceModal(line)}
                    className="p-1 text-(length:--font-size-sm) font-semibold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer bg-transparent border-0"
                  >
                    <InfoCircleOutlined />
                    <span>Xem chi tiết nguồn</span>
                  </button>
                </div>

                {line.reasonNote && (
                  <div className="text-(length:--font-size-sm) text-text-main break-words">
                    <span className="text-text-secondary">Ghi chú: </span>
                    {line.reasonNote}
                  </div>
                )}
                {line.quantityAdjustmentReason && (
                  <div className="text-(length:--font-size-sm) text-text-main bg-status-warning-light p-2 rounded-md border border-status-warning-border break-words">
                    <span className="font-semibold">Lý do sửa lượng: </span>
                    {line.quantityAdjustmentReason}
                  </div>
                )}
                {line.independentNeedReason && (
                  <div className="text-(length:--font-size-sm) text-text-main bg-status-info-light p-2 rounded-md border border-status-info-border break-words">
                    <span className="font-semibold text-status-info">
                      Giải trình cảnh báo:{" "}
                    </span>
                    {line.independentNeedReason}
                  </div>
                )}
                {reductionReason && (
                  <div className="text-(length:--font-size-sm) text-text-main bg-status-warning-light p-2 rounded-md border border-status-warning-border break-words whitespace-pre-wrap">
                    <span className="font-semibold">Lý do duyệt giảm: </span>
                    {reductionReason}
                  </div>
                )}
              </article>
            );
          })}

          <div className="rounded-lg border border-border-divider bg-bg-app p-3.5 space-y-1.5 text-(length:--font-size-sm) tabular-nums">
            <div className="font-semibold text-text-main">
              Tổng cộng: {detailData.lines.length} mặt hàng
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-text-secondary">Tổng yêu cầu</span>
              <span className="font-semibold text-text-main">
                {formatDecimalNumber(totalReq)} {baseUomName}
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-text-secondary">Tổng duyệt</span>
              <span className="font-semibold text-text-main">
                {approvedLines.length
                  ? `${formatDecimalNumber(totalApp)} ${baseUomName}`
                  : "Chưa duyệt"}
              </span>
            </div>
          </div>
        </div>
      );
    }

    if (storeOrder) {
      if (storeOrder.items.length === 0) {
        return <EmptyState description="Chưa có dòng hàng" />;
      }
      const totalReq = storeOrder.items
        .reduce(
          (sum, item) =>
            sum.plus(exactOrZero(item.requestedQty).mul(item.sqmPerBox || 1)),
          new ExactDecimal(0),
        )
        .toFixed();
      const approvedItems = storeOrder.items.filter(
        (item) => item.approvedQty !== undefined,
      );
      const totalApp = approvedItems
        .reduce(
          (sum, item) =>
            sum.plus(exactOrZero(item.approvedQty).mul(item.sqmPerBox || 1)),
          new ExactDecimal(0),
        )
        .toFixed();

      return (
        <div className="w-full min-w-0 space-y-3 pt-1">
          {storeOrder.items.map((line) => (
            <article
              key={line.id}
              className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-2.5"
            >
              <div>
                <div className="font-semibold text-text-main text-(length:--font-size-md) break-words">
                  {line.productSku
                    ? `${line.productSku} - ${line.productName}`
                    : line.productName}
                </div>
                <div className="text-(length:--font-size-sm) text-text-secondary">
                  {line.colorTone || "Chưa yêu cầu tone"},{" "}
                  {line.calibre || "Chưa yêu cầu cỡ"}
                </div>
              </div>
              <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-bg-app p-2.5 text-(length:--font-size-sm) tabular-nums">
                <div>
                  <dt className="text-text-secondary">SL đề xuất</dt>
                  <dd className="m-0 font-semibold text-text-main">
                    {formatQuantity(line, line.requestedQty)}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-secondary">SL đã duyệt</dt>
                  <dd className="m-0 font-bold text-text-main">
                    {line.approvedQty === undefined
                      ? "Chưa duyệt"
                      : formatQuantity(line, line.approvedQty)}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-secondary">Tồn kho</dt>
                  <dd className="m-0 text-text-main">
                    {line.currentStockSqm} m² (tối thiểu {line.minStockSqm} m²)
                  </dd>
                </div>
                <div>
                  <dt className="text-text-secondary">NCC đề xuất</dt>
                  <dd className="m-0 text-text-main">
                    {line.supplierName || "Chưa chọn"}
                  </dd>
                </div>
              </dl>
              {(line.notes || line.purchaseOrderId) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-divider text-(length:--font-size-sm)">
                  <span className="text-text-main">{line.notes || "—"}</span>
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
              )}
            </article>
          ))}
          <div className="rounded-lg border border-border-divider bg-bg-app p-3.5 space-y-1.5 text-(length:--font-size-sm) tabular-nums">
            <div className="font-semibold text-text-main">
              Tổng cộng: {storeOrder.items.length} mặt hàng
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-text-secondary">Tổng yêu cầu</span>
              <span className="font-semibold text-text-main">
                {formatDecimalNumber(totalReq)} m²
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-text-secondary">Tổng duyệt</span>
              <span className="font-semibold text-text-main">
                {approvedItems.length
                  ? `${formatDecimalNumber(totalApp)} m²`
                  : "Chưa duyệt"}
              </span>
            </div>
          </div>
        </div>
      );
    }

    return null;
  }

  return (
    <div className="visible-table-scroll w-full min-w-0 space-y-4 pt-1">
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
            const totalReq = pageData.reduce(
              (sum, line) => sum.plus(exactOrZero(line.qtyBase || line.enteredQty)), new ExactDecimal(0),
            ).toFixed();
            const approvedLines = pageData.filter((line) => line.approvedQtyBase != null);
            const totalApp = approvedLines.reduce(
              (sum, line) => sum.plus(exactOrZero(line.approvedQtyBase)), new ExactDecimal(0),
            ).toFixed();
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
                      {approvedLines.length
                        ? `Tổng duyệt: ${formatDecimalNumber(totalApp)} ${baseUomName}`
                        : "Chưa duyệt"}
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
            const totalReq = pageData.reduce((sum, item) =>
              sum.plus(exactOrZero(item.requestedQty).mul(item.sqmPerBox || 1)), new ExactDecimal(0)).toFixed();
            const approvedItems = pageData.filter((item) => item.approvedQty !== undefined);
            const totalApp = approvedItems.reduce((sum, item) =>
              sum.plus(exactOrZero(item.approvedQty).mul(item.sqmPerBox || 1)), new ExactDecimal(0)).toFixed();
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
                      {approvedItems.length
                        ? `Tổng duyệt: ${formatDecimalNumber(totalApp)} m²`
                        : "Chưa duyệt"}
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
