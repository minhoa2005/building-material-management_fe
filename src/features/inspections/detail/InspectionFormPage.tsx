import { readDocumentDecimal } from "@shared/lib/unitQuantity";
import { useUnitName } from "@shared/lib/useUnitName";
import { exactOrZero, parseExactDecimal } from "@shared/lib/exactDecimal";
import React, { useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  FileAddOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  DetailPageSkeleton,
  InlineValueSkeleton,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  TableSkeleton,
  Tag,
  message,
} from "@shared/ui";
import {
  commandError,
  refOf,
  uncertainCommand,
  type CommandReceipt,
} from "@shared/lib/commandReceipt";
import {
  FieldError,
  focusFirstFieldError,
} from "@shared/components/FieldError";
import { ExcelDocumentExportButton } from "@shared/components/ExcelExportButton";
import { useHasPermission, useNavigateBack } from "@shared/hooks";
import { CancelDraftModal } from "../components/CancelDraftModal";
import type {
  InspectionCommandLinePayload,
  InspectionContextResponse,
  InspectionRowErrors,
  InspectionDraftLine,
} from "@shared/types/inspections/inspection.types";
import {
  useGetPurchaseOrderQuery,
  useGetPurchaseOrdersQuery,
} from "@features/purchase-orders/api/purchaseOrdersApi";
import {
  useCancelInspectionMutation,
  useCreateInspectionMutation,
  useGetInspectionContextQuery,
  useGetInspectionDetailQuery,
  useLazyGetInspectionDetailQuery,
  useReceiveInspectionMutation,
  useUpdateInspectionMutation,
} from "../api/inspectionsApi";
import { getInspectionDisplayStatus } from "../inspectionStatus";
import {
  InspectionLinesGrid,
  MAX_INSPECTION_LINES,
} from "../components/InspectionLinesGrid";
import {
  defaultInspectionUnit,
  describeQuantities,
  inspectionQuantityErrors,
  inspectionRowKey,
  lineUnit,
  unitFactor,
  sumQuantities,
} from "../components/inspectionQuantities";

type FormErrors = {
  formKey: string | undefined;
  quantities: Record<string, string>;
  rows?: InspectionRowErrors;
  header?: InspectionHeaderErrors;
  selection?: string;
  confirm?: boolean;
};
type Draft = {
  deliveryReference: string;
  deliveredBy: string;
  delivererContact: string;
  arrivedAt: string;
  lines: InspectionDraftLine[];
};

type InspectionHeaderErrors = Partial<
  Record<Exclude<keyof Draft, "lines"> | "po", string>
>;

function validateInspectionHeader(
  form: Draft,
  poId: string,
  version?: number,
): InspectionHeaderErrors {
  const errors: InspectionHeaderErrors = {};
  const phone = form.delivererContact.trim();
  const timestamp = Date.parse(form.arrivedAt);
  if (!poId) errors.po = "Chọn đơn mua hàng.";
  else if (version == null)
    errors.po = "Chưa tải được dữ liệu đơn mua. Hãy tải lại.";
  if (!Number.isFinite(timestamp))
    errors.arrivedAt = "Nhập thời điểm nhận hợp lệ.";
  else if (timestamp > Date.now())
    errors.arrivedAt = "Thời điểm nhận không được ở tương lai.";
  if (form.deliveryReference.trim().length > 100)
    errors.deliveryReference = "Số phiếu giao tối đa 100 ký tự.";
  if (phone && !/^\+?\d{7,15}$/.test(phone.replace(/[(). -]/g, "")))
    errors.delivererContact = "SĐT người giao cần 7–15 chữ số.";
  if ([form.deliveredBy.trim(), phone].filter(Boolean).join(" - ").length > 160)
    errors.deliveredBy = "Tên và SĐT người giao tối đa 160 ký tự.";
  return errors;
}

function validateInspectionLines(
  context: InspectionContextResponse,
  lines: InspectionDraftLine[],
) {
  const rows: InspectionRowErrors = {};
  lines.forEach((row, index) => {
    const poLine = context.lines?.find((item) => item?._id === row.poLineId);
    const po = poLine ? undefined : "Chọn dòng đơn mua.";
    const lotId = !row.lotId
      ? "Chưa chọn lô"
      : poLine &&
          !context.batches?.some(
            (lot) =>
              lot?.id === row.lotId && lot.productId === poLine.productId,
          )
        ? "Lô không thuộc mặt hàng đã chọn."
        : undefined;
    const enteredUnit =
      poLine &&
      row.lotId &&
      !lotId &&
      !unitFactor(context, row, lineUnit(context, row))
        ? "Đơn vị thiếu quy đổi hợp lệ."
        : undefined;
    const handlingNote =
      (row.handlingNote?.trim().length ?? 0) > 2000
        ? "Ghi chú tối đa 2.000 ký tự."
        : undefined;
    if (po || lotId || enteredUnit || handlingNote)
      rows[inspectionRowKey(row, index)] = {
        poLineId: po,
        lotId,
        enteredUnit,
        handlingNote,
      };
  });
  return rows;
}

