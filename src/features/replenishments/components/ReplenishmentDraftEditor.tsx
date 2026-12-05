import { exactOrZero } from "@shared/lib/exactDecimal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckOutlined,
  CloseOutlined,
  InfoCircleOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  FieldError,
  focusFirstFieldError,
} from "@shared/components/FieldError";
import { vnToday } from "@shared/lib";
import { useHasPermission } from "@shared/hooks";
import { commandConflict, uncertainCommand } from "@shared/lib/commandReceipt";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Dialog,
  Input,
  TableSkeleton,
  message,
  Tag,
} from "@shared/ui";
import {
  useCreateReplenishmentMutation,
  useEvaluateReplenishmentMutation,
  useGetReplenishmentLotOptionsInfiniteQuery,
  useGetReplenishmentOptionsQuery,
  useLazyGetReplenishmentProductOptionsQuery,
  useSuggestReplenishmentMutation,
  useUpdateReplenishmentMutation,
} from "../api/replenishmentsApi";
import type {
  CreateReplenishmentInput,
  LineSuggestionState,
  ReplenishmentEvaluation,
  ReplenishmentLineSuggestion,
  ReplenishmentOptionProduct,
  ReplenishmentSourceInput,
  UpdateReplenishmentInput,
  DraftLine,
  DraftValues,
  DraftHeaderField,
  DraftLineField,
} from "@shared/types/replenishments/replenishment.types";
import {
  formatDecimalNumber,
  normalizeQuantity,
  normalizedDraftQuantity,
  quantityBreakdown,
  savedFactor,
  replenishmentDateInput,
} from "./replenishmentUtils";
import { ReplenishmentProductSearch } from "./ReplenishmentProductSearch";
import { ReplenishmentProductTable } from "./ReplenishmentProductTable";
import { ReplenishmentSidebarInfo } from "./ReplenishmentSidebarInfo";

interface StoredSuggestionEntry {
  signature: string;
  suggestion?: ReplenishmentLineSuggestion;
  error?: boolean;
}

interface SuggestionTarget {
  rowKey: string;
  productId: string;
  source: ReplenishmentSourceInput;
  signature: string;
}

interface Props {
  onVersionConflict?: () => void;
  initialData?: DraftValues & { id: string; version: number; resubmit?: boolean };
  onSaved: (result: { id: string; status: string }) => void;
  onCancel: () => void;
}

interface PendingSave {
  payload: CreateReplenishmentInput | UpdateReplenishmentInput;
  update: boolean;
  submit: boolean;
}

interface RequestError {
  status?: number | string;
  data?: {
    message?: string;
    code?: string;
    details?: {
      latestEvaluations?: ReplenishmentEvaluation[];
      invalidLines?: Array<{ lineNo: number; message: string }>;
    };
  };
}

export interface EvaluationWarningItem {
  lineIndex: number;
  productName: string;
  sku: string;
  warnings: Array<"OPEN_REQUEST" | "INCOMING_PO" | "STOCK_SUFFICIENT">;
  warningRequired: boolean;
  independentNeedConfirmed?: boolean;
  independentNeedReason?: string;
  availableQtyBase: string;
  minimumQtyBase: string | null;
  targetQtyBase: string | null;
  pendingRequestQtyBase: string;
  relatedRequests: Array<{
    id: string;
    documentNo: string;
    workflowStatus: string;
    qtyBase: string;
  }>;
  incomingQtyBase: string;
  incomingPurchaseOrders: Array<{
    id: string;
    documentNo: string;
    workflowStatus: string;
    expectedOn: string | null;
    outstandingQtyBase: string;
  }>;
  otherWarehouseAvailableQtyBase: string;
  restrictedOtherWarehouseQtyBase: string;
  otherWarehouseOptions: Array<{ warehouseId: string; qtyBase: string }>;
  enteredQty?: string;
  enteredUnit?: string;
  baseUnit?: string;
  enteredQtyConversions?: string | null;
}

function independentNeedErrors(item: EvaluationWarningItem) {
  if (!item.warningRequired) return {};
  const reason = item.independentNeedReason?.trim() ?? "";
  return {
    confirmed: item.independentNeedConfirmed
      ? undefined
      : "Xác nhận nhu cầu độc lập.",
    reason: !reason
      ? "Nhập lý do giải trình."
      : reason.length > 2000
        ? "Lý do tối đa 2.000 ký tự."
        : undefined,
  };
}

