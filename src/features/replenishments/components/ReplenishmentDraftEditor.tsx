import { useEffect, useRef, useState } from 'react';
import { InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Card, Checkbox, Dialog, Form, Input, message, Tag } from '@shared/ui';
import {
  useCreateReplenishmentMutation,
  useEvaluateReplenishmentMutation,
  useGetReplenishmentLotOptionsInfiniteQuery,
  useGetReplenishmentOptionsQuery,
  useUpdateReplenishmentMutation,
} from '../api/replenishmentsApi';
import type {
  CreateReplenishmentInput,
  CreateReplenishmentLineInput,
  ReplenishmentEvaluation,
  ReplenishmentOptionProduct,
  ReplenishmentSourceInput,
  UpdateReplenishmentInput,
} from '../replenishmentTypes';
import { replenishmentDateInput } from './replenishmentUtils';
import { ReplenishmentProductSearch } from './ReplenishmentProductSearch';
import { ReplenishmentProductTable } from './ReplenishmentProductTable';
import { ReplenishmentSidebarInfo } from './ReplenishmentSidebarInfo';

interface DraftLine extends CreateReplenishmentLineInput {
  id?: string;
  sourceChoice?: string;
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
        enteredQty: line.enteredQty,
        enteredUnit: line.enteredUnit,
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
  const [evaluations, setEvaluations] = useState<ReplenishmentEvaluation[]>([]);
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
  const evaluationSeq = useRef(0);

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
  const saving = creating || updating;

  const products = options?.data?.products || [];
  const sources = options?.data?.sources || [];
  const warehouses = options?.data?.warehouses || [];

  // Tự động gán kho đầu tiên nếu đang tạo mới và chưa chọn kho
  useEffect(() => {
    if (!initialData && warehouses.length > 0 && !form.getFieldValue('warehouseId')) {
      form.setFieldsValue({ warehouseId: warehouses[0].id });
    }
  }, [warehouses, form, initialData]);

  const lines: DraftLine[] = Form.useWatch('lines', form) || [];
  const warehouseId = Form.useWatch('warehouseId', form);
  const neededOn = Form.useWatch('neededOn', form);
  const effectiveWarehouseId = warehouseId || form.getFieldValue('warehouseId');

  const invalidateEvaluation = () => {
    setEvaluations([]);
    setInvalidLineNos([]);
  };

  const sourceFor = (line: DraftLine): ReplenishmentSourceInput => {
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
  };

  const captureError = (cause: unknown) => {
    const failure = cause as RequestError;
    setError(failure.data?.message || 'Không thể xử lý yêu cầu. Kiểm tra kết nối và thử lại.');
    const latest = failure.data?.details?.latestEvaluations;
    if (failure.data?.code === 'ERR-RR-409-004' && latest?.length) {
      setEvaluations(latest);
    }
    const invalid = failure.data?.details?.invalidLines;
    if (invalid?.length) {
      setInvalidLineNos(invalid.map((item) => item.lineNo));
    }
    return failure;
  };

  // Tự động kích hoạt API đánh giá nguồn khi có đủ các dữ liệu yêu cầu:
  // warehouseId, neededOn, và từng dòng sản phẩm có productId
  const linesEvalKey = (lines || [])
    .map(
      (l) =>
        `${l?.productId || ''}:${l?.sourceChoice || ''}:${l?.enteredUnit || ''}:${l?.enteredQty || ''}:${l?.lotId || ''}`,
    )
    .join('|');