function quantityErrorsByKey(
  context: InspectionContextResponse,
  lines: InspectionDraftLine[],
  includeUntouched: boolean,
  confirm: boolean,
  unitName?: ReturnType<typeof useUnitName>,
) {
  const errors = inspectionQuantityErrors(context, lines, includeUntouched, confirm, unitName);
  return Object.fromEntries(
    lines.flatMap((line, index) =>
      errors[index] ? [[inspectionRowKey(line, index), errors[index]]] : [],
    ),
  );
}

function inspectionSelectionError(lines: InspectionDraftLine[]) {
  return !lines.length
    ? "Thêm ít nhất một dòng hàng."
    : lines.length > MAX_INSPECTION_LINES
      ? `Tối đa ${MAX_INSPECTION_LINES} dòng mỗi phiếu.`
      : undefined;
}

export function toLocalInputValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function defaultLines(
  context?: InspectionContextResponse,
): InspectionDraftLine[] {
  if (!context) return [];
  return (context.lines ?? []).filter(Boolean).flatMap((line) => {
    const headroom = context.quantities?.find(
      (row) => row && row.lineId === line._id,
    )?.acceptanceHeadroomQtyBase;
    if (!exactOrZero(headroom).gt(0)) return [];
    return [
      {
        uiKey: `po:${line._id}`,
        poLineId: line._id,
        lotId: "",
        enteredQty: "",
        enteredUnit: defaultInspectionUnit(context, line._id),
      },
    ];
  });
}

type SaveFields = {
  arrivedAt: string;
  deliveryReference?: string;
  deliveredBy?: string;
  expectedPoVersion: number;
  lines: InspectionCommandLinePayload[];
};
type ReceiveFields = {
  expectedVersion: number;
  expectedPoVersion: number;
  operationKey: string;
};
type PendingInspection = {
  poId: string;
  id?: string;
  version?: number;
  key: string;
  form: SaveFields;
  confirm: boolean;
  saved?: CommandReceipt;
  confirmation?: ReceiveFields;
};

export const InspectionFormPage: React.FC = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  return (
    <InspectionFormContent
      key={id && id !== "create" ? id : `create:${params.get("poId") ?? ""}`}
    />
  );
};