const checkEvaluationWarnings = (
  currentLines: DraftLine[],
  currentEvaluations: ReplenishmentEvaluation[],
  productList: ReplenishmentOptionProduct[],
): EvaluationWarningItem[] => {
  const warnings: EvaluationWarningItem[] = [];

  currentEvaluations.forEach((evalItem, index) => {
    const line = currentLines[index];
    if (!line) return;
    const product = productList.find((p) => p.id === line.productId);

    if (
      evalItem.warningRequired ||
      (evalItem.warnings && evalItem.warnings.length > 0)
    ) {
      const unit = product?.units?.find((u) => u.code === line.enteredUnit);
      const isBase = unit ? unit.code === product?.baseUnit : false;
      const saved = savedFactor(line);
      const norm = unit
        ? normalizeQuantity(
            line.enteredQty,
            { ...unit, basePerUnit: saved ?? unit.basePerUnit, isBase },
            product?.wholeBaseUnits,
          )
        : null;
      // No lot data here: a chosen lot skips carton units rather than guess their size, unless the line saved one.
      const enteredQtyConversions =
        norm && !norm.error && exactOrZero(norm.qtyBase).gt(0)
          ? quantityBreakdown(
              norm.qtyBase,
              product?.units,
              saved && unit?.isCarton ? saved : line.lotId ? null : undefined,
            )
          : null;
      warnings.push({
        lineIndex: index,
        productName: product?.name || `Sản phẩm ${index + 1}`,
        sku: product?.sku || "---",
        warnings: evalItem.warnings || [],
        warningRequired: Boolean(evalItem.warningRequired),
        independentNeedConfirmed: line.independentNeedConfirmed || false,
        independentNeedReason: line.independentNeedReason || "",
        availableQtyBase: evalItem.availableQtyBase,
        minimumQtyBase: evalItem.minimumQtyBase ?? null,
        targetQtyBase: evalItem.targetQtyBase ?? null,
        pendingRequestQtyBase: evalItem.pendingRequestQtyBase,
        relatedRequests: evalItem.relatedRequests || [],
        incomingQtyBase: evalItem.incomingQtyBase,
        incomingPurchaseOrders: evalItem.incomingPurchaseOrders || [],
        otherWarehouseAvailableQtyBase: evalItem.otherWarehouseAvailableQtyBase,
        restrictedOtherWarehouseQtyBase:
          evalItem.restrictedOtherWarehouseQtyBase,
        otherWarehouseOptions: evalItem.otherWarehouseOptions || [],
        enteredQty: norm && !norm.error ? norm.enteredQty : line.enteredQty,
        enteredUnit: line.enteredUnit,
        baseUnit: product?.baseUnit,
        enteredQtyConversions,
      });
    }
  });

  return warnings;
};

const sourceChoice = (source?: ReplenishmentSourceInput) =>
  source?.documentId
    ? `${source.documentType || "stocktakes"}:${source.documentId}:${source.itemId || ""}`
    : source?.triggerType || "MANUAL_OTHER";

const sourceFor = (line: DraftLine): ReplenishmentSourceInput | undefined => {
  if (!line.source) {
    if (line.sourceChoice === "STOCK_THRESHOLD")
      return { triggerType: "STOCK_THRESHOLD" };
    if (!line.sourceChoice || line.sourceChoice === "MANUAL_OTHER")
      return { triggerType: "MANUAL_OTHER" };
    return undefined;
  }
  if (line.sourceChoice && line.sourceChoice !== sourceChoice(line.source))
    return undefined;
  const { triggerType, documentType, documentId, itemId, version } =
    line.source;
  if (triggerType === "MANUAL_OTHER" || triggerType === "STOCK_THRESHOLD")
    return { triggerType };
  if (!documentId || !version) return undefined;
  if (triggerType === "STOCKTAKE_LOW_STOCK" && documentType === "stocktakes") {
    return { triggerType, documentType, documentId, version };
  }
  if (
    triggerType === "SALES_SHORTAGE" &&
    itemId &&
    (documentType === "sales_orders" ||
      documentType === "warehouse_issue_requests")
  ) {
    return { triggerType, documentType, documentId, itemId, version };
  }
  return undefined;
};
type DraftLineErrors = Partial<Record<DraftLineField, string>>;
type DraftErrors = {
  header: Partial<Record<DraftHeaderField, string>>;
  lines: Record<string, DraftLineErrors>;
  selection?: string;
};

function initialDraft(initialData: Props["initialData"]): DraftValues {
  if (!initialData)
    return { warehouseId: "", triggerReason: "", neededOn: "", lines: [] };
  return {
    ...initialData,
    neededOn: replenishmentDateInput(initialData.neededOn),
    lines: initialData.lines.map((line, index) => {
      const source = line.source as
        | (ReplenishmentSourceInput & {
            references?: Array<{ document?: { documentNo?: string } }>;
            documentNo?: string;
          })
        | undefined;
      const docNo =
        source?.references?.[0]?.document?.documentNo ||
        source?.documentNo ||
        (source?.documentId ? `CT-${source.documentId.slice(-6)}` : undefined);
      const documentType =
        source?.triggerType === "SALES_SHORTAGE"
          ? "sales_orders"
          : "stocktakes";
      return {
        ...line,
        _rowKey: line.id || `init-${index}`,
        sourceChoice: sourceChoice(line.source),
        sourceDocInfo: docNo ? { documentNo: docNo, documentType } : undefined,
      };
    }),
  };
}

export { normalizedDraftQuantity } from "./replenishmentUtils";

function validateDraft(
  values: DraftValues,
  products: ReplenishmentOptionProduct[],
  savedDate?: string,
): DraftErrors {
  const header: DraftErrors["header"] = {};
  const lines: DraftErrors["lines"] = {};
  if (!values.warehouseId) header.warehouseId = "Chọn kho nhận hàng.";
  if (!values.neededOn) header.neededOn = "Chọn ngày cần hàng.";
  else if (values.neededOn !== savedDate && values.neededOn < vnToday())
    header.neededOn = "Ngày cần hàng không được trước hôm nay.";
  if (!values.triggerReason.trim())
    header.triggerReason = "Nhập lý do bổ sung.";
  else if (values.triggerReason.trim().length > 200)
    header.triggerReason = "Lý do bổ sung tối đa 200 ký tự.";
  if ((values.note?.trim().length ?? 0) > 2000)
    header.note = "Ghi chú tối đa 2.000 ký tự.";

  values.lines.forEach((line, index) => {
    const errors: DraftLineErrors = {};
    const product = products.find((item) => item.id === line.productId);
    const unit = product?.units?.find((item) => item.code === line.enteredUnit);
    if (!line.productId) errors.productId = "Chọn sản phẩm.";
    if (!sourceFor(line)) errors.source = "Chọn lại chứng từ nguồn.";
    if (!line.enteredUnit?.trim()) errors.enteredUnit = "Chọn đơn vị.";
    else if (line.enteredUnit.trim().length > 60)
      errors.enteredUnit = "Đơn vị tối đa 60 ký tự.";
    if (
      line.lotId &&
      unit?.isCarton &&
      line.selectedLotPiecesPerCarton === null &&
      !savedFactor(line)
    )
      errors.lotId = "Lô đã chọn thiếu quy cách thùng.";
    const quantityError = !line.enteredQty?.trim()
      ? "Nhập số lượng."
      : normalizedDraftQuantity(line, product).error;
    if (quantityError) errors.enteredQty = quantityError;
    if ((line.reasonNote?.trim().length ?? 0) > 2000)
      errors.reasonNote = "Lý do tối đa 2.000 ký tự.";
    if (Object.keys(errors).length)
      lines[line._rowKey ?? line.id ?? String(index)] = errors;
  });
  const selection = !values.lines.length
    ? "Vui lòng thêm ít nhất một sản phẩm vào danh sách yêu cầu."
    : values.lines.length > 100
      ? "Một yêu cầu tối đa 100 dòng hàng."
      : undefined;
  return { header, lines, selection };
}

