import { useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, TableSkeleton, message } from '@shared/ui';
import {
  ProductSearchInput,
  type ProductRemoteSearchResult,
  type ProductSearchItem,
} from '@shared/components';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { useIsMobile, useRetryableCommand } from '@shared/hooks';
import { vnToday } from '@shared/lib';
import { commandConflict } from '@shared/lib/commandReceipt';
import { parseExactDecimal } from '@shared/lib/exactDecimal';
import { useUomCatalog } from '@shared/lib/useUnitName';
import { useGetSupplierNamesQuery } from '@features/suppliers';
import type {
  CreatePurchaseOrderInput,
  DirectPurchaseOrderOptionProduct,
  PurchaseOrderDetail,
  UpdatePurchaseOrderInput,
} from '@shared/types/purchase-orders/purchase-order.types';
import {
  useCreatePurchaseOrderMutation,
  useGetPurchaseOrderProductOptionsQuery,
  useGetPurchaseOrderWarehouseOptionsQuery,
  useLazyGetPurchaseOrderProductDetailQuery,
  useUpdatePurchaseOrderMutation,
} from '../api/purchaseOrdersApi';
import {
  parsePurchaseDecimal,
  purchaseTotalError,
  sumLineAmounts,
} from '../components/purchaseOrderLineUtils';
import { commandErrorMessage } from '../detail/components/purchaseOrderCommandErrors';
import {
  defaultDirectOrderUnit,
  defaultDirectPriceUnit,
  directLinePricingInput,
  normalizeDirectLineQuantity,
  validateDirectLine,
  type DirectPoDraftLine,
} from './directPurchaseOrderUtils';
import { DirectPurchaseOrderMobileCards } from './DirectPurchaseOrderMobileCards';
import { DirectPurchaseOrderSidebar } from './DirectPurchaseOrderSidebar';
import { DirectPurchaseOrderTable } from './DirectPurchaseOrderTable';

export interface DirectPurchaseOrderEditorProps {
  initialOrder?: PurchaseOrderDetail;
  onSaved: (poId: string) => void;
  onCancel: () => void;
  onVersionConflict?: () => void;
}

const vnDateInput = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) : '';

function useDirectPoRemoteSearch(
  term: string,
  skip: boolean,
): ProductRemoteSearchResult<DirectPurchaseOrderOptionProduct & ProductSearchItem> {
  const search = useGetPurchaseOrderProductOptionsQuery(term, { skip });
  return {
    items: (search.currentData?.data.items ?? []) as Array<
      DirectPurchaseOrderOptionProduct & ProductSearchItem
    >,
    isFetching: search.isFetching,
    isError: search.isError,
    refetch: () => {
      void search.refetch();
    },
  };
}

function buildInitialCatalog(
  initialOrder?: PurchaseOrderDetail,
): Record<string, DirectPurchaseOrderOptionProduct> {
  const catalog: Record<string, DirectPurchaseOrderOptionProduct> = {};
  for (const product of initialOrder?.draftEdit?.products ?? []) {
    catalog[product.id] = product;
  }
  return catalog;
}

