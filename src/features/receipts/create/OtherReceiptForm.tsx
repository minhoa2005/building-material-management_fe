import { parseExactDecimal } from '@shared/lib/exactDecimal';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CloseOutlined, DeleteOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Input, Select, Table, Tag, message, type ColumnsType } from '@shared/ui';
import { useGetWarehouseLocationsQuery, useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useIsMobile, useNavigateBack } from '@shared/hooks';
import { useUnitName } from '@shared/lib/useUnitName';
import { CartonQtyField } from '@shared/components/CartonQtyInput';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { useGetProductsQuery } from '@features/products/api/productsApi';
import { useGetLotsQuery } from '@features/lots/api/lotsApi';
import { commandConflict } from '@shared/lib/commandReceipt';
import { readDocumentDecimal } from '@shared/lib/unitQuantity';
import { useCreateOtherReceiptMutation, useUpdateOtherReceiptMutation } from '../api/receiptsApi';
import type { GenericReceiptDocument, OtherReceiptLine } from '@shared/types/receipts/receipt.types';

type FormLine = OtherReceiptLine & { key: string; invalidQuantity?: boolean; wholeBaseUnits?: boolean; quantityTouched?: boolean };
type LineErrors = Partial<Record<keyof OtherReceiptLine, string>>;
function lineQuantity(row: FormLine) {
  const result = readDocumentDecimal(row.enteredQty, { whole: row.wholeBaseUnits });
  return { ...result, error: result.error ?? (row.invalidQuantity ? 'Nhập số lượng hợp lệ.' : undefined) };
}

const qualities = [{ value: 'GOOD', label: 'Đạt' }, { value: 'DAMAGED', label: 'Hư hỏng' }, { value: 'PENDING', label: 'Chờ kiểm' }, { value: 'BLOCKED', label: 'Cách ly' }];

function LotSelect({ row, onChange, disabled, error, fullWidth }: { row: FormLine; onChange: (id: string) => void; disabled: boolean; error?: string; fullWidth?: boolean }) {
  const lots = useGetLotsQuery({ productId: row.productId, identificationStatus: 'VERIFIED', limit: 100 }, { skip: !row.productId });
  return <FieldError error={error} compact={!fullWidth}>{(aria) => <Select {...aria} status={error ? "error" : undefined} aria-label="Số lô" showSearch={{ optionFilterProp: 'label' }} className={fullWidth ? "w-full" : "min-w-36"}
    value={row.lotId || undefined} placeholder="Chọn lô" disabled={disabled || !row.productId} loading={lots.isFetching}
    options={(lots.currentData?.data.items ?? []).map(lot => ({ value: lot.id, label: lot.manufacturerLot }))}
    onChange={onChange} />}</FieldError>;
}

// Same query args as LotSelect, so RTK Query serves the cached lot list and exposes the lot's carton size.
function QtyCell({ row, onChange, onBlur, disabled, error, fullWidth }: { row: FormLine; onChange: (qty: string, invalidText: boolean) => void; onBlur: () => void; disabled: boolean; error?: string; fullWidth?: boolean }) {
  const unitName = useUnitName();
  const { code: packagingCode } = usePackagingUnit();
  const lots = useGetLotsQuery({ productId: row.productId, identificationStatus: 'VERIFIED', limit: 100 }, { skip: !row.productId });
  const perCarton = lots.currentData?.data.items.find(lot => lot.id === row.lotId)?.piecesPerCarton;
  const baseUnit = unitName(row.enteredUnit);
  const cartonUnit = packagingCode ? unitName(packagingCode) : '';
  return <FieldError error={error} compact={!fullWidth}>{(aria) => <CartonQtyField {...aria} label="Số lượng nhập" value={row.enteredQty} perCarton={perCarton} baseUnit={baseUnit || '(thiếu ĐVT)'} cartonUnit={cartonUnit}
    disabled={disabled} size={fullWidth ? 'middle' : 'small'} fullWidth={fullWidth} documentQuantity={{ whole: row.wholeBaseUnits }} onQuantityBlur={onBlur} onChange={onChange} />}</FieldError>;
}

