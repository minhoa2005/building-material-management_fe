import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Input,
  Select,
  Table,
  Tag,
  type ColumnsType,
} from '@shared/ui';
import {
  EmptyState,
  Loader,
  MovementDocumentHeader,
  PageContainer,
  SectionCard,
} from '@shared/components';
import { useHasPermission, getCurrentUser } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { compareDecimal } from '@shared/lib/decimal';
import { productsWithSourceStock, transferStockSummary } from './stockSummary';
import { transferUnitChoices } from './unitChoices';
import { lotSources, requestQuantityBase, sourceQuantityError, sourceQuantityTotal, validQuantity } from './sourceLocations';
import { TransferSourceLocations } from './TransferSourceLocations';
import {
  useCreateTransferMutation,
  useUpdateTransferMutation,
  useLiveTransferQuery,
  useTransferOptionsQuery,
  type TransferDetail,
  type TransferOptions,
  type TransferSourceLocation,
} from './api';

export function TransferCreatePage() {
  const { id } = useParams();
  const query = useLiveTransferQuery(id ?? '', { skip: !id, refetchOnMountOrArgChange: true });

  if (id && !query.currentData) {
    return (
      <PageContainer>
        {query.error ? (
          <Alert type="error" showIcon title="Không tải được yêu cầu điều chuyển." />
        ) : (
          <Loader text="Đang tải yêu cầu điều chuyển…" />
        )}
      </PageContainer>
    );
  }

  return <TransferForm key={id ?? 'create'} initial={id ? query.currentData : undefined} />;
}

type DraftLine = {
  productId: string;
  lotId?: string;
  name: string;
  lotLabel?: string;
  enteredUnit: string;
  enteredUnitLabel?: string;
  enteredQty: string;
  sourceLocations?: TransferSourceLocation[];
  baseUnit?: string;
};

const emptyProductFields = { productId: '', lotId: '', enteredUnit: '', enteredQty: '', sourceLocations: [] as TransferSourceLocation[] };

