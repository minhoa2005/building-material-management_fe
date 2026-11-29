import React, { useId, useState } from "react";
import {
  DeleteOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  ScissorOutlined,
} from "@ant-design/icons";
import {
  Button,
  Input,
  Select,
  Table,
  Tag,
  Tooltip,
  message,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui";
import { useHasPermission } from "@shared/hooks";
import { ProductSpecificationCell, formatProductSpecSummary } from "@shared/components";
import { CreateLotDialog } from "@features/lots";
import type { LotListItem } from "@features/lots/api/lotsApi";
import type {
  InspectionContextResponse,
  InspectionLineItem,
} from "../api/inspectionsApi";
import {
  cartonUnitOf,
  formatQty,
  lineQuantities,
  lineUnit,
  looseUnitError,
  sumQuantities,
  unitFactor,
  type InspectionDraftLine,
} from "./inspectionQuantities";

/** API limit for one inspection record. */
export const MAX_INSPECTION_LINES = 100;

export interface InspectionLinesGridProps {
  lines: InspectionDraftLine[];
  context?: InspectionContextResponse;
  readOnly?: boolean;
  /** Compare counts with the PO's outstanding quantity; off once posting has consumed it. */
  compareWithPo?: boolean;
  onChange: (lines: InspectionDraftLine[]) => void;
  /** Reloads the context so a lot created from the grid shows up in the lot options. */
  refreshContext?: () => Promise<unknown>;
  errors?: InspectionRowErrors;
  quantityErrors?: Record<number, string>;
}

export type InspectionRowErrors = Record<
  number,
  {
    lotId?: string;
    enteredUnit?: string;
    destinationLocationId?: string;
    ownershipDecision?: string;
  }
>;

const QUALITY_LABELS: Record<InspectionLineItem["qualityCode"], string> = {
  GOOD: "Đạt chuẩn",
  DAMAGED: "Hư hỏng - Lỗi",
  PENDING: "Cần xử lý",
  BLOCKED: "Cách ly",
};

const QUALITY_OPTIONS = [
  { value: "GOOD", label: QUALITY_LABELS.GOOD },
  { value: "PENDING", label: QUALITY_LABELS.PENDING },
];

const PACKAGING_LABELS: Record<InspectionLineItem["packagingCondition"], string> = {
  SEALED: "Nguyên thùng",
  LOOSE: "Hàng lẻ",
  OPENED: "Thùng mở/rách",
  TORN: "Rách vỡ bao bì",
  UNKNOWN: "Chưa rõ",
};

const PACKAGING_OPTIONS = [
  { value: "SEALED", label: PACKAGING_LABELS.SEALED },
  { value: "OPENED", label: PACKAGING_LABELS.OPENED },
  { value: "LOOSE", label: PACKAGING_LABELS.LOOSE },
];

const DECISION_LABELS: Record<InspectionLineItem["ownershipDecision"], string> = {
  ACCEPT: "Nhận hàng",
  CUSTODY: "Tạm giữ",
  REJECT: "Từ chối",
};

const CUSTODY_OPTION = { value: "CUSTODY", label: DECISION_LABELS.CUSTODY };
const DECISION_OPTIONS = [
  { value: "ACCEPT", label: DECISION_LABELS.ACCEPT },
  CUSTODY_OPTION,
];

export const InspectionLinesGrid: React.FC<InspectionLinesGridProps> = ({
  lines,
  context,
  readOnly = false,
  compareWithPo = true,
  onChange,
  refreshContext,
  errors = {},
  quantityErrors,
}) => {
  const canCreateLot = useHasPermission("product_lot:create");
  const quantityErrorId = useId();
  const unitErrorId = useId();
  const decisionErrorId = useId();
  const [lotDialogIndex, setLotDialogIndex] = useState<number | null>(null);
  const [lotMenuRow, setLotMenuRow] = useState<number | null>(null);
  const receivingLocations = (context?.locations ?? [])
    .filter((location): location is NonNullable<typeof location> =>
      Boolean(location && location.kind === "RECEIVING"),
    )
    .map((location) => ({
      value: location._id,
      label: location.name
        ? `${location.name}, ${location.code}`
        : location.code,
    }));
  const defaultReceivingLocationId = receivingLocations[0]?.value || "";
  // Each line is counted in one unit (carton or base); loose pieces live on their own line.
  const baseUnitOf = (poLineId: string) =>
    lineQuantities(context, { poLineId, lotId: "", enteredQty: "0" }).baseUnit;
  const perCartonOf = (lotId: string) =>
    context?.batches?.find((b) => b?.id === lotId)?.piecesPerCarton;
  const isCartonLine = (line: InspectionLineItem) => {
    const cartonUnit = cartonUnitOf(context, baseUnitOf(line.poLineId));
    return Boolean(cartonUnit) && lineUnit(context, line) === cartonUnit;
  };

  // Keep the total number of pieces on the same line, re-expressed in the chosen unit.
  const handleUnitChange = (index: number, unit: string) => {
    const current = lines[index];
    if (!current) return;
    if (!current.enteredQty.trim()) {
      handleUpdateLine(index, { enteredUnit: unit });
      return;
    }
    const base = lineQuantities(context, current).base;
    const factor = unitFactor(context, current, unit);
    if (base === undefined || !factor) {
      handleUpdateLine(index, { enteredUnit: unit });
      return;
    }
    handleUpdateLine(index, {
      enteredQty: String(Number((base / factor).toFixed(6))),
      enteredUnit: unit,
    });
  };

  // A lot without carton size cannot be counted in cartons, so fall back to base units with the same total.
  const handleLotChange = (index: number, lotId: string) => {
    const current = lines[index];
    const noCarton = !context?.batches?.find((b) => b?.id === lotId)
      ?.piecesPerCarton;
    const base = lineQuantities(context, current).base;
    if (current && noCarton && isCartonLine(current) && base !== undefined) {
      handleUpdateLine(index, {
        lotId,
        enteredQty: String(Number(base.toFixed(6))),
        enteredUnit: baseUnitOf(current.poLineId),
      });
    } else {
      handleUpdateLine(index, { lotId });
    }
  };

  const handleUpdateLine = (
    index: number,
    patch: Partial<InspectionDraftLine>,
  ) => {
    const updated = [...lines];
    const current = updated[index];
    if (!current) return;

    const next = { ...current, ...patch };

    // Smart logic: if quality changed
    if (patch.qualityCode) {
      if (patch.qualityCode === "GOOD") {
        next.ownershipDecision = "ACCEPT";
        if (!next.destinationLocationId) {
          next.destinationLocationId = defaultReceivingLocationId;
        }
      } else {
        next.ownershipDecision = "CUSTODY";
        next.destinationLocationId = undefined;
      }
    }

    // Smart logic: if decision changed
    if (patch.ownershipDecision) {
      if (patch.ownershipDecision === "ACCEPT" && !next.destinationLocationId) {
        next.destinationLocationId = defaultReceivingLocationId;
      } else if (patch.ownershipDecision === "CUSTODY") {
        next.destinationLocationId = undefined;
      }
    }

    updated[index] = next;
    onChange(updated);
  };

  // A new lot always has piecesPerCarton, so the line keeps its unit (no fallback as in handleLotChange).
  const handleLotCreated = async (index: number, lot: LotListItem) => {
    await refreshContext?.();
    handleUpdateLine(index, { lotId: lot.id });
    setLotDialogIndex(null);
    message.success(
      `Đã tạo lô ${lot.manufacturerLot} và chọn cho dòng ${index + 1}.`,
    );
  };

  const handleRemoveLine = (index: number) => {
    const updated = lines.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleSplitLine = (index: number) => {
    const current = lines[index];
    if (!current || lines.length >= MAX_INSPECTION_LINES) return;

    const updated = [...lines];
    updated.splice(index + 1, 0, {
      ...current,
      id: undefined,
      _id: undefined,
      enteredQty: "",
      quantityTouched: undefined,
    });

    onChange(updated);
  };

  const handleAddLine = () => {
    if (
      !context?.lines ||
      context.lines.length === 0 ||
      lines.length >= MAX_INSPECTION_LINES
    )
      return;
    const firstPoLine = context.lines[0];
    const availableBatches =
      context.batches?.filter((b) => b.productId === firstPoLine.productId) ||
      [];

    const newLine: InspectionLineItem = {
      poLineId: firstPoLine._id,
      // Only an unambiguous lot is preselected; staff pick the printed lot otherwise.
      lotId: availableBatches.length === 1 ? availableBatches[0].id : "",
      enteredQty: "",
      enteredUnit: baseUnitOf(firstPoLine._id),
      qualityCode: "GOOD",
      ownershipDecision: "ACCEPT",
      packagingCondition: "SEALED",
      destinationLocationId: defaultReceivingLocationId,
    };

    onChange([...lines, newLine]);
  };

  const columns: ColumnsType<InspectionLineItem> = [
    {
      title: "#",
      key: "index",
      width: 40,
      align: "center",
      render: (_, __, idx) => (
        <div className={readOnly ? undefined : "flex h-8 items-center justify-center"}>
          <span className="text-text-secondary text-(length:--font-size-sm) tabular-nums">{idx + 1}</span>
        </div>
      ),
    },
    {
      title: "Mặt hàng",
      key: "poLineId",
      width: 240,
      render: (_, line, idx) => {
        const poLine = context?.lines?.find((l) =>
          Boolean(l && l._id === line.poLineId),
        );
        const contextProduct = poLine
          ? context?.products?.find((p) => p.id === poLine.productId)
          : undefined;
        const batch = line.lotId
          ? context?.batches?.find((b) => b.id === line.lotId)
          : undefined;
        const resolvedSpec = line.productSpec ?? poLine?.productSpec ?? contextProduct ?? null;
        const resolvedLotSpec =
          line.lotSpec ??
          (batch
            ? {
                manufacturerLot: batch.manufacturerLot,
                tone: batch.tone ?? null,
                calibre: batch.calibre ?? null,
                piecesPerCarton: batch.piecesPerCarton,
              }
            : null);

        if (readOnly) {
          return (
            <ProductSpecificationCell
              sku={line.productSkuSnapshot || poLine?.productSkuSnapshot || contextProduct?.sku}
              name={line.productNameSnapshot || poLine?.productNameSnapshot || contextProduct?.name}
              productSpec={resolvedSpec}
              lotSpec={resolvedLotSpec}
              packagingSnapshot={line.packagingSnapshot}
              baseUnit={line.baseUnitSnapshot || resolvedSpec?.baseUnit || baseUnitOf(line.poLineId)}
              note={poLine?.note ?? null}
              noteLabel="Ghi chú đơn"
              compact
            />
          );
        }

        const editSpecParts = formatProductSpecSummary(resolvedSpec, {
          piecesPerCarton: resolvedLotSpec?.piecesPerCarton,
          packageUnit: "Thùng",
          baseUnit: resolvedSpec?.baseUnit || baseUnitOf(line.poLineId),
        });

        return (
          <div className="space-y-1">
            <Select
              aria-label="Chọn mặt hàng"
              disabled={Boolean(line.id)}
              value={line.poLineId}
              size="small"
              className="w-full text-(length:--font-size-sm) font-medium"
              onChange={(newPoLineId) => {
                const newPoLine = context?.lines?.find((l) =>
                  Boolean(l && l._id === newPoLineId),
                );
                const batches =
                  context?.batches?.filter((b) =>
                    Boolean(b && b.productId === newPoLine?.productId),
                  ) || [];
                handleUpdateLine(idx, {
                  poLineId: newPoLineId as string,
                  lotId: batches.length === 1 ? batches[0].id : "",
                  enteredUnit: baseUnitOf(newPoLineId as string),
                });
              }}
              options={context?.lines?.filter(Boolean).map((p) => {
                const optionProduct = context?.products?.find((prod) => prod.id === p.productId);
                const sku = p.productSkuSnapshot || p.productSpec?.sku || optionProduct?.sku;
                const baseLabel =
                  p.productNameSnapshot || p.productSpec?.name || optionProduct?.name || sku || p._id;
                const titledLabel = sku && sku !== baseLabel ? `${sku} - ${baseLabel}` : baseLabel;
                return {
                  value: p._id,
                  label: p.note ? `${titledLabel}, ${p.note}` : titledLabel,
                };
              })}
            />
            {editSpecParts.length > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary leading-normal">
                {editSpecParts.join(", ")}
              </div>
            )}
            {poLine?.note && (
              <div className="text-(length:--font-size-sm) text-text-secondary leading-normal">
                Ghi chú đơn: {poLine.note}
              </div>
            )}
          </div>
        );
      },
    },
    {
      // Batches carry no expiry date; carton size is a property of the lot, so it stays on the lot label.
      title: "Số lô *",
      key: "lotId",
      width: 150,
      render: (_, line, idx) => {
        const poLine = context?.lines?.find((l) =>
          Boolean(l && l._id === line.poLineId),
        );
        const productBatches =
          context?.batches?.filter((b) =>
            Boolean(b && b.productId === poLine?.productId),
          ) || [];
        const lineErr = errors[idx];

        if (readOnly) {
          return (
            <span className="text-text-main text-(length:--font-size-md)">
              {line.lotLabelSnapshot || line.lotId || "—"}
            </span>
          );
        }

        return (
          <div>
            <Select
              aria-label="Chọn số lô"
              size="small"
              value={line.lotId || undefined}
              placeholder="Chọn số lô..."
              notFoundContent="Chưa có lô"
              popupMatchSelectWidth={false}
              // Controlled so "Thêm lô mới" can close the menu; focus stays in the Select, so blur never fires.
              open={lotMenuRow === idx}
              onOpenChange={(next) => setLotMenuRow(next ? idx : null)}
              onChange={(val) => handleLotChange(idx, val as string)}
              status={lineErr?.lotId ? "error" : undefined}
              className="w-full text-(length:--font-size-md)"
              options={productBatches.map((b) => ({
                value: b.id,
                label: `${b.manufacturerLot} (${b.piecesPerCarton}/thùng)`,
              }))}
              popupRender={(menu) => (
                <>
                  {canCreateLot && poLine && (
                    <div
                      className="border-b border-border-divider p-1"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      <Button
                        type="text"
                        size="small"
                        block
                        leftIcon={<PlusOutlined />}
                        className="!justify-start text-(length:--font-size-sm) font-medium text-brand"
                        onClick={() => {
                          setLotMenuRow(null);
                          setLotDialogIndex(idx);
                        }}
                      >
                        Thêm lô mới
                      </Button>
                    </div>
                  )}
                  {menu}
                </>
              )}
            />
            {lineErr?.lotId && (
              <span className="block text-(length:--font-size-sm) text-status-danger mt-0.5">
                {lineErr.lotId}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: "Thực nhận *",
      key: "enteredQty",
      width: 144,
      align: "right",
      render: (_, line, idx) => {
        const quantityError = readOnly ? undefined : quantityErrors?.[idx];
        const errorId = `${quantityErrorId}-${idx}`;
        const q = lineQuantities(context, line);
        return (
          <div className="space-y-1 text-right">
            {readOnly ? (
              <span className="font-semibold tabular-nums text-text-main text-(length:--font-size-md)">
                {formatQty(Number(line.enteredQty), 6)} {lineUnit(context, line)}
              </span>
            ) : (
              <Input
                aria-label="Thực nhận"
                inputMode="decimal"
                size="small"
                placeholder="0"
                status={quantityError ? "error" : undefined}
                aria-invalid={quantityError ? true : undefined}
                aria-describedby={quantityError ? errorId : undefined}
                className="w-full text-right tabular-nums"
                value={line.enteredQty}
                onChange={(e) =>
                  handleUpdateLine(idx, {
                    enteredQty: e.target.value,
                    quantityTouched: true,
                  })
                }
              />
            )}
            {quantityError && (
              <div>
                <Tooltip title={quantityError} trigger={["hover", "focus"]}>
                  <span
                    tabIndex={0}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-(length:--font-size-sm) text-status-danger"
                  >
                    <ExclamationCircleOutlined aria-hidden="true" />
                    <span>Giá trị không hợp lệ</span>
                  </span>
                </Tooltip>
                <span id={errorId} hidden>
                  {quantityError}
                </span>
              </div>
            )}
            {q.sqm !== undefined && q.sqm > 0 && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {formatQty(q.sqm, 6)} m²
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Đơn vị",
      key: "enteredUnit",
      width: 136,
      render: (_, line, idx) => {
        const unit = lineUnit(context, line);
        if (readOnly)
          return <span className="text-(length:--font-size-sm) text-text-main">{unit || "—"}</span>;
        const baseUnit = baseUnitOf(line.poLineId);
        const cartonUnit = cartonUnitOf(context, baseUnit);
        const unitError = context
          ? looseUnitError(context, line)
          : errors[idx]?.enteredUnit;
        const errorId = `${unitErrorId}-${idx}`;
        const options = [
          ...(cartonUnit && perCartonOf(line.lotId) ? [cartonUnit] : []),
          baseUnit,
        ].map((value) => ({ value, label: value }));
        return (
          <div>
            <Select
              aria-label="Đơn vị"
              aria-describedby={unitError ? errorId : undefined}
              aria-invalid={unitError ? true : undefined}
              status={unitError ? "error" : undefined}
              size="small"
              value={unit}
              onChange={(val) => handleUnitChange(idx, val as string)}
              className="w-full text-(length:--font-size-md)"
              options={options}
            />
            {unitError && (
              <span
                id={errorId}
                role="alert"
                className="mt-1 block text-(length:--font-size-sm) leading-normal text-status-danger"
              >
                {unitError}
              </span>
            )}
          </div>
        );
      },
    },
    ...(compareWithPo
      ? [
          {
            title: (
              <span className="whitespace-nowrap">Thực nhận / Đặt mua</span>
            ),
            key: "outstanding",
            width: 200,
            align: "right" as const,
            render: (_: unknown, line: InspectionLineItem, idx: number) => {
              // One PO line can be split over several rows; show the comparison once, on its first row.
              const firstIdx = lines.findIndex(
                (l) => l.poLineId === line.poLineId,
              );
              if (firstIdx !== idx) {
                return (
                  <div className={readOnly ? undefined : "flex min-h-8 items-center justify-end"}>
                    <span className="text-(length:--font-size-sm) text-text-secondary">
                      Gộp với dòng {firstIdx + 1}
                    </span>
                  </div>
                );
              }
              const poQty = context?.quantities?.find(
                (row) => row?.lineId === line.poLineId,
              );
              const ordered = poQty?.orderedQtyBase;
              // compareWithPo is only enabled on open drafts and active corrections, so prior posted receipts always apply.
              const received = Number(poQty?.receivedQtyBase ?? 0) || 0;
              const matchingLines = lines.filter(
                (l) =>
                  l.poLineId === line.poLineId &&
                  l.ownershipDecision === "ACCEPT",
              );
              const current = matchingLines.every(
                (l) => lineQuantities(context, l).base !== undefined,
              )
                ? sumQuantities(context, matchingLines).base
                : undefined;
              const actual = current === undefined ? undefined : received + current;
              const orderedQty =
                ordered != null &&
                ordered.trim() !== "" &&
                Number.isFinite(Number(ordered))
                  ? Number(ordered)
                  : undefined;
              return (
                <div className={readOnly ? undefined : "flex min-h-8 items-center justify-end"}>
                  <span className="tabular-nums text-(length:--font-size-md) text-text-main">
                    {formatQty(actual, 6)} / {formatQty(orderedQty, 6)}{" "}
                    {baseUnitOf(line.poLineId)}
                  </span>
                </div>
              );
            },
          },
        ]
      : []),
    {
      title: "Chất lượng",
      key: "qualityCode",
      width: 140,
      render: (_, line, idx) => {
        if (readOnly) {
          const qualityLabel = QUALITY_LABELS[line.qualityCode] ?? line.qualityCode;
          const color =
            line.qualityCode === "GOOD"
              ? "success"
              : line.qualityCode === "DAMAGED"
                ? "error"
                : line.qualityCode === "BLOCKED"
                  ? "purple"
                  : "warning";
          return <Tag color={color} className="text-(length:--font-size-sm) text-text-main!">{qualityLabel}</Tag>;
        }
        return (
          <Select
            aria-label="Chất lượng"
            size="small"
            value={line.qualityCode}
            labelRender={({ label }) => label ?? QUALITY_LABELS[line.qualityCode]}
            onChange={(val) =>
              handleUpdateLine(idx, {
                qualityCode: val as InspectionLineItem["qualityCode"],
              })
            }
            className="w-full text-(length:--font-size-md)"
            options={QUALITY_OPTIONS}
          />
        );
      },
    },
    {
      title: "Bao bì",
      key: "packagingCondition",
      width: 140,
      render: (_, line, idx) =>
        readOnly ? (
          <span className="text-text-main text-(length:--font-size-md)">
            {PACKAGING_LABELS[line.packagingCondition] ?? line.packagingCondition}
          </span>
        ) : (
          <Select
            aria-label="Tình trạng bao bì"
            size="small"
            value={line.packagingCondition}
            labelRender={({ label }) => label ?? PACKAGING_LABELS[line.packagingCondition]}
            onChange={(val) =>
              handleUpdateLine(idx, {
                packagingCondition:
                  val as InspectionLineItem["packagingCondition"],
              })
            }
            className="w-full text-(length:--font-size-md)"
            options={PACKAGING_OPTIONS}
          />
        ),
    },
    {
      title: "Quyết định",
      key: "ownershipDecision",
      width: 150,
      render: (_, line, idx) => {
        const isAccept = line.ownershipDecision === "ACCEPT";
        const decisionLabel = DECISION_LABELS[line.ownershipDecision] ?? line.ownershipDecision;
        const hasInvalidDecision =
          line.ownershipDecision === "REJECT" ||
          (line.qualityCode !== "GOOD" && line.ownershipDecision !== "CUSTODY");
        const decisionError = hasInvalidDecision
          ? errors[idx]?.ownershipDecision
          : undefined;
        const errorId = `${decisionErrorId}-${idx}`;
        const decisionColor = isAccept
          ? "success"
          : line.ownershipDecision === "CUSTODY"
            ? "warning"
            : "error";
        return readOnly ? (
          <Tag color={decisionColor} className="text-(length:--font-size-sm) text-text-main!">{decisionLabel}</Tag>
        ) : (
          <div>
            <Select
              aria-label="Quyết định xử lý"
              aria-describedby={decisionError ? errorId : undefined}
              aria-invalid={Boolean(decisionError)}
              size="small"
              value={line.ownershipDecision}
              labelRender={({ label }) => label ?? decisionLabel}
              onChange={(val) =>
                handleUpdateLine(idx, {
                  ownershipDecision: val as InspectionLineItem["ownershipDecision"],
                })
              }
              status={decisionError ? "error" : undefined}
              className="w-full text-(length:--font-size-md) font-semibold"
              options={line.qualityCode === "GOOD" ? DECISION_OPTIONS : [CUSTODY_OPTION]}
            />
            {decisionError && (
              <span id={errorId} className="mt-0.5 block text-(length:--font-size-sm) text-status-danger" role="alert">
                {decisionError}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: "Bãi tiếp nhận",
      key: "destinationLocationId",
      width: 170,
      render: (_, line, idx) => {
        const isAccept = line.ownershipDecision === "ACCEPT";
        const isCustody = line.ownershipDecision === "CUSTODY";
        const lineErr = errors[idx];

        return !isAccept ? (
          <div className={readOnly ? undefined : "flex h-8 items-center"}>
            {isCustody ? (
              <Tag color="warning" className="text-(length:--font-size-sm) text-text-main!">
                Kho tạm giữ
              </Tag>
            ) : (
              <span className="text-text-secondary text-(length:--font-size-sm)">
                —
              </span>
            )}
          </div>
        ) : readOnly ? (
          <div className="text-text-main font-medium text-(length:--font-size-sm)">
            {context?.locations?.find((l) =>
              Boolean(l && l._id === line.destinationLocationId),
            )?.code ||
              line.destinationLocationId ||
              "—"}
          </div>
        ) : (
          <div>
            <Select
              aria-label="Vị trí tiếp nhận"
              size="small"
              value={line.destinationLocationId || undefined}
              placeholder="-- Chọn bãi tiếp nhận --"
              onChange={(val) =>
                handleUpdateLine(idx, {
                  destinationLocationId: (val as string) || undefined,
                })
              }
              status={lineErr?.destinationLocationId ? "error" : undefined}
              className="w-full text-(length:--font-size-md)"
              options={receivingLocations}
              allowClear
            />
            {lineErr?.destinationLocationId && (
              <span className="block text-(length:--font-size-sm) text-status-danger mt-0.5">
                {lineErr.destinationLocationId}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: "Ghi chú",
      key: "handlingNote",
      width: 140,
      render: (_, line, idx) => {
        if (readOnly) {
          return (
            <span className="text-text-secondary text-(length:--font-size-sm) italic">
              {line.handlingNote || "—"}
            </span>
          );
        }
        return (
          <Input
            aria-label="Ghi chú dòng kiểm"
            size="small"
            maxLength={2000}
            value={line.handlingNote ?? ""}
            placeholder="Ghi chú..."
            onChange={(e) =>
              handleUpdateLine(idx, { handlingNote: e.target.value })
            }
            className="w-full text-(length:--font-size-md)"
          />
        );
      },
    },
  ];

  const lotDialogPoLine =
    lotDialogIndex === null
      ? undefined
      : context?.lines?.find((l) =>
          Boolean(l && l._id === lines[lotDialogIndex]?.poLineId),
        );
  // Batches come back in insertion order, so the last one is the newest spec for this product.
  const lotDialogDefaults = context?.batches
    ?.filter((b) => b?.productId === lotDialogPoLine?.productId)
    .at(-1);

  if (!readOnly) {
    columns.push({
      title: "Thao tác",
      key: "actions",
      width: 90,
      align: "center",
      fixed: "right",
      render: (_, line, idx) => {
        const splitLabel =
          line.ownershipDecision === "REJECT"
            ? "Chọn lại quyết định trước khi tách dòng"
            : "Tách dòng hàng";
        return (
          <div className="flex items-center justify-center gap-1">
            <Tooltip title={splitLabel}>
              <Button
                size="small"
                variant="outline"
                title={splitLabel}
                icon={<ScissorOutlined />}
                disabled={line.ownershipDecision === "REJECT"}
                onClick={() => handleSplitLine(idx)}
                className="text-text-secondary hover:text-brand"
              />
            </Tooltip>
            <Tooltip title="Xóa dòng">
              <Button
                size="small"
                variant="danger-outline"
                title="Xóa dòng"
                icon={<DeleteOutlined />}
                onClick={() => handleRemoveLine(idx)}
                disabled={lines.length <= 1}
              />
            </Tooltip>
          </div>
        );
      },
    });
  }

  return (
    <div className="visible-table-scroll w-full min-w-0 space-y-3">
      <Table<InspectionLineItem>
        className="inspection-lines-table"
        rowKey={(record) =>
          record.id || record._id || `new-${lines.indexOf(record)}`
        }
        columns={columns}
        dataSource={lines}
        pagination={false}
        scroll={{ x: "max-content" }}
        size="small"
        bordered
      />

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <Button
              size="small"
              variant="outline"
              leftIcon={<PlusOutlined />}
              onClick={handleAddLine}
              disabled={lines.length >= MAX_INSPECTION_LINES}
            >
              Thêm dòng
            </Button>
            <Button
              size="small"
              variant="danger-outline"
              leftIcon={<DeleteOutlined />}
              onClick={() => onChange([])}
              disabled={lines.length === 0}
            >
              Xóa hết
            </Button>
          </div>
          <span className="text-xs text-text-secondary">
            Tổng số: {lines.length} dòng
          </span>
        </div>
      )}

      {lotDialogPoLine && lotDialogIndex !== null && (
        <CreateLotDialog
          product={{
            id: lotDialogPoLine.productId,
            label:
              [
                lotDialogPoLine.productNameSnapshot,
                lotDialogPoLine.productSkuSnapshot,
              ]
                .filter(Boolean)
                .join(", ") || lotDialogPoLine.productId,
          }}
          defaults={
            lotDialogDefaults && {
              fromLot: lotDialogDefaults.manufacturerLot,
              piecesPerCarton: lotDialogDefaults.piecesPerCarton,
              cartonLengthMm: lotDialogDefaults.cartonLengthMm,
              cartonWidthMm: lotDialogDefaults.cartonWidthMm,
              cartonHeightMm: lotDialogDefaults.cartonHeightMm,
            }
          }
          onClose={() => setLotDialogIndex(null)}
          onCreated={(lot) => handleLotCreated(lotDialogIndex, lot)}
        />
      )}
    </div>
  );
};
