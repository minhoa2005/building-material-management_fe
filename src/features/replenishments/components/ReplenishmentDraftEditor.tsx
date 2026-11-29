import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckOutlined, CloseOutlined, InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Card, Checkbox, Dialog, Form, Input, TableSkeleton, message, Tag } from '@shared/ui';
import {
  useCreateReplenishmentMutation,
  useEvaluateReplenishmentMutation,
  useGetReplenishmentLotOptionsInfiniteQuery,
  useGetReplenishmentOptionsQuery,
  useSuggestReplenishmentMutation,
  useUpdateReplenishmentMutation,
} from '../api/replenishmentsApi';
import type {
  CreateReplenishmentInput,
  CreateReplenishmentLineInput,
  LineSuggestionState,
  ReplenishmentEvaluation,
  ReplenishmentLineSuggestion,
  ReplenishmentOptionProduct,
  ReplenishmentSourceInput,
  UpdateReplenishmentInput,
} from '../replenishmentTypes';
import {
  formatDecimalNumber,
  normalizeQuantity,
  quantityBreakdown,
  replenishmentDateInput,
} from './replenishmentUtils';
import { ReplenishmentProductSearch } from './ReplenishmentProductSearch';
import { ReplenishmentProductTable } from './ReplenishmentProductTable';
import { ReplenishmentSidebarInfo } from './ReplenishmentSidebarInfo';

interface DraftLine extends CreateReplenishmentLineInput {
  id?: string;
  _rowKey?: string;
  sourceChoice?: string;
}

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

interface DraftValues {
  warehouseId: string;
  neededOn: string;
  triggerReason: string;
  note?: string;
  lines: DraftLine[];
}

interface Props {
  initialData?: DraftValues & { id: string; version: number };
  onSaved: (result: { id: string; status: string }) => void;
  onCancel: () => void;
}

interface PendingSave {
  payload: CreateReplenishmentInput | UpdateReplenishmentInput;
  update: boolean;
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
  warnings: Array<'OPEN_REQUEST' | 'INCOMING_PO' | 'STOCK_SUFFICIENT'>;
  warningRequired: boolean;
  independentNeedConfirmed?: boolean;
  independentNeedReason?: string;
  availableQtyBase: string;
  minimumQtyBase: string | null;
  targetQtyBase: string | null;
  pendingRequestQtyBase: string;
  relatedRequests: Array<{ id: string; documentNo: string; workflowStatus: string; qtyBase: string }>;
  incomingQtyBase: string;
  incomingPurchaseOrders: Array<{ id: string; documentNo: string; workflowStatus: string; expectedOn: string | null; outstandingQtyBase: string }>;
  otherWarehouseAvailableQtyBase: string;
  restrictedOtherWarehouseQtyBase: string;
  otherWarehouseOptions: Array<{ warehouseId: string; qtyBase: string }>;
  enteredQty?: string;
  enteredUnit?: string;
  baseUnit?: string;
  enteredQtyConversions?: string | null;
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

