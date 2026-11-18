import React from "react";
import {
  EyeOutlined,
  InfoCircleOutlined,
  ThunderboltOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { Button, EmptyState, Input, Table, Tag } from "@shared/ui";
import type { ColumnsType } from "@shared/ui/Table";
import type {
  ReplenishmentItem,
  ReplenishmentOrder,
} from "@features/replenishments/types";
import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentWorkflowStatus,
} from "@features/replenishments/replenishmentTypes";
import {
  formatDateTime,
  formatDecimalNumber,
  formatQuantity,
  lineConversionRounding,
  roundsUpToWhole,
  triggerTypeMeta,
} from "../../components/replenishmentUtils";

interface ProductLookupEntry {
  sku?: string;
  name?: string;
  imageUrl?: string;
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
  const linkedQtyForLine = (lineId: string) =>
    (detailData?.purchaseLineLinks || [])
      .filter((link) => link.replenishmentLineId === lineId)
      .reduce((sum, link) => sum + Number(link.linkedQtyBase || 0), 0);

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
      title: "Sản phẩm",
      key: "product",
      width: 260,
      render: (_, line) => {
        const fallbackProd = productLookupMap.get(line.product.id);
        const sku = line.product.sku || fallbackProd?.sku;
        const name =
          line.product.name || fallbackProd?.name || "Sản phẩm không rõ";
        const imageUrl = line.product.imageUrl || fallbackProd?.imageUrl;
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
              <div className="font-semibold text-brand text-(length:--font-size-md) break-words">
                {sku || "Chưa có mã"}
              </div>
              <div className="font-semibold text-text-main text-(length:--font-size-md) break-words line-clamp-2">
                {name}
              </div>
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
        const rounding = lineConversionRounding(
          line.enteredQty,
          line.conversionSnapshot,
          roundsUpToWhole(line),
        );
        return (
          <div className="space-y-0.5 py-1 text-right">
            <div className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
              {formatDecimalNumber(line.enteredQty)}{" "}
              {line.enteredUom?.name || line.enteredUom?.code || ""}
            </div>
            <div className="font-semibold text-brand text-(length:--font-size-sm) tabular-nums">
              {formatDecimalNumber(line.qtyBase)}{" "}
              {line.baseUom?.name || line.baseUom?.code || "ĐV chuẩn"}
            </div>
            {rounding?.roundedUp && (
              <div className="inline-flex items-center justify-end gap-1 text-(length:--font-size-sm) font-medium text-status-info tabular-nums">
                <InfoCircleOutlined />
                <span>Làm tròn lên từ {rounding.rawBaseFormatted}</span>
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
        if (canApprove) {
          const currentVal =
            approvedQtys[line.id] ?? Number(line.enteredQty || 0);
          const isModified = currentVal !== Number(line.enteredQty || 0);
          const approvalRounding = lineConversionRounding(
            currentVal,
            line.conversionSnapshot,
            roundsUpToWhole(line),
          );
          const baseUomLabel =
            line.baseUom?.name || line.baseUom?.code || "ĐV chuẩn";
          const showBasePreview =
            approvalRounding !== null &&
            (line.enteredUom?.code !== line.baseUom?.code ||
              approvalRounding.roundedUp);
          return (
            <div className="space-y-1.5 py-1 flex flex-col items-end">
              <div className="flex items-center justify-end gap-1.5">
                <Input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Số lượng duyệt ${line.product.sku || productLookupMap.get(line.product.id)?.sku || line.product.name}`}
                  max={Number(line.enteredQty || 0)}
                  value={Number.isNaN(currentVal) ? "" : currentVal}
                  status={
                    Number.isNaN(currentVal) ||
                    currentVal > Number(line.enteredQty || 0)
                      ? "error"
                      : undefined
                  }
                  onChange={(e) => {
                    const val =
                      e.target.value === ""
                        ? Number.NaN
                        : Number(e.target.value);
                    if (Number.isNaN(val) || val >= 0) {
                      setApprovedQtys((prev) => ({ ...prev, [line.id]: val }));
                    }
                  }}
                  className="w-28 font-semibold text-right tabular-nums"
                />
                <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">
                  {line.enteredUom?.name || ""}
                </span>
              </div>
              {showBasePreview && (
                <div className="text-(length:--font-size-sm) tabular-nums space-y-0.5 text-right">
                  <div className="text-text-secondary font-medium">
                    → {approvalRounding.roundedBaseFormatted} {baseUomLabel}
                  </div>
                  {approvalRounding.roundedUp && (
                    <div className="inline-flex items-center justify-end gap-1 text-status-info font-medium">
                      <InfoCircleOutlined />
                      <span>
                        Làm tròn lên từ {approvalRounding.rawBaseFormatted}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {isModified && (
                <div className="text-(length:--font-size-sm) text-text-main font-medium tabular-nums">
                  Khác đề xuất ({formatDecimalNumber(line.enteredQty)})
                </div>
              )}
              {Number.isNaN(currentVal) && (
                <div className="text-(length:--font-size-sm) text-status-danger">
                  Nhập lượng duyệt
                </div>
              )}
              {currentVal > Number(line.enteredQty || 0) && (
                <div className="text-(length:--font-size-sm) text-status-danger">
                  Không vượt lượng đề nghị
                </div>
              )}
              {currentVal < Number(line.enteredQty || 0) && (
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
          const linkedBase = linkedQtyForLine(line.id);
          const baseUomLabel = line.baseUom?.name || line.baseUom?.code || "";
          return (
            <div className="space-y-1 py-1 text-right">
              <div className="font-bold text-text-main text-(length:--font-size-md) tabular-nums">
                {line.approvedEnteredQty != null &&
                line.enteredUnit !== line.baseUom?.code ? (
                  <>
                    {formatDecimalNumber(line.approvedEnteredQty)}{" "}
                    <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">
                      {line.enteredUom?.name || line.enteredUom?.code || ""} (
                      {formatDecimalNumber(line.approvedQtyBase)} {baseUomLabel}
                      )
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
              {normalizedStatus === "APPROVED" && approvedNum > 0 && (
                <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                  {linkedBase > 0
                    ? `Đã lập PO: ${formatDecimalNumber(linkedBase)} / ${formatDecimalNumber(approvedNum)} ${baseUomLabel}`
                    : "Chờ lập đơn mua"}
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
      title: "Sản phẩm",
      key: "product",
      width: 260,
      render: (_, line) => (
        <div className="space-y-1 py-1">
          <strong className="text-brand text-(length:--font-size-md)">
            {line.productSku}
          </strong>
          <div className="font-semibold text-text-main text-(length:--font-size-md)">
            {line.productName}
          </div>
          <div className="text-(length:--font-size-sm) text-text-secondary">
            {line.colorTone || "Chưa yêu cầu tone"} ·{" "}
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
          <div className="space-y-1.5 py-1 flex flex-col items-end">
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
        <div className="space-y-1.5 py-1">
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
          <Button size="small" icon={<ThunderboltOutlined />} onClick={onMatchAll}>
            Duyệt gợi ý
          </Button>
          <Button size="small" icon={<UndoOutlined />} onClick={onResetAllToZero}>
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
              const requestedQty = Number(l.enteredQty || 0);
              const approvalQty = approvedQtys[l.id] ?? requestedQty;
              totalReq += requestedBase;
              totalApp += canApprove && approvalQty === requestedQty
                ? requestedBase
                : approvedLineBase(l) || 0;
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