function buildInitialLines(
  initialOrder?: PurchaseOrderDetail,
  catalog: Record<string, DirectPurchaseOrderOptionProduct> = {},
): DirectPoDraftLine[] {
  if (!initialOrder?.draftEdit?.lines?.length) return [];
  const previewById = new Map(initialOrder.lines.map((item) => [item.lineId, item]));
  return initialOrder.draftEdit.lines.map((draftLine, index) => {
    const preview = previewById.get(draftLine.id);
    const productId = draftLine.productId ?? preview?.product.id ?? '';
    const catalogProduct = catalog[productId];
    const baseUnit =
      draftLine.baseUnitSnapshot ??
      preview?.baseUom?.code ??
      catalogProduct?.baseUnit ??
      '';
    const uomCode =
      draftLine.enteredUomCode ??
      preview?.enteredUnit ??
      (catalogProduct ? defaultDirectOrderUnit(catalogProduct) : baseUnit);

    return {
      localKey: draftLine.id || `edit-${index}`,
      persistedId: draftLine.id,
      productId,
      productSku: preview?.product.sku ?? catalogProduct?.sku ?? '',
      productName: preview?.product.name ?? catalogProduct?.name ?? draftLine.id,
      productSpec: preview?.productSpec ?? null,
      baseUnit,
      wholeBaseUnits:
        preview?.productSpec?.wholeBaseUnits ?? catalogProduct?.wholeBaseUnits ?? true,
      uomCode,
      enteredQty:
        parseExactDecimal(draftLine.enteredQty)?.toFixed() ?? draftLine.enteredQty ?? '',
      priceUnit:
        draftLine.priceUnit ??
        preview?.priceUnit ??
        (catalogProduct ? defaultDirectPriceUnit(catalogProduct) : ''),
      unitPurchasePrice:
        parseExactDecimal(draftLine.unitPurchasePrice)?.toFixed() ??
        draftLine.unitPurchasePrice ??
        '',
      note: draftLine.note ?? '',
      savedSnapshot: {
        enteredUomCode: draftLine.enteredUomCode ?? uomCode,
        baseUnitsPerUnit: draftLine.baseUnitsPerUnit,
        baseUnitSnapshot: draftLine.baseUnitSnapshot,
        enteredUomIsCarton: draftLine.enteredUomIsCarton,
        enteredUomAreaMm2: draftLine.enteredUomAreaMm2,
        packagingSnapshot: preview?.packagingSnapshot ?? null,
      },
    };
  });
}