    if (evalItem.warningRequired || (evalItem.warnings && evalItem.warnings.length > 0)) {
      const unit = product?.units?.find((u) => u.code === line.enteredUnit);
      const isBase = unit ? unit.code === product?.baseUnit : false;
      const norm = unit
        ? normalizeQuantity(
            line.enteredQty,
            { ...unit, isBase },
            product?.wholeBaseUnits,
          )
        : null;
      // No lot data here: an empty lot skips carton units rather than guess their size.
      const enteredQtyConversions =
        norm && !norm.error && Number(norm.qtyBase) > 0
          ? quantityBreakdown(
              norm.qtyBase,
              product?.units,
              line.lotId ? null : undefined,
              product?.wholeBaseUnits,
            )
          : null;
      warnings.push({
        lineIndex: index,
        productName: product?.name || `Sản phẩm ${index + 1}`,
        sku: product?.sku || '---',
        warnings: evalItem.warnings || [],
        warningRequired: Boolean(evalItem.warningRequired),
        independentNeedConfirmed: line.independentNeedConfirmed || false,
        independentNeedReason: line.independentNeedReason || '',
        availableQtyBase: evalItem.availableQtyBase,
        minimumQtyBase: evalItem.minimumQtyBase ?? null,
        targetQtyBase: evalItem.targetQtyBase ?? null,
        pendingRequestQtyBase: evalItem.pendingRequestQtyBase,
        relatedRequests: evalItem.relatedRequests || [],
        incomingQtyBase: evalItem.incomingQtyBase,
        incomingPurchaseOrders: evalItem.incomingPurchaseOrders || [],
        otherWarehouseAvailableQtyBase: evalItem.otherWarehouseAvailableQtyBase,
        restrictedOtherWarehouseQtyBase: evalItem.restrictedOtherWarehouseQtyBase,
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

const localDate = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

const sourceChoice = (source?: ReplenishmentSourceInput) =>
  source?.documentId
    ? `${source.documentType || 'stocktakes'}:${source.documentId}:${source.itemId || ''}`
    : source?.triggerType || 'MANUAL_OTHER';

export function ReplenishmentDraftEditor({ initialData, onSaved, onCancel }: Props) {
  const authorized = useHasPermission(
    initialData ? 'replenishment_request:update' : 'replenishment_request:create',
  );
  const canRead = useHasPermission('replenishment_request:read');
  const canEvaluate = authorized && (!initialData || canRead);

  const [form] = Form.useForm<DraftValues>();
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitWarnings, setSubmitWarnings] = useState<EvaluationWarningItem[]>([]);
  const [pendingSubmitData, setPendingSubmitData] = useState<{
    values: DraftValues;
    evaluations: ReplenishmentEvaluation[];
    submit: boolean;
  } | null>(null);
  const [dialogError, setDialogError] = useState('');
  const [invalidLineNos, setInvalidLineNos] = useState<number[]>([]);
  const pending = useRef<PendingSave | null>(null);
  const busy = useRef(false);

  // Pre-query for lot options to ensure hook subscription and skip initial state
  useGetReplenishmentLotOptionsInfiniteQuery(
    { productId: '', warehouseId: '', requestId: initialData?.id },
    { skip: true },
  );

  const { data: options, isLoading: loadingOptions } = useGetReplenishmentOptionsQuery(
    { mode: 'CREATE', requestId: initialData?.id },
    { skip: !authorized },
  );

  const [create, { isLoading: creating }] = useCreateReplenishmentMutation();
  const [update, { isLoading: updating }] = useUpdateReplenishmentMutation();
  const [evaluate, { isLoading: evaluating }] = useEvaluateReplenishmentMutation();
  const [suggestReplenishment] = useSuggestReplenishmentMutation();
  const saving = creating || updating;

  const [suggestionEntries, setSuggestionEntries] = useState<Record<string, StoredSuggestionEntry>>({});
  const rowKeySeq = useRef(0);
  const suggestionSeqRef = useRef(0);
  const requestedSignaturesRef = useRef<Map<string, string>>(new Map());
  const latestTargetsRef = useRef<SuggestionTarget[]>([]);

  const products = options?.data?.products || [];
  const sources = useMemo(() => options?.data?.sources || [], [options?.data?.sources]);
  const warehouses = options?.data?.warehouses || [];

  const defaultWarehouseId = warehouses[0]?.id;
  // Initialize the warehouse only when options arrive and the field is still empty.
  useEffect(() => {
    if (!initialData && defaultWarehouseId && !form.getFieldValue('warehouseId')) {
      form.setFieldsValue({ warehouseId: defaultWarehouseId });
    }
  }, [defaultWarehouseId, form, initialData]);

  const watchedLines: DraftLine[] | undefined = Form.useWatch('lines', form);
  const lines: DraftLine[] = useMemo(() => {
    const storeLines: DraftLine[] = form.getFieldValue('lines') || [];
    if (!watchedLines) return storeLines;
    return watchedLines.map((line, index) => ({
      ...(storeLines[index] || {}),
      ...(line || {}),
    }));
  }, [form, watchedLines]);
  const warehouseId = Form.useWatch('warehouseId', form);
  const effectiveWarehouseId = warehouseId || form.getFieldValue('warehouseId');

  const sourceFor = useCallback((line: DraftLine): ReplenishmentSourceInput => {
    if (
      line.source &&
      line.source.triggerType &&
      (line.sourceChoice === undefined ||
        line.sourceChoice === sourceChoice(line.source) ||
        (line.source.documentId && line.sourceChoice.includes(line.source.documentId)))
    ) {
      const { triggerType, documentType, documentId, itemId, version } = line.source;
      return {
        triggerType,
        ...(documentType && { documentType }),
        ...(documentId && { documentId }),
        ...(itemId && { itemId }),
        ...(version && { version }),
      };
    }
    if (line.sourceChoice === 'MANUAL_OTHER' || !line.sourceChoice) return { triggerType: 'MANUAL_OTHER' };
    if (line.sourceChoice === 'STOCK_THRESHOLD') return { triggerType: 'STOCK_THRESHOLD' };

    const selected = sources
      .flatMap((doc) => doc.items.map((item) => ({ doc, item })))
      .find(
        ({ doc, item }) =>
          `${doc.documentType}:${doc.id}:${doc.documentType === 'stocktakes' ? '' : item.id}` ===
          line.sourceChoice,
      );

    if (!selected) {
      return { triggerType: 'MANUAL_OTHER' };
    }

    const { doc, item } = selected;
    return {
      triggerType: doc.documentType === 'stocktakes' ? 'STOCKTAKE_LOW_STOCK' : 'SALES_SHORTAGE',
      documentType: doc.documentType,
      documentId: doc.id,
      ...(doc.documentType !== 'stocktakes' && { itemId: item.id }),
      version: doc.version,
    };
  }, [sources]);

  const validSuggestionTargets = useMemo<SuggestionTarget[]>(() => {
    if (!effectiveWarehouseId) return [];
    const targets: SuggestionTarget[] = [];
    lines.forEach((line, index) => {
      if (!line?.productId) return;
      const rowKey = line._rowKey || line.id || `line-${index}`;
      const source = sourceFor(line);
      const sourceKey = `${source.triggerType}|${source.documentType ?? ''}|${source.documentId ?? ''}|${source.itemId ?? ''}|${source.version ?? ''}`;
      const signature = `${effectiveWarehouseId}|${line.productId}|${sourceKey}`;
      targets.push({ rowKey, productId: line.productId, source, signature });
    });
    return targets;
  }, [effectiveWarehouseId, lines, sourceFor]);

  const suggestionScanKey = useMemo(
    () => validSuggestionTargets.map((item) => `${item.rowKey}=${item.signature}`).join(';'),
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
      (item) => requestedSignaturesRef.current.get(item.rowKey) !== item.signature,
    );
    if (!needsFetch) return;

    const requestSeq = ++suggestionSeqRef.current;
    const snapshot = currentTargets;

    const timer = window.setTimeout(() => {
      const nextRequested = new Map<string, string>();
      snapshot.forEach((item) => nextRequested.set(item.rowKey, item.signature));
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
            latestTargetsRef.current.map((item) => [item.rowKey, item.signature]),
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
            latestTargetsRef.current.map((item) => [item.rowKey, item.signature]),
          );
          setSuggestionEntries((prev) => {
            const next: Record<string, StoredSuggestionEntry> = {};
            for (const [k, v] of Object.entries(prev)) {
              if (activeByKey.get(k) === v.signature) next[k] = v;
            }
            snapshot.forEach((target) => {
              if (activeByKey.get(target.rowKey) !== target.signature) return;
              next[target.rowKey] = { signature: target.signature, error: true };
            });
            return next;
          });
        });
    }, 200);