  useEffect(() => {
    if (!canEvaluate || uncertain) return;
    const currentWarehouse = form.getFieldValue('warehouseId') || warehouseId;
    const currentNeededOn = form.getFieldValue('neededOn') || neededOn;
    const currentLines: DraftLine[] = form.getFieldValue('lines') || lines || [];

    if (
      !currentWarehouse ||
      !currentNeededOn ||
      !currentLines.length ||
      currentLines.some((l) => !l?.productId)
    ) {
      if (evaluations.length > 0) {
        setEvaluations([]);
      }
      return;
    }

    const timer = setTimeout(async () => {
      const evalId = ++evaluationSeq.current;
      try {
        const response = await evaluate({
          warehouseId: currentWarehouse,
          neededOn: currentNeededOn,
          ...(initialData && { requestId: initialData.id }),
          lines: currentLines.map((line) => ({
            productId: line.productId,
            source: sourceFor(line),
            ...(line.id && { id: line.id }),
            ...(line.enteredUnit && { enteredUnit: line.enteredUnit }),
            ...(line.enteredQty && { enteredQty: String(line.enteredQty) }),
            ...(line.lotId && line.lotId.trim() ? { lotId: line.lotId.trim() } : {}),
            ...(line.reasonNote?.trim() ? { reasonNote: line.reasonNote.trim() } : {}),
          })),
        }).unwrap();
        if (evalId === evaluationSeq.current) {
          setEvaluations(response.data);
          setError('');
        }
      } catch (cause) {
        if (evalId === evaluationSeq.current) {
          captureError(cause);
        }
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [warehouseId, neededOn, linesEvalKey, canEvaluate, uncertain]);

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
        ...(line.reasonNote?.trim() ? { reasonNote: line.reasonNote.trim() } : {}),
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

        // Tự động đảm bảo kết quả đánh giá mới nhất trước khi lưu/gửi duyệt
        let activeEvaluations = evaluations;
        if (activeEvaluations.length !== values.lines.length) {
          const response = await evaluate({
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
          activeEvaluations = response.data;
          setEvaluations(activeEvaluations);
        }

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
      if (cause instanceof Error) {
        setError(cause.message);
        setDialogError(cause.message);
      } else {
        captureError(cause);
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
    // If the only line in the table is an unassigned empty placeholder, replace it
    const isSingleEmptyLine = currentLines.length === 1 && !currentLines[0]?.productId;

    const defaultUnit = product.units?.[0]?.code || product.baseUnit || 'PIECE';

    const newLine: DraftLine = {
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
                lines: initialData.lines.map((line) => {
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
                <Form.List name="lines">
                  {(fields, { remove }) => (
                    <ReplenishmentProductTable
                      fields={fields}
                      remove={remove}
                      form={form}
                      lines={lines}
                      products={products}
                      sources={sources}
                      evaluations={evaluations}
                      warehouseId={effectiveWarehouseId}
                      requestId={initialData?.id}
                      authorized={authorized}
                      invalidLineNos={invalidLineNos}
                      onInvalidate={invalidateEvaluation}
                    />
                  )}
                </Form.List>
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
          <div className="flex items-center gap-2 text-warning font-bold">
            <WarningOutlined className="text-warning text-lg" />
            <span>
              {pendingSubmitData?.submit
                ? 'Cảnh báo bổ sung hàng & Xác nhận gửi duyệt'
                : 'Cảnh báo bổ sung hàng & Xác nhận lưu'}
            </span>
          </div>
        }
        width={720}
        footer={
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-divider">
            <Button
              variant="outline"
              disabled={saving}
              onClick={handleCancelSubmitDialog}
            >
              Hủy bỏ
            </Button>
            <Button
              className="bg-brand-primary text-white hover:bg-brand-primary/90"
              loading={saving}
              onClick={() => void handleConfirmSubmitFromDialog()}
            >
              {pendingSubmitData?.submit
                ? 'Xác nhận gửi duyệt'
                : initialData
                ? 'Xác nhận lưu thay đổi'
                : 'Xác nhận lưu nháp'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Alert
            type="warning"
            showIcon
            message={
              pendingSubmitData?.submit
                ? 'Phát hiện cảnh báo bổ sung hàng & Xác nhận gửi duyệt'
                : 'Phát hiện cảnh báo bổ sung hàng & Xác nhận lưu'
            }
            description={
              pendingSubmitData?.submit
                ? 'Hệ thống phát hiện một số mặt hàng có cảnh báo tồn kho hoặc nhu cầu bổ sung. Vui lòng xem kỹ thông tin bên dưới và xác nhận giải trình nhu cầu độc lập trước khi gửi duyệt.'
                : 'Hệ thống phát hiện một số mặt hàng có cảnh báo tồn kho hoặc nhu cầu bổ sung. Vui lòng xem kỹ thông tin bên dưới và xác nhận giải trình nhu cầu độc lập trước khi lưu.'
            }
          />

          {dialogError && <Alert type="error" message={dialogError} showIcon />}

          <div className="max-h-[380px] overflow-y-auto space-y-3 pr-1">
            {submitWarnings.map((item) => {
              const hasOpenRequest = item.warnings?.includes('OPEN_REQUEST');
              const hasIncomingPo = item.warnings?.includes('INCOMING_PO');
              const hasStockSufficient = item.warnings?.includes('STOCK_SUFFICIENT');

              return (
                <div
                  key={item.lineIndex}
                  className="p-3 rounded-lg border border-border-divider bg-[#f8f9fc] space-y-2 text-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border-divider pb-2">
                    <div className="font-semibold text-text-main">
                      Dòng {item.lineIndex + 1}: {item.productName}
                    </div>
                    <Tag className="font-mono text-xs">{item.sku}</Tag>
                  </div>

                  {/* 1. Cảnh báo OPEN_REQUEST */}
                  {hasOpenRequest && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-warning-text font-medium text-xs">
                        <WarningOutlined />
                        <span>Có yêu cầu bổ sung khác đang mở hoặc đã duyệt chưa lập đơn mua:</span>
                      </div>
                      <div className="text-xs text-text-secondary pl-2">
                        Tổng lượng đang đề nghị / chờ đặt mua:{' '}
                        <strong className="text-text-main">{item.pendingRequestQtyBase}</strong> đơn vị gốc.
                      </div>
                      {item.relatedRequests.length > 0 ? (
                        <ul className="list-disc list-inside pl-2 text-xs text-text-secondary space-y-0.5">
                          {item.relatedRequests.map((rr) => (
                            <li key={`${rr.id}-${rr.qtyBase}`}>
                              Mã phiếu: <strong className="text-text-main">{rr.documentNo}</strong> - Số lượng:{' '}
                              <strong>{rr.qtyBase}</strong> đơn vị gốc ({rr.workflowStatus})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-text-secondary pl-2 italic">
                          (Chi tiết phiếu khác thuộc phạm vi phân quyền)
                        </p>
                      )}
                    </div>
                  )}

                  {/* 2. Cảnh báo INCOMING_PO */}
                  {hasIncomingPo && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center gap-1.5 text-warning-text font-medium text-xs">
                        <WarningOutlined />
                        <span>Có đơn mua hàng (PO) đang mở chưa nhận đủ:</span>
                      </div>
                      <div className="text-xs text-text-secondary pl-2">
                        Tổng lượng hàng đang về:{' '}
                        <strong className="text-text-main">{item.incomingQtyBase}</strong> đơn vị gốc.
                      </div>
                      {item.incomingPurchaseOrders.length > 0 && (
                        <ul className="list-disc list-inside pl-2 text-xs text-text-secondary space-y-0.5">
                          {item.incomingPurchaseOrders.map((po) => (
                            <li key={`${po.id}-${po.outstandingQtyBase}`}>
                              Số PO: <strong className="text-text-main">{po.documentNo}</strong> - Còn thiếu:{' '}
                              <strong>{po.outstandingQtyBase}</strong> ({po.workflowStatus})
                              {po.expectedOn ? ` - Ngày dự kiến: ${po.expectedOn.slice(0, 10)}` : ' - Chưa có ngày dự kiến'}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* 3. Cảnh báo STOCK_SUFFICIENT */}
                  {hasStockSufficient && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center gap-1.5 text-brand-primary font-medium text-xs">
                        <InfoCircleOutlined className="text-brand-primary" />
                        <span>Tồn kho khả dụng hiện tại đủ đáp ứng:</span>
                      </div>
                      <div className="text-xs text-text-secondary pl-2 space-y-0.5">
                        <div>
                          Tồn kho khả dụng:{' '}
                          <strong className="text-text-main">{item.availableQtyBase}</strong> đơn vị gốc.
                        </div>
                        {item.minimumQtyBase != null && Number(item.minimumQtyBase) > 0 ? (
                          <div>
                            Định mức tồn tối thiểu:{' '}
                            <strong className="text-text-main">{item.minimumQtyBase}</strong> đơn vị gốc (Tồn khả dụng ≥ Ngưỡng tối thiểu).
                          </div>
                        ) : item.enteredQty ? (
                          <div>
                            Lượng đề nghị:{' '}
                            <strong className="text-text-main">{item.enteredQty} {item.enteredUnit || ''}</strong> (Tồn khả dụng đủ đáp ứng lượng đề nghị).
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {/* Tồn kho khác tham khảo */}
                  {Number(item.otherWarehouseAvailableQtyBase || 0) > 0 && (
                    <div className="text-xs text-text-secondary pl-2 pt-1 border-t border-border-divider/40">
                      Kho khác có sẵn:{' '}
                      <strong className="text-brand-primary">{item.otherWarehouseAvailableQtyBase}</strong> đơn vị gốc.
                    </div>
                  )}

                  {/* Khối xác nhận nhu cầu độc lập áp dụng cho mọi cảnh báo */}
                  {item.warningRequired && (
                    <div className="rounded-lg border border-warning-border bg-warning-bg/40 p-3 space-y-2 mt-2">
                      <div className="flex items-center gap-2 text-warning-text font-medium text-xs">
                        <WarningOutlined />
                        <span>
                          Dòng hàng có cảnh báo từ hệ thống. Chỉ tiếp tục nếu đây là nhu cầu độc lập.
                        </span>
                      </div>
                      <div className="pt-1">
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
                          <span className="text-xs font-medium">Tôi xác nhận đây là nhu cầu độc lập</span>
                        </Checkbox>
                      </div>
                      <div>
                        <label className="text-xs text-text-secondary block mb-1">
                          Giải trình nhu cầu độc lập <span className="text-text-error">*</span>:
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
                          placeholder="Nhập lý do giải trình nhu cầu độc lập..."
                          className="text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-xs text-text-tertiary text-center pt-1">
            Nhấn{' '}
            <strong>
              {pendingSubmitData?.submit
                ? 'Xác nhận gửi duyệt'
                : initialData
                ? 'Xác nhận lưu thay đổi'
                : 'Xác nhận lưu nháp'}
            </strong>{' '}
            để tiếp tục.
          </p>
        </div>
      </Dialog>
    </>
  );
}

export default ReplenishmentDraftEditor;