export function DirectPurchaseOrderEditor({
  initialOrder,
  onSaved,
  onCancel,
  onVersionConflict,
}: DirectPurchaseOrderEditorProps) {
  const isEdit = Boolean(initialOrder);
  const initialDate = vnDateInput(initialOrder?.expectedOn);
  const isCompact = useIsMobile(1023);
  const { unitName, lookupName } = useUomCatalog();
  const editorRef = useRef<HTMLDivElement>(null);
  const rowSeq = useRef(0);
  const loadingProductRef = useRef(false);

  const [productCatalog, setProductCatalog] = useState<
    Record<string, DirectPurchaseOrderOptionProduct>
  >(() => buildInitialCatalog(initialOrder));
  const [warehouseId, setWarehouseId] = useState<string>(initialOrder?.warehouse?.id ?? '');
  const [supplierId, setSupplierId] = useState<string>(initialOrder?.supplier?.id ?? '');
  const [expectedOn, setExpectedOn] = useState<string>(initialDate);
  const [lines, setLines] = useState<DirectPoDraftLine[]>(() =>
    buildInitialLines(initialOrder, productCatalog),
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [failedProductId, setFailedProductId] = useState<string | undefined>(undefined);

  const warehouseQuery = useGetPurchaseOrderWarehouseOptionsQuery();
  const supplierQuery = useGetSupplierNamesQuery();
  const [loadProductDetail] = useLazyGetPurchaseOrderProductDetailQuery();
  const [createPo, { isLoading: isCreating }] = useCreatePurchaseOrderMutation();
  const [updatePo, { isLoading: isUpdating }] = useUpdatePurchaseOrderMutation();
  const { run: runStableCommand, uncertain } = useRetryableCommand();

  const saving = isCreating || isUpdating;
  const locked = saving || uncertain;
  const warehouses = warehouseQuery.data?.data.warehouses ?? [];
  const suppliers = supplierQuery.data?.data ?? [];

  const selectedProductIds = useMemo(
    () => new Set(lines.map((line) => line.productId)),
    [lines],
  );

  const totalAmount = useMemo(
    () =>
      sumLineAmounts(
        lines.map((line) =>
          directLinePricingInput(line, productCatalog[line.productId], unitName, lookupName),
        ),
      ),
    [lines, productCatalog, unitName, lookupName],
  );

  const validateHeader = () => {
    const today = vnToday();
    return {
      warehouseId: !warehouseId ? 'Chọn kho nhận hàng.' : undefined,
      supplierId: !supplierId ? 'Chọn nhà cung cấp.' : undefined,
      expectedOn:
        expectedOn && (!isEdit || expectedOn !== initialDate) && expectedOn < today
          ? 'Ngày dự kiến giao không được trước hôm nay.'
          : undefined,
    };
  };

  const headerErrors: { warehouseId?: string; supplierId?: string; expectedOn?: string } =
    submitAttempted ? validateHeader() : {};
  const linesSelectionError =
    submitAttempted && lines.length === 0
      ? 'Thêm ít nhất một sản phẩm vào đơn mua hàng.'
      : undefined;
  const totalError = submitAttempted ? purchaseTotalError(totalAmount) : undefined;

  const appendProductLine = (product: DirectPurchaseOrderOptionProduct) => {
    setLines((prev) => {
      if (prev.some((line) => line.productId === product.id) || prev.length >= 100) {
        return prev;
      }
      const nextKey = `direct-${++rowSeq.current}`;
      const baseUnit = product.baseUnit ?? '';
      return [
        ...prev,
        {
          localKey: nextKey,
          productId: product.id,
          productSku: product.sku,
          productName: product.name,
          productSpec: {
            sku: product.sku,
            name: product.name,
            baseUnit: product.baseUnit ?? null,
            wholeBaseUnits: product.wholeBaseUnits,
            lengthMm: product.lengthMm ?? null,
            widthMm: product.widthMm ?? null,
            imageUrl: product.imageUrls?.[0] ?? null,
          },
          baseUnit,
          wholeBaseUnits: product.wholeBaseUnits !== false,
          uomCode: defaultDirectOrderUnit(product),
          enteredQty: '',
          priceUnit: defaultDirectPriceUnit(product),
          unitPurchasePrice: '',
          note: '',
        },
      ];
    });
  };

  const handleSelectProduct = async (
    picked: DirectPurchaseOrderOptionProduct & ProductSearchItem,
  ) => {
    if (locked || loadingProductRef.current) return;
    if (lines.some((line) => line.productId === picked.id)) {
      message.warning('Sản phẩm đã có trong đơn mua hàng.');
      return;
    }
    if (lines.length >= 100) {
      message.warning('Một đơn mua hàng tối đa 100 dòng sản phẩm.');
      return;
    }

    const cached = productCatalog[picked.id];
    if (cached?.units?.length && cached?.priceUnits) {
      appendProductLine(cached);
      return;
    }

    loadingProductRef.current = true;
    setLoadingProduct(true);
    setFailedProductId(undefined);
    try {
      const response = await loadProductDetail(picked.id).unwrap();
      const detail = response.data;
      setProductCatalog((prev) => ({ ...prev, [detail.id]: detail }));
      appendProductLine(detail);
    } catch {
      setFailedProductId(picked.id);
      message.error('Không thể tải đơn vị và quy đổi của sản phẩm.');
    } finally {
      loadingProductRef.current = false;
      setLoadingProduct(false);
    }
  };

  const handleQtyChange = (localKey: string, enteredQty: string) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.localKey !== localKey) return line;
        const product = productCatalog[line.productId];
        const prevError = validateDirectLine(
          line,
          product,
          unitName,
          lookupName,
          submitAttempted,
        ).qtyError;
        const next = { ...line, enteredQty };
        const nextError = validateDirectLine(
          next,
          product,
          unitName,
          lookupName,
          submitAttempted,
          true,
        ).qtyError;
        return { ...next, touchedQty: Boolean(prevError && nextError) };
      }),
    );
  };

  const handleQtyBlur = (localKey: string) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.localKey !== localKey) return line;
        const product = productCatalog[line.productId];
        const normalized = normalizeDirectLineQuantity(line, product, unitName, lookupName);
        return {
          ...line,
          enteredQty: normalized.error ? line.enteredQty : normalized.enteredQty,
          touchedQty: Boolean(normalized.error),
        };
      }),
    );
  };

  const handleUnitChange = (localKey: string, uomCode: string) => {
    setLines((prev) =>
      prev.map((line) => (line.localKey === localKey ? { ...line, uomCode } : line)),
    );
  };

  const handlePriceChange = (localKey: string, unitPurchasePrice: string) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.localKey !== localKey) return line;
        const product = productCatalog[line.productId];
        const prevError = validateDirectLine(
          line,
          product,
          unitName,
          lookupName,
          submitAttempted,
        ).priceError;
        const next = { ...line, unitPurchasePrice };
        const nextError = validateDirectLine(
          next,
          product,
          unitName,
          lookupName,
          submitAttempted,
          true,
        ).priceError;
        return { ...next, touchedPrice: Boolean(prevError && nextError) };
      }),
    );
  };

  const handlePriceBlur = (localKey: string) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.localKey !== localKey) return line;
        const parsed = parsePurchaseDecimal(line.unitPurchasePrice);
        return {
          ...line,
          unitPurchasePrice: parsed?.toFixed() ?? line.unitPurchasePrice,
          touchedPrice: !parsed,
        };
      }),
    );
  };

  const handlePriceUnitChange = (localKey: string, priceUnit: string) => {
    setLines((prev) =>
      prev.map((line) =>
        line.localKey === localKey ? { ...line, priceUnit, unitPurchasePrice: '' } : line,
      ),
    );
  };

  const handleNoteChange = (localKey: string, note: string) => {
    setLines((prev) =>
      prev.map((line) => (line.localKey === localKey ? { ...line, note } : line)),
    );
  };

  const handleRemoveLine = (localKey: string) => {
    setLines((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((line) => line.localKey !== localKey);
    });
  };

  const handleSave = async () => {
    if (saving || loadingProductRef.current) return;

    if (!uncertain) {
      setSubmitAttempted(true);
      setLines((prev) =>
        prev.map((line) => ({ ...line, touchedQty: true, touchedPrice: true })),
      );
      const currentHeaderErrors = validateHeader();
      const hasHeaderErr = Object.values(currentHeaderErrors).some(Boolean);
      const hasLineErr =
        lines.length === 0 ||
        lines.some((line) =>
          Object.values(
            validateDirectLine(
              line,
              productCatalog[line.productId],
              unitName,
              lookupName,
              true,
              true,
            ),
          ).some(Boolean),
        );
      const hasTotalErr = Boolean(purchaseTotalError(totalAmount));

      if (hasHeaderErr || hasLineErr || hasTotalErr) {
        focusFirstFieldError(editorRef.current);
        return;
      }
    }

    const expectedOnIso = expectedOn
      ? isEdit && expectedOn === initialDate && initialOrder?.expectedOn
        ? initialOrder.expectedOn
        : new Date(`${expectedOn}T00:00:00+07:00`).toISOString()
      : undefined;

    const serializeLines = () =>
      lines.map((line) => {
        const product = productCatalog[line.productId];
        const normalized = normalizeDirectLineQuantity(line, product, unitName, lookupName);
        const trimmedNote = line.note.trim();
        return {
          ...(line.persistedId ? { id: line.persistedId } : {}),
          productId: line.productId,
          enteredQty: normalized.enteredQty,
          uomCode: line.uomCode,
          priceUnit: line.priceUnit,
          unitPurchasePrice: parsePurchaseDecimal(line.unitPurchasePrice)!.toFixed(),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        };
      });

    try {
      if (isEdit && initialOrder) {
        const result = (await runStableCommand(
          'update',
          (): UpdatePurchaseOrderInput => ({
            id: initialOrder.id,
            expectedVersion: initialOrder.version,
            operationKey: crypto.randomUUID(),
            warehouseId: initialOrder.warehouse?.id ?? warehouseId,
            supplierId,
            currency: 'VND',
            ...(expectedOnIso ? { expectedOn: expectedOnIso } : {}),
            lines: serializeLines(),
          }),
          (payload) => updatePo(payload).unwrap(),
        )) as { data?: { id?: string } };
        message.success('Đã cập nhật đơn mua hàng.');
        onSaved(result?.data?.id ?? initialOrder.id);
      } else {
        const result = (await runStableCommand(
          'create',
          (): CreatePurchaseOrderInput => ({
            warehouseId,
            supplierId,
            currency: 'VND',
            ...(expectedOnIso ? { expectedOn: expectedOnIso } : {}),
            creationKey: crypto.randomUUID(),
            lines: serializeLines(),
          }),
          (payload) => createPo(payload).unwrap(),
        )) as { data?: { id?: string } };
        message.success('Đã lưu nháp đơn mua hàng.');
        if (result?.data?.id) {
          onSaved(result.data.id);
        }
      }
    } catch (failure) {
      if (isEdit && commandConflict(failure)) {
        onVersionConflict?.();
        message.warning('Đơn mua hàng đã thay đổi. Đang tải lại dữ liệu mới nhất.');
        return;
      }
      if (failure instanceof Error) {
        message.error(commandErrorMessage(failure));
      }
    }
  };

  return (
    <div ref={editorRef} className="space-y-4 md:space-y-6">
      {uncertain && (
        <Alert
          type="warning"
          showIcon
          message="Chưa xác định được kết quả lần lưu. Giữ nguyên biểu mẫu và bấm Thử lại."
        />
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 md:gap-6 items-start">
        <section className="xl:col-span-8 2xl:col-span-9 min-w-0">
          <Card className="bg-bg-card border-border-divider">
            <div className="border-b border-border-divider pb-3 mb-4">
              <h2 className="text-(length:--font-size-lg) font-semibold text-text-main">
                Danh sách mặt hàng
              </h2>
            </div>

            <div className="space-y-4">
              <ProductSearchInput
                useRemoteSearch={useDirectPoRemoteSearch}
                selectedProductIds={selectedProductIds}
                disabled={locked || loadingProduct}
                ariaLabel="Tìm sản phẩm"
                placeholder="Tìm sản phẩm theo tên, mã hàng, kích thước để thêm vào đơn..."
                onSelectProduct={(product) => void handleSelectProduct(product)}
              />

              {loadingProduct && (
                <p role="status" className="text-(length:--font-size-sm) text-text-secondary">
                  Đang tải thông tin sản phẩm...
                </p>
              )}

              {failedProductId && (
                <div className="flex items-center gap-2 text-(length:--font-size-sm) text-text-secondary">
                  <span role="status">Không thể tải thông tin sản phẩm</span>
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={locked}
                    onClick={() =>
                      void handleSelectProduct({
                        id: failedProductId,
                        sku: '',
                        name: failedProductId,
                      })
                    }
                  >
                    Thử lại
                  </Button>
                </div>
              )}

              <FieldError error={linesSelectionError} />

              {isEdit && lines.length === 0 ? (
                <TableSkeleton rows={3} columns={5} ariaLabel="Đang tải danh sách mặt hàng" />
              ) : isCompact ? (
                <DirectPurchaseOrderMobileCards
                  lines={lines}
                  productCatalog={productCatalog}
                  disabled={locked}
                  submitAttempted={submitAttempted}
                  onQtyChange={handleQtyChange}
                  onQtyBlur={handleQtyBlur}
                  onUnitChange={handleUnitChange}
                  onPriceChange={handlePriceChange}
                  onPriceBlur={handlePriceBlur}
                  onPriceUnitChange={handlePriceUnitChange}
                  onNoteChange={handleNoteChange}
                  onRemoveLine={handleRemoveLine}
                />
              ) : (
                <DirectPurchaseOrderTable
                  lines={lines}
                  productCatalog={productCatalog}
                  disabled={locked}
                  submitAttempted={submitAttempted}
                  onQtyChange={handleQtyChange}
                  onQtyBlur={handleQtyBlur}
                  onUnitChange={handleUnitChange}
                  onPriceChange={handlePriceChange}
                  onPriceBlur={handlePriceBlur}
                  onPriceUnitChange={handlePriceUnitChange}
                  onNoteChange={handleNoteChange}
                  onRemoveLine={handleRemoveLine}
                />
              )}
            </div>
          </Card>
        </section>

        <aside className="xl:col-span-4 2xl:col-span-3 min-w-0">
          <DirectPurchaseOrderSidebar
            warehouses={warehouses}
            initialWarehouse={initialOrder?.warehouse}
            suppliers={suppliers}
            initialSupplier={initialOrder?.supplier}
            loadingWarehouses={warehouseQuery.isFetching}
            loadingSuppliers={supplierQuery.isFetching}
            loadingProduct={loadingProduct}
            saving={saving}
            uncertain={uncertain}
            isEdit={isEdit}
            warehouseId={warehouseId}
            supplierId={supplierId}
            expectedOn={expectedOn}
            lineCount={lines.length}
            totalAmount={totalAmount}
            errors={{
              warehouseId: headerErrors.warehouseId,
              supplierId: headerErrors.supplierId,
              expectedOn: headerErrors.expectedOn,
              total: totalError,
            }}
            disabled={locked}
            onWarehouseChange={setWarehouseId}
            onSupplierChange={setSupplierId}
            onExpectedOnChange={setExpectedOn}
            onSave={() => void handleSave()}
            onCancel={onCancel}
          />
        </aside>
      </div>
    </div>
  );
}
