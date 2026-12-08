import { exactOrZero, parseExactDecimal } from "@shared/lib/exactDecimal";
import { useUnitName } from "@shared/lib/useUnitName";
import React, { useEffect, useRef, useState } from "react";
import {
  DeleteOutlined,
  PlusOutlined,
  ScissorOutlined,
} from "@ant-design/icons";
import {
  Button,
  Input,
  Select,
  Table,
  Tooltip,
  message,
} from "@shared/ui";
import type { ColumnsType } from "@shared/ui";
import { FieldError } from "@shared/components/FieldError";
import { useHasPermission, useIsMobile } from "@shared/hooks";
import { ProductSpecificationCell, formatProductSpecSummary } from "@shared/components";
import { InspectionLinesMobileCards } from "./InspectionLinesMobileCards";
import { LotPickerModal } from "./LotPickerModal";
import type { LotListItem } from "@features/lots/api/lotsApi";
import type {
  InspectionContextResponse,
  InspectionLineItem,
  InspectionDraftLine,
  InspectionRowErrors,
} from "@shared/types/inspections/inspection.types";
import {
  cartonUnitOf,
  defaultInspectionUnit,
  describeQuantities,
  formatPoLineQty,
  piecesPerCartonLabel,
  formatQty,
  inspectionRowKey,
  inspectionLotChange,
  inspectionUnitOptions,
  lineQuantities,
  lineUnit,
  looseCartonWarning,
  splitInspectionUnit,
  sumQuantities,
  unitFactor,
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
  quantityErrors?: Record<string, string>;
}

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
  const unitName = useUnitName();
  // shortcut: one carton unit per catalogue (plan decision 6); name labels per line once a second carton unit exists.
  const packagingName = unitName(cartonUnitOf(context, "")) || "Bao bì";
  const isCompactViewport = useIsMobile(1023);
  const [lotDialogKey, setLotDialogKey] = useState<string | null>(null);
  const latestLines = useRef(lines);
  useEffect(() => { latestLines.current = lines; }, [lines]);
  const latestContext = useRef(context);
  useEffect(() => { latestContext.current = context; }, [context]);
  // Each line is counted in one unit (carton or base); loose pieces live on their own line.
  const baseUnitOf = (poLineId: string) =>
    lineQuantities(context, { poLineId, lotId: "", enteredQty: "0" }).baseUnit;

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
      enteredQty: exactOrZero(base).div(factor).toDecimalPlaces(6).toFixed(),
      enteredUnit: unit,
    });
  };

  const handleLotChange = (index: number, lotId: string) => {
    const current = lines[index];
    if (current) handleUpdateLine(index, inspectionLotChange(context, current, lotId));
  };

  const handleUpdateLine = (
    index: number,
    patch: Partial<InspectionDraftLine>,
  ) => {
    const updated = [...lines];
    const current = updated[index];
    if (!current) return;

    updated[index] = { ...current, ...patch };
    onChange(updated);
  };

  const handleLotCreated = async (key: string, poLineId: string, lot: LotListItem) => {
    await refreshContext?.();
    const current = latestLines.current;
    const ctx = latestContext.current ?? context;
    const index = current.findIndex((line, position) => inspectionRowKey(line, position) === key && line.poLineId === poLineId);
    if (index >= 0) {
      onChange(current.map((line, position) => position === index
        ? { ...line, ...inspectionLotChange(ctx, line, lot.id, lot.piecesPerCarton) }
        : line));
      message.success(`Đã tạo lô ${lot.manufacturerLot} và chọn cho dòng ${index + 1}.`);
    }
    setLotDialogKey(null);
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
      uiKey: crypto.randomUUID(),
      enteredQty: "",
      enteredUnit: splitInspectionUnit(context, current),
      savedConversion: undefined,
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

    const newLine: InspectionDraftLine = {
      uiKey: crypto.randomUUID(),
      poLineId: firstPoLine._id,
      // QĐ-01: no lot until the worker confirms the number printed on the carton.
      lotId: "",
      enteredQty: "",
      enteredUnit: defaultInspectionUnit(context, firstPoLine._id),
    };

    onChange([...lines, newLine]);
  };

  const columns: ColumnsType<InspectionDraftLine> = [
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
          packageUnit: packagingName,
          baseUnit: resolvedSpec?.baseUnit || baseUnitOf(line.poLineId),
        });

        return (
          <div className="space-y-1">
            <FieldError error={errors[inspectionRowKey(line, idx)]?.poLineId} compact>{(aria) => <Select
              {...aria}
              status={aria["aria-invalid"] ? "error" : undefined}
              aria-label="Chọn mặt hàng"
              disabled={Boolean(line.id)}
              value={line.poLineId}
              size="small"
              className="w-full text-(length:--font-size-sm) font-medium"
              onChange={(newPoLineId) => {
                handleUpdateLine(idx, {
                  poLineId: newPoLineId as string,
                  lotId: "",
                  enteredQty: "",
                  quantityTouched: undefined,
                  enteredUnit: defaultInspectionUnit(context, newPoLineId as string),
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
            />}</FieldError>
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
        if (readOnly) {
          return (
            <span className="text-text-main text-(length:--font-size-md)">
              {line.lotLabelSnapshot || line.lotId || "—"}
            </span>
          );
        }

        const batch = context?.batches?.find((b) => b?.id === line.lotId);
        const lotErr = errors[inspectionRowKey(line, idx)]?.lotId;
        return (
          <FieldError error={lotErr} compact>{(aria) => <Button
            {...aria}
            size="small"
            variant="outline"
            block
            danger={Boolean(lotErr)}
            className="!justify-start text-(length:--font-size-md)"
            onClick={() => setLotDialogKey(inspectionRowKey(line, idx))}
          >
            {batch
              ? `${batch.manufacturerLot} (${batch.piecesPerCarton}/${packagingName.toLocaleLowerCase('vi')})`
              : (line.lotId && line.lotLabelSnapshot) || "Chọn số lô..."}
          </Button>}</FieldError>
        );
      },
    },
    {
      title: "Thực nhận *",
      key: "enteredQty",
      width: 144,
      align: "right",
      render: (_, line, idx) => {
        const hasLot = Boolean(line.lotId);
        const quantityError = readOnly ? undefined : quantityErrors?.[inspectionRowKey(line, idx)];
        const q = lineQuantities(context, line);
        const looseWarning = !readOnly && !quantityError ? looseCartonWarning(context, line, unitName) : undefined;
        return (
          <div className="space-y-1 text-right">
            {readOnly ? (
              <span className="font-semibold tabular-nums text-text-main text-(length:--font-size-md)">
                {formatQty(line.enteredQty, 6)} {unitName(lineUnit(context, line))}
              </span>
            ) : (
              <FieldError error={quantityError} compact>{(aria) => <Input
                {...aria}
                aria-label="Thực nhận"
                disabled={!hasLot}
                inputMode="decimal"
                size="small"
                placeholder="0"
                status={quantityError ? "error" : undefined}
                className="w-full text-right tabular-nums"
                value={line.enteredQty}
                onBlur={() => handleUpdateLine(idx, { quantityTouched: true })}
                onChange={(e) =>
                  handleUpdateLine(idx, {
                    enteredQty: e.target.value,
                  })
                }
              />}</FieldError>
            )}
            {q.cartonUnit && exactOrZero(q.base).gt(0) && (
              <div className="text-(length:--font-size-sm) text-text-secondary tabular-nums">
                {describeQuantities(sumQuantities(context, [line]), unitName)}
              </div>
            )}
            {looseWarning && (
              <div
                role="status"
                className="mt-1 rounded-sm border border-status-warning-border bg-status-warning-light px-2 py-1 text-left text-(length:--font-size-sm) text-text-main leading-snug"
              >
                {looseWarning}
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
          return <span className="text-(length:--font-size-sm) text-text-main">{unitName(unit) || "—"}</span>;
        const unitError = errors[inspectionRowKey(line, idx)]?.enteredUnit;
        const hasLot = Boolean(line.lotId);
        return (
          <FieldError error={unitError} compact>{(aria) => <Select
              {...aria}
              aria-label="Đơn vị"
              disabled={!hasLot}
              status={unitError ? "error" : undefined}
              size="small"
              value={unit}
              onChange={(val) => handleUnitChange(idx, val as string)}
              className="w-full text-(length:--font-size-md)"
              options={inspectionUnitOptions(context, line, unitName)}
            />}</FieldError>
        );
      },
    },
    {
      title: "Đã nhận",
      key: "receivedQty",
      width: 140,
      align: "right",
      render: (_, line, idx) => {
        const firstIdx = lines.findIndex((l) => l.poLineId === line.poLineId);
        if (firstIdx !== idx) {
          return (
            <span className="text-(length:--font-size-sm) text-text-secondary">
              —
            </span>
          );
        }
        const poQty = context?.quantities?.find(
          (row) => row?.lineId === line.poLineId,
        );
        if (poQty?.receivedQtyBase == null) {
          return <span className="text-(length:--font-size-sm) text-text-secondary">—</span>;
        }
        return (
          <span className="tabular-nums text-(length:--font-size-md) text-text-main">
            {formatPoLineQty(context, line.poLineId, poQty.receivedQtyBase, unitName)}
          </span>
        );
      },
    },
    ...(compareWithPo
      ? [
          {
            title: (
              <span className="whitespace-nowrap">Thực nhận / Còn nhận</span>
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
              // Same limit the server applies on receive: ordered − received − short-closed − other drafts' receipts.
              const remaining = parseExactDecimal(poQty?.acceptanceHeadroomQtyBase);
              const received = exactOrZero(poQty?.receivedQtyBase);
              const draft = exactOrZero(poQty?.openDraftCommitmentQtyBase);
              const cancelled = exactOrZero(poQty?.cancelledQtyBase);
              const matchingLines = lines.filter(
                (l) => l.poLineId === line.poLineId,
              );
              const current = matchingLines.every(
                (l) => lineQuantities(context, l).base !== undefined,
              )
                ? sumQuantities(context, matchingLines).base
                : undefined;
              const show = (qty: string | undefined) => formatPoLineQty(context, line.poLineId, qty, unitName);
              const excess = current !== undefined && remaining ? exactOrZero(current).minus(remaining) : undefined;
              const over = Boolean(excess?.gt(0));
              const breakdown = [
                `Đặt ${show(poQty?.orderedQtyBase ?? undefined)}`,
                received.gt(0) && `Đã nhập ${show(received.toFixed())}`,
                draft.gt(0) && `Nháp ${show(draft.toFixed())}`,
                cancelled.gt(0) && `Chốt thiếu ${show(cancelled.toFixed())}`,
              ].filter(Boolean).join(" · ");
              return (
                <div className={`flex flex-col items-end ${readOnly ? "" : "min-h-8 justify-center"}`}>
                  <span className={`tabular-nums text-(length:--font-size-md) ${over ? "text-status-danger" : "text-text-main"}`}>
                    {show(current)} / {show(remaining?.toFixed())}
                  </span>
                  {over && (
                    <span className="tabular-nums text-(length:--font-size-sm) text-status-danger">
                      Vượt {show(excess!.toFixed())}
                    </span>
                  )}
                  {(received.gt(0) || draft.gt(0) || cancelled.gt(0)) && (
                    <span className="tabular-nums text-(length:--font-size-sm) text-text-secondary">
                      {breakdown}
                    </span>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      title: "Ghi chú",
      key: "handlingNote",
      width: 160,
      render: (_, line, idx) => {
        if (readOnly) {
          return (
            <span className="text-text-secondary text-(length:--font-size-sm) italic">
              {line.handlingNote || "—"}
            </span>
          );
        }
        return (
          <FieldError error={errors[inspectionRowKey(line, idx)]?.handlingNote} compact>{(aria) => <Input
            {...aria}
            status={aria["aria-invalid"] ? "error" : undefined}
            aria-label="Ghi chú dòng nhập kho"
            size="small"
            maxLength={2000}
            value={line.handlingNote ?? ""}
            placeholder="Ghi chú hàng hỏng/thiếu..."
            onChange={(e) =>
              handleUpdateLine(idx, { handlingNote: e.target.value })
            }
            className="w-full text-(length:--font-size-md)"
          />}</FieldError>
        );
      },
    },
  ];

  const lotDialogLine = lines.find((line, index) => inspectionRowKey(line, index) === lotDialogKey);
  const lotDialogPoLine = context?.lines?.find((line) => line?._id === lotDialogLine?.poLineId);
  // Batches come back in insertion order, so the last one is the newest spec for this product.
  const lotDialogBatches =
    context?.batches?.filter((b) => b?.productId === lotDialogPoLine?.productId) ?? [];

  if (!readOnly) {
    columns.push({
      title: "Thao tác",
      key: "actions",
      width: 90,
      align: "center",
      fixed: "right",
      render: (_, _line, idx) => {
        const splitLabel = "Tách dòng hàng";
        return (
          <div className="flex items-center justify-center gap-1">
            <Tooltip title={splitLabel}>
              <Button
                size="small"
                variant="outline"
                title={splitLabel}
                icon={<ScissorOutlined />}
                disabled={lines.length >= MAX_INSPECTION_LINES}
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
      {!readOnly && lines.some((line) => !line.lotId) && (
        <p className="m-0 text-(length:--font-size-sm) text-text-secondary">
          Chọn số lô ở từng dòng để nhập số lượng.
        </p>
      )}
      {isCompactViewport ? (
        <InspectionLinesMobileCards
          lines={lines}
          context={context}
          readOnly={readOnly}
          compareWithPo={compareWithPo}
          maxLines={MAX_INSPECTION_LINES}
          errors={errors}
          quantityErrors={quantityErrors}
          onUpdateLine={handleUpdateLine}
          onUnitChange={handleUnitChange}
          onSplitLine={handleSplitLine}
          onRemoveLine={handleRemoveLine}
          onOpenLotPicker={setLotDialogKey}
        />
      ) : (
        <Table<InspectionDraftLine>
          className="inspection-lines-table"
          rowKey={(record) => inspectionRowKey(record, lines.indexOf(record))}
          columns={columns}
          dataSource={lines}
          pagination={false}
          scroll={{ x: "max-content" }}
          size="small"
          bordered
        />
      )}

      {!readOnly && (
        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size={isCompactViewport ? "middle" : "small"}
              variant="outline"
              leftIcon={<PlusOutlined />}
              className="flex-1 sm:flex-none"
              onClick={handleAddLine}
              disabled={lines.length >= MAX_INSPECTION_LINES}
            >
              Thêm dòng
            </Button>
            <Button
              size={isCompactViewport ? "middle" : "small"}
              variant="danger-outline"
              leftIcon={<DeleteOutlined />}
              className="flex-1 sm:flex-none"
              onClick={() => onChange([])}
              disabled={lines.length === 0}
            >
              Xóa hết
            </Button>
          </div>
          <span className="text-xs text-text-secondary tabular-nums">
            Tổng số: {lines.length} dòng
          </span>
        </div>
      )}

      {lotDialogPoLine && lotDialogKey !== null && (
        <LotPickerModal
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
          batches={lotDialogBatches}
          canCreate={canCreateLot}
          cartonName={packagingName}
          baseUnitName={unitName(baseUnitOf(lotDialogPoLine._id))}
          piecesLabel={piecesPerCartonLabel(unitName(baseUnitOf(lotDialogPoLine._id)), packagingName)}
          onSelect={(lotId) => {
            const index = lines.findIndex((line, position) => inspectionRowKey(line, position) === lotDialogKey);
            handleLotChange(index, lotId);
            setLotDialogKey(null);
          }}
          onClose={() => setLotDialogKey(null)}
          onCreated={(lot) => handleLotCreated(lotDialogKey, lotDialogPoLine._id, lot)}
        />
      )}
    </div>
  );
};