export function ReplenishmentDraftEditor({
  initialData,
  onVersionConflict,
  onSaved,
  onCancel,
}: Props) {
  const authorized = useHasPermission(
    initialData
      ? "replenishment_request:update"
      : "replenishment_request:create",
  );
  const canRead = useHasPermission("replenishment_request:read");
  const canEvaluate = authorized && (!initialData || canRead);

  const editorRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<DraftValues>(() =>
    initialDraft(initialData),
  );
  const [hasValidated, setHasValidated] = useState(false);
  const [touchedQuantities, setTouchedQuantities] = useState<
    Record<string, boolean>
  >({});
  const [uncertain, setUncertain] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitWarnings, setSubmitWarnings] = useState<EvaluationWarningItem[]>(
    [],
  );
  const [pendingSubmitData, setPendingSubmitData] = useState<{
    values: DraftValues;
    evaluations: ReplenishmentEvaluation[];
    submit: boolean;
  } | null>(null);
  const [dialogValidated, setDialogValidated] = useState(false);
  const [invalidLineNos, setInvalidLineNos] = useState<number[]>([]);
  const pending = useRef<PendingSave | null>(null);
  const busy = useRef(false);
  const productLookupPending = useRef(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [failedProductId, setFailedProductId] = useState<string>();
  const [selectedProducts, setSelectedProducts] = useState<
    Record<string, ReplenishmentOptionProduct>
  >({});

  // Pre-query for lot options to ensure hook subscription and skip initial state
  useGetReplenishmentLotOptionsInfiniteQuery(
    { productId: "", warehouseId: "", requestId: initialData?.id },
    { skip: true },
  );

  const { data: options, isLoading: loadingOptions } =
    useGetReplenishmentOptionsQuery(
      initialData
        ? { mode: "CREATE", requestId: initialData.id }
        : { mode: "CREATE", warehousesOnly: true },
      { skip: !authorized },
    );
  const [loadProduct] = useLazyGetReplenishmentProductOptionsQuery();

  const [create, { isLoading: creating }] = useCreateReplenishmentMutation();
  const [update, { isLoading: updating }] = useUpdateReplenishmentMutation();
  const [evaluate, { isLoading: evaluating }] =
    useEvaluateReplenishmentMutation();
  const [suggestReplenishment] = useSuggestReplenishmentMutation();
  const saving = creating || updating;

  const [suggestionEntries, setSuggestionEntries] = useState<
    Record<string, StoredSuggestionEntry>
  >({});
  const rowKeySeq = useRef(0);
  const suggestionSeqRef = useRef(0);
  const requestedSignaturesRef = useRef<Map<string, string>>(new Map());
  const latestTargetsRef = useRef<SuggestionTarget[]>([]);

  const products = initialData
    ? (options?.data?.products ?? [])
    : Object.values(selectedProducts);
  const sources = useMemo(
    () => options?.data?.sources || [],
    [options?.data?.sources],
  );
  const warehouses = options?.data?.warehouses || [];

  const defaultWarehouseId = warehouses[0]?.id;
  const { lines } = draft;
  const effectiveWarehouseId =
    draft.warehouseId || (!initialData ? defaultWarehouseId : undefined);
  const values = { ...draft, warehouseId: effectiveWarehouseId ?? "" };
  const savedNeededOn = initialData
    ? replenishmentDateInput(initialData.neededOn)
    : undefined;
  const errors = hasValidated
    ? validateDraft(values, products, savedNeededOn)
    : undefined;
  const lineErrors = Object.fromEntries(lines.flatMap((line, index) => {
    const key = line._rowKey ?? line.id ?? String(index);
    const fields = { ...errors?.lines[key] };
    if (touchedQuantities[key]) {
      fields.enteredQty = normalizedDraftQuantity(line, products.find(product => product.id === line.productId)).error;
    } else {
      delete fields.enteredQty;
    }
    return Object.values(fields).some(Boolean) ? [[key, fields]] : [];
  }));

  const latestDraft = useRef(draft);
  const changeDraft = (next: DraftValues) => {
    if (busy.current || uncertain || confirmSubmitOpen) return;
    latestDraft.current = next;
    setDraft(next);
    setInvalidLineNos([]);
  };
  const locked = saving || uncertain || evaluating || confirmSubmitOpen;

  const validSuggestionTargets = useMemo<SuggestionTarget[]>(() => {
    if (!effectiveWarehouseId) return [];
    const targets: SuggestionTarget[] = [];
    lines.forEach((line, index) => {
      if (!line?.productId) return;
      const rowKey = line._rowKey || line.id || `line-${index}`;
      const source = sourceFor(line);
      if (!source) return;
      const sourceKey = `${source.triggerType}|${source.documentType ?? ""}|${source.documentId ?? ""}|${source.itemId ?? ""}|${source.version ?? ""}`;
      const signature = `${effectiveWarehouseId}|${line.productId}|${sourceKey}`;
      targets.push({ rowKey, productId: line.productId, source, signature });
    });
    return targets;
  }, [effectiveWarehouseId, lines]);

  const suggestionScanKey = useMemo(
    () =>
      validSuggestionTargets
        .map((item) => `${item.rowKey}=${item.signature}`)
        .join(";"),
    [validSuggestionTargets],
  );

  const initialRequestId = initialData?.id;

  useEffect(() => {
    latestTargetsRef.current = validSuggestionTargets;
  }, [validSuggestionTargets]);

  useEffect(() => {
    const currentTargets = latestTargetsRef.current;

    if (!canEvaluate || !effectiveWarehouseId || currentTargets.length === 0) {
      suggestionSeqRef.current += 1;
      requestedSignaturesRef.current.clear();
      return;
    }

    const activeKeys = new Set(currentTargets.map((item) => item.rowKey));
    for (const key of requestedSignaturesRef.current.keys()) {
      if (!activeKeys.has(key)) {
        requestedSignaturesRef.current.delete(key);
      }
    }

    const needsFetch = currentTargets.some(
      (item) =>
        requestedSignaturesRef.current.get(item.rowKey) !== item.signature,
    );
    if (!needsFetch) return;

    const requestSeq = ++suggestionSeqRef.current;
    const snapshot = currentTargets;

    const timer = window.setTimeout(() => {
      const nextRequested = new Map<string, string>();
      snapshot.forEach((item) =>
        nextRequested.set(item.rowKey, item.signature),
      );
      requestedSignaturesRef.current = nextRequested;

      void suggestReplenishment({
        warehouseId: effectiveWarehouseId,
        ...(initialRequestId ? { requestId: initialRequestId } : {}),
        lines: snapshot.map((item) => ({
          productId: item.productId,
          source: item.source,
        })),
      })
        .unwrap()
        .then((response) => {
          if (requestSeq !== suggestionSeqRef.current) return;
          const activeByKey = new Map(
            latestTargetsRef.current.map((item) => [
              item.rowKey,
              item.signature,
            ]),
          );
          const items = response?.data || [];
          setSuggestionEntries((prev) => {
            const next: Record<string, StoredSuggestionEntry> = {};
            for (const [k, v] of Object.entries(prev)) {
              if (activeByKey.get(k) === v.signature) next[k] = v;
            }
            snapshot.forEach((target, idx) => {
              if (activeByKey.get(target.rowKey) !== target.signature) return;
              const matched = items[idx];
              next[target.rowKey] = matched
                ? { signature: target.signature, suggestion: matched }
                : { signature: target.signature, error: true };
            });
            return next;
          });
        })
        .catch(() => {
          if (requestSeq !== suggestionSeqRef.current) return;
          const activeByKey = new Map(
            latestTargetsRef.current.map((item) => [
              item.rowKey,
              item.signature,
            ]),
          );
          setSuggestionEntries((prev) => {
            const next: Record<string, StoredSuggestionEntry> = {};
            for (const [k, v] of Object.entries(prev)) {
              if (activeByKey.get(k) === v.signature) next[k] = v;
            }
            snapshot.forEach((target) => {
              if (activeByKey.get(target.rowKey) !== target.signature) return;
              next[target.rowKey] = {
                signature: target.signature,
                error: true,
              };
            });
            return next;
          });
        });
    }, 200);

    return () => window.clearTimeout(timer);
  }, [
    canEvaluate,
    effectiveWarehouseId,
    initialRequestId,
    suggestReplenishment,
    suggestionScanKey,
  ]);

  const suggestionsByKey = useMemo<Record<string, LineSuggestionState>>(() => {
    const map: Record<string, LineSuggestionState> = {};
    if (!canEvaluate || !effectiveWarehouseId) return map;
    for (const target of validSuggestionTargets) {
      const entry = suggestionEntries[target.rowKey];
      if (!entry || entry.signature !== target.signature) {
        map[target.rowKey] = { loading: true };
      } else {
        map[target.rowKey] = {
          loading: false,
          suggestion: entry.suggestion,
          error: entry.error,
        };
      }
    }
    return map;
  }, [
    canEvaluate,
    effectiveWarehouseId,
    suggestionEntries,
    validSuggestionTargets,
  ]);

  const captureError = useCallback((cause: unknown) => {
    if (!cause || typeof cause !== "object") {
      return {} as RequestError;
    }
    const failure = cause as RequestError;
    if ("status" in failure || "data" in failure) {
      const invalid = failure.data?.details?.invalidLines;
      if (invalid?.length) {
        setInvalidLineNos(invalid.map((item) => item.lineNo));
      }
      return failure;
    }
    return failure;
  }, []);

  const sendPendingSave = async (request: PendingSave) => {
    const response = request.update
      ? await update(request.payload as UpdateReplenishmentInput).unwrap()
      : await create(request.payload as CreateReplenishmentInput).unwrap();
    if (!response?.data?.id || !response.data.workflowStatus) {
      throw new Error("Chưa nhận được kết quả lưu hợp lệ. Hãy thử lại.");
    }
    pending.current = null;
    setUncertain(false);
    message.success(
      request.submit
        ? "Đã gửi duyệt yêu cầu bổ sung."
        : initialData?.resubmit
          ? "Đã lưu và gửi lại yêu cầu bổ sung."
          : "Đã lưu yêu cầu bổ sung.",
    );
    onSaved({ id: response.data.id, status: response.data.workflowStatus });
  };

  const executeSave = async (
    values: DraftValues,
    submit: boolean,
    activeEvaluations: ReplenishmentEvaluation[],
  ) => {
    const payloadLines = values.lines.map((line, index) => {
      const evaluation = activeEvaluations[index];
      if (
        evaluation?.warningRequired &&
        (!line.independentNeedConfirmed || !line.independentNeedReason?.trim())
      ) {
        throw new Error(
          `Dòng ${index + 1}: cần xác nhận nhu cầu độc lập và giải trình.`,
        );
      }
      return {
        ...(line.id && { id: line.id }),
        productId: line.productId,
        enteredUnit: line.enteredUnit,
        ...(line.lotId && line.lotId.trim()
          ? { lotId: line.lotId.trim() }
          : {}),
        enteredQty: String(line.enteredQty),
        ...(line.reasonNote?.trim()
          ? { reasonNote: line.reasonNote.trim() }
          : line.id
            ? { reasonNote: null }
            : {}),
        source: line.source,
        ...(line.independentNeedConfirmed
          ? { independentNeedConfirmed: true }
          : {}),
        ...(line.independentNeedReason?.trim()
          ? {
              independentNeedReason: line.independentNeedReason.trim(),
            }
          : {}),
      };
    });

    const common = {
      warehouseId: values.warehouseId,
      neededOn: values.neededOn,
      triggerReason: values.triggerReason.trim(),
      ...(values.note?.trim() ? { note: values.note.trim() } : {}),
      lines: payloadLines,
    };

    pending.current = initialData
      ? {
          update: true,
          submit,
          payload: {
            ...common,
            id: initialData.id,
            expectedVersion: initialData.version,
            operationKey: crypto.randomUUID(),
          },
        }
      : {
          update: false,
          submit,
          payload: {
            ...common,
            creationKey: crypto.randomUUID(),
            action: submit ? "SUBMIT" : "SAVE_DRAFT",
          },
        };

    await sendPendingSave(pending.current);
  };

  const handleSave = async (submit: boolean) => {
    if (!canEvaluate || busy.current || productLookupPending.current) return;
    busy.current = true;
    setDialogValidated(false);
    setInvalidLineNos([]);
    try {
      if (!pending.current) {
        const errors = validateDraft(values, products, savedNeededOn);
        setHasValidated(true);
        setTouchedQuantities(Object.fromEntries(Object.entries(errors.lines).flatMap(([key, fields]) =>
          fields.enteredQty ? [[key, true]] : [],
        )));
        if (
          errors.selection ||
          Object.keys(errors.header).length ||
          Object.keys(errors.lines).length
        ) {
          focusFirstFieldError(editorRef.current);
          return;
        }
        const snapshot = {
          ...values,
          lines: values.lines.map((line) => ({
            ...line,
            enteredQty: normalizedDraftQuantity(
              line,
              products.find((product) => product.id === line.productId),
            ).enteredQty,
            source: sourceFor(line),
          })),
        };
        const checkedDraft = latestDraft.current;

        // Evaluate once per save: the form is complete here, so no half-filled line can fail the batch.
        const { data: activeEvaluations } = await evaluate({
          warehouseId: snapshot.warehouseId,
          neededOn: snapshot.neededOn,
          ...(initialData && { requestId: initialData.id }),
          lines: snapshot.lines.map((line) => ({
            productId: line.productId,
            source: line.source,
            ...(line.id && { id: line.id }),
            ...(line.enteredUnit && { enteredUnit: line.enteredUnit }),
            ...(line.enteredQty && { enteredQty: String(line.enteredQty) }),
            ...(line.lotId && line.lotId.trim()
              ? { lotId: line.lotId.trim() }
              : {}),
            ...(line.reasonNote?.trim()
              ? { reasonNote: line.reasonNote.trim() }
              : {}),
          })),
        }).unwrap();
        if (!Array.isArray(activeEvaluations))
          throw new Error("Chưa nhận được kết quả kiểm tra yêu cầu.");

        if (latestDraft.current !== checkedDraft) return;

        // Khi người dùng gửi hoặc lưu, nếu có yêu cầu mở trước đó hay nguồn vẫn còn theo logic API
        // thì hiển thị Dialog thông báo, yêu cầu xác nhận mới gửi hoặc lưu đi được.
        const warnings = checkEvaluationWarnings(
          snapshot.lines,
          activeEvaluations,
          products,
        );
        if (warnings.length > 0) {
          setSubmitWarnings(warnings);
          setPendingSubmitData({
            values: snapshot,
            evaluations: activeEvaluations,
            submit,
          });
          setConfirmSubmitOpen(true);
          return;
        }

        await executeSave(snapshot, submit, activeEvaluations);
      } else {
        await sendPendingSave(pending.current);
      }
    } catch (cause) {
      if (cause instanceof Error) {
        setUncertain(pending.current !== null);
        message.error(
          pending.current
            ? "Chưa nhận được kết quả lưu hợp lệ. Hãy thử lại."
            : cause.message,
        );
      } else {
        const failure = captureError(cause);
        const unknownOutcome = uncertainCommand(failure);
        setUncertain(unknownOutcome && pending.current !== null);
        if (!unknownOutcome) pending.current = null;
        if (commandConflict(failure)) {
          setConfirmSubmitOpen(false);
          setPendingSubmitData(null);
          onVersionConflict?.();
          message.warning("Đề nghị đã thay đổi. Kiểm tra lại dữ liệu nguồn trước khi lưu.");
        }
      }
    } finally {
      busy.current = false;
    }
  };

  const handleUpdateIndependentNeed = (
    lineIndex: number,
    confirmed: boolean,
    reason: string,
  ) => {
    setSubmitWarnings((prev) =>
      prev.map((item) =>
        item.lineIndex === lineIndex
          ? {
              ...item,
              independentNeedConfirmed: confirmed,
              independentNeedReason: reason,
            }
          : item,
      ),
    );

    if (pending.current) return;
    if (pendingSubmitData) {
      const updatedLines = [...pendingSubmitData.values.lines];
      if (updatedLines[lineIndex]) {
        updatedLines[lineIndex] = {
          ...updatedLines[lineIndex],
          independentNeedConfirmed: confirmed,
          independentNeedReason: reason,
        };
      }
      setPendingSubmitData({
        ...pendingSubmitData,
        values: {
          ...pendingSubmitData.values,
          lines: updatedLines,
        },
      });
    }

    const next = {
      ...draft,
      lines: draft.lines.map((line, index) =>
        index === lineIndex
          ? {
              ...line,
              independentNeedConfirmed: confirmed,
              independentNeedReason: reason,
            }
          : line,
      ),
    };
    latestDraft.current = next;
    setDraft(next);
  };

  const handleConfirmSubmitFromDialog = async () => {
    if (!pendingSubmitData || busy.current) return;
    setDialogValidated(false);
    setInvalidLineNos([]);

    setDialogValidated(true);
    if (
      !pending.current &&
      submitWarnings.some((item) =>
        Object.values(independentNeedErrors(item)).some(Boolean),
      )
    ) {
      focusFirstFieldError();
      return;
    }

    busy.current = true;
    try {
      if (pending.current) {
        await sendPendingSave(pending.current);
      } else {
        await executeSave(
          pendingSubmitData.values,
          pendingSubmitData.submit,
          pendingSubmitData.evaluations,
        );
      }
      setConfirmSubmitOpen(false);
      setPendingSubmitData(null);
      setDialogValidated(false);
    } catch (cause) {
      if (cause instanceof Error) {
        setUncertain(pending.current !== null);
        const failure = pending.current
          ? "Chưa nhận được kết quả lưu hợp lệ. Hãy thử lại."
          : cause.message;
        message.error(failure);
      } else {
        const failure = captureError(cause);
        const unknownOutcome = uncertainCommand(failure);
        setUncertain(unknownOutcome && pending.current !== null);
        if (!unknownOutcome) pending.current = null;
        if (commandConflict(failure)) {
          setConfirmSubmitOpen(false);
          setPendingSubmitData(null);
          onVersionConflict?.();
          message.warning("Đề nghị đã thay đổi. Kiểm tra lại dữ liệu nguồn trước khi lưu.");
        }
      }
    } finally {
      busy.current = false;
    }
  };

  const handleCancelSubmitDialog = () => {
    if (busy.current || uncertain) return;
    setConfirmSubmitOpen(false);
    setPendingSubmitData(null);
    setDialogValidated(false);
  };

  const canAddProduct = (productId: string) => {
    if (
      busy.current ||
      uncertain ||
      confirmSubmitOpen ||
      productLookupPending.current
    )
      return false;
    const currentLines = latestDraft.current.lines;
    if (currentLines.length >= 100) {
      message.warning("Một yêu cầu tối đa 100 dòng hàng.");
      return false;
    }
    if (currentLines.some((line) => line.productId === productId)) {
      message.warning("Sản phẩm đã có trong danh sách yêu cầu.");
      return false;
    }
    return true;
  };

  const addProductToDraft = (product: ReplenishmentOptionProduct) => {
    const currentDraft = latestDraft.current;
    const currentLines = currentDraft.lines;
    const isSingleEmptyLine =
      currentLines.length === 1 && !currentLines[0]?.productId;

    const defaultUnit = product.units?.[0]?.code || product.baseUnit || "Viên";

    const newLine: DraftLine = {
      _rowKey: `row-${++rowKeySeq.current}`,
      productId: product.id,
      enteredUnit: defaultUnit,
      sourceChoice: "MANUAL_OTHER",
      enteredQty: "",
      reasonNote: "",
    };

    changeDraft({
      ...currentDraft,
      lines: isSingleEmptyLine ? [newLine] : [...currentLines, newLine],
    });
  };

  const loadSelectedProduct = async (productId: string) => {
    if (!canAddProduct(productId)) return;
    productLookupPending.current = true;
    setLoadingProduct(true);
    setFailedProductId(undefined);
    try {
      const { data } = await loadProduct(productId).unwrap();
      setSelectedProducts((products) => ({ ...products, [productId]: data }));
      addProductToDraft(data);
    } catch {
      setFailedProductId(productId);
    } finally {
      productLookupPending.current = false;
      setLoadingProduct(false);
    }
  };

  if (!canEvaluate) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Bạn không có đủ quyền để lập hoặc sửa yêu cầu bổ sung."
      />
    );
  }

  return (
    <>
      <div ref={editorRef} className="space-y-4 md:space-y-6">
        {uncertain && (
          <Alert
            type="warning"
            message="Chưa xác định được kết quả lần lưu. Giữ nguyên biểu mẫu và thử lại đúng lần gửi này."
            showIcon
          />
        )}

        {/* Responsive 2-column layout: Left (Search + Table) vs Right (Thông tin yêu cầu) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 md:gap-6 items-start">
          {/* Cột chính bên trái: Tìm kiếm sản phẩm + Bảng danh sách */}
          <section className="xl:col-span-8 2xl:col-span-9 min-w-0">
            <Card className="bg-white shadow-2xs border-border-divider">
              <div className="border-b border-border-divider pb-3 mb-4">
                <h3 className="text-base font-semibold text-text-main">
                  Danh sách sản phẩm
                </h3>
              </div>

              <div className="space-y-4">
                {/* Thanh tìm kiếm sản phẩm phía trên */}
                <ReplenishmentProductSearch
                  products={initialData ? products : undefined}
                  loading={loadingOptions}
                  disabled={
                    initialData ? saving || uncertain : locked || loadingProduct
                  }
                  onSelectProduct={(product) => {
                    if (!initialData) void loadSelectedProduct(product.id);
                    else if (canAddProduct(product.id))
                      addProductToDraft(product);
                  }}
                />
                {loadingProduct && (
                  <p role="status" className="text-sm text-text-secondary">
                    Đang tải thông tin sản phẩm…
                  </p>
                )}
                {failedProductId && (
                  <div className="flex items-center gap-2 text-sm text-text-secondary">
                    <span role="status">Không thể thêm sản phẩm</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={locked}
                      onClick={() => void loadSelectedProduct(failedProductId)}
                    >
                      Thử lại
                    </Button>
                  </div>
                )}

                <FieldError error={errors?.selection} />
                {/* Bảng sản phẩm với Double Scroll (cuộn ngang kép) và cuộn dọc */}
                {initialData && loadingOptions && products.length === 0 ? (
                  <TableSkeleton
                    rows={4}
                    columns={5}
                    ariaLabel="Đang tải danh mục sản phẩm và kho"
                  />
                ) : (
                  <ReplenishmentProductTable
                    lines={lines}
                    products={products}
                    sources={sources}
                    warehouseId={effectiveWarehouseId}
                    requestId={initialData?.id}
                    authorized={authorized}
                    disabled={locked}
                    invalidLineNos={invalidLineNos}
                    suggestionsByKey={suggestionsByKey}
                    errors={lineErrors}
                    onQtyBlur={(key) => {
                      const line = lines.find((item, index) => (item._rowKey ?? item.id ?? String(index)) === key);
                      const product = products.find((item) => item.id === line?.productId);
                      setTouchedQuantities((state) => ({
                        ...state,
                        [key]: Boolean(line && normalizedDraftQuantity(line, product).error),
                      }));
                    }}
                    onChange={(next) => {
                      setTouchedQuantities(state => Object.fromEntries(next.flatMap((line, index) => {
                        const key = line._rowKey ?? line.id ?? String(index);
                        const wasTouched = state[key] &&
                          normalizedDraftQuantity(line, products.find(product => product.id === line.productId)).error;
                        return wasTouched ? [[key, true]] : [];
                      })));
                      changeDraft({ ...draft, lines: next });
                    }}
                  />
                )}
              </div>
            </Card>
          </section>

          {/* Cột phụ bên phải: Thông tin yêu cầu & Thao tác */}
          <aside className="xl:col-span-4 2xl:col-span-3 min-w-0">
            <ReplenishmentSidebarInfo
              warehouses={warehouses}
              loadingOptions={loadingOptions}
              loadingProduct={loadingProduct}
              evaluating={evaluating}
              saving={saving}
              uncertain={uncertain}
              isInitialData={Boolean(initialData)}
              resubmit={initialData?.resubmit}
              values={values}
              errors={errors?.header}
              disabled={locked}
              onChange={(patch) => changeDraft({ ...draft, ...patch })}
              onSave={(submit) => void handleSave(submit)}
              onCancel={onCancel}
            />
          </aside>
        </div>
      </div>

      {/* Dialog xác nhận khi gửi hoặc lưu nếu có yêu cầu mở trước đó hoặc nguồn vẫn còn */}
      <Dialog
        open={confirmSubmitOpen}
        onClose={handleCancelSubmitDialog}
        title={
          <div className="flex items-center gap-2 text-warning font-semibold">
            <WarningOutlined className="text-warning text-lg" />
            <span>
              {pendingSubmitData?.submit
                ? "Cần xác nhận trước khi gửi duyệt"
                : "Cần xác nhận trước khi lưu"}
            </span>
          </div>
        }
        width={720}
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 sm:gap-3 pt-3 border-t border-border-divider sm:justify-end">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={saving || uncertain}
              onClick={handleCancelSubmitDialog}
              className="w-full sm:w-auto"
            >
              Hủy
            </Button>
            <Button
              className="w-full sm:w-auto bg-brand-primary text-white hover:bg-brand-primary/90"
              leftIcon={<CheckOutlined />}
              loading={saving}
              onClick={() => void handleConfirmSubmitFromDialog()}
            >
              {uncertain
                ? "Thử lại"
                : pendingSubmitData?.submit
                  ? "Gửi duyệt"
                  : initialData
                    ? initialData.resubmit
                      ? "Lưu và gửi lại"
                      : "Lưu"
                    : "Lưu nháp"}
            </Button>
          </div>
        }
      >
        <div className="py-2">
          <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1">
            {uncertain && (
              <Alert
                type="warning"
                showIcon
                message="Chưa xác định được kết quả lưu. Hãy thử lại cùng lần gửi."
              />
            )}
            <Alert
              type="warning"
              showIcon
              message="Một số mặt hàng có thể đã đủ tồn kho hoặc đã có nguồn bổ sung."
            />

            {submitWarnings.map((item) => {
              const { confirmed, reason } = dialogValidated
                ? independentNeedErrors(item)
                : {};
              const hasOpenRequest = item.warnings?.includes("OPEN_REQUEST");
              const hasIncomingPo = item.warnings?.includes("INCOMING_PO");
              const hasStockSufficient =
                item.warnings?.includes("STOCK_SUFFICIENT");
              const qty = (value: string | number) =>
                `${value}${item.baseUnit ? ` ${item.baseUnit}` : ""}`;
              const statusMap: Record<string, string> = {
                DRAFT: "Bản nháp",
                SUBMITTED: "Chờ duyệt",
                APPROVED: "Đã duyệt",
                OPEN: "Chờ nhận",
                PARTIAL: "Nhận một phần",
                COMPLETED: "Đã nhận đủ",
                CLOSED: "Đã đóng",
                CANCELLED: "Đã hủy",
              };

              return (
                <section
                  key={item.lineIndex}
                  className="rounded-md border border-border-divider p-4 space-y-4 text-sm"
                >
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-semibold text-text-main break-words">
                      Dòng {item.lineIndex + 1}: {item.productName}
                    </h3>
                    <Tag className="font-mono text-sm m-0 shrink-0">{item.sku}</Tag>
                  </header>

                  {hasOpenRequest && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-warning-text font-medium">
                        <WarningOutlined />
                        <span>Đã có đề nghị nhập khác cho sản phẩm này</span>
                      </div>
                      {item.relatedRequests.length > 0 ? (
                        <ul className="list-disc pl-10 text-text-secondary space-y-1 tabular-nums">
                          {item.relatedRequests.map((rr) => (
                            <li key={`${rr.id}-${rr.qtyBase}`}>
                              <strong className="text-text-main">
                                {rr.documentNo}
                              </strong>
                              : {qty(rr.qtyBase)} (
                              {statusMap[rr.workflowStatus] ||
                                rr.workflowStatus}
                              )
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pl-6 text-text-secondary">
                          Chi tiết các phiếu khác nằm ngoài phạm vi quyền của
                          bạn.
                        </p>
                      )}
                    </div>
                  )}

                  {hasIncomingPo && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-warning-text font-medium">
                        <WarningOutlined />
                        <span>Đã có đơn mua hàng chưa nhận đủ</span>
                      </div>
                      <p className="pl-6 text-text-secondary tabular-nums">
                        Tổng lượng đang về:{" "}
                        <strong className="text-text-main">
                          {qty(item.incomingQtyBase)}
                        </strong>
                      </p>
                      {item.incomingPurchaseOrders.length > 0 && (
                        <ul className="list-disc pl-10 text-text-secondary space-y-1 tabular-nums">
                          {item.incomingPurchaseOrders.map((po) => (
                            <li key={`${po.id}-${po.outstandingQtyBase}`}>
                              <strong className="text-text-main">
                                {po.documentNo}
                              </strong>
                              : còn thiếu {qty(po.outstandingQtyBase)} (
                              {statusMap[po.workflowStatus] ||
                                po.workflowStatus}
                              )
                              {po.expectedOn
                                ? `, dự kiến ${po.expectedOn.slice(0, 10)}`
                                : ", chưa có ngày dự kiến"}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {hasStockSufficient && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-text-main font-medium">
                        <InfoCircleOutlined />
                        <span>Tồn kho hiện tại đã đáp ứng</span>
                      </div>
                      <div className="pl-6 text-text-secondary space-y-1 tabular-nums">
                        <p>
                          Tồn khả dụng:{" "}
                          <strong className="text-text-main">
                            {qty(item.availableQtyBase)}
                          </strong>
                        </p>
                        {item.minimumQtyBase != null &&
                        exactOrZero(item.minimumQtyBase).gt(0) ? (
                          <p>
                            Mức tồn tối thiểu:{" "}
                            <strong className="text-text-main">
                              {qty(item.minimumQtyBase)}
                            </strong>{" "}
                            (tồn khả dụng đang không thấp hơn mức này)
                          </p>
                        ) : item.enteredQty ? (
                          <p>
                            Lượng đề nghị:{" "}
                            <strong className="text-text-main">
                              {formatDecimalNumber(item.enteredQty)}{" "}
                              {item.enteredUnit || ""}
                            </strong>{" "}
                            {item.enteredQtyConversions &&
                              `(${item.enteredQtyConversions}) `}
                            (tồn khả dụng đã đủ cho lượng này)
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {exactOrZero(item.otherWarehouseAvailableQtyBase).gt(0) && (
                    <p className="text-text-secondary tabular-nums">
                      Kho khác còn khả dụng:{" "}
                      <strong className="text-text-main">
                        {qty(item.otherWarehouseAvailableQtyBase)}
                      </strong>
                    </p>
                  )}

                  {item.warningRequired && (
                    <div className="rounded-md border border-warning-border bg-warning-bg/40 p-4 space-y-3">
                      <FieldError error={confirmed}>
                        {(aria) => (
                          <Checkbox
                            {...aria}
                            disabled={saving || uncertain}
                            checked={Boolean(item.independentNeedConfirmed)}
                            onChange={(e) =>
                              handleUpdateIndependentNeed(
                                item.lineIndex,
                                e.target.checked,
                                item.independentNeedReason || "",
                              )
                            }
                          >
                            <span className="font-medium">
                              Tôi xác nhận đây là nhu cầu bổ sung độc lập
                            </span>
                          </Checkbox>
                        )}
                      </FieldError>
                      <div className="space-y-1">
                        <label className="block text-sm text-text-secondary">
                          Lý do bổ sung{" "}
                          <span className="text-text-error">*</span>
                        </label>
                        <FieldError error={reason}>
                          {(aria) => (
                            <Input.TextArea
                              {...aria}
                              aria-label="Lý do bổ sung độc lập"
                              status={reason ? "error" : undefined}
                              disabled={saving || uncertain}
                              rows={2}
                              maxLength={2000}
                              value={item.independentNeedReason || ""}
                              onChange={(e) =>
                                handleUpdateIndependentNeed(
                                  item.lineIndex,
                                  Boolean(item.independentNeedConfirmed),
                                  e.target.value,
                                )
                              }
                              placeholder="Ví dụ: có đơn hàng mới của khách, tồn hiện tại đã được giữ chỗ..."
                            />
                          )}
                        </FieldError>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </Dialog>
    </>
  );
}

export default ReplenishmentDraftEditor;