const InspectionFormContent: React.FC = () => {
  const { id } = useParams();
  const routerLocation = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useNavigateBack("/inspections");
  const canCreate = useHasPermission("goods_receipt_inspection:create");
  const hasUpdate = useHasPermission("goods_receipt_inspection:update");
  const hasPost = useHasPermission("goods_receipt_inspection:post");
  const unitName = useUnitName();
  const isCreate = !id || id === "create";
  const inspectionDetailQuery = useGetInspectionDetailQuery(id ?? "", {
    skip: isCreate,
  });
  const [getSavedDetail] = useLazyGetInspectionDetailQuery();
  const inspectionDoc = inspectionDetailQuery.currentData?.data;
  const previousInspectionId = inspectionDoc?.header.previousInspectionId ?? "";
  const previousInspectionQuery = useGetInspectionDetailQuery(
    previousInspectionId,
    {
      skip: isCreate || !previousInspectionId,
    },
  );
  const previousInspectionNo =
    previousInspectionQuery.currentData?.data?.documentNo;
  const targetPoId = isCreate
    ? (searchParams.get("poId") ?? "")
    : (inspectionDoc?.header.purchaseOrderId ?? "");
  const poDetailQuery = useGetPurchaseOrderQuery(targetPoId, {
    skip: !targetPoId,
  });
  const poData = poDetailQuery.currentData?.data;
  const contextQuery = useGetInspectionContextQuery(targetPoId, {
    skip: !targetPoId,
  });
  const context = contextQuery.currentData?.data;
  const choosePo = isCreate && canCreate;
  const open = useGetPurchaseOrdersQuery(
    { status: "OPEN", limit: 100 },
    { skip: !choosePo },
  );
  const partial = useGetPurchaseOrdersQuery(
    { status: "PARTIAL", limit: 100 },
    { skip: !choosePo },
  );
  const purchaseOrders = [
    ...(open.data?.data.items ?? []),
    ...(partial.data?.data.items ?? []),
  ];
  const poOptions = purchaseOrders.map((po) => ({
    value: po.id,
    label: [po.documentNo, po.supplier?.name, po.warehouse?.name]
      .filter(Boolean)
      .join(", "),
  }));
  if (targetPoId && !poOptions.some((option) => option.value === targetPoId)) {
    poOptions.unshift({
      value: targetPoId,
      label: poData?.documentNo ?? targetPoId,
    });
  }
  const poListLoading = open.isFetching || partial.isFetching;
  const poListError = open.isError || partial.isError;
  const nothingToReceive =
    isCreate && Boolean(context) && defaultLines(context).length === 0;

  const [createInspection] = useCreateInspectionMutation();
  const [updateInspection] = useUpdateInspectionMutation();
  const [receiveInspection] = useReceiveInspectionMutation();
  const [cancelInspection] = useCancelInspectionMutation();
  const [initialDate] = useState(() => toLocalInputValue(new Date()));
  const [override, setOverride] = useState<{
    key: string;
    form: Draft;
    linesEdited: boolean;
  }>();
  const [formErrors, setFormErrors] = useState<FormErrors>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(() => {
    const state = routerLocation.state as { receiveError?: string } | null;
    return typeof state?.receiveError === "string" ? state.receiveError : null;
  });
  const [pendingAction, setPendingAction] = useState<
    "draft" | "receive" | null
  >(null);
  const working = pendingAction !== null;
  const [retry, setRetry] = useState(false);
  const pending = useRef<PendingInspection | undefined>(undefined);
  const commandBusy = useRef(false);
  const formRef = useRef<HTMLDivElement>(null);
  const formKey = isCreate ? targetPoId : id;
  const initial: Draft = {
    deliveryReference: inspectionDoc?.header.deliveryReference ?? "",
    deliveredBy: inspectionDoc?.header.delivererName ?? "",
    delivererContact: inspectionDoc?.header.delivererContact ?? "",
    arrivedAt: inspectionDoc?.header.arrivedAt
      ? toLocalInputValue(new Date(inspectionDoc.header.arrivedAt))
      : initialDate,
    lines: isCreate
      ? defaultLines(context)
      : (inspectionDoc?.lines ?? []).filter(Boolean).map((line) => {
          const storedQty = String(line.enteredQty ?? line.qtyBase ?? "0");
          return {
            ...line,
            id: line._id,
            poLineId: line.details?.poLineId ?? "",
            enteredQty: parseExactDecimal(storedQty)?.toFixed() ?? storedQty,
            enteredUnit:
              line.enteredUnit ??
              line.enteredUomCodeSnapshot ??
              line.baseUnitSnapshot,
            savedConversion: line.baseUnitsPerUnit ? {
              poLineId: line.details?.poLineId,
              lotId: line.lotId,
              enteredUnit: line.enteredUnit ?? line.enteredUomCodeSnapshot ?? line.baseUnitSnapshot,
              baseUnit: line.baseUnitSnapshot,
              baseUnitsPerUnit: line.baseUnitsPerUnit,
              piecesPerCarton: line.packagingSnapshot?.baseUnitsPerPackage,
              packageUnit: line.packagingSnapshot?.packageUnit,
            } : undefined,
            handlingNote: line.details?.handlingNote,
          };
        }),
  };
  const editedForm = override?.key === formKey ? override?.form : undefined;
  const form = editedForm
    ? {
        ...editedForm,
        lines: override?.linesEdited ? editedForm.lines : initial.lines,
      }
    : initial;
  const { lines, deliveryReference, deliveredBy, delivererContact, arrivedAt } =
    form;
  const currentErrors =
    formErrors?.formKey === formKey ? formErrors : undefined;
  const change = (patch: Partial<Draft>) => {
    if (working || retry || commandBusy.current) return;
    const next = { ...form, ...patch };
    setSubmitError(null);
    setOverride({
      key: formKey ?? "",
      form: next,
      linesEdited: Boolean(
        patch.lines || (editedForm && override?.linesEdited),
      ),
    });
    if (currentErrors?.header)
      setFormErrors({
        ...currentErrors,
        header: validateInspectionHeader(
          next,
          targetPoId,
          context?.purchaseOrder.version,
        ),
      });
  };
  const changeLines = (next: InspectionDraftLine[]) => {
    const confirm = Boolean(currentErrors?.confirm);
    const detected = context ? quantityErrorsByKey(context, next, true, confirm, unitName) : {};
    const quantities = Object.fromEntries(next.flatMap((line, index) => {
      const key = inspectionRowKey(line, index);
      return (line.quantityTouched || currentErrors?.quantities[key]) && detected[key]
        ? [[key, detected[key]]] : [];
    }));
    change({ lines: next.map((line) => ({ ...line, quantityTouched: false })) });
    setFormErrors({
      ...currentErrors,
      formKey,
      selection: currentErrors?.header ? inspectionSelectionError(next) : undefined,
      quantities,
      rows: currentErrors?.rows && context
        ? validateInspectionLines(context, next)
        : undefined,
    });
  };
  const isConfirmed = inspectionDoc?.workflowStatus === "CONFIRMED";
  const isCancelled = inspectionDoc?.workflowStatus === "CANCELLED";
  const displayStatus = inspectionDoc?.displayStatus ?? inspectionDoc?.workflowStatus;
  const statusInfo = isCreate
    ? getInspectionDisplayStatus({ displayStatus: "DRAFT" })
    : getInspectionDisplayStatus(inspectionDoc);
  const resolvedReceiptId = inspectionDoc?.receiptId ?? inspectionDoc?.goodsReceiptId;
  const canEditDoc = Boolean(
    inspectionDoc?.capabilities?.edit ?? inspectionDoc?.capabilities?.update,
  );
  const canReceive = isCreate
    ? hasUpdate && hasPost
    : Boolean(inspectionDoc?.capabilities?.receive);
  const readOnly = isCreate ? !canCreate : !canEditDoc;
  const locked = readOnly || working || retry;

  const buildValidatedForm = (
    activeContext: InspectionContextResponse | undefined,
    checkPoHeadroom: boolean,
  ): SaveFields | null => {
    const expectedPoVersion = activeContext?.purchaseOrder.version;
    const header = validateInspectionHeader(
      form,
      targetPoId,
      expectedPoVersion,
    );
    const quantities = activeContext
      ? quantityErrorsByKey(activeContext, lines, true, checkPoHeadroom, unitName)
      : {};
    const rows = activeContext
      ? validateInspectionLines(activeContext, lines)
      : {};
    const selection =
      targetPoId && activeContext ? inspectionSelectionError(lines) : undefined;
    setFormErrors({
      formKey,
      header,
      quantities,
      rows,
      selection,
      confirm: checkPoHeadroom,
    });
    if (
      expectedPoVersion == null ||
      selection ||
      Object.keys(header).length ||
      Object.keys(quantities).length ||
      Object.keys(rows).length
    ) {
      focusFirstFieldError(formRef.current);
      return null;
    }
    return {
      expectedPoVersion,
      arrivedAt: new Date(arrivedAt).toISOString(),
      deliveryReference: deliveryReference.trim() || undefined,
      deliveredBy:
        [deliveredBy.trim(), delivererContact.trim()]
          .filter(Boolean)
          .join(" - ") || undefined, // BE stores one field; receivingMappers splits "name - phone"
      lines: lines.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        poLineId: row.poLineId,
        lotId: row.lotId,
        enteredQty: readDocumentDecimal(row.enteredQty).value!.toFixed(),
        enteredUnit: row.enteredUnit,
        handlingNote: row.handlingNote?.trim() || undefined,
      })),
    };
  };

  const savedOnCreate = useRef<{ id: string; version: number; poId: string } | null>(null);

  const openReceiveModal = async () => {
    if (commandBusy.current || (!pending.current && readOnly) || !canReceive) return;
    let activeContext = context;
    if (!activeContext && targetPoId) {
      activeContext = (await contextQuery.refetch()).data?.data;
    }
    const validated = buildValidatedForm(activeContext, true);
    if (!validated) return;
    setSubmitError(null);
    setReceiveModalOpen(true);
  };

  const run = async (receive: boolean) => {
    if (
      commandBusy.current ||
      (!pending.current && readOnly)
    )
      return;
    commandBusy.current = true;
    let command = pending.current;
    const savedDraft = savedOnCreate.current?.poId === targetPoId ? savedOnCreate.current : null;
    try {
      if (!command) {
        let activeContext = context;
        if (!activeContext && targetPoId) {
          activeContext = (await contextQuery.refetch()).data?.data;
        }
        const validated = buildValidatedForm(activeContext, receive);
        if (!validated) return;
        command = {
          poId: targetPoId,
          id: inspectionDoc?._id ?? savedDraft?.id,
          version: inspectionDoc?.version ?? savedDraft?.version,
          key: crypto.randomUUID(),
          confirm: receive,
          form: validated,
        };
        pending.current = command;
      }
      setSubmitError(null);
      setPendingAction(command.confirm ? "receive" : "draft");
      const saved =
        command.saved ??
        (command.id && command.version != null
          ? await updateInspection({
              id: command.id,
              body: {
                ...command.form,
                expectedVersion: command.version,
                operationKey: command.key,
              },
            }).unwrap()
          : await createInspection({
              poId: command.poId,
              body: {
                ...command.form,
                lines: command.form.lines.map(({ id: _lineId, ...row }) => row),
                creationKey: command.key,
              },
            }).unwrap()
        ).data;
      if (!saved?.id || !Number.isInteger(saved.version)) {
        throw new Error("Không nhận được phản hồi lưu phiếu hợp lệ");
      }
      command.saved = saved;
      if (command.confirm) {
        if (!command.confirmation) {
          const [detail, freshContext] = await Promise.all([
            getSavedDetail(saved.id).unwrap(),
            contextQuery.refetch().unwrap(),
          ]);
          const persisted = [...(detail.data.lines ?? [])].sort(
            (a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0),
          );
          if (
            detail.data.version !== saved.version ||
            persisted.length !== command.form.lines.length
          ) {
            message.error("Phiếu đã thay đổi. Vui lòng kiểm tra lại bản nháp.");
            throw {
              status: 409,
              data: {
                message: "Phiếu đã thay đổi. Vui lòng kiểm tra lại bản nháp.",
              },
            };
          }
          const savedLines = lines.map((row, index) => {
            const item = persisted[index];
            return {
              ...row, id: item?._id,
              savedConversion: item?.baseUnitsPerUnit ? {
                poLineId: row.poLineId,
                lotId: item.lotId, enteredUnit: item.enteredUnit, baseUnitsPerUnit: item.baseUnitsPerUnit,
                baseUnit: item.baseUnitSnapshot,
                piecesPerCarton: item.packagingSnapshot?.baseUnitsPerPackage,
                packageUnit: item.packagingSnapshot?.packageUnit,
              } : row.savedConversion,
            };
          });
          const quantities = quantityErrorsByKey(freshContext.data, savedLines, true, true, unitName);
          if (Object.keys(quantities).length) {
            if (isCreate) savedOnCreate.current = { ...saved, poId: command.poId };
            else void inspectionDetailQuery.refetch();
            setOverride({
              key: formKey ?? "",
              linesEdited: true,
              form: { ...form, lines: savedLines },
            });
            pending.current = undefined;
            setRetry(false);
            setReceiveModalOpen(false);
            setFormErrors({ formKey, quantities, confirm: true });
            focusFirstFieldError(formRef.current);
            message.warning("Đã lưu nháp. Kiểm tra lại số lượng trước khi nhập kho.");
            return;
          }
          command.confirmation = {
            expectedVersion: saved.version,
            expectedPoVersion: freshContext.data.purchaseOrder.version,
            operationKey: crypto.randomUUID(),
          };
        }
        const { data } = await receiveInspection({
          id: saved.id,
          body: command.confirmation,
        }).unwrap();
        if (data?.id !== saved.id || !Array.isArray(data.resultRefs)) {
          throw new Error("Không nhận được phản hồi nhập kho hợp lệ");
        }
        const receiptId = refOf(data, "goods_receipts");
        message.success("Nhập kho thành công");
        setReceiveModalOpen(false);
        if (receiptId)
          navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`);
        else
          navigate(`/inspections/${encodeURIComponent(saved.id)}`, {
            replace: true,
          });
      } else {
        message.success("Đã lưu nháp phiếu nhập kho");
        if (isCreate)
          navigate(`/inspections/${encodeURIComponent(saved.id)}`, {
            replace: true,
          });
        else void inspectionDetailQuery.refetch();
      }
      setOverride(undefined);
      pending.current = undefined;
      setRetry(false);
    } catch (error) {
      const uncertain = !!command && uncertainCommand(error);
      setRetry(uncertain);
      const errMessage = commandError(
        error,
        uncertain
          ? "Chưa xác định kết quả. Hãy thử lại."
          : "Không thể lưu phiếu",
      );
      if (uncertain) {
        setReceiveModalOpen(false);
      } else {
        pending.current = undefined;
        if (isCreate && command?.saved) {
          setReceiveModalOpen(false);
          navigate(`/inspections/${encodeURIComponent(command.saved.id)}`, {
            replace: true,
            state: { receiveError: errMessage },
          });
        } else {
          setSubmitError(errMessage);
          if (
            !isCreate &&
            command &&
            error &&
            typeof error === "object" &&
            "status" in error &&
            error.status === 409
          ) {
            void inspectionDetailQuery.refetch();
            void contextQuery.refetch();
          }
        }
      }
      if (error instanceof Error)
        message.error(errMessage);
    } finally {
      commandBusy.current = false;
      setPendingAction(null);
    }
  };

  if (!isCreate && inspectionDetailQuery.isLoading) {
    return (
      <DetailPageSkeleton
        title="Phiếu nhập kho"
        breadcrumbItems={[
          { title: "Tạo phiếu nhập kho", path: "/inspections" },
          "Chi tiết",
        ]}
        ariaLabel="Đang tải phiếu nhập kho"
        tableRows={4}
        tableColumns={6}
      />
    );
  }
  if (!isCreate && !inspectionDoc)
    return <Alert type="error" message="Không tải được phiếu nhập kho" />;

  const totalSummary = sumQuantities(context, lines);
  const totalHasQty =
    lines.length > 0 &&
    (exactOrZero(totalSummary.base).gt(0) ||
      lines.some((l) => exactOrZero(l.enteredQty).gt(0)));
  const totalSummaryText = describeQuantities(totalSummary, unitName);
  // After posting, the PO's outstanding quantity already excludes this document, so the comparison stops making sense.
  const compareWithPo = !isCancelled && !isConfirmed;

  return (
    <PageContainer>
      <div ref={formRef} className="space-y-6">
        <PageHeader
          title={
            isCreate
              ? "Tạo phiếu nhập kho"
              : `Phiếu nhập kho #${inspectionDoc?.receiptCode || inspectionDoc?.documentNo || id}`
          }
          breadcrumbItems={[
            { title: "Tạo phiếu nhập kho", path: "/inspections" },
            isCreate
              ? "Tạo mới"
              : inspectionDoc?.receiptCode || inspectionDoc?.documentNo || id || "Chi tiết",
          ]}
        />

        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <Button
            variant="outline"
            leftIcon={<ArrowLeftOutlined />}
            className="w-fit"
            onClick={goBack}
          >
            Quay lại
          </Button>
          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
            {!isCreate && inspectionDoc && (
              <ExcelDocumentExportButton
                document={inspectionDoc}
                title={inspectionDoc.receiptCode || inspectionDoc.documentNo}
              />
            )}
            {displayStatus === "RECEIVED" && resolvedReceiptId && (
              <Button
                type="primary"
                leftIcon={<FileAddOutlined />}
                className="w-full md:w-auto"
                onClick={() =>
                  navigate(
                    `/receipts/${encodeURIComponent(resolvedReceiptId)}?kind=PURCHASE`,
                  )
                }
              >
                Mở phiếu nhập / Đảo
              </Button>
            )}
            {displayStatus === "REVERSED" && targetPoId && (
              <Button
                type="primary"
                leftIcon={<FileAddOutlined />}
                className="w-full md:w-auto"
                onClick={() =>
                  navigate(
                    `/inspections/create?poId=${encodeURIComponent(targetPoId)}`,
                  )
                }
              >
                Tạo phiếu nhập kho mới từ PO
              </Button>
            )}
            {displayStatus === "CONFIRMED" && resolvedReceiptId && (
              <Button
                type="primary"
                leftIcon={<FileAddOutlined />}
                className="w-full md:w-auto"
                onClick={() =>
                  navigate(
                    `/receipts/${encodeURIComponent(resolvedReceiptId)}?kind=PURCHASE`,
                  )
                }
              >
                Mở phiếu nhập
              </Button>
            )}
            {isConfirmed &&
              inspectionDoc?.custodyReceiptIds &&
              inspectionDoc.custodyReceiptIds.length > 0 && (
                <Button
                  variant="outline"
                  leftIcon={<SafetyCertificateOutlined />}
                  className="flex-1 md:flex-none"
                  onClick={() =>
                    navigate(
                      `/custody-receipts/${inspectionDoc.custodyReceiptIds![0]}`,
                    )
                  }
                >
                  Tạm giữ
                </Button>
              )}
          </div>
        </div>

        {retry && (
          <Alert
            type="warning"
            showIcon
            message="Chưa xác định kết quả thao tác nhập kho."
            action={
              <div className="flex flex-wrap gap-2">
                {!isCreate && (
                  <Button
                    size="small"
                    variant="outline"
                    onClick={() => void inspectionDetailQuery.refetch()}
                  >
                    Làm mới
                  </Button>
                )}
                <Button
                  size="small"
                  type="primary"
                  loading={working}
                  onClick={() => void run(Boolean(pending.current?.confirm))}
                >
                  Thử lại
                </Button>
              </div>
            }
          />
        )}

        {submitError && !receiveModalOpen && (
          <Alert
            type="error"
            showIcon
            message={submitError}
          />
        )}

        {inspectionDoc?.header.previousInspectionId && (
          <Alert
            type="info"
            showIcon
            message={
              <>
                {previousInspectionNo
                  ? `Phiếu nhập kho thay thế cho phiếu ${previousInspectionNo}`
                  : "Phiếu nhập kho thay thế cho phiếu trước đó"}
                {inspectionDoc.header.correctionReason
                  ? `, Lý do: ${inspectionDoc.header.correctionReason}`
                  : ""}
              </>
            }
            action={
              <Button
                size="small"
                variant="outline"
                onClick={() =>
                  navigate(
                    `/inspections/${encodeURIComponent(inspectionDoc.header.previousInspectionId!)}`,
                  )
                }
              >
                Xem phiếu trước
              </Button>
            }
          />
        )}

        {/* Thông tin chung + Theo dõi tình trạng (2 khối 8:4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Khung Thông tin chung (8 cột) */}
          <Card className="lg:col-span-8 rounded-md border border-border-divider bg-white">
            <h3 className="text-(length:--font-size-md) font-bold text-text-main border-b border-border-divider pb-2 mb-4">
              Thông tin chung
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-(length:--font-size-sm)">
              <div>
                <label className="block text-text-secondary mb-1">
                  Đơn mua hàng *
                </label>
                {choosePo ? (
                  <FieldError error={currentErrors?.header?.po}>
                    {(aria) => (
                      <Select
                        {...aria}
                        status={currentErrors?.header?.po ? "error" : undefined}
                        aria-label="Đơn mua hàng"
                        showSearch
                        className="w-full"
                        loading={poListLoading}
                        optionFilterProp="label"
                        placeholder="Chọn đơn mua đang mở"
                        value={targetPoId || undefined}
                        disabled={working || retry}
                        notFoundContent={
                          poListLoading
                            ? "Đang tải…"
                            : "Không có đơn mua Đang mở / Nhận một phần"
                        }
                        options={poOptions}
                        onChange={(poId: string) => {
                          setOverride(undefined);
                          setFormErrors(undefined);
                          setSubmitError(null);
                          setSearchParams({ poId });
                        }}
                      />
                    )}
                  </FieldError>
                ) : (
                  <Input
                    disabled
                    value={poData?.documentNo || targetPoId || "—"}
                    className="font-mono font-semibold"
                  />
                )}
              </div>
              <div>
                <label className="block text-text-secondary mb-1">
                  Nhà cung cấp
                </label>
                {targetPoId && poDetailQuery.isFetching && !poData ? (
                  <div className="flex h-8 items-center rounded-sm border border-border-divider bg-bg-surface/40 px-3">
                    <InlineValueSkeleton
                      ariaLabel="Đang tải nhà cung cấp"
                      className="w-32"
                    />
                  </div>
                ) : (
                  <Input
                    disabled
                    value={
                      poData?.supplier?.name || poData?.supplier?.code || "—"
                    }
                    className="font-medium truncate"
                  />
                )}
              </div>
              <div>
                <label className="block text-text-secondary mb-1">
                  Kho nhận *
                </label>
                {targetPoId && poDetailQuery.isFetching && !poData ? (
                  <div className="flex h-8 items-center rounded-sm border border-border-divider bg-bg-surface/40 px-3">
                    <InlineValueSkeleton
                      ariaLabel="Đang tải kho nhận"
                      className="w-28"
                    />
                  </div>
                ) : (
                  <Input
                    disabled
                    value={
                      poData?.warehouse?.name || poData?.warehouse?.code || "—"
                    }
                    className="font-medium"
                  />
                )}
              </div>
              <div>
                <label
                  htmlFor="inspection-deliveryReference"
                  className="block text-text-secondary mb-1"
                >
                  Số chứng từ giao
                </label>
                <FieldError error={currentErrors?.header?.deliveryReference}>
                  {(aria) => (
                    <Input
                      {...aria}
                      id="inspection-deliveryReference"
                      status={
                        currentErrors?.header?.deliveryReference
                          ? "error"
                          : undefined
                      }
                      disabled={locked}
                      placeholder="Ví dụ: GH-2026-001..."
                      maxLength={100}
                      value={deliveryReference}
                      onChange={(e) =>
                        change({ deliveryReference: e.target.value })
                      }
                    />
                  )}
                </FieldError>
              </div>
              <div>
                <label
                  htmlFor="inspection-deliveredBy"
                  className="block text-text-secondary mb-1"
                >
                  Người giao hàng
                </label>
                <FieldError error={currentErrors?.header?.deliveredBy}>
                  {(aria) => (
                    <Input
                      {...aria}
                      id="inspection-deliveredBy"
                      status={
                        currentErrors?.header?.deliveredBy ? "error" : undefined
                      }
                      disabled={locked}
                      placeholder="Tên tài xế..."
                      maxLength={140}
                      value={deliveredBy}
                      onChange={(e) => change({ deliveredBy: e.target.value })}
                    />
                  )}
                </FieldError>
              </div>
              <div>
                <label
                  htmlFor="inspection-delivererContact"
                  className="block text-text-secondary mb-1"
                >
                  SĐT người giao
                </label>
                <FieldError error={currentErrors?.header?.delivererContact}>
                  {(aria) => (
                    <Input
                      {...aria}
                      id="inspection-delivererContact"
                      status={
                        currentErrors?.header?.delivererContact
                          ? "error"
                          : undefined
                      }
                      type="tel"
                      disabled={locked}
                      placeholder="Ví dụ: 0901234567"
                      maxLength={17}
                      value={delivererContact}
                      onChange={(e) =>
                        change({
                          delivererContact: e.target.value.replace(
                            /[^\d+().\- ]/g,
                            "",
                          ),
                        })
                      }
                    />
                  )}
                </FieldError>
              </div>
              <div>
                <label
                  htmlFor="inspection-arrivedAt"
                  className="block text-text-secondary mb-1"
                >
                  Thời điểm nhận *
                </label>
                <FieldError error={currentErrors?.header?.arrivedAt}>
                  {(aria) => (
                    <DatePicker
                      {...aria}
                      id="inspection-arrivedAt"
                      status={
                        currentErrors?.header?.arrivedAt ? "error" : undefined
                      }
                      showTime={{ format: "HH:mm" }}
                      disableFuture
                      disabled={locked}
                      value={arrivedAt}
                      className="w-full"
                      onValueChange={(next) => change({ arrivedAt: next })}
                    />
                  )}
                </FieldError>
              </div>
            </div>
          </Card>

          {/* Khung Theo dõi tình trạng (4 cột) */}
          <Card className="lg:col-span-4 rounded-md border border-border-divider bg-white">
            <div className="space-y-4">
              <h3 className="text-(length:--font-size-md) font-bold text-text-main border-b border-border-divider pb-2">
                Theo dõi tình trạng
              </h3>
              <div className="space-y-3 text-(length:--font-size-md)">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-text-secondary">
                    Trạng thái:
                  </span>
                  <Tag color={statusInfo.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                    {statusInfo.label}
                  </Tag>
                </div>
                {inspectionDoc?.receiptCode && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text-secondary">
                      Mã phiếu nhập:
                    </span>
                    <span className="font-mono font-semibold text-text-main">
                      {inspectionDoc.receiptCode}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 border-t border-border-divider pt-3">
                  <span className="font-medium text-text-secondary">
                    Tổng thực nhận:
                  </span>
                  <strong className="text-right text-text-main font-semibold tabular-nums">
                    {totalHasQty
                      ? totalSummaryText
                      : lines.length
                        ? "0"
                        : "—"}
                  </strong>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Bảng Chi Tiết Hàng Hóa (Editable Grid) */}
        <Card className="rounded-md border border-border-divider bg-white">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border-divider pb-2">
              <h3 className="text-(length:--font-size-md) font-bold text-text-main">
                Chi tiết hàng hóa
              </h3>
            </div>

            <FieldError error={currentErrors?.selection} />
            {contextQuery.isError && (
              <Alert
                type="error"
                message="Không tải được dữ liệu đơn mua để nhập kho"
              />
            )}
            {isCreate && poListError && (
              <Alert
                type="error"
                message="Không tải được danh sách đơn mua đang mở"
              />
            )}
            {isCreate && !targetPoId ? (
              <Alert
                type="info"
                showIcon
                message="Chọn đơn mua hàng ở mục “Thông tin chung” để bắt đầu tạo phiếu nhập kho"
                description={
                  !poListLoading && !poListError && purchaseOrders.length === 0
                    ? "Hiện chưa có đơn mua nào ở trạng thái Chờ nhận hoặc Nhận một phần trong kho bạn phụ trách."
                    : undefined
                }
              />
            ) : isCreate && contextQuery.isFetching && !context ? (
              <TableSkeleton
                rows={4}
                columns={6}
                ariaLabel="Đang tải dữ liệu đơn mua"
              />
            ) : nothingToReceive ? (
              <Alert type="info" message="Đơn đã nhận đủ" />
            ) : (
              <InspectionLinesGrid
                lines={lines}
                context={context}
                readOnly={locked}
                compareWithPo={compareWithPo}
                onChange={changeLines}
                refreshContext={() => contextQuery.refetch()}
                errors={currentErrors?.rows}
                quantityErrors={currentErrors?.quantities}
              />
            )}
          </div>
        </Card>

        {cancelOpen && inspectionDoc && (
          <CancelDraftModal
            title="Hủy phiếu nhập kho"
            onClose={() => setCancelOpen(false)}
            submit={async (reason, operationKey) => {
              await cancelInspection({
                id: inspectionDoc._id,
                body: {
                  expectedVersion: inspectionDoc.version,
                  operationKey,
                  reason,
                },
              }).unwrap();
              message.success("Đã hủy phiếu");
              void inspectionDetailQuery.refetch();
            }}
          />
        )}

        <Modal
          open={receiveModalOpen}
          title="Xác nhận nhập kho"
          closable={!working}
          keyboard={!working}
          maskClosable={false}
          onCancel={() => {
            if (!working) {
              setReceiveModalOpen(false);
              setSubmitError(null);
            }
          }}
          footer={
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              <Button
                variant="outline"
                leftIcon={<CloseOutlined />}
                className="w-full sm:w-auto"
                disabled={working}
                onClick={() => {
                  setReceiveModalOpen(false);
                  setSubmitError(null);
                }}
              >
                Quay lại
              </Button>
              <Button
                type="primary"
                leftIcon={<CheckCircleOutlined />}
                className="w-full sm:w-auto"
                loading={pendingAction === "receive"}
                disabled={working}
                onClick={() => void run(true)}
              >
                Nhập kho
              </Button>
            </div>
          }
        >
          <div className="space-y-4 py-2">
            <Alert
              type="warning"
              showIcon
              message="Sau khi nhập kho chỉ có thể đảo phiếu."
            />
            <div className="rounded-md border border-border-divider bg-bg-app p-3 text-(length:--font-size-sm) space-y-1.5 text-text-main">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Đơn mua hàng:</span>
                <span className="font-mono font-semibold">
                  {poData?.documentNo || targetPoId || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Kho nhận:</span>
                <span className="font-medium">
                  {poData?.warehouse?.name || poData?.warehouse?.code || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Số dòng hàng:</span>
                <span className="font-semibold tabular-nums">
                  {lines.length} dòng
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Tổng thực nhận:</span>
                <span className="font-semibold tabular-nums">
                  {totalHasQty ? totalSummaryText : "0"}
                </span>
              </div>
            </div>
            {submitError && (
              <Alert
                type="error"
                showIcon
                message={submitError}
              />
            )}
          </div>
        </Modal>

        {/* Footer Action Bar */}
        {!readOnly && !retry && (
          <div className="sticky bottom-0 z-10 -mx-4 border-t border-border-divider bg-bg-card px-4 pt-3 mobile-sticky-bar md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-3">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
              {inspectionDoc?.workflowStatus === "DRAFT" && (
                <Button
                  variant="outline"
                  leftIcon={<CloseOutlined />}
                  className="w-full sm:w-auto"
                  onClick={() => setCancelOpen(true)}
                  disabled={working || retry}
                >
                  Hủy phiếu
                </Button>
              )}
              <Button
                variant="outline"
                leftIcon={<SaveOutlined />}
                className="w-full sm:w-auto"
                onClick={() => void run(false)}
                loading={pendingAction === "draft"}
                disabled={
                  working || contextQuery.isFetching || nothingToReceive
                }
              >
                Lưu nháp
              </Button>
              <Button
                type="primary"
                leftIcon={<CheckCircleOutlined />}
                className="w-full sm:w-auto"
                onClick={() => void openReceiveModal()}
                loading={pendingAction === "receive"}
                disabled={
                  working ||
                  contextQuery.isFetching ||
                  nothingToReceive ||
                  !canReceive
                }
              >
                Nhập kho
              </Button>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
