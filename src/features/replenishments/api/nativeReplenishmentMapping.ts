import type {
  ReplenishmentDetail,
  ReplenishmentLineDetail,
  ReplenishmentListItem,
  ReplenishmentSourceInput,
  ReplenishmentWorkflowStatus,
} from "@shared/types/replenishments/replenishment.types";
interface NativeItem {
  _id: string;
  productId: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  productIsActive?: boolean;
  productImageUrl?: string;
  productWholeBaseUnits?: boolean;
  enteredUomAreaMm2?: string | null;
  enteredUomIsCarton?: boolean;
  enteredUnit: string;
  enteredQty: string;
  qtyBase: string;
  baseUnitSnapshot: string;
  baseUnitsPerUnit: string;
  lotId?: string;
  lot?: { manufacturerLot: string; piecesPerCarton?: number | null };
  approvedQtyBase?: string;
  lineNo: number;
  packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string };
  lotSpec?: { manufacturerLot: string; piecesPerCarton?: number | null };
  fallbackPiecesPerCarton?: string | number;
  fallbackPackageUnit?: string;
  details?: {
    triggerType?: ReplenishmentSourceInput["triggerType"];
    reasonNote?: string;
    quantityAdjustmentReason?: string;
    independentNeedConfirmed?: boolean;
    independentNeedReason?: string;
    source?: ReplenishmentSourceInput & {
      salesOrderItemId?: string;
      documentNo?: string;
      workflowStatus?: string;
      version?: number;
    };
    evaluationKey?: string;
    evaluatedAt?: string;
    availableQtySnapshot?: string;
    incomingCoverageQtySnapshot?: string;
    pendingRequestCoverageQtySnapshot?: string;
    suggestedQty?: string;
    otherWarehouseCoverageQtySnapshot?: string;
    remainingDemandQtySnapshot?: string;
    reservedForDemandQtySnapshot?: string;
    onHandCoverageQtySnapshot?: string;
    minimumQtySnapshot?: string;
    targetQtySnapshot?: string;
  };
}
interface NativeRequest {
  _id: string;
  id?: string;
  documentNo: string;
  workflowStatus: ReplenishmentWorkflowStatus;
  version: number;
  createdBy: string | { id?: string; fullName?: string | null };
  createdAt: string;
  updatedAt?: string;
  note?: string;
  createdByUser?: { id?: string; fullName?: string };
  warehouse?: { id?: string; code?: string; name?: string };
  header: {
    warehouseId: string;
    neededOn: string;
    triggerReason: string;
    submittedBy?: string | { id?: string; fullName?: string | null };
    submittedAt?: string;
    latestDecisionId?: string;
  };
  submittedByUser?: { id?: string; fullName?: string };
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string | { id?: string; fullName?: string | null };
  cancelledByUser?: { id?: string; fullName?: string };
  closureReason?: string;
  closedAt?: string;
  closedBy?: string | { id?: string; fullName?: string | null };
  closedByUser?: { id?: string; fullName?: string };
  items: NativeItem[];
  approvals?: Array<{
    _id: string;
    subjectRevision: number;
    decision: "APPROVE" | "REJECT" | "REVISE";
    requestedBy: string | { id?: string; fullName?: string | null };
    decidedBy: string | { id?: string; fullName?: string | null };
    decidedAt: string;
    reason: string;
    requestedByUser?: { id?: string; fullName?: string };
    decidedByUser?: { id?: string; fullName?: string };
    itemDecisions?: Array<{
      itemId?: string;
      lineId?: string;
      approvedQtyBase?: string;
      approvedQty?: string;
      reason?: string;
      outcome: string;
    }>;
    lines?: Array<{
      lineId?: string;
      approvedQtyBase?: string | null;
      outcome: string;
      reason?: string | null;
    }>;
  }>;
  approvalEdits?: Array<{
    id: string;
    editedAt?: string | null;
    editedBy?: { id?: string | null; fullName?: string | null } | null;
    versionBefore: number;
    versionAfter: number;
  }>;
  purchaseOrders?: Array<{
    _id: string;
    documentNo: string;
    workflowStatus: string;
    access?: "READABLE" | "UNAVAILABLE";
  }>;
  purchaseLineLinks?: Array<{
    id: string;
    replenishmentLineId: string;
    purchaseLineId: string;
    linkedQtyBase: string;
    receivedQtyBase?: string;
    /** Base units by which this whole-carton line lets the RR line total pass its approval (strictly less); "0" otherwise. */
    roundingAllowanceQtyBase?: string;
    purchaseOrder: {
      id: string;
      documentKind: string;
      access: "READABLE" | "UNAVAILABLE";
      documentNo?: string;
      workflowStatus?: string;
      version?: number;
    };
  }>;
  hasRemainingForPo?: boolean;
  submissions?: unknown[];
}
function isNative(value: unknown): value is NativeRequest {
  return Boolean(
    value &&
    typeof value === "object" &&
    "items" in value &&
    "header" in value &&
    Array.isArray((value as Record<string, unknown>).items),
  );
}
function nativeLine(item: NativeItem): ReplenishmentLineDetail {
  const details = item.details;
  const lot = item.lotSpec ?? item.lot;
  return {
    id: item._id,
    lineNo: item.lineNo,
    product: {
      id: item.productId,
      name: item.productNameSnapshot || null,
      sku: item.productSkuSnapshot || null,
      isActive: item.productIsActive ?? null,
      imageUrl: item.productImageUrl || null,
      wholeBaseUnits: item.productWholeBaseUnits,
    },
    enteredQty: item.enteredQty,
    enteredUnit: item.enteredUnit,
    lotId: item.lotId,
    lot: item.lotId && lot
      ? { id: item.lotId, manufacturerLot: lot.manufacturerLot, piecesPerCarton: lot.piecesPerCarton ?? null }
      : null,
    packagingSnapshot: item.packagingSnapshot ?? null,
    fallbackPiecesPerCarton: item.fallbackPiecesPerCarton ?? null,
    fallbackPackageUnit: item.fallbackPackageUnit ?? null,
    enteredUom: {
      id: item.enteredUnit,
      code: item.enteredUnit,
      name: null,
      areaMm2: item.enteredUomAreaMm2 ?? null,
      ...(item.enteredUomIsCarton !== undefined && {
        isCarton: item.enteredUomIsCarton,
      }),
    },
    conversionId: "",
    conversionVersion: null,
    conversionSnapshot: item.baseUnitsPerUnit,
    qtyBase: item.qtyBase,
    baseUom: {
      id: item.baseUnitSnapshot,
      code: item.baseUnitSnapshot,
      name: null,
    },
    approvedQtyBase: item.approvedQtyBase || null,
    reasonNote: details?.reasonNote || null,
    quantityAdjustmentReason: details?.quantityAdjustmentReason || null,
    independentNeedConfirmed: details?.independentNeedConfirmed ?? null,
    independentNeedReason: details?.independentNeedReason || null,
    sourceInput: details?.source || {
      triggerType: details?.triggerType || "MANUAL_OTHER",
    },
    source: {
      triggerType: details?.triggerType || "MANUAL_OTHER",
      sourceSalesOrderLineId:
        details?.source?.salesOrderItemId ??
        (details?.source?.documentType === "sales_orders"
          ? details.source.itemId
          : null),
      sourceIssueRequestLineId:
        details?.source?.documentType === "warehouse_issue_requests"
          ? details.source.itemId
          : null,
      sourceStocktakeId:
        details?.source?.documentType === "stocktakes"
          ? details.source.documentId
          : null,
      references: details?.source?.documentId
        ? [
            {
              id: details.source.documentId,
              lineId: details.source.itemId,
              documentKind:
                details.source.documentType === "stocktakes"
                  ? "STOCKTAKE"
                  : details.source.documentType === "warehouse_issue_requests"
                    ? "ISSUE_REQUEST"
                    : "SALES_ORDER",
              documentNo: details.source.documentNo,
              workflowStatus: details.source.workflowStatus,
              version: details.source.version,
              document: details.source.documentNo
                ? {
                    id: details.source.documentId,
                    documentKind:
                      details.source.documentType === "stocktakes"
                        ? "STOCKTAKE"
                        : details.source.documentType ===
                            "warehouse_issue_requests"
                          ? "ISSUE_REQUEST"
                          : "SALES_ORDER",
                    documentNo: details.source.documentNo,
                    workflowStatus: details.source.workflowStatus,
                    version: details.source.version,
                    access: "READABLE",
                  }
                : undefined,
              access: "UNAVAILABLE",
            },
          ]
        : [],
    },
    evaluationSnapshot: {
      evaluationKey: details?.evaluationKey || null,
      evaluatedAt: details?.evaluatedAt || null,
      suggestedQtyBase: details?.suggestedQty ?? null,
      availableQtyBase: details?.availableQtySnapshot ?? null,
      incomingCoverageQtyBase: details?.incomingCoverageQtySnapshot ?? null,
      pendingRequestCoverageQtyBase:
        details?.pendingRequestCoverageQtySnapshot ?? null,
      otherWarehouseCoverageQtyBase:
        details?.otherWarehouseCoverageQtySnapshot ?? null,
      remainingDemandQtyBase: details?.remainingDemandQtySnapshot ?? null,
      reservedForDemandQtyBase: details?.reservedForDemandQtySnapshot ?? null,
      onHandCoverageQtyBase: details?.onHandCoverageQtySnapshot ?? null,
      minimumQtyBase: details?.minimumQtySnapshot ?? null,
      targetQtyBase: details?.targetQtySnapshot ?? null,
    },
    currentStock: {
      warehouseId: "",
      productId: item.productId,
      scope: "PRODUCT_WAREHOUSE",
      baseUom: {
        id: item.baseUnitSnapshot,
        code: item.baseUnitSnapshot,
        name: null,
      },
      availableQtyBase: details?.availableQtySnapshot ?? null,
      computedAt: details?.evaluatedAt ?? null,
    },
  };
}
export function adaptReplenishmentDetail(value: unknown): ReplenishmentDetail {
  if (!isNative(value)) return value as ReplenishmentDetail;
  const history = (value.approvals || []).map((approval) => {
    const req =
      approval.requestedByUser ||
      (typeof approval.requestedBy === "object" && approval.requestedBy
        ? approval.requestedBy
        : null);
    const dec =
      approval.decidedByUser ||
      (typeof approval.decidedBy === "object" && approval.decidedBy
        ? approval.decidedBy
        : null);
    const rawLines = approval.lines || approval.itemDecisions || [];
    const lines = rawLines.map(
      (d: {
        lineId?: string;
        itemId?: string;
        approvedQtyBase?: string | null;
        approvedQty?: string;
        outcome: string;
        reason?: string | null;
      }) => ({
        lineId: d.lineId || d.itemId || "",
        approvedQtyBase: d.approvedQtyBase ?? d.approvedQty ?? null,
        outcome: d.outcome,
        ...(d.reason != null ? { reason: d.reason } : {}),
      }),
    );
    return {
      id: approval._id,
      documentVersion: approval.subjectRevision,
      isForCurrentVersion:
        value.header.latestDecisionId === approval._id ||
        approval.subjectRevision === value.version,
      decisionKind: "REPLENISHMENT_APPROVAL",
      decision: approval.decision,
      requestedBy: req
        ? {
            id: req.id || String(approval.requestedBy),
            fullName: req.fullName || null,
          }
        : approval.requestedBy
          ? { id: String(approval.requestedBy), fullName: null }
          : null,
      decidedBy: dec
        ? {
            id: dec.id || String(approval.decidedBy),
            fullName: dec.fullName || null,
          }
        : approval.decidedBy
          ? { id: String(approval.decidedBy), fullName: null }
          : null,
      decidedAt: approval.decidedAt,
      reason: approval.reason,
      ...(lines.length > 0 && { lines }),
    };
  });

  const rawWarehouse = value.warehouse;
  const warehouse = {
    id: rawWarehouse?.id || value.header.warehouseId,
    code: rawWarehouse?.code || null,
    name: rawWarehouse?.name || null,
  };

  const createdBy = value.createdByUser
    ? {
        id: value.createdByUser.id || String(value.createdBy),
        fullName: value.createdByUser.fullName || null,
      }
    : typeof value.createdBy === "object" && value.createdBy
      ? {
          id: value.createdBy.id || "",
          fullName: value.createdBy.fullName || null,
        }
      : { id: String(value.createdBy), fullName: null };

  const submittedBy = value.submittedByUser
    ? {
        id: value.submittedByUser.id || String(value.header.submittedBy),
        fullName: value.submittedByUser.fullName || null,
      }
    : typeof value.header.submittedBy === "object" && value.header.submittedBy
      ? {
          id: value.header.submittedBy.id || "",
          fullName: value.header.submittedBy.fullName || null,
        }
      : value.header.submittedBy
        ? { id: String(value.header.submittedBy), fullName: null }
        : null;

  const cancelledBy = value.cancelledByUser
    ? {
        id: value.cancelledByUser.id || String(value.cancelledBy),
        fullName: value.cancelledByUser.fullName || null,
      }
    : typeof value.cancelledBy === "object" && value.cancelledBy
      ? {
          id: value.cancelledBy.id || "",
          fullName: value.cancelledBy.fullName || null,
        }
      : value.cancelledBy
        ? { id: String(value.cancelledBy), fullName: null }
        : null;

  const closedBy = value.closedByUser
    ? {
        id: value.closedByUser.id || String(value.closedBy),
        fullName: value.closedByUser.fullName || null,
      }
    : typeof value.closedBy === "object" && value.closedBy
      ? {
          id: value.closedBy.id || "",
          fullName: value.closedBy.fullName || null,
        }
      : value.closedBy
        ? { id: String(value.closedBy), fullName: null }
        : null;

  const linkAccessByPoId = new Map(
    (value.purchaseLineLinks || [])
      .filter((link) => link.purchaseOrder?.id)
      .map((link) => [link.purchaseOrder.id, link.purchaseOrder.access]),
  );

  return {
    id: value.id || value._id,
    documentNo: value.documentNo,
    workflowStatus: value.workflowStatus,
    version: value.version,
    warehouse,
    createdBy,
    createdAt: value.createdAt,
    neededOn: value.header.neededOn,
    updatedAt: value.updatedAt || null,
    submittedBy,
    submittedAt: value.header.submittedAt || null,
    triggerReason: value.header.triggerReason,
    note: value.note || null,
    cancelReason: value.cancelReason || null,
    cancelledAt: value.cancelledAt || null,
    cancelledBy,
    closureReason: value.closureReason || null,
    closedAt: value.closedAt || null,
    closedBy,
    lines: value.items.map(nativeLine),
    latestDecision: history[0] || null,
    approvalHistory: history,
    approvalEdits: (value.approvalEdits || []).map((edit) => ({
      id: edit.id,
      editedAt: edit.editedAt || null,
      editedBy: edit.editedBy
        ? {
            id: edit.editedBy.id ?? null,
            fullName: edit.editedBy.fullName ?? null,
          }
        : null,
      versionBefore: edit.versionBefore,
      versionAfter: edit.versionAfter,
    })),
    reservations: [],
    allocations: [],
    purchaseReferences: (value.purchaseOrders || []).map((po) => ({
      id: po._id,
      documentKind: "PO",
      access: po.access ?? linkAccessByPoId.get(po._id) ?? "READABLE",
      documentNo: po.documentNo,
      workflowStatus: po.workflowStatus,
    })),
    sourceLineLinks: [],
    purchaseLineLinks: value.purchaseLineLinks || [],
    sourceDocumentLinks: [],
    submissionHistoryAvailable: Boolean(value.submissions?.length),
    submissionCount: value.submissions?.length || 0,
  };
}
export function adaptReplenishmentListItem(
  value: unknown,
): ReplenishmentListItem {
  if (!isNative(value)) return value as ReplenishmentListItem;
  const detail = adaptReplenishmentDetail(value);
  const hasPurchaseOrder = Boolean(value.purchaseOrders?.length);
  return {
    id: detail.id,
    documentNo: detail.documentNo,
    workflowStatus: detail.workflowStatus,
    version: detail.version,
    warehouse: detail.warehouse,
    createdBy: detail.createdBy,
    createdAt: detail.createdAt,
    neededOn: detail.neededOn,
    lineCount: detail.lines.length,
    linePreview: detail.lines,
    latestDecision: detail.latestDecision,
    // A draft carries a decision only after "request changes"; the list has no approval history.
    needsRevision: detail.workflowStatus === "DRAFT" && Boolean(value.header.latestDecisionId),
    hasPurchaseOrder,
    hasRemainingForPo:
      value.hasRemainingForPo ??
      (detail.workflowStatus === "APPROVED" && !hasPurchaseOrder),
  };
}