export function OtherReceiptForm({ receipt, onVersionConflict }: {
  receipt?: GenericReceiptDocument;
  onVersionConflict?: () => void;
}) {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const navigate = useNavigate();
  const [warehouseId, setWarehouseId] = useState(receipt?.header.warehouseId ?? '');
  const [reason, setReason] = useState(receipt?.header.reason ?? '');
  const [note, setNote] = useState(receipt?.note ?? '');
  const formRef = useRef<HTMLDivElement>(null);
  const [validated, setValidated] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [lines, setLines] = useState<FormLine[]>(() => (receipt?.lines ?? []).map((row, i) => ({
    key: row._id ?? String(i), productId: row.productId, lotId: row.lotId ?? '',
    enteredUnit: row.baseUnitSnapshot ?? row.productSpec?.baseUnit ?? row.enteredUnit ?? row.enteredUomCodeSnapshot ?? '',
    enteredQty: parseExactDecimal(row.qtyBase ?? row.enteredQty)?.toFixed() ?? row.qtyBase ?? row.enteredQty, wholeBaseUnits: row.productSpec?.wholeBaseUnits, destinationLocationId: row.destinationLocationId ?? '',
    qualityCode: row.qualityCode as OtherReceiptLine['qualityCode'],
  })));
  const warehouseQuery = useGetWarehouseOptionsQuery();
  const locationQuery = useGetWarehouseLocationsQuery({ warehouseId }, { skip: !warehouseId });
  const productQuery = useGetProductsQuery({ page: 1, limit: 100, isActive: true, search: productSearch || undefined });
  const products = productQuery.currentData?.data.items ?? [];
  const warehouses = warehouseQuery.data?.data.warehouses.filter(row => row.isActive !== false) ?? [];
  const locations = locationQuery.currentData?.data.items ?? [];
  const [create, creating] = useCreateOtherReceiptMutation();
  const [update, updating] = useUpdateOtherReceiptMutation();
  const command = useCommandAttempt<Parameters<typeof create>[0] | Parameters<typeof update>[0]>();
  const busy = creating.isLoading || updating.isLoading;
  const locked = busy || command.retry;
  const patch = (key: string, fields: Partial<FormLine>) => setLines(rows => rows.map(row => row.key === key ? { ...row, ...fields } : row));
  const addLine = () => setLines(rows => [...rows, {
    key: crypto.randomUUID(), productId: '', lotId: '', enteredUnit: '', enteredQty: '1', destinationLocationId: '', qualityCode: 'GOOD',
  }]);
  const cancelTo = receipt ? `/receipts/${encodeURIComponent(receipt._id)}?kind=OTHER` : '/receipts';
  const goBack = useNavigateBack(cancelTo);

  function validate() {
    const lineErrors: Record<string, LineErrors> = {};
    for (const row of lines) {
      const errors: LineErrors = {};
      if (!row.productId) errors.productId = 'Chọn mặt hàng.';
      if (!row.lotId) errors.lotId = 'Chọn lô.';
      if (!row.enteredUnit?.trim() || row.enteredUnit.trim().length > 60) errors.enteredUnit = 'Thiếu đơn vị nhập hợp lệ.';
      const qtyError = lineQuantity(row).error;
      if (qtyError) errors.enteredQty = qtyError;
      if (!qualities.some((item) => item.value === row.qualityCode)) errors.qualityCode = 'Chọn chất lượng.';
      if (!row.destinationLocationId || (!locationQuery.isFetching && !locationQuery.isError && !locations.some(
        (loc) => loc.id === row.destinationLocationId && loc.kind === (row.qualityCode === 'GOOD' ? 'RECEIVING' : 'QUARANTINE'),
      ))) errors.destinationLocationId = 'Chọn vị trí nhận phù hợp.';
      if (Object.keys(errors).length) lineErrors[row.key] = errors;
    }
    return {
      warehouse: !warehouseId ? 'Chọn kho nhập.' : undefined,
      reason: !reason.trim() ? 'Nhập lý do nhập.' : reason.trim().length > 2000 ? 'Lý do tối đa 2.000 ký tự.' : undefined,
      note: note.trim().length > 2000 ? 'Ghi chú tối đa 2.000 ký tự.' : undefined,
      selection: !lines.length ? 'Thêm ít nhất một dòng hàng hóa.' : lines.length > 100 ? 'Tối đa 100 dòng hàng.' : undefined,
      lineErrors,
    };
  }
  const errors = validated ? validate() : undefined;
  const save = async () => {
    if (busy) return;
    if (!command.retry) {
      setValidated(true);
      setLines(rows => rows.map(row => ({ ...row, quantityTouched: Boolean(lineQuantity(row).error) })));
      const { lineErrors, ...fields } = validate();
      if (Object.keys(lineErrors).length || Object.values(fields).some(Boolean)) {
        focusFirstFieldError(formRef.current);
        return;
      }
    }
    try {
      const { data } = await command.run(() => {
        const draft = { operationKey: crypto.randomUUID(), reason: reason.trim(), note: note.trim(),
          lines: lines.map(({ key: _key, invalidQuantity: _invalid, wholeBaseUnits: _whole, quantityTouched: _touched, ...row }) => ({
            ...row, enteredQty: readDocumentDecimal(row.enteredQty).value!.toFixed(),
          })) };
        return receipt ? { ...draft, id: receipt._id, expectedVersion: receipt.version } : { ...draft, warehouseId };
      }, body => ('id' in body ? update(body) : create(body)).unwrap());
      message.success('Đã lưu nháp');
      navigate(`/receipts/${encodeURIComponent(data.id)}?kind=OTHER`, { replace: true });
    } catch (error) {
      if (commandConflict(error)) {
        if (warehouseId) void locationQuery.refetch();
        onVersionConflict?.();
        message.warning('Phiếu nhập đã thay đổi. Kiểm tra lại dữ liệu trước khi lưu.');
      }
      if (error instanceof Error) message.error(error.message);
    }
  };

  const columns: ColumnsType<FormLine> = [
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 220,
      render: (_, row) => (
        <FieldError error={errors?.lineErrors[row.key]?.productId} compact>{(aria) => <Select
          {...aria} status={aria["aria-invalid"] ? "error" : undefined}
          aria-label="Mặt hàng"
          className="w-full min-w-48"
          placeholder="Tìm sản phẩm"
          disabled={locked}
          value={row.productId || undefined}
          loading={productQuery.isFetching}
          showSearch={{ filterOption: false, onSearch: setProductSearch }}
          options={products.map((product) => ({
            value: product.id,
            label: `${product.sku}, ${product.name}`,
          }))}
          onChange={(value) => {
            const product = products.find((product) => product.id === value);
            patch(row.key, {
              productId: value,
              lotId: '',
              enteredUnit: product?.baseUom.code ?? '',
              wholeBaseUnits: product?.wholeBaseUnits,
            });
            setProductSearch('');
          }}
        />}</FieldError>
      ),
    },
    {
      title: 'Số lô',
      key: 'lot',
      width: 170,
      render: (_, row) => (
        <LotSelect row={row} disabled={locked} error={errors?.lineErrors[row.key]?.lotId} onChange={(lotId) => patch(row.key, { lotId })} />
      ),
    },
    {
      title: 'Đơn vị nhập',
      key: 'uom',
      width: 90,
      render: (_, row) => <>{unitName(row.enteredUnit) || '—'}<FieldError error={errors?.lineErrors[row.key]?.enteredUnit} /></>,
    },
    {
      title: 'Số lượng',
      key: 'qty',
      width: 230,
      render: (_, row) => <QtyCell row={row} disabled={locked} error={row.quantityTouched ? lineQuantity(row).error : undefined}
        onBlur={() => patch(row.key, { quantityTouched: Boolean(lineQuantity(row).error) })}
        onChange={(enteredQty, invalidQuantity) => {
          const next = { ...row, enteredQty, invalidQuantity };
          patch(row.key, { enteredQty, invalidQuantity, quantityTouched: Boolean(row.quantityTouched && lineQuantity(next).error) });
        }} />,
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      width: 120,
      render: (_, row) => (
        <FieldError error={errors?.lineErrors[row.key]?.qualityCode} compact>{(aria) => <Select
          {...aria} status={aria["aria-invalid"] ? "error" : undefined}
          aria-label="Chất lượng"
          className="w-full min-w-28"
          options={qualities}
          value={row.qualityCode}
          disabled={locked}
          onChange={(qualityCode) =>
            patch(row.key, { qualityCode, destinationLocationId: '' })
          }
        />}</FieldError>
      ),
    },
    {
      title: 'Vị trí nhận',
      key: 'location',
      width: 170,
      render: (_, row) => (
        <FieldError error={errors?.lineErrors[row.key]?.destinationLocationId} compact>{(aria) => <Select
          {...aria} status={aria["aria-invalid"] ? "error" : undefined}
          aria-label="Vị trí nhận"
          className="w-full min-w-36"
          placeholder="Chọn vị trí"
          value={row.destinationLocationId || undefined}
          loading={locationQuery.isFetching}
          disabled={locked || !warehouseId}
          options={locations
            .filter(
              (loc) =>
                loc.kind ===
                (row.qualityCode === 'GOOD' ? 'RECEIVING' : 'QUARANTINE')
            )
            .map((loc) => ({
              value: loc.id,
              label: loc.name ? `${loc.code}, ${loc.name}` : loc.code,
            }))}
          onChange={(destinationLocationId) =>
            patch(row.key, { destinationLocationId })
          }
        />}</FieldError>
      ),
    },
    {
      title: '',
      key: 'action',
      width: 50,
      align: 'center',
      render: (_, row) => (
        <Button
          aria-label="Xóa dòng"
          icon={<DeleteOutlined />}
          disabled={locked}
          onClick={() => setLines((rows) => rows.filter((line) => line.key !== row.key))}
        />
      ),
    },
  ];

  return <div ref={formRef} className="space-y-6">
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="other-receipt-warehouse" className="mb-1 block">Kho nhập *</label>
            <FieldError error={errors?.warehouse}>{(aria) => <Select {...aria} id="other-receipt-warehouse" aria-label="Kho nhập"
              status={errors?.warehouse ? "error" : undefined} placeholder="Chọn kho" className="w-full" value={warehouseId || undefined}
              loading={warehouseQuery.isFetching} disabled={locked || Boolean(receipt)}
              options={warehouses.map(row => ({ value: row.id, label: row.name }))}
              onChange={value => { setWarehouseId(value); setLines(rows => rows.map(row => ({ ...row, destinationLocationId: '' }))); }}
            />}</FieldError>
          </div>
          <div>
            <label htmlFor="other-receipt-reason" className="mb-1 block">Lý do nhập *</label>
            <FieldError error={errors?.reason}>{(aria) => <Input {...aria} id="other-receipt-reason"
              status={errors?.reason ? "error" : undefined} value={reason} disabled={locked} maxLength={2000} onChange={e => setReason(e.target.value)} />}</FieldError>
          </div>
          <div>
            <label htmlFor="other-receipt-note" className="mb-1 block">Ghi chú</label>
            <FieldError error={errors?.note}>{(aria) => <Input {...aria} id="other-receipt-note"
              status={errors?.note ? "error" : undefined} value={note} disabled={locked} maxLength={2000} onChange={e => setNote(e.target.value)} />}</FieldError>
          </div>
        </div>
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4"><Tag color="warning">Bản nháp</Tag></Card>
    </div>
    {warehouseId && locationQuery.isError && <Alert type="error" message="Không tải được vị trí kho" />}
    <Card title="Hàng hóa">
      <FieldError error={errors?.selection} />
      <div className="space-y-4">
        {isMobile ? (
          lines.length === 0 ? (
            <p className="m-0 text-sm text-text-secondary">Chưa có dòng hàng hóa nào. Bấm &ldquo;Thêm dòng&rdquo; để bắt đầu.</p>
          ) : (
            <div className="space-y-4">
              {lines.map((row, idx) => (
                <article key={row.key} className="rounded-lg border border-border-divider bg-bg-card p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border-divider pb-2">
                    <span className="text-(length:--font-size-sm) font-semibold text-text-secondary">Dòng #{idx + 1}</span>
                    <Button
                      variant="danger-outline"
                      aria-label="Xóa dòng"
                      icon={<DeleteOutlined />}
                      disabled={locked}
                      onClick={() => setLines((rows) => rows.filter((line) => line.key !== row.key))}
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Mặt hàng *</div>
                    <FieldError error={errors?.lineErrors[row.key]?.productId}>{(aria) => <Select
                      {...aria} status={aria["aria-invalid"] ? "error" : undefined}
                      aria-label="Mặt hàng"
                      className="w-full"
                      placeholder="Tìm sản phẩm"
                      disabled={locked}
                      value={row.productId || undefined}
                      loading={productQuery.isFetching}
                      showSearch={{ filterOption: false, onSearch: setProductSearch }}
                      options={products.map((product) => ({
                        value: product.id,
                        label: `${product.sku}, ${product.name}`,
                      }))}
                      onChange={(value) => {
                        const product = products.find((product) => product.id === value);
                        patch(row.key, {
                          productId: value,
                          lotId: '',
                          enteredUnit: product?.baseUom.code ?? '',
                          wholeBaseUnits: product?.wholeBaseUnits,
                        });
                        setProductSearch('');
                      }}
                    />}</FieldError>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Số lô *</div>
                      <LotSelect row={row} fullWidth disabled={locked} error={errors?.lineErrors[row.key]?.lotId} onChange={(lotId) => patch(row.key, { lotId })} />
                    </div>
                    <div>
                      <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Đơn vị nhập</div>
                      <div className="min-h-10 flex items-center rounded-md border border-border-divider bg-bg-app px-3 text-(length:--font-size-md) text-text-main">
                        {unitName(row.enteredUnit) || '—'}
                      </div>
                      <FieldError error={errors?.lineErrors[row.key]?.enteredUnit} />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Số lượng *</div>
                    <QtyCell row={row} fullWidth disabled={locked} error={row.quantityTouched ? lineQuantity(row).error : undefined}
                      onBlur={() => patch(row.key, { quantityTouched: Boolean(lineQuantity(row).error) })}
                      onChange={(enteredQty, invalidQuantity) => {
                        const next = { ...row, enteredQty, invalidQuantity };
                        patch(row.key, { enteredQty, invalidQuantity, quantityTouched: Boolean(row.quantityTouched && lineQuantity(next).error) });
                      }} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Chất lượng *</div>
                      <FieldError error={errors?.lineErrors[row.key]?.qualityCode}>{(aria) => <Select
                        {...aria} status={aria["aria-invalid"] ? "error" : undefined}
                        aria-label="Chất lượng"
                        className="w-full"
                        options={qualities}
                        value={row.qualityCode}
                        disabled={locked}
                        onChange={(qualityCode) =>
                          patch(row.key, { qualityCode, destinationLocationId: '' })
                        }
                      />}</FieldError>
                    </div>
                    <div>
                      <div className="mb-1 text-(length:--font-size-sm) font-medium text-text-secondary">Vị trí nhận *</div>
                      <FieldError error={errors?.lineErrors[row.key]?.destinationLocationId}>{(aria) => <Select
                        {...aria} status={aria["aria-invalid"] ? "error" : undefined}
                        aria-label="Vị trí nhận"
                        className="w-full"
                        placeholder="Chọn vị trí"
                        value={row.destinationLocationId || undefined}
                        loading={locationQuery.isFetching}
                        disabled={locked || !warehouseId}
                        options={locations
                          .filter(
                            (loc) =>
                              loc.kind ===
                              (row.qualityCode === 'GOOD' ? 'RECEIVING' : 'QUARANTINE')
                          )
                          .map((loc) => ({
                            value: loc.id,
                            label: loc.name ? `${loc.code}, ${loc.name}` : loc.code,
                          }))}
                        onChange={(destinationLocationId) =>
                          patch(row.key, { destinationLocationId })
                        }
                      />}</FieldError>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : (
          <Table<FormLine>
            dataSource={lines}
            columns={columns}
            rowKey="key"
            pagination={false}
            scroll={{ x: 850 }}
            size="small"
          />
        )}
        <Button leftIcon={<PlusOutlined />} className="w-full sm:w-auto" disabled={locked || lines.length >= 100} onClick={addLine}>Thêm dòng</Button>
      </div>
    </Card>
    {command.retry && <Alert type="warning" message="Chưa xác định kết quả lưu nháp. Hãy thử lại cùng lệnh." />}
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t border-border-divider bg-bg-card px-4 pt-3 mobile-sticky-bar sm:flex-row sm:flex-wrap sm:items-center sm:justify-end md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-3">
      <Button leftIcon={<CloseOutlined />} className="w-full sm:w-auto" onClick={goBack} disabled={locked}>Hủy</Button>
      <Button type="primary" leftIcon={<SaveOutlined />} className="w-full sm:w-auto" loading={busy} onClick={() => void save()}>{command.retry ? 'Thử lại' : 'Lưu nháp'}</Button>
    </div>
  </div>;
}
