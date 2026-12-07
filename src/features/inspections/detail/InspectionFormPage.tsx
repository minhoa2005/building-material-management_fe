import { readDocumentDecimal } from "@shared/lib/unitQuantity";
import { useUnitName } from "@shared/lib/useUnitName";
import { exactOrZero, parseExactDecimal } from "@shared/lib/exactDecimal";
import React, { useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  EditOutlined,
  FileAddOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
  UnlockOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  DetailPageSkeleton,
  InlineValueSkeleton,
  Input,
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
import {
  CorrectionBlockersModal,
  CorrectionSubmitModal,
} from "../components/InspectionCorrectionModals";
import type {
  CorrectionFormSnapshot,
  CorrectionBlocker,
  InspectionCommandLinePayload,
  InspectionContextResponse,
  InspectionLineItem,
  InspectionRowErrors,
  InspectionDraftLine,
} from "@shared/types/inspections/inspection.types";
import {
  useGetPurchaseOrderQuery,
  useGetPurchaseOrdersQuery,
} from "@features/purchase-orders/api/purchaseOrdersApi";
import {
  useCancelInspectionMutation,
  useReopenInspectionMutation,
  useConfirmInspectionMutation,
  useCreateInspectionMutation,
  useGetInspectionContextQuery,
  useGetInspectionDetailQuery,
  useLazyGetCorrectionPreflightQuery,
  useLazyGetInspectionDetailQuery,
  useUpdateInspectionMutation,
} from "../api/inspectionsApi";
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
  looseUnitError,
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
  confirm: boolean,
  correction: boolean,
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
      looseUnitError(context, row) ??
      (poLine &&
      row.lotId &&
      !lotId &&
      !unitFactor(context, row, lineUnit(context, row))
        ? "Đơn vị thiếu quy đổi hợp lệ."
        : undefined);
    const ownershipDecision =
      row.qualityCode !== "GOOD" && row.ownershipDecision !== "CUSTODY"
        ? "Hàng chưa đạt phải chọn Tạm giữ."
        : (confirm || correction) && row.ownershipDecision === "REJECT"
          ? "Chọn lại quyết định xử lý cho dòng Từ chối."
          : undefined;
    const destinationLocationId =
      row.ownershipDecision === "ACCEPT" &&
      (confirm || row.destinationLocationId) &&
      !context.locations?.some(
        (loc) =>
          loc?.kind === "RECEIVING" && loc._id === row.destinationLocationId,
      )
        ? "Chưa chọn bãi nhận hàng"
        : undefined;
    const handlingNote =
      (row.handlingNote?.trim().length ?? 0) > 2000
        ? "Ghi chú tối đa 2.000 ký tự."
        : undefined;
    if (
      po ||
      lotId ||
      enteredUnit ||
      destinationLocationId ||
      ownershipDecision ||
      handlingNote
    )
      rows[inspectionRowKey(row, index)] = {
        poLineId: po,
        lotId,
        enteredUnit,
        destinationLocationId,
        ownershipDecision,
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
) {
  const errors = inspectionQuantityErrors(context, lines, includeUntouched, confirm);
  return Object.fromEntries(
    lines.flatMap((line, index) =>
      errors[index] ? [[inspectionRowKey(line, index), errors[index]]] : [],
    ),
  );
}

function inspectionSelectionError(lines: InspectionDraftLine[]) {
  return !lines.length
    ? "Thêm ít nhất một dòng kiểm hàng."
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
  const locationId = context.locations?.find(
    (row) => row?.kind === "RECEIVING",
  )?._id;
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
        qualityCode: "GOOD",
        ownershipDecision: "ACCEPT",
        packagingCondition: "SEALED",
        destinationLocationId: locationId,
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
type ConfirmFields = {
  expectedVersion: number;
  expectedPoVersion: number;
  operationKey: string;
  destinations: Array<{ inspectionItemId: string; locationId: string }>;
};
type PendingInspection = {
  poId: string;
  id?: string;
  version?: number;
  key: string;
  form: SaveFields;
  confirm: boolean;
  saved?: CommandReceipt;
  confirmation?: ConfirmFields;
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
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useNavigateBack("/inspections");
  const canCreate = useHasPermission("goods_receipt_inspection:create");
  const unitName = useUnitName();
  const canConfirm = useHasPermission("goods_receipt_inspection:update");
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
  const [confirmInspection] = useConfirmInspectionMutation();
  const [cancelInspection] = useCancelInspectionMutation();
  const [reopenInspection] = useReopenInspectionMutation();
  const [reopenOpen, setReopenOpen] = useState(false);
  const [triggerCorrectionPreflight, preflightState] =
    useLazyGetCorrectionPreflightQuery();
  const [initialDate] = useState(() => toLocalInputValue(new Date()));
  const [override, setOverride] = useState<{
    key: string;
    form: Draft;
    linesEdited: boolean;
  }>();
  const [formErrors, setFormErrors] = useState<FormErrors>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    "draft" | "confirm" | null
  >(null);
  const working = pendingAction !== null;
  const [retry, setRetry] = useState(false);
  const pending = useRef<PendingInspection | undefined>(undefined);
  const commandBusy = useRef(false);
  const formRef = useRef<HTMLDivElement>(null);
  const [correctionTargetId, setCorrectionTargetId] = useState<string | null>(
    null,
  );
  const [blockerModal, setBlockerModal] = useState<{
    targetId: string;
    blockers: CorrectionBlocker[];
    reason?: string;
    errorMsg?: string;
  } | null>(null);
  const [correctionSnapshot, setCorrectionSnapshot] =
    useState<CorrectionFormSnapshot | null>(null);
  const [correctionVersion, setCorrectionVersion] = useState<number>(0);
  const correctionActive = Boolean(
    !isCreate && id && correctionTargetId === id && inspectionDoc?._id === id,
  );
  const blockerModalOpen = Boolean(
    !isCreate && id && blockerModal?.targetId === id,
  );
  const formKey = isCreate ? targetPoId : id;
  const firstLocation = context?.locations?.find(
    (row) => row?.kind === "RECEIVING",
  )?._id;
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
          const ownershipDecision =
            line.details?.ownershipDecision ??
            (line.details?.disposition === "PENDING"
              ? "CUSTODY"
              : (line.details?.disposition ?? "ACCEPT"));
          const storedQty = String(line.enteredQty ?? line.qtyBase ?? "0");
          return {
            ...line,
            id: correctionActive ? undefined : line._id,
            poLineId: line.details?.poLineId ?? "",
            enteredQty: parseExactDecimal(storedQty)?.toFixed() ?? storedQty,
            enteredUnit:
              line.enteredUnit ??
              line.enteredUomCodeSnapshot ??
              line.baseUnitSnapshot,
            savedConversion: !correctionActive && line.baseUnitsPerUnit ? {
              poLineId: line.details?.poLineId,
              lotId: line.lotId,
              enteredUnit: line.enteredUnit ?? line.enteredUomCodeSnapshot ?? line.baseUnitSnapshot,
              baseUnit: line.baseUnitSnapshot,
              baseUnitsPerUnit: line.baseUnitsPerUnit,
              piecesPerCarton: line.packagingSnapshot?.baseUnitsPerPackage,
              packageUnit: line.packagingSnapshot?.packageUnit,
            } : undefined,
            qualityCode: line.details?.qualityCode ?? "GOOD",
            ownershipDecision,
            packagingCondition: line.details?.packagingCondition ?? "SEALED",
            handlingNote: line.details?.handlingNote,
            destinationLocationId:
              ownershipDecision === "ACCEPT"
                ? (line.details?.receivingLocationId ??
                  (inspectionDoc?.workflowStatus === "DRAFT" || correctionActive
                    ? firstLocation
                    : undefined))
                : undefined,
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
    const detected = context ? quantityErrorsByKey(context, next, true, confirm) : {};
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
        ? validateInspectionLines(context, next, confirm, correctionActive)
        : undefined,
    });
  };
  const isConfirmed = inspectionDoc?.workflowStatus === "CONFIRMED";
  const isCancelled = inspectionDoc?.workflowStatus === "CANCELLED";
  const canCorrect = Boolean(
    !isCreate && isConfirmed && inspectionDoc?.capabilities?.correct,
  );
  const canReopen = Boolean(
    !isCreate && isConfirmed && inspectionDoc?.capabilities?.reopen && context,
  );
  const readOnly = isCreate
    ? !canCreate
    : !(correctionActive || inspectionDoc?.capabilities?.edit);
  const locked = readOnly || working || retry;

  const buildValidatedForm = (
    activeContext: InspectionContextResponse | undefined,
    requireReceivingLocation: boolean,
  ): SaveFields | null => {
    const expectedPoVersion = activeContext?.purchaseOrder.version;
    const header = validateInspectionHeader(
      form,
      targetPoId,
      expectedPoVersion,
    );
    const quantities = activeContext
      ? quantityErrorsByKey(activeContext, lines, true, requireReceivingLocation)
      : {};
    const rows = activeContext
      ? validateInspectionLines(
          activeContext,
          lines,
          requireReceivingLocation,
          correctionActive,
        )
      : {};
    const selection =
      targetPoId && activeContext ? inspectionSelectionError(lines) : undefined;
    setFormErrors({
      formKey,
      header,
      quantities,
      rows,
      selection,
      confirm: requireReceivingLocation,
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
        id: row.id,
        poLineId: row.poLineId,
        lotId: row.lotId,
        enteredQty: readDocumentDecimal(row.enteredQty).value!.toFixed(),
        enteredUnit: row.enteredUnit,
        qualityCode: row.qualityCode,
        ownershipDecision: row.ownershipDecision,
        packagingCondition: row.packagingCondition,
        handlingNote: row.handlingNote?.trim() || undefined,
        receivingLocationId:
          row.ownershipDecision === "ACCEPT"
            ? row.destinationLocationId || undefined
            : undefined,
      })),
    };
  };

  const savedOnCreate = useRef<{ id: string; version: number; poId: string } | null>(null);

  const run = async (confirm: boolean) => {
    if (
      commandBusy.current ||
      (!pending.current && (readOnly || correctionActive))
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
        const validated = buildValidatedForm(activeContext, confirm);
        if (!validated) return;
        command = {
          poId: targetPoId,
          id: inspectionDoc?._id ?? savedDraft?.id,
          version: inspectionDoc?.version ?? savedDraft?.version,
          key: crypto.randomUUID(),
          confirm,
          form: validated,
        };
        pending.current = command;
      }
      setPendingAction(command.confirm ? "confirm" : "draft");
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
                lines: command.form.lines.map((row) => ({
                  ...row,
                  id: undefined,
                })),
                creationKey: command.key,
              },
            }).unwrap()
        ).data;
      if (!saved?.id || !Number.isInteger(saved.version)) {
        throw new Error("Invalid inspection save receipt");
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
          const quantities = quantityErrorsByKey(freshContext.data, savedLines, true, true);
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
            setFormErrors({ formKey, quantities, confirm: true });
            focusFirstFieldError(formRef.current);
            message.warning("Đã lưu nháp. Kiểm tra lại số lượng trước khi chốt.");
            return;
          }
          command.confirmation = {
            expectedVersion: saved.version,
            expectedPoVersion: freshContext.data.purchaseOrder.version,
            operationKey: crypto.randomUUID(),
            destinations: command.form.lines.flatMap((row, i) =>
              row.ownershipDecision === "ACCEPT" &&
              row.receivingLocationId &&
              persisted[i]?._id
                ? [
                    {
                      inspectionItemId: persisted[i]._id,
                      locationId: row.receivingLocationId,
                    },
                  ]
                : [],
            ),
          };
        }
        const { data } = await confirmInspection({
          id: saved.id,
          body: command.confirmation,
        }).unwrap();
        if (data?.id !== saved.id || !Array.isArray(data.resultRefs)) {
          throw new Error("Invalid inspection confirmation receipt");
        }
        const receiptId = refOf(data, "goods_receipts");
        const custodyId = refOf(data, "custody_receipts");
        message.success("Đã chốt kiểm hàng");
        if (receiptId)
          navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`);
        else if (custodyId)
          navigate(`/custody-receipts/${encodeURIComponent(custodyId)}`);
        else
          navigate(`/inspections/${encodeURIComponent(saved.id)}`, {
            replace: true,
          });
      } else {
        message.success("Đã lưu nháp phiếu kiểm hàng");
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
      if (!uncertain) {
        pending.current = undefined;
        if (isCreate && command?.saved)
          navigate(`/inspections/${encodeURIComponent(command.saved.id)}`, {
            replace: true,
          });
        else if (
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
      if (error instanceof Error)
        message.error(
          commandError(
            error,
            uncertain
              ? "Chưa xác định kết quả. Hãy thử lại."
              : "Không thể lưu phiếu",
          ),
        );
    } finally {
      commandBusy.current = false;
      setPendingAction(null);
    }
  };

  const checkCorrectionPreflight = async () => {
    if (!inspectionDoc || preflightState.isFetching) return;
    try {
      const res = await triggerCorrectionPreflight(inspectionDoc._id).unwrap();
      const preflight = res.data;
      if (preflight.eligible && preflight.blockers.length === 0) {
        setBlockerModal(null);
        setFormErrors(undefined);
        setOverride(undefined);
        setCorrectionVersion(
          Math.max(inspectionDoc.version, preflight.inspectionVersion),
        );
        setCorrectionTargetId(inspectionDoc._id);
      } else {
        setBlockerModal({
          targetId: inspectionDoc._id,
          blockers: preflight.blockers,
          reason: preflight.reason,
        });
      }
    } catch (error) {
      if (error instanceof Error) message.error(error.message);
      setBlockerModal({
        targetId: inspectionDoc._id,
        blockers: [],
        errorMsg: commandError(
          error,
          "Không thể kiểm tra điều kiện sửa kết quả kiểm.",
        ),
      });
    }
  };

  const exitCorrection = () => {
    setCorrectionTargetId(null);
    setCorrectionSnapshot(null);
    setFormErrors(undefined);
    setOverride(undefined);
  };

  const refreshCorrectionForm = async () => {
    const { data: freshContext } = await contextQuery.refetch().unwrap();
    const validated = buildValidatedForm(freshContext, false);
    return validated ? { ...validated, lines: validated.lines.map(({ id: _lineId, ...row }) => row) } : null;
  };

  const openCorrectionSubmit = async () => {
    if (!inspectionDoc) return;
    let activeContext = context;
    if (!activeContext && targetPoId) {
      activeContext = (await contextQuery.refetch()).data?.data;
    }
    const validated = buildValidatedForm(activeContext, false);
    if (!validated) return;
    setCorrectionSnapshot({
      ...validated,
      lines: validated.lines.map(({ id: _lineId, ...rest }) => rest),
    });
  };

  if (!isCreate && inspectionDetailQuery.isLoading) {
    return (
      <DetailPageSkeleton
        title="Phiếu kiểm hàng"
        breadcrumbItems={[
          { title: "Kiểm hàng", path: "/inspections" },
          "Chi tiết",
        ]}
        ariaLabel="Đang tải phiếu kiểm hàng"
        tableRows={4}
        tableColumns={7}
      />
    );
  }
  if (!isCreate && !inspectionDoc)
    return <Alert type="error" message="Không tải được phiếu kiểm hàng" />;

  // Counted units differ per line, so totals are shown as cartons + loose pieces and base units.
  const summarizeDecision = (
    decision: InspectionLineItem["ownershipDecision"],
  ) => {
    const matched = lines.filter((l) => l.ownershipDecision === decision);
    const total = sumQuantities(context, matched);
    const hasQty =
      matched.length > 0 &&
      (exactOrZero(total.base).gt(0) ||
        matched.some((l) => exactOrZero(l.enteredQty).gt(0)));
    return { matched, hasQty, text: describeQuantities(total, unitName) };
  };
  const acceptedSummary = summarizeDecision("ACCEPT");
  const custodySummary = summarizeDecision("CUSTODY");
  const rejectedSummary = summarizeDecision("REJECT");
  // After posting, the PO's outstanding quantity already excludes this document, so the comparison stops making sense.
  const compareWithPo = !isCancelled && (!isConfirmed || correctionActive);

  return (
    <PageContainer>
      <div ref={formRef} className="space-y-6">
        <PageHeader
          title={
            isCreate
              ? "Kiểm hàng mới"
              : `Phiếu kiểm hàng #${inspectionDoc?.documentNo || id}`
          }
          breadcrumbItems={[
            { title: "Kiểm hàng", path: "/inspections" },
            isCreate
              ? "Kiểm hàng mới"
              : inspectionDoc?.documentNo || id || "Chi tiết",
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
                title={inspectionDoc.documentNo}
              />
            )}
            {canReopen && !retry && !working && (
              <Button
                variant="outline"
                leftIcon={<UnlockOutlined />}
                className="flex-1 md:flex-none"
                onClick={() => setReopenOpen(true)}
              >
                Mở lại phiếu kiểm
              </Button>
            )}
            {canCorrect && !correctionActive && !retry && !working && (
              <Button
                variant="outline"
                leftIcon={<EditOutlined />}
                loading={preflightState.isFetching}
                className="flex-1 md:flex-none"
                onClick={() => void checkCorrectionPreflight()}
              >
                Sửa kết quả kiểm
              </Button>
            )}
            {isConfirmed && inspectionDoc?.goodsReceiptId && (
              <Button
                type="primary"
                leftIcon={<FileAddOutlined />}
                className="w-full md:w-auto"
                onClick={() =>
                  navigate(
                    `/receipts/${encodeURIComponent(inspectionDoc.goodsReceiptId!)}?kind=PURCHASE`,
                  )
                }
              >
                Phiếu nhập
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
            message="Chưa xác định kết quả thao tác kiểm hàng."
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
                  onClick={() => void run(false)}
                >
                  Thử lại
                </Button>
              </div>
            }
          />
        )}

        {inspectionDoc?.replacedBy && (
          <Alert
            type="warning"
            showIcon
            message={`Kết quả kiểm này đã được thay bằng phiếu ${inspectionDoc.replacedBy.documentNo}${
              inspectionDoc.replacedBy.workflowStatus === "DRAFT"
                ? " (đang nháp)"
                : ""
            }.`}
            action={
              <Button
                size="small"
                variant="outline"
                onClick={() =>
                  navigate(
                    `/inspections/${encodeURIComponent(inspectionDoc.replacedBy!._id)}`,
                  )
                }
              >
                Xem phiếu thay thế
              </Button>
            }
          />
        )}

        {inspectionDoc?.header.previousInspectionId && (
          <Alert
            type="info"
            showIcon
            message={
              <>
                {previousInspectionNo
                  ? `Phiếu kiểm thay thế cho phiếu ${previousInspectionNo}`
                  : "Phiếu kiểm thay thế cho phiếu trước đó"}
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
            <h3 className="text-sm font-bold text-text-main border-b border-border-divider pb-2 mb-4">
              Thông tin chung
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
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
                  Kho tiếp nhận *
                </label>
                {targetPoId && poDetailQuery.isFetching && !poData ? (
                  <div className="flex h-8 items-center rounded-sm border border-border-divider bg-bg-surface/40 px-3">
                    <InlineValueSkeleton
                      ariaLabel="Đang tải kho tiếp nhận"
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
                  Số phiếu giao NCC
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
              <h3 className="text-sm font-bold text-text-main border-b border-border-divider pb-2">
                Theo dõi tình trạng
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-text-secondary">
                    Trạng thái:
                  </span>
                  <Tag
                    color={
                      isConfirmed
                        ? "success"
                        : isCancelled
                          ? "error"
                          : "warning"
                    }
                  >
                    {isConfirmed
                      ? "Đã chốt kiểm"
                      : isCancelled
                        ? "Đã hủy"
                        : "Bản nháp"}
                  </Tag>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border-divider pt-3">
                  <span className="font-medium text-text-secondary">
                    Nhập kho:
                  </span>
                  <strong className="text-right text-status-success font-semibold tabular-nums">
                    {acceptedSummary.matched.length
                      ? acceptedSummary.text
                      : lines.length
                        ? "0"
                        : "—"}
                  </strong>
                </div>
                {custodySummary.hasQty && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text-secondary">
                      Tạm giữ:
                    </span>
                    <strong className="text-right text-text-main font-semibold tabular-nums">
                      {custodySummary.text}
                    </strong>
                  </div>
                )}
                {rejectedSummary.hasQty && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text-secondary">
                      Từ chối:
                    </span>
                    <strong className="text-right text-status-danger font-semibold tabular-nums">
                      {rejectedSummary.text}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Bảng Chi Tiết Hàng Hóa (Editable Grid) */}
        <Card className="rounded-md border border-border-divider bg-white">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border-divider pb-2">
              <h3 className="text-sm font-bold text-text-main">
                Chi tiết kiểm hàng
              </h3>
            </div>

            <FieldError error={currentErrors?.selection} />
            {contextQuery.isError && (
              <Alert
                type="error"
                message="Không tải được dữ liệu kiểm hàng của đơn mua"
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
                message="Chọn đơn mua hàng ở mục “Thông tin chung” để bắt đầu kiểm hàng"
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
                ariaLabel="Đang tải dữ liệu kiểm hàng của đơn mua"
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
            title="Hủy phiếu kiểm hàng"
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

        {reopenOpen && inspectionDoc && context && (
          <CancelDraftModal
            title="Mở lại phiếu kiểm"
            onClose={() => setReopenOpen(false)}
            submit={async (reason, operationKey) => {
              try {
                await reopenInspection({
                  id: inspectionDoc._id,
                  body: {
                    expectedVersion: inspectionDoc.version,
                    expectedPoVersion: context.purchaseOrder.version,
                    operationKey,
                    reason,
                  },
                }).unwrap();
              } catch (error) {
                // A refusal usually means the page is stale; reload before the next attempt.
                void inspectionDetailQuery.refetch();
                void contextQuery.refetch();
                throw error;
              }
              setFormErrors(undefined);
              setOverride(undefined);
              message.success("Đã mở lại phiếu kiểm. Phiếu nhập nháp liên quan đã bị hủy.");
              void inspectionDetailQuery.refetch();
              void contextQuery.refetch();
            }}
          />
        )}

        {blockerModalOpen && blockerModal && (
          <CorrectionBlockersModal
            open={blockerModalOpen}
            blockers={blockerModal.blockers}
            reason={blockerModal.reason}
            errorMsg={blockerModal.errorMsg}
            checking={preflightState.isFetching}
            onRecheck={() => void checkCorrectionPreflight()}
            onClose={() => setBlockerModal(null)}
          />
        )}

        {correctionSnapshot && inspectionDoc && (
          <CorrectionSubmitModal
            open
            inspectionId={inspectionDoc._id}
            inspectionVersion={Math.max(
              inspectionDoc.version,
              correctionVersion,
            )}
            canAttachEvidence={canConfirm}
            formSnapshot={correctionSnapshot}
            refreshFormSnapshot={refreshCorrectionForm}
            onVersionConflict={() => {
              setCorrectionSnapshot(null);
              void inspectionDetailQuery.refetch();
              void contextQuery.refetch();
            }}
            onClose={() => setCorrectionSnapshot(null)}
            onSuccess={(newId) => {
              message.success("Đã tạo phiếu kiểm thay thế");
              setCorrectionSnapshot(null);
              setCorrectionTargetId(null);
              setOverride(undefined);
              setFormErrors(undefined);
              navigate(`/inspections/${encodeURIComponent(newId)}`);
            }}
          />
        )}

        {/* Footer Action Bar */}
        {!readOnly && !retry && (
          <div className="sticky bottom-0 z-10 -mx-4 border-t border-border-divider bg-bg-card px-4 pt-3 mobile-sticky-bar md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-3">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
              {correctionActive ? (
                <>
                  <Button
                    variant="outline"
                    leftIcon={<CloseOutlined />}
                    className="w-full sm:w-auto"
                    onClick={exitCorrection}
                  >
                    Hủy sửa
                  </Button>
                  <Button
                    type="primary"
                    leftIcon={<CheckCircleOutlined />}
                    className="w-full sm:w-auto"
                    onClick={() => void openCorrectionSubmit()}
                  >
                    Xác nhận sửa kết quả
                  </Button>
                </>
              ) : (
                <>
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
                    onClick={() => void run(true)}
                    loading={pendingAction === "confirm"}
                    disabled={
                      working ||
                      contextQuery.isFetching ||
                      nothingToReceive ||
                      (isCreate
                        ? !canConfirm
                        : !inspectionDoc?.capabilities?.confirm)
                    }
                  >
                    Chốt kiểm
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