const QUICK_TRANSFER_REASONS = [
  'Bổ sung gạch cho kho đích',
  'Điều phối tồn kho bán lẻ',
  'Gom lô cùng tone màu',
  'Cân đối sức chứa kho',
];
function TransferForm({ initial }: { initial?: TransferDetail }) {
  const navigate = useNavigate();
  const canCreate = useHasPermission(initial ? 'stock_transfer:update' : 'stock_transfer:create');
  const [form, setForm] = useState({
    sourceWarehouseId: initial?.sourceWarehouseId ?? '',
    destinationWarehouseId: initial?.destinationWarehouseId ?? '',
    ...emptyProductFields,
    reason: initial?.reason ?? '',
  });

  const catalogue = useTransferOptionsQuery(undefined, { skip: !canCreate });
  // Pull mode: the destination warehouse (mine) asks another warehouse for goods.
  const [pullChoice, setPullChoice] = useState(false);
  const options = useTransferOptionsQuery(form.sourceWarehouseId || undefined, {
    skip: !canCreate || !form.sourceWarehouseId,
    refetchOnMountOrArgChange: true,
  });
  const optionsData: TransferOptions | undefined = form.sourceWarehouseId ? options.currentData : undefined;

  const [create, state] = useCreateTransferMutation();
  const [update, updating] = useUpdateTransferMutation();
  const [lines, setLines] = useState<DraftLine[]>(
    initial?.lines.map((line) => ({
      productId: line.productId,
      lotId: line.lotId ?? undefined,
      lotLabel: line.lotLabel,
      name: line.productName,
      enteredUnit: line.enteredUnit,
      enteredQty: line.enteredQty,
      sourceLocations: line.sourceLocations,
      baseUnit: line.baseUnit,
    })) ?? [],
  );
  const retry = useRetryableCommand();
  const [error, setError] = useState('');
  const [editingProductId, setEditingProductId] = useState('');

  const products = optionsData?.products ?? [];
  const product = products.find((item) => item.id === form.productId);
  // Only products the source warehouse can actually supply are offered; already chosen ones stay visible.
  const productChoices = useMemo(() => {
    const stocked = productsWithSourceStock(optionsData);
    const kept = new Set([form.productId, ...lines.map(line => line.productId)]);
    return (optionsData?.products ?? []).filter(item => item.isActive !== false && (stocked.has(item.id) || kept.has(item.id)));
  }, [optionsData, form.productId, lines]);
  const batches = useMemo(
    () => (optionsData?.batches ?? []).filter((batch) => batch.productId === form.productId),
    [optionsData, form.productId],
  );
  const savedLine = lines.find(line => line.productId === editingProductId && line.productId === form.productId);
  const lotChoices = savedLine?.lotId && !batches.some(batch => batch.id === savedLine.lotId)
    ? [...batches, { id: savedLine.lotId, manufacturerLot: savedLine.lotLabel ?? 'Lô đã lưu' }]
    : batches;
  const selectedBatch = lotChoices.find(batch => batch.id === form.lotId);
  const stockSummary = useMemo(() => optionsData && product
    ? transferStockSummary(optionsData, product.id, form.lotId) : [], [optionsData, product, form.lotId]);
  const units = useMemo(() => transferUnitChoices(optionsData, form.productId, form.lotId), [form.productId, form.lotId, optionsData]);

  const selectedUnit = units.find((unit) => unit.code === form.enteredUnit) ?? units[0];
  const sourceStock = useMemo(() => lotSources(optionsData, form.productId, form.lotId), [optionsData, form.productId, form.lotId]);
  const wholeBaseUnits = product?.wholeBaseUnits !== false;
  const baseUnitLabel = optionsData?.units?.find(unit => unit.code === product?.baseUnit)?.name ?? product?.baseUnit;

  const getRequestedBase = (line: Pick<DraftLine, 'productId' | 'lotId' | 'enteredUnit' | 'enteredQty'>) => {
    const rowProduct = products.find(item => item.id === line.productId);
    const previous = initial?.lines.find(row => row.productId === line.productId && row.lotId === line.lotId && row.enteredUnit === line.enteredUnit);
    const factor = previous?.baseUnitsPerUnit ?? transferUnitChoices(optionsData, line.productId, line.lotId).find(unit => unit.code === line.enteredUnit)?.factor;
    const area = optionsData?.units?.find(unit => unit.code === line.enteredUnit)?.areaMm2;
    return rowProduct && factor ? requestQuantityBase(line.enteredQty, factor, rowProduct.baseUnit, line.enteredUnit, area, rowProduct.wholeBaseUnits !== false) : null;
  };
  const requestedBase = selectedUnit ? getRequestedBase({ ...form, enteredUnit: selectedUnit.code }) : null;
  const canAdd = !!product && requestedBase !== null && !options.isFetching && !options.error && (!form.lotId || (
    !!selectedBatch &&
    form.sourceLocations.every(row => !sourceQuantityError(row, sourceStock.find(stock => stock.sourceBalanceId === row.sourceBalanceId), wholeBaseUnits)) &&
    compareDecimal(sourceQuantityTotal(form.sourceLocations), requestedBase) <= 0
  ));

  const resetEditor = () => {
    setForm(current => ({ ...current, ...emptyProductFields }));
    setEditingProductId('');
  };

  const setProduct = (productId: string) => {
    const nextProduct = products.find((item) => item.id === productId);
    setForm((current) => ({
      ...current,
      ...emptyProductFields,
      productId,
      enteredUnit: nextProduct?.baseUnit ?? '',
    }));
  };

  const addLine = () => {
    if (!product || !selectedUnit || !canAdd) return;
    if (lines.some((line) => line.productId === product.id && line.productId !== editingProductId)) {
      setError('Mỗi sản phẩm chỉ được có một dòng trong yêu cầu.');
      return;
    }
    setError('');
    const line = {
      productId: product.id,
      ...(selectedBatch && { lotId: selectedBatch.id, lotLabel: selectedBatch.manufacturerLot, sourceLocations: form.sourceLocations }),
      name: product.name,
      enteredUnit: selectedUnit.code,
      enteredUnitLabel: selectedUnit.name,
      enteredQty: form.enteredQty.trim(),
      baseUnit: baseUnitLabel,
    };
    setLines(current => editingProductId
      ? current.map(row => row.productId === editingProductId ? line : row)
      : [...current, line]);
    resetEditor();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (
      !retry.uncertain &&
      (!form.sourceWarehouseId ||
        !form.destinationWarehouseId ||
        form.sourceWarehouseId === form.destinationWarehouseId ||
        !lines.length)
    ) {
      setError('Chọn hai kho khác nhau và ít nhất một sản phẩm.');
      return;
    }
    if (!retry.uncertain && !form.reason.trim()) {
      setError('Vui lòng nhập lý do điều chuyển.');
      return;
    }
    if (!retry.uncertain) {
      if (form.productId || editingProductId) {
        setError('Hoàn tất dòng hàng đang nhập hoặc bấm Hủy nhập dòng trước khi lưu đơn.');
        return;
      }
      const invalid = lines.find(line => !validQuantity(line.enteredQty)
        || !transferUnitChoices(optionsData, line.productId, line.lotId).some(unit => unit.code === line.enteredUnit));
      if (invalid) {
        setError(`Kiểm tra ${invalid.name}: nhập số lượng lớn hơn 0, tối đa 6 số thập phân và chọn đơn vị còn khả dụng.`);
        return;
      }
      for (const line of lines) {
        if (!line.sourceLocations?.length) continue;
        const stock = lotSources(optionsData, line.productId, line.lotId);
        const rowProduct = products.find(row => row.id === line.productId);
        const badLocation = line.sourceLocations.find(row => sourceQuantityError(row, stock.find(candidate => candidate.sourceBalanceId === row.sourceBalanceId), rowProduct?.wholeBaseUnits !== false));
        const quantity = getRequestedBase(line);
        if (badLocation || quantity === null || compareDecimal(sourceQuantityTotal(line.sourceLocations), quantity) > 0) {
          setError(`${line.name}${badLocation ? `, Ô ${badLocation.locationCode}` : ''}: kiểm tra lại số lượng phân bổ trong dòng hàng.`);
          return;
        }
      }
    }

    const body = {
      idempotencyKey: crypto.randomUUID(),
      sourceWarehouseId: form.sourceWarehouseId,
      destinationWarehouseId: form.destinationWarehouseId,
      reason: form.reason.trim(),
      ...(initial && { expectedVersion: initial.version }),
      lines: lines.map(({ productId, lotId, enteredUnit, enteredQty, sourceLocations }) => ({
        productId,
        ...(lotId && { lotId }),
        enteredUnit,
        enteredQty: enteredQty.trim(),
        ...(sourceLocations && { sourceLocations: sourceLocations.map(({ sourceBalanceId, qtyBase }) => ({ sourceBalanceId, qtyBase: qtyBase.trim() })) }),
      })),
    };

    try {
      const result = (await retry.run('create-transfer', body, (payload) =>
        initial
          ? update({ id: initial.id, body: { ...payload, expectedVersion: initial.version } }).unwrap()
          : create(payload).unwrap(),
      )) as { id: string };
      navigate('/transfers/' + result.id, { replace: true });
    } catch (cause) {
      setError(
        (cause as { data?: { message?: string } })?.data?.message ||
          'Không lưu được đơn. Vui lòng kiểm tra và thử lại.',
      );
    }
  };

  const warehouses = catalogue.data?.warehouses ?? catalogue.currentData?.warehouses ?? [];
  const sourceWarehouseIds = catalogue.data?.sourceWarehouseIds ?? catalogue.currentData?.sourceWarehouseIds ?? [];
  const pull = initial ? !!initial.sourceWarehouseId && !sourceWarehouseIds.includes(initial.sourceWarehouseId) : pullChoice;
  const sourceWh = warehouses.find((w) => w.id === form.sourceWarehouseId);
  const destWh = warehouses.find((w) => w.id === form.destinationWarehouseId);
  const disabled = state.isLoading || updating.isLoading || retry.uncertain;
  const blocked =
    !canCreate ||
    (initial &&
      (initial.createdBy !== getCurrentUser()?.id ||
        !['PENDING_APPROVAL', 'REVISION_REQUIRED'].includes(initial.status)));

  const lineColumns: ColumnsType<DraftLine> = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'right',
      render: (_val, _row, index) => <span className="tabular-nums text-text-secondary">{index + 1}</span>,
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => <span className="font-medium text-text-main">{name}</span>,
    },
    {
      title: 'Lô',
      dataIndex: 'lotLabel',
      key: 'lotLabel',
      render: (lotLabel: string | undefined, line) => {
        const label = lotLabel ?? optionsData?.batches.find(batch => batch.id === line.lotId)?.manufacturerLot;
        return label ? <Tag>{label}</Tag> : <span className="text-text-secondary">—</span>;
      },
    },
    {
      title: 'Số lượng',
      dataIndex: 'enteredQty',
      key: 'enteredQty',
      align: 'right',
      render: (qty: string, line, index) => <Input aria-label={`Số lượng ${line.name}`} inputMode="decimal" value={qty} aria-invalid={!validQuantity(qty)} status={validQuantity(qty) ? undefined : 'error'}
        disabled={disabled} className="min-w-24 text-right tabular-nums" onChange={event => setLines(current => current.map((row, rowIndex) => rowIndex === index ? {...row, enteredQty: event.target.value} : row))} />,
    },
    {
      title: 'Đơn vị',
      key: 'unit',
      render: (_val, line, index) => {
        const choices = transferUnitChoices(optionsData, line.productId, line.lotId);
        const available = choices.some(unit => unit.code === line.enteredUnit);
        return <Select aria-label={`Đơn vị ${line.name}`} className="w-full min-w-40" value={line.enteredUnit}
          disabled={disabled || options.isFetching || !choices.length} optionFilterProp="label"
          options={[...choices.map(unit => ({value: unit.code, label: unit.name === unit.code ? unit.name : `${unit.name} (${unit.code})`, disabled: false})),
            ...(!available ? [{value: line.enteredUnit, label: `${line.enteredUnit} (không còn khả dụng)`, disabled: true}] : [])]}
          onChange={value => setLines(current => current.map((row, rowIndex) => rowIndex === index ? {...row, enteredUnit: value as string, enteredUnitLabel: choices.find(unit => unit.code === value)?.name} : row))} />;
      },
    },
    {
      title: 'Vị trí lấy hàng',
      key: 'sourceLocations',
      render: (_val, line, index) => {
        if (!line.lotId) return '—';
        const rowProduct = products.find(item => item.id === line.productId);
        const unit = transferUnitChoices(optionsData, line.productId, line.lotId).find(choice => choice.code === line.enteredUnit);
        const rowWhole = rowProduct?.wholeBaseUnits !== false;
        const rowRequested = rowProduct && unit
          ? requestQuantityBase(line.enteredQty, unit.factor, rowProduct.baseUnit, unit.code, null, rowWhole) : null;
        if (options.isFetching && !optionsData) return <Loader text="Đang tải tồn kho nguồn…" />;
        return (
          <div className="min-w-72">
            <TransferSourceLocations stock={lotSources(optionsData, line.productId, line.lotId)} rows={line.sourceLocations ?? []}
              baseUnit={line.baseUnit ?? rowProduct?.baseUnit ?? ''} baseUnitCode={rowProduct?.baseUnit} unit={unit}
              wholeBaseUnits={rowWhole} requestedBase={rowRequested} disabled={disabled}
              onChange={sourceLocations => setLines(current => current.map((row, rowIndex) => rowIndex === index ? { ...row, sourceLocations } : row))} />
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 90,
      align: 'center',
      render: (_val, line, index) => <div className="flex items-center justify-center gap-2">
        <Button htmlType="button" variant="outline" size="sm" aria-label={`Sửa dòng ${line.name}`} disabled={disabled || !!form.productId}
          onClick={() => {
            setError('');
            setEditingProductId(line.productId);
            setForm(current => ({ ...current, productId: line.productId, lotId: line.lotId ?? '', enteredUnit: line.enteredUnit,
              enteredQty: line.enteredQty, sourceLocations: line.sourceLocations ?? [] }));
            document.getElementById('transfer-product-select')?.focus();
          }}>Sửa dòng</Button>
        <Button
          htmlType="button"
          variant="danger-outline"
          size="sm"
          aria-label={`Bỏ dòng ${line.name}`}
          title="Bỏ dòng"
          disabled={disabled || line.productId === editingProductId}
          leftIcon={<DeleteOutlined aria-hidden="true" />}
          onClick={() => setLines(lines.filter((_, rowIndex) => rowIndex !== index))}
        />
      </div>,
    },
  ];

  return (
    <PageContainer>
      <MovementDocumentHeader
        kind="transfer"
        title={initial ? 'Cập nhật yêu cầu chuyển kho' : 'Tạo đơn chuyển kho'}
        subtitle="Chọn kho, hàng hóa và số lượng cần điều chuyển. Đơn được gửi duyệt trước khi thực hiện xuất hàng."
        backTo="/transfers"
        backLabel="Danh sách đơn"
      />

      {initial?.status === 'REVISION_REQUIRED' && (() => {
        const latest = [...(initial.approvals ?? [])].sort((a, b) => String(b.decidedAt ?? '').localeCompare(String(a.decidedAt ?? '')))[0];
        return latest ? <Alert type="warning" showIcon title="Nội dung chủ cửa hàng yêu cầu chỉnh sửa" description={latest.reason || 'Không có ghi chú.'} /> : null;
      })()}
      {blocked ? (
        <Alert type="error" showIcon title={initial ? 'Đơn này không còn được phép cập nhật hoặc bạn không phải người lập.' : 'Bạn không có quyền tạo đơn chuyển kho.'} />
      ) : (
        <form className="space-y-6" onSubmit={submit}>
          <fieldset disabled={disabled} className="m-0 min-w-0 space-y-6 border-0 p-0">
            <SectionCard
              className="mb-0!"
              title={
                <div className="flex items-center gap-2">
                  <SwapOutlined className="text-brand" />
                  <div className="whitespace-normal">
                    <h2 className="m-0 text-base font-semibold text-text-main">Bước 1, Chọn tuyến kho điều chuyển</h2>
                    <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
                      Chọn kho nguồn xuất hàng và kho đích nhận hàng.
                    </p>
                  </div>
                </div>
              }
            >
              <div className="space-y-4">
                {!initial && (
                  <div className="min-w-0 md:max-w-sm">
                    <label htmlFor="transfer-direction" className="mb-2 block text-xs font-semibold text-text-main">Chiều yêu cầu</label>
                    <Select id="transfer-direction" aria-label="Chiều yêu cầu" className="w-full" disabled={disabled || lines.length > 0} value={pullChoice ? 'PULL' : 'PUSH'}
                      options={[{ value: 'PUSH', label: 'Chuyển hàng từ kho của tôi đi' }, { value: 'PULL', label: 'Xin hàng về kho của tôi' }]}
                      onChange={(value) => { setPullChoice(value === 'PULL'); setForm((current) => ({ ...current, ...emptyProductFields, sourceWarehouseId: '', destinationWarehouseId: '' })); }} />
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="transfer-source-wh" className="mb-2 block text-xs font-semibold text-text-main">
                      Kho nguồn <span className="text-text-danger">*</span>
                    </label>
                    <Select
                      id="transfer-source-wh"
                      aria-label="Kho nguồn"
                      className="w-full"
                      showSearch
                      optionFilterProp="label"
                      placeholder="Chọn kho nguồn"
                      disabled={disabled || !!initial || lines.length > 0}
                      value={form.sourceWarehouseId || undefined}
                      onChange={(value) => {
                        const next = (value as string) ?? '';
                        setForm((current) => ({
                          ...current,
                          ...emptyProductFields,
                          sourceWarehouseId: next,
                          destinationWarehouseId: current.destinationWarehouseId === next ? '' : current.destinationWarehouseId,
                        }));
                      }}
                      options={warehouses
                        .filter((warehouse) => pull ? warehouse.id !== form.destinationWarehouseId : sourceWarehouseIds.includes(warehouse.id))
                        .map((warehouse) => ({
                          value: warehouse.id,
                          label: warehouse.name || warehouse.code,
                        }))}
                    />
                    {!initial && lines.length > 0 && <p className="m-0 mt-1 text-sm text-text-secondary">Bỏ các dòng hàng để đổi kho nguồn.</p>}
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="transfer-dest-wh" className="mb-2 block text-xs font-semibold text-text-main">
                      Kho đích <span className="text-text-danger">*</span>
                    </label>
                    <Select
                      id="transfer-dest-wh"
                      aria-label="Kho đích"
                      className="w-full"
                      showSearch
                      optionFilterProp="label"
                      placeholder="Chọn kho đích"
                      disabled={disabled || !!initial}
                      value={form.destinationWarehouseId || undefined}
                      onChange={(value) =>
                        setForm((current) => ({ ...current, destinationWarehouseId: (value as string) ?? '' }))
                      }
                      options={warehouses
                        .filter((warehouse) => warehouse.id !== form.sourceWarehouseId && (!pull || sourceWarehouseIds.includes(warehouse.id)))
                        .map((warehouse) => ({
                          value: warehouse.id,
                          label: warehouse.name || warehouse.code,
                        }))}
                    />
                  </div>
                </div>

                {sourceWh && destWh && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border border-border-brand-soft bg-bg-brand-soft/60 px-4 py-2 text-sm text-text-main">
                    <span className="text-xs font-medium text-text-secondary">Tuyến chuyển:</span>
                    <strong>{sourceWh.name || sourceWh.code}</strong>
                    <span className="text-text-secondary">đến</span>
                    <strong className="text-text-brand">{destWh.name || destWh.code}</strong>
                  </div>
                )}
              </div>
            </SectionCard>

            <SectionCard
              className="mb-0!"
              title={
                <div className="whitespace-normal">
                  <h2 className="m-0 text-base font-semibold text-text-main">Bước 2, Chọn gạch đưa vào đơn</h2>
                  <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
                    Chọn sản phẩm và nhập số lượng yêu cầu. Khi chỉ định lô, bạn có thể phân bổ số lượng theo từng ô lấy hàng.
                  </p>
                </div>
              }
            >
              <div className="space-y-4">
                {!form.sourceWarehouseId && (
                  <div className="rounded-md border border-border-divider bg-bg-surface/60 px-4 py-3 text-sm text-text-secondary">
                    Vui lòng chọn <strong className="text-text-main">Kho nguồn</strong> ở Bước 1 trước để nạp danh sách gạch của kho.
                  </div>
                )}

                <div className="space-y-3 rounded-md border border-border-divider bg-bg-surface/50 p-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0">
                      <label htmlFor="transfer-product-select" className="mb-2 block text-xs font-semibold text-text-main">
                        Sản phẩm {!lines.length && <span className="text-text-danger">*</span>}
                      </label>
                      <Select
                        id="transfer-product-select"
                        aria-label="Sản phẩm"
                        className="w-full"
                        showSearch
                        optionFilterProp="label"
                        placeholder={form.sourceWarehouseId && optionsData && !productChoices.length ? 'Kho nguồn chưa có hàng khả dụng' : 'Chọn sản phẩm'}
                        disabled={disabled || !form.sourceWarehouseId || !productChoices.length}
                        value={form.productId || undefined}
                        onChange={(value) => setProduct((value as string) ?? '')}
                        options={productChoices
                          .map((item) => ({
                            value: item.id,
                            label: `${item.sku}, ${item.name}`,
                          }))}
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="transfer-lot-select" className="mb-2 block text-xs font-semibold text-text-main">
                        Lô hàng
                      </label>
                      <Select
                        id="transfer-lot-select"
                        aria-label="Lô hàng"
                        className="w-full"
                        showSearch
                        allowClear
                        optionFilterProp="label"
                        placeholder="Không chỉ định lô"
                        disabled={disabled || !product || !lotChoices.length}
                        value={form.lotId || undefined}
                        onChange={(value) =>
                          setForm((current) => ({ ...current, lotId: (value as string | undefined) ?? '', enteredUnit: '', sourceLocations: [] }))
                        }
                        options={lotChoices.map((batch) => ({
                          value: batch.id,
                          label: batch.manufacturerLot,
                        }))}
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="transfer-unit-select" className="mb-2 block text-xs font-semibold text-text-main">
                        Đơn vị
                      </label>
                      <Select
                        id="transfer-unit-select"
                        aria-label="Đơn vị"
                        className="w-full"
                        disabled={disabled || !product || !units.length}
                        value={selectedUnit?.code || undefined}
                        onChange={(value) =>
                          setForm((current) => ({ ...current, enteredUnit: (value as string) ?? '' }))
                        }
                        options={units.map((unit) => ({
                          value: unit.code,
                          label: `${unit.name} (${unit.code})`,
                        }))}
                      />
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="transfer-qty-input" className="mb-2 block text-xs font-semibold text-text-main">
                        Số lượng yêu cầu ({selectedUnit?.code ?? product?.baseUnit ?? 'đơn vị'})
                      </label>
                      <Input
                        id="transfer-qty-input"
                        aria-describedby="transfer-request-quantity-error"
                        aria-invalid={!!form.enteredQty && requestedBase === null}
                        status={form.enteredQty && requestedBase === null ? 'error' : undefined}
                        className="tabular-nums"
                        disabled={disabled || !product}
                        inputMode="decimal"
                        placeholder="Nhập số lượng"
                        value={form.enteredQty}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, enteredQty: event.target.value }))
                        }
                      />
                      <p id="transfer-request-quantity-error" aria-live="polite" className="m-0 text-sm text-text-danger">
                        {form.enteredQty && requestedBase === null && 'Nhập số lượng dương quy đổi hợp lệ sang đơn vị gốc.'}
                      </p>
                    </div>
                  </div>

                  {form.sourceWarehouseId && options.isFetching && <Loader text="Đang tải tồn kho nguồn…" />}
                  {product && selectedBatch && !options.isFetching && !options.error && (
                    <TransferSourceLocations stock={sourceStock} rows={form.sourceLocations} baseUnit={baseUnitLabel ?? product.baseUnit} baseUnitCode={product.baseUnit} unit={selectedUnit}
                      wholeBaseUnits={wholeBaseUnits} requestedBase={requestedBase} disabled={disabled}
                      onChange={sourceLocations => setForm(current => ({ ...current, sourceLocations }))} />
                  )}
                  {product && !options.isFetching && !options.error && (
                    <section aria-label="Tồn kho nguồn" className="min-w-0 space-y-2" aria-live="polite">
                      <h3 className="m-0 text-sm font-semibold text-text-main">
                        Tồn kho nguồn, {selectedBatch ? `Lô ${selectedBatch.manufacturerLot}` : 'Tất cả lô'}
                      </h3>
                      <Table rowKey="unit" size="small" pagination={false} dataSource={stockSummary} tableLayout="fixed"
                        columns={[
                          { title: <span className="whitespace-normal">Đơn vị</span>, dataIndex: 'unit', width: '22%' },
                          { title: <span className="whitespace-normal">Tồn trong kho</span>, dataIndex: 'onHand', width: '39%', align: 'right', render: (value: string | null) => <span className="wrap-anywhere whitespace-normal tabular-nums text-text-main">{value ?? 'Chưa cấu hình'}</span> },
                          { title: <span className="whitespace-normal">Có thể chuyển</span>, dataIndex: 'available', width: '39%', align: 'right', render: (value: string | null) => <strong className="wrap-anywhere whitespace-normal tabular-nums text-text-main">{value ?? 'Chưa cấu hình'}</strong> },
                        ]} scroll={{ x: '100%' }} />
                      <p className="m-0 text-sm text-text-secondary">
                        Chỉ tính hàng tốt thuộc cửa hàng tại ô lưu trữ. Thùng/Pallet là số lượng quy đổi, không phải số kiện nguyên hoặc pallet thực tế. Dấu ≈ là giá trị gần đúng.
                      </p>
                    </section>
                  )}

                  {product && selectedUnit && (
                    <div className="rounded-md border border-status-info-border bg-status-info-light px-3 py-2 text-xs text-text-main">
                      1 {selectedUnit.name} = <strong>{initial?.lines.find(row => row.productId === product.id && row.lotId === selectedBatch?.id && row.enteredUnit === selectedUnit.code)?.baseUnitsPerUnit ?? selectedUnit.factor} {product.baseUnit}</strong>.{' '}
                      {selectedBatch
                        ? `Đang chọn lô ${selectedBatch.manufacturerLot}.`
                        : 'Chọn lô nếu quy đổi phụ thuộc theo lô.'}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      htmlType="button"
                      variant="secondary"
                      disabled={disabled || !canAdd}
                      leftIcon={editingProductId ? <SaveOutlined aria-hidden="true" /> : <PlusOutlined aria-hidden="true" />}
                      className="w-full sm:w-auto"
                      onClick={addLine}
                    >
                      {editingProductId ? 'Cập nhật dòng hàng' : 'Thêm dòng hàng'}
                    </Button>
                    {form.productId && <Button htmlType="button" variant="outline" disabled={disabled} onClick={() => {
                      resetEditor();
                      setError('');
                    }}>Hủy nhập dòng</Button>}
                  </div>
                </div>

                <Table<DraftLine>
                  rowKey={(line) => `${line.productId}-${line.lotId ?? ''}`}
                  columns={lineColumns}
                  dataSource={lines}
                  pagination={false}
                  scroll={{ x: 'max-content' }}
                  locale={{
                    emptyText: (
                      <EmptyState
                        variant="simple"
                        description="Chưa có sản phẩm trong đơn. Chọn sản phẩm ở trên và bấm Thêm dòng hàng."
                      />
                    ),
                  }}
                />
              </div>
            </SectionCard>

            <SectionCard
              className="mb-0!"
              title={<h2 className="m-0 text-base font-semibold text-text-main">Bước 3, Lý do điều chuyển</h2>}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {QUICK_TRANSFER_REASONS.map((sample) => (
                    <Button
                      key={sample}
                      htmlType="button"
                      size="sm"
                      variant={form.reason === sample ? 'primary' : 'outline'}
                      disabled={disabled}
                      onClick={() => setForm((current) => ({ ...current, reason: sample }))}
                    >
                      {sample}
                    </Button>
                  ))}
                </div>
                <div>
                  <label htmlFor="transfer-reason-input" className="mb-2 block text-xs font-semibold text-text-main">
                    Lý do <span className="text-text-danger">*</span>
                  </label>
                  <Input.TextArea
                    id="transfer-reason-input"
                    aria-label="Lý do"
                    rows={3}
                    maxLength={2000}
                    showCount
                    placeholder="Mô tả nhu cầu và mục đích chuyển hàng…"
                    value={form.reason}
                    onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
                  />
                </div>
              </div>
            </SectionCard>
          </fieldset>

          <div className="space-y-3">
            {(catalogue.error || options.error) && (
              <Alert type="error" showIcon title="Không tải được lựa chọn kho hoặc sản phẩm. Vui lòng tải lại trang." />
            )}
            {error && <Alert type="error" showIcon title={error} />}
            {retry.uncertain && (
              <Alert
                type="warning"
                showIcon
                title="Chưa xác định kết quả. Dữ liệu đã gửi được giữ nguyên khi kiểm tra / thử lại."
              />
            )}
          </div>

          <SectionCard className="mb-0!">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-xs text-text-secondary">Tạo đơn chưa làm thay đổi tồn kho.</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                <Button
                  htmlType="button"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => navigate('/transfers')}
                  className="w-full sm:w-auto"
                >
                  Quay lại danh sách
                </Button>
                <Button
                  htmlType="submit"
                  variant="primary"
                  loading={state.isLoading || updating.isLoading}
                    disabled={state.isLoading || updating.isLoading || !!catalogue.error || !!options.error || (!retry.uncertain && (options.isFetching || !optionsData))}
                  leftIcon={<SaveOutlined aria-hidden="true" />}
                  className="w-full sm:w-auto"
                >
                  {state.isLoading || updating.isLoading
                    ? 'Đang lưu…'
                    : retry.uncertain
                      ? 'Kiểm tra / thử lại'
                      : initial
                        ? 'Lưu và gửi duyệt lại'
                        : 'Tạo đơn chuyển kho'}
                </Button>
              </div>
            </div>
          </SectionCard>
        </form>
      )}
    </PageContainer>
  );
}
