import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CloseOutlined, DeleteOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Input, Select, Table, Tag, message, type ColumnsType } from '@shared/ui';
import { useGetWarehouseLocationsQuery, useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { CartonQtyInput } from '@shared/components';
import { commandError } from '@shared/lib/commandReceipt';
import { useGetProductsQuery } from '@features/products/api/productsApi';
import { useGetLotsQuery } from '@features/lots/api/lotsApi';
import { quantityError } from '@features/return-workflows/quantity';
import { type GenericReceiptDocument, type OtherReceiptLine, useCreateOtherReceiptMutation, useUpdateOtherReceiptMutation } from '../api/receiptsApi';

type FormLine = OtherReceiptLine & { key: string };
const qualities = [{ value: 'GOOD', label: 'Đạt' }, { value: 'DAMAGED', label: 'Hư hỏng' }, { value: 'PENDING', label: 'Chờ kiểm' }, { value: 'BLOCKED', label: 'Cách ly' }];

function LotSelect({ row, onChange, disabled }: { row: FormLine; onChange: (id: string) => void; disabled: boolean }) {
  const lots = useGetLotsQuery({ productId: row.productId, identificationStatus: 'VERIFIED', limit: 100 }, { skip: !row.productId });
  return <Select aria-label="Số lô" showSearch={{ optionFilterProp: 'label' }} className="min-w-36"
    value={row.lotId || undefined} placeholder="Chọn lô" disabled={disabled || !row.productId} loading={lots.isFetching}
    options={(lots.currentData?.data.items ?? []).map(lot => ({ value: lot.id, label: lot.manufacturerLot }))}
    onChange={onChange} />;
}

// Same query args as LotSelect, so RTK Query serves the cached lot list and exposes the lot's carton size.
function QtyCell({ row, onChange, disabled }: { row: FormLine; onChange: (qty: string) => void; disabled: boolean }) {
  const lots = useGetLotsQuery({ productId: row.productId, identificationStatus: 'VERIFIED', limit: 100 }, { skip: !row.productId });
  const perCarton = lots.currentData?.data.items.find(lot => lot.id === row.lotId)?.piecesPerCarton;
  return <CartonQtyInput label="Số lượng nhập" value={row.enteredQty} perCarton={perCarton} baseUnit={row.enteredUnit || 'Viên'}
    disabled={disabled} onChange={onChange} />;
}

export function OtherReceiptForm({ receipt }: { receipt?: GenericReceiptDocument }) {
  const navigate = useNavigate();
  const [warehouseId, setWarehouseId] = useState(receipt?.header.warehouseId ?? '');
  const [reason, setReason] = useState(receipt?.header.reason ?? '');
  const [note, setNote] = useState(receipt?.note ?? '');
  const [originalReceiptId, setOriginalReceiptId] = useState(receipt?.header.originalReceiptId ?? '');
  const [productSearch, setProductSearch] = useState('');
  const [lines, setLines] = useState<FormLine[]>(() => (receipt?.lines ?? []).map((row, i) => ({
    key: row._id ?? String(i), productId: row.productId, lotId: row.lotId ?? '',
    enteredUnit: row.enteredUnit ?? row.enteredUomCodeSnapshot ?? row.baseUnitSnapshot ?? '',
    enteredQty: row.enteredQty, destinationLocationId: row.destinationLocationId ?? '',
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

  const save = async () => {
    if (!command.retry && (!warehouseId || !reason.trim() || !lines.length || lines.some(row =>
      !row.productId || !row.lotId || !row.enteredUnit || !row.destinationLocationId || quantityError(row.enteredQty)))) {
      message.error('Chọn kho, nhập lý do và điền đủ thông tin hàng hóa.');
      return;
    }
    try {
      const { data } = await command.run(() => {
        const draft = { operationKey: crypto.randomUUID(), reason: reason.trim(), note: note.trim(),
          originalReceiptId: originalReceiptId.trim() || undefined, lines: lines.map(({ key: _key, ...row }) => row) };
        return receipt ? { ...draft, originalReceiptId: draft.originalReceiptId ?? null, id: receipt._id, expectedVersion: receipt.version } : { ...draft, warehouseId };
      }, body => ('id' in body ? update(body) : create(body)).unwrap());
      message.success('Đã lưu nháp');
      navigate(`/receipts/${encodeURIComponent(data.id)}?kind=OTHER`, { replace: true });
    } catch (error) {
      message.error(commandError(error, 'Chưa lưu được phiếu nhập khác'));
    }
  };

  const columns: ColumnsType<FormLine> = [
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 220,
      render: (_, row) => (
        <Select
          aria-label="Mặt hàng"
          className="w-full min-w-48"
          placeholder="Tìm sản phẩm"
          disabled={locked}
          value={row.productId || undefined}
          loading={productQuery.isFetching}
          showSearch={{ filterOption: false, onSearch: setProductSearch }}
          options={products.map((product) => ({
            value: product.id,
            label: `${product.sku} · ${product.name}`,
          }))}
          onChange={(value) => {
            const product = products.find((product) => product.id === value);
            patch(row.key, {
              productId: value,
              lotId: '',
              enteredUnit: product?.baseUom.code ?? '',
            });
            setProductSearch('');
          }}
        />
      ),
    },
    {
      title: 'Số lô',
      key: 'lot',
      width: 170,
      render: (_, row) => (
        <LotSelect row={row} disabled={locked} onChange={(lotId) => patch(row.key, { lotId })} />
      ),
    },
    {
      title: 'Đơn vị nhập',
      key: 'uom',
      width: 90,
      render: (_, row) => row.enteredUnit || '—',
    },
    {
      title: 'Số lượng',
      key: 'qty',
      width: 230,
      render: (_, row) => <QtyCell row={row} disabled={locked} onChange={(enteredQty) => patch(row.key, { enteredQty })} />,
    },
    {
      title: 'Chất lượng',
      key: 'quality',
      width: 120,
      render: (_, row) => (
        <Select
          aria-label="Chất lượng"
          className="w-full min-w-28"
          options={qualities}
          value={row.qualityCode}
          disabled={locked}
          onChange={(qualityCode) =>
            patch(row.key, { qualityCode, destinationLocationId: '' })
          }
        />
      ),
    },
    {
      title: 'Vị trí nhận',
      key: 'location',
      width: 170,
      render: (_, row) => (
        <Select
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
              label: loc.name ? `${loc.code} · ${loc.name}` : loc.code,
            }))}
          onChange={(destinationLocationId) =>
            patch(row.key, { destinationLocationId })
          }
        />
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

  return <>
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>Kho nhập *<Select aria-label="Kho nhập" placeholder="Chọn kho" className="mt-1 w-full" value={warehouseId || undefined}
            loading={warehouseQuery.isFetching} disabled={locked || Boolean(receipt)}
            options={warehouses.map(row => ({ value: row.id, label: row.name }))}
            onChange={value => { setWarehouseId(value); setLines(rows => rows.map(row => ({ ...row, destinationLocationId: '' }))); }} /></label>
          <label>Lý do nhập *<Input className="mt-1" value={reason} disabled={locked} maxLength={2000} onChange={e => setReason(e.target.value)} /></label>
          <label>Tham chiếu phiếu gốc<Input className="mt-1" value={originalReceiptId} disabled={locked} onChange={e => setOriginalReceiptId(e.target.value)} /></label>
          <label>Ghi chú<Input className="mt-1" value={note} disabled={locked} maxLength={2000} onChange={e => setNote(e.target.value)} /></label>
        </div>
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4"><Tag color="warning">Bản nháp</Tag></Card>
    </div>
    {warehouseId && locationQuery.isError && <Alert type="error" message="Không tải được vị trí kho" />}
    <Card title="Hàng hóa">
      <div className="space-y-4">
        <Table<FormLine>
          dataSource={lines}
          columns={columns}
          rowKey="key"
          pagination={false}
          scroll={{ x: 850 }}
          size="small"
        />
        <Button leftIcon={<PlusOutlined />} disabled={locked} onClick={addLine}>Thêm dòng</Button>
      </div>
    </Card>
    <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-white p-3">
      <Button leftIcon={<CloseOutlined />} onClick={goBack} disabled={locked}>Hủy</Button>
      <Button type="primary" leftIcon={<SaveOutlined />} loading={busy} onClick={() => void save()}>{command.retry ? 'Thử lại' : 'Lưu nháp'}</Button>
    </div>
  </>;
}