    return () => window.clearTimeout(timer);
  }, [canEvaluate, effectiveWarehouseId, initialRequestId, suggestReplenishment, suggestionScanKey]);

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
  }, [canEvaluate, effectiveWarehouseId, suggestionEntries, validSuggestionTargets]);

  const invalidateEvaluation = () => setInvalidLineNos([]);

  const captureError = useCallback((cause: unknown) => {
    if (!cause || typeof cause !== 'object' || 'errorFields' in cause) {
      return {} as RequestError;
    }
    const failure = cause as RequestError;
    if ('status' in failure || 'data' in failure) {
      setError(failure.data?.message || 'Không thể xử lý yêu cầu. Kiểm tra kết nối và thử lại.');
      const invalid = failure.data?.details?.invalidLines;
      if (invalid?.length) {
        setInvalidLineNos(invalid.map((item) => item.lineNo));
      }
      return failure;
    }
    return failure;
  }, []);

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
        throw new Error(`Dòng ${index + 1}: cần xác nhận nhu cầu độc lập và giải trình.`);
      }
      return {
        ...(line.id && { id: line.id }),
        productId: line.productId,
        enteredUnit: line.enteredUnit,
        ...(line.lotId && line.lotId.trim() ? { lotId: line.lotId.trim() } : {}),
        enteredQty: String(line.enteredQty),
        ...(line.reasonNote?.trim() ? { reasonNote: line.reasonNote.trim() } : line.id ? { reasonNote: null } : {}),
        source: sourceFor(line),
        ...(line.independentNeedConfirmed ? { independentNeedConfirmed: true } : {}),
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
          payload: {
            ...common,
            id: initialData.id,
            expectedVersion: initialData.version,
            operationKey: crypto.randomUUID(),
          },
        }
      : {
          update: false,
          payload: {
            ...common,
            creationKey: crypto.randomUUID(),
            action: submit ? 'SUBMIT' : 'SAVE_DRAFT',
          },
        };

    const request = pending.current;
    const response = request.update
      ? await update(request.payload as UpdateReplenishmentInput).unwrap()
      : await create(request.payload as CreateReplenishmentInput).unwrap();

    pending.current = null;
    setUncertain(false);
    message.success(submit ? 'Đã gửi duyệt yêu cầu bổ sung.' : 'Đã lưu yêu cầu bổ sung.');
    onSaved({ id: response.data.id, status: response.data.workflowStatus });
  };

  const handleSave = async (submit: boolean) => {
    if (!canEvaluate || busy.current) return;
    busy.current = true;
    setError('');
    setDialogError('');
    setInvalidLineNos([]);
    try {
      if (!pending.current) {
        const values = await form.validateFields();
        if (!values.lines?.length) {
          setError('Vui lòng thêm ít nhất một sản phẩm vào danh sách yêu cầu.');
          return;
        }

        // Evaluate once per save: the form is complete here, so no half-filled line can fail the batch.
        const { data: activeEvaluations } = await evaluate({
          warehouseId: values.warehouseId,
          neededOn: values.neededOn,
          ...(initialData && { requestId: initialData.id }),
          lines: values.lines.map((line) => ({
            productId: line.productId,
            source: sourceFor(line),
            ...(line.id && { id: line.id }),
            ...(line.enteredUnit && { enteredUnit: line.enteredUnit }),
            ...(line.enteredQty && { enteredQty: String(line.enteredQty) }),
            ...(line.lotId && line.lotId.trim() ? { lotId: line.lotId.trim() } : {}),
            ...(line.reasonNote?.trim() ? { reasonNote: line.reasonNote.trim() } : {}),
          })),
        }).unwrap();

        // Khi người dùng gửi hoặc lưu, nếu có yêu cầu mở trước đó hay nguồn vẫn còn theo logic API
        // thì hiển thị Dialog thông báo, yêu cầu xác nhận mới gửi hoặc lưu đi được.
        const warnings = checkEvaluationWarnings(values.lines, activeEvaluations, products);
        if (warnings.length > 0) {
          setSubmitWarnings(warnings);
          setPendingSubmitData({ values, evaluations: activeEvaluations, submit });
          setConfirmSubmitOpen(true);
          return;
        }

        // Nếu không có cảnh báo nào, kiểm tra giải trình độc lập (nếu có warningRequired)
        for (let i = 0; i < values.lines.length; i++) {
          const line = values.lines[i];
          const evaluation = activeEvaluations[i];
          if (
            evaluation?.warningRequired &&
            (!line.independentNeedConfirmed || !line.independentNeedReason?.trim())
          ) {
            throw new Error(`Dòng ${i + 1}: cần xác nhận nhu cầu độc lập và giải trình.`);
          }
        }

        await executeSave(values, submit, activeEvaluations);
      } else {
        const request = pending.current;
        const response = request.update
          ? await update(request.payload as UpdateReplenishmentInput).unwrap()
          : await create(request.payload as CreateReplenishmentInput).unwrap();

        pending.current = null;
        setUncertain(false);
        message.success('Đã lưu yêu cầu bổ sung.');
        onSaved({ id: response.data.id, status: response.data.workflowStatus });
      }
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) {
        // Lỗi kiểm tra form từ Ant Design Form (nhập thiếu hoặc sai trường dữ liệu).
        // Form.Item đã tự hiển thị thông báo lỗi bên dưới từng ô nhập.
        return;
      }
      if (cause instanceof Error) {
        setError(cause.message);
      } else {
        const failure = captureError(cause);
        const unknownOutcome =
          !failure.status || typeof failure.status === 'string' || failure.status >= 500;
        setUncertain(unknownOutcome && pending.current !== null);
        if (!unknownOutcome) pending.current = null;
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
          ? { ...item, independentNeedConfirmed: confirmed, independentNeedReason: reason }
          : item,
      ),
    );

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

    form.setFieldValue(['lines', lineIndex, 'independentNeedConfirmed'], confirmed);
    form.setFieldValue(['lines', lineIndex, 'independentNeedReason'], reason);
  };

  const handleConfirmSubmitFromDialog = async () => {
    if (!pendingSubmitData || busy.current) return;
    setDialogError('');
    setInvalidLineNos([]);

    // Kiểm tra các dòng yêu cầu giải trình nhu cầu độc lập
    for (const item of submitWarnings) {
      if (item.warningRequired) {
        if (!item.independentNeedConfirmed || !item.independentNeedReason?.trim()) {
          setDialogError(
            `Dòng ${item.lineIndex + 1} (${item.productName}): Vui lòng xác nhận nhu cầu độc lập và nhập lý do giải trình.`,
          );
          return;
        }
      }
    }

    busy.current = true;
    setError('');
    try {
      await executeSave(
        pendingSubmitData.values,
        pendingSubmitData.submit,
        pendingSubmitData.evaluations,
      );
      setConfirmSubmitOpen(false);
      setPendingSubmitData(null);
      setDialogError('');
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'errorFields' in cause) {
        return;
      }
      if (cause instanceof Error) {
        setError(cause.message);
        setDialogError(cause.message);
      } else {
        const failure = captureError(cause);
        setDialogError(failure.data?.message || 'Không thể xử lý yêu cầu. Kiểm tra kết nối và thử lại.');
      }
    } finally {
      busy.current = false;
    }
  };

  const handleCancelSubmitDialog = () => {
    setConfirmSubmitOpen(false);
    setPendingSubmitData(null);
    setDialogError('');
  };

  const handleAddProduct = (product: ReplenishmentOptionProduct) => {
    const currentLines: DraftLine[] = form.getFieldValue('lines') || [];
    if (currentLines.length >= 100) {
      message.warning('Một yêu cầu tối đa 100 dòng hàng.');
      return;
    }
    // If the only line in the table is an unassigned empty placeholder, replace it
    const isSingleEmptyLine = currentLines.length === 1 && !currentLines[0]?.productId;

    const defaultUnit = product.units?.[0]?.code || product.baseUnit || 'Viên';

    const newLine: DraftLine = {
      _rowKey: `row-${++rowKeySeq.current}`,
      productId: product.id,
      enteredUnit: defaultUnit,
      sourceChoice: 'MANUAL_OTHER',
      enteredQty: '',
      reasonNote: '',
    };

    if (isSingleEmptyLine) {
      form.setFieldsValue({ lines: [newLine] });
    } else {
      form.setFieldsValue({ lines: [...currentLines, newLine] });
    }
    if (!form.getFieldValue('warehouseId') && warehouses.length > 0) {
      form.setFieldsValue({ warehouseId: warehouses[0].id });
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
      <Form
        form={form}
        layout="vertical"
        disabled={saving || uncertain}
        initialValues={
          initialData
            ? {
                ...initialData,
                neededOn: replenishmentDateInput(initialData.neededOn),
                lines: initialData.lines.map((line, index) => {
                  const srcRecord = line.source as Record<string, unknown> | undefined;
                  const docNo =
                    ((srcRecord?.references as Array<{ document?: { documentNo?: string } }>)?.[0]?.document?.documentNo) ||
                    (typeof srcRecord?.documentNo === 'string' ? srcRecord.documentNo : undefined) ||
                    (line.source?.documentId ? `CT-${line.source.documentId.slice(-6)}` : undefined);
                  const docType =
                    line.source?.documentType ||
                    (line.source?.triggerType === 'SALES_SHORTAGE' ? 'sales_orders' : 'stocktakes');
                  return {
                    ...line,
                    _rowKey: line.id || `init-${index}`,
                    sourceChoice: sourceChoice(line.source),
                    sourceDocInfo: docNo
                      ? {
                          documentNo: docNo,
                          documentType: docType,
                        }
                      : undefined,
                  };
                }),
              }
            : {
                warehouseId: warehouses[0]?.id,
                neededOn: localDate(),
                lines: [],
              }
        }
        className="space-y-6"
      >
        {error && <Alert type="error" message={error} showIcon />}
        {uncertain && (
          <Alert
            type="warning"
            message="Chưa xác định được kết quả lần lưu. Giữ nguyên biểu mẫu và thử lại đúng lần gửi này."
            showIcon
          />
        )}

        {/* Responsive 2-column layout: Left (Search + Table) vs Right (Thông tin yêu cầu) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Cột chính bên trái: Tìm kiếm sản phẩm + Bảng danh sách */}
          <section className="xl:col-span-8 2xl:col-span-9 min-w-0">
            <Card className="bg-white shadow-2xs border-border-divider">
              <div className="border-b border-border-divider pb-3 mb-4">
                <h3 className="text-base font-semibold text-text-main">Danh sách sản phẩm</h3>
              </div>

              <div className="space-y-4">
                {/* Thanh tìm kiếm sản phẩm phía trên */}
                <ReplenishmentProductSearch
                  products={products}
                  loading={loadingOptions}
                  disabled={saving || uncertain}
                  onSelectProduct={handleAddProduct}
                />

                {/* Bảng sản phẩm với Double Scroll (cuộn ngang kép) và cuộn dọc */}
                {loadingOptions && products.length === 0 ? (
                  <TableSkeleton
                    rows={4}
                    columns={5}
                    ariaLabel="Đang tải danh mục sản phẩm và kho"
                  />
                ) : (
                  <Form.List name="lines">
                    {(fields, { remove }) => (
                      <ReplenishmentProductTable
                        fields={fields}
                        remove={remove}
                        form={form}
                        lines={lines}
                        products={products}
                        sources={sources}
                        warehouseId={effectiveWarehouseId}
                        requestId={initialData?.id}
                        authorized={authorized}
                        invalidLineNos={invalidLineNos}
                        suggestionsByKey={suggestionsByKey}
                        onInvalidate={invalidateEvaluation}
                      />
                    )}
                  </Form.List>
                )}
              </div>
            </Card>
          </section>

          {/* Cột phụ bên phải: Thông tin yêu cầu & Thao tác */}
          <aside className="xl:col-span-4 2xl:col-span-3 min-w-0">
            <ReplenishmentSidebarInfo
              warehouses={warehouses}
              loadingOptions={loadingOptions}
              evaluating={evaluating}
              saving={saving}
              uncertain={uncertain}
              isInitialData={Boolean(initialData)}
              savedNeededOn={initialData ? replenishmentDateInput(initialData.neededOn) : undefined}
              onSave={(submit) => void handleSave(submit)}
              onCancel={onCancel}
            />
          </aside>
        </div>
      </Form>

      {/* Dialog xác nhận khi gửi hoặc lưu nếu có yêu cầu mở trước đó hoặc nguồn vẫn còn */}
      <Dialog
        open={confirmSubmitOpen}
        onClose={handleCancelSubmitDialog}
        title={
          <div className="flex items-center gap-2 text-warning font-semibold">
            <WarningOutlined className="text-warning text-lg" />
            <span>
              {pendingSubmitData?.submit
                ? 'Cần xác nhận trước khi gửi duyệt'
                : 'Cần xác nhận trước khi lưu'}
            </span>
          </div>
        }
        width={720}
        footer={
          <div className="flex items-center gap-3 pt-3 border-t border-border-divider justify-end">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={saving}
              onClick={handleCancelSubmitDialog}
            >
              Hủy
            </Button>
            <Button
              className="bg-brand-primary text-white hover:bg-brand-primary/90"
              leftIcon={<CheckOutlined />}
              loading={saving}
              onClick={() => void handleConfirmSubmitFromDialog()}
            >
              {pendingSubmitData?.submit
                ? 'Gửi duyệt'
                : initialData
                ? 'Lưu'
                : 'Lưu nháp'}
            </Button>
          </div>
        }
      >
        <div className="py-2">
          <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1">
            <Alert
              type="warning"
              showIcon
              message="Một số mặt hàng có thể đã đủ tồn kho hoặc đã có nguồn bổ sung."
            />

            {dialogError && <Alert type="error" message={dialogError} showIcon />}

            {submitWarnings.map((item) => {
              const hasOpenRequest = item.warnings?.includes('OPEN_REQUEST');
              const hasIncomingPo = item.warnings?.includes('INCOMING_PO');
              const hasStockSufficient = item.warnings?.includes('STOCK_SUFFICIENT');
              const qty = (value: string | number) => `${value}${item.baseUnit ? ` ${item.baseUnit}` : ''}`;
              const statusMap: Record<string, string> = {
                DRAFT: 'Bản nháp',
                SUBMITTED: 'Chờ duyệt',
                APPROVED: 'Đã duyệt',
                OPEN: 'Chờ nhận',
                PARTIAL: 'Nhận một phần',
                COMPLETED: 'Đã nhận đủ',
                CLOSED: 'Đã đóng',
                CANCELLED: 'Đã hủy',
              };

              return (
                <section
                  key={item.lineIndex}
                  className="rounded-md border border-border-divider p-4 space-y-4 text-sm"
                >
                  <header className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-text-main">
                      Dòng {item.lineIndex + 1}: {item.productName}
                    </h3>
                    <Tag className="font-mono text-sm">{item.sku}</Tag>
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
                              <strong className="text-text-main">{rr.documentNo}</strong>: {qty(rr.qtyBase)} ({statusMap[rr.workflowStatus] || rr.workflowStatus})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pl-6 text-text-secondary">
                          Chi tiết các phiếu khác nằm ngoài phạm vi quyền của bạn.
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
                        Tổng lượng đang về: <strong className="text-text-main">{qty(item.incomingQtyBase)}</strong>
                      </p>
                      {item.incomingPurchaseOrders.length > 0 && (
                        <ul className="list-disc pl-10 text-text-secondary space-y-1 tabular-nums">
                          {item.incomingPurchaseOrders.map((po) => (
                            <li key={`${po.id}-${po.outstandingQtyBase}`}>
                              <strong className="text-text-main">{po.documentNo}</strong>: còn thiếu {qty(po.outstandingQtyBase)} (
                              {statusMap[po.workflowStatus] || po.workflowStatus})
                              {po.expectedOn ? `, dự kiến ${po.expectedOn.slice(0, 10)}` : ', chưa có ngày dự kiến'}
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
                          Tồn khả dụng: <strong className="text-text-main">{qty(item.availableQtyBase)}</strong>
                        </p>
                        {item.minimumQtyBase != null && Number(item.minimumQtyBase) > 0 ? (
                          <p>
                            Mức tồn tối thiểu: <strong className="text-text-main">{qty(item.minimumQtyBase)}</strong>{' '}
                            (tồn khả dụng đang không thấp hơn mức này)
                          </p>
                        ) : item.enteredQty ? (
                          <p>
                            Lượng đề nghị:{' '}
                            <strong className="text-text-main">
                              {formatDecimalNumber(item.enteredQty)} {item.enteredUnit || ''}
                            </strong>{' '}
                            {item.enteredQtyConversions && `(${item.enteredQtyConversions}) `}
                            (tồn khả dụng đã đủ cho lượng này)
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {Number(item.otherWarehouseAvailableQtyBase || 0) > 0 && (
                    <p className="text-text-secondary tabular-nums">
                      Kho khác còn khả dụng:{' '}
                      <strong className="text-text-main">{qty(item.otherWarehouseAvailableQtyBase)}</strong>
                    </p>
                  )}

                  {item.warningRequired && (
                    <div className="rounded-md border border-warning-border bg-warning-bg/40 p-4 space-y-3">
                      <Checkbox
                        checked={Boolean(item.independentNeedConfirmed)}
                        onChange={(e) =>
                          handleUpdateIndependentNeed(
                            item.lineIndex,
                            e.target.checked,
                            item.independentNeedReason || '',
                          )
                        }
                      >
                        <span className="font-medium">Tôi xác nhận đây là nhu cầu bổ sung độc lập</span>
                      </Checkbox>
                      <div className="space-y-1">
                        <label className="block text-sm text-text-secondary">
                          Lý do bổ sung <span className="text-text-error">*</span>
                        </label>
                        <Input.TextArea
                          rows={2}
                          maxLength={2000}
                          value={item.independentNeedReason || ''}
                          onChange={(e) =>
                            handleUpdateIndependentNeed(
                              item.lineIndex,
                              Boolean(item.independentNeedConfirmed),
                              e.target.value,
                            )
                          }
                          placeholder="Ví dụ: có đơn hàng mới của khách, tồn hiện tại đã được giữ chỗ..."
                        />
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
