import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { fitsSlot, slotCapacity, slotSizeWarning } from '@shared/lib/rackFit';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import {
  CheckSquareOutlined,
  ClearOutlined,
  EnvironmentOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Select,
  Table,
  Tag,
  Tooltip,
  type ColumnsType,
} from '@shared/ui';
import { EmptyState, SectionCard } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useUomCatalog } from '@shared/lib/useUnitName';
import {
  useGetLocationMoveOptionsQuery,
  useCreateLiveLocationMoveMutation,
  useEditLiveLocationMoveMutation,
  type LocationMoveDetail,
  type LocationMoveOptions,
  type LocationMoveFormLine,
} from './api';

const MoveSlotMap = lazy(()=>import('./MoveSlotMap'));
const MIXED_UNIT = '__cartons_loose__';
type LocationChoice = { id: string; code: string; name?: string; lockedByStocktake?: boolean };
/** A location frozen by a stocktake is listed but not selectable. */
const locationOption = (l: LocationChoice) => ({ value: l.id, label: `${l.name?.trim() || l.code}${l.lockedByStocktake ? ', Đang khóa kiểm kê' : ''}`, disabled: !!l.lockedByStocktake });

type Selection = { unit: string; quantity: string; cartons?: string; loose?: string };

function initialSelections(initial?: LocationMoveDetail): Record<string, Selection> {
  const result:Record<string,Selection>={};
  for(const line of initial?.lines??[]){
    if(!line.packagingState){result[line.sourceBalanceId]={unit:line.enteredUnit,quantity:line.enteredQty};continue;}
    const choice=result[line.sourceBalanceId]??{unit:MIXED_UNIT,quantity:'',cartons:'0',loose:'0'};
    if(line.packagingState==='SEALED')choice.cartons=line.perCarton&&/^[1-9]\d*$/.test(line.perCarton)?String(BigInt(line.plannedQtyBase)/BigInt(line.perCarton)):'';
    else choice.loose=line.plannedQtyBase;
    result[line.sourceBalanceId]=choice;
  }
  return result;
}
type BalanceRow = LocationMoveOptions['balances'][number];
type MovePrefill = { warehouseId: string; fromLocationId: string; balanceIds: string[]; reason: string };

const QUICK_MOVE_REASONS = [
  'Sắp xếp lại kệ gạch',
  'Dồn lô cùng màu/cỡ',
  'Dọn ô đón hàng nhập',
  'Chuyển ra khu vực xuất',
];

export function MoveForm({
  initial,
  prefill,
  onDone,
  onClose,
}: {
  initial?: LocationMoveDetail;
  prefill?: MovePrefill;
  onDone: (id: string) => void;
  onClose: () => void;
}) {
  const {name: packagingName} = usePackagingUnit();
  const { unitName } = useUomCatalog();

  const [warehouse, setWarehouse] = useState(initial?.warehouseId ?? prefill?.warehouseId ?? '');
  const [source, setSource] = useState(initial?.lines[0]?.fromLocationId ?? prefill?.fromLocationId ?? '');
  const [destination, setDestination] = useState(initial?.lines[0]?.toLocationId ?? '');
  const [mapField,setMapField] = useState<'source'|'destination'>();
  const [reason, setReason] = useState(initial?.reason ?? prefill?.reason ?? '');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, Selection>>(
    initialSelections(initial),
  );
  const [error, setError] = useState('');
  const [pendingPrefill, setPendingPrefill] = useState(!initial && Boolean(prefill?.balanceIds.length));

  const catalogue = useGetLocationMoveOptionsQuery(undefined);
  const query = useGetLocationMoveOptionsQuery(warehouse || undefined, {
    skip: !warehouse,
    refetchOnMountOrArgChange: true,
  });
  const [create, creating] = useCreateLiveLocationMoveMutation();
  const [edit, editing] = useEditLiveLocationMoveMutation();
  const retry = useRetryableCommand();

  const busy = creating.isLoading || editing.isLoading;
  const formDisabled = busy || retry.uncertain;
  const data = query.currentData;
  const rows = data?.balances.filter((b) => b.locationId === source) ?? [];
  const visible = rows.filter((b) =>
    `${b.productName} ${b.productSku} ${b.manufacturerLot}`
      .toLocaleLowerCase('vi')
      .includes(search.trim().toLocaleLowerCase('vi')),
  );
  const locations = data?.locations ?? [];

  function selectedQuantity(row:BalanceRow) {
    const choice=selected[row.id];
    return choice.unit===MIXED_UNIT ? Number(choice.cartons||0)*Number(row.piecesPerCarton)+Number(choice.loose||0)
      : Number(choice.quantity||0)*Number(row.units.find(u=>u.unit===choice.unit)?.basePerUnit??1);
  }
  function warningFor(id:string) {
    const slot=locations.find(loc=>loc.id===id);
    if (!slot) return '';
    return rows.filter(row=>selected[row.id]).map(row=>{
      const qty=selectedQuantity(row);
      return slotSizeWarning(slot,qty,Number(row.piecesPerCarton),row.productDimensions,qty===Number(row.qtyBase)?row.measuredLoad:undefined);
    }).filter(Boolean).join(' ');
  }
  const destinationFits = (slot:LocationMoveOptions['locations'][number], allowSizeWarning = false) => {
    if (slot.id === source || slot.rackSetupPending) return false;
    const picked = rows.filter(row=>selected[row.id]);
    // 09/12/2026: several products and lots may share a storage location; only volume is checked here.
    return picked.every(row=>{
      const qty=selectedQuantity(row), per=Number(row.piecesPerCarton);
      return fitsSlot(slot,qty,per,row.productDimensions,qty === Number(row.qtyBase) ? row.measuredLoad : undefined,allowSizeWarning);
    });
  };
  function chooseSource(next:string) {
    if (next===source) return;
    setPendingPrefill(false);
    setSource(next);
    if (next===destination) setDestination('');
    reset();
  }
  const reset = () => {
    setSelected({});
    setError('');
    setSearch('');
  };

  const fullSelection = (row: BalanceRow): Selection => {
    const carton = row.units.find((u) => u.isCarton);
    if (!/^[1-9]\d*$/.test(row.qtyBase)) {
      throw Error('Tồn tại vị trí có số lẻ không hợp lệ; cần kiểm tra lại số dư trước khi chuyển.');
    }
    const factor = carton ? BigInt(carton.basePerUnit) : 1n;
    const qty = BigInt(row.qtyBase);
    return carton && qty % factor === 0n
      ? { unit: carton.unit, quantity: String(qty / factor) }
      : { unit: row.baseUnit, quantity: row.qtyBase };
  };

  if (pendingPrefill && data && !query.isFetching && prefill) {
    setPendingPrefill(false);
    if (warehouse === prefill.warehouseId && source === prefill.fromLocationId) {
      const ids = new Set(prefill.balanceIds);
      try {
        setSelected(Object.fromEntries(rows.filter(row => ids.has(row.id)).map(row => [row.id, fullSelection(row)])));
      } catch (cause) {
        setError((cause as Error).message);
      }
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      if (retry.uncertain) {
        const result = (await retry.run('relocation', {}, (payload) =>
          initial
            ? edit({ id: initial.id, body: payload as Parameters<typeof edit>[0]['body'] }).unwrap()
            : create(payload as Parameters<typeof create>[0]).unwrap(),
        )) as { id: string };
        onDone(result.id);
        return;
      }
      if (!warehouse) {
        throw Error('Vui lòng chọn kho.');
      }
      if (!source) {
        throw Error('Vui lòng chọn vị trí nguồn.');
      }
      if (!destination) {
        throw Error('Vui lòng chọn vị trí đích.');
      }
      if (source === destination) {
        throw Error('Vị trí đích phải khác vị trí nguồn.');
      }
      const target=locations.find(slot=>slot.id===destination);
      if (!target || target.lockedByStocktake || !destinationFits(target,true)) throw Error(warningFor(destination) || 'Ô đích không khả dụng. Hãy chọn lại vị trí.');
      const entries = Object.entries(selected);
      if (!entries.length) {
        throw Error('Vui lòng chọn ít nhất 1 dòng hàng cần chuyển.');
      }
      if (entries.length > 100) {
        throw Error('Chỉ được chọn tối đa 100 dòng hàng trong một lệnh.');
      }
      if (!reason.trim()) {
        throw Error('Vui lòng nhập lý do chuyển.');
      }
      const lines = entries.flatMap<LocationMoveFormLine>(([id, choice]) => {
        const balance = rows.find((b) => b.id === id);
        if(choice.unit===MIXED_UNIT){
          const cartons=choice.cartons?.trim()||'0',loose=choice.loose?.trim()||'0';
          if(!balance?.packaging||!/^\d{1,14}$/.test(cartons)||!/^\d{1,14}$/.test(loose)||!(/^[1-9]\d*$/.test(balance.piecesPerCarton))){
            throw Error(`Nhập số ${packagingName.toLocaleLowerCase('vi')} nguyên và viên rời bằng số nguyên không âm; cần đủ dữ liệu đóng gói.`);
          }
          if(BigInt(cartons)+BigInt(loose)===0n)throw Error(`${balance.productSku}: nhập ít nhất một ${packagingName.toLocaleLowerCase('vi')} hoặc một viên rời.`);
          if(BigInt(cartons)>BigInt(balance.packaging.sealedCartons))throw Error(`${balance.productSku}: số ${packagingName.toLocaleLowerCase('vi')} chuyển vượt số ${packagingName.toLocaleLowerCase('vi')} nguyên tại nguồn.`);
          if(BigInt(loose)>BigInt(balance.packaging.looseQtyBase))throw Error(`${balance.productSku}: số viên rời chuyển vượt hàng rời tại nguồn.`);
          const common={sourceBalanceId:id,sourceBalanceVersion:balance.version,toLocationId:destination,enteredUnit:balance.baseUnit};
          const parts:LocationMoveFormLine[]=[];
          if(BigInt(cartons)>0n)parts.push({...common,packagingState:'SEALED',enteredQty:String(BigInt(cartons)*BigInt(balance.piecesPerCarton))});
          if(BigInt(loose)>0n)parts.push({...common,packagingState:'LOOSE',enteredQty:String(BigInt(loose))});
          return parts;
        }
        const unit = balance?.units.find((u) => u.unit === choice.unit);
        if (!choice.quantity.trim()) {
          throw Error(`Vui lòng nhập số lượng chuyển cho mã hàng ${balance?.productSku || id}.`);
        }
        if (!balance || !unit || !/^[1-9]\d*$/.test(choice.quantity)) {
          throw Error(`${balance?.productSku ? `${balance.productSku}: ` : ''}Số ${packagingName.toLocaleLowerCase('vi')} hoặc viên phải là số nguyên dương.`);
        }
        const base = BigInt(choice.quantity) * BigInt(unit.basePerUnit);
        if (base > BigInt(balance.qtyBase)) {
          throw Error(`Lượng chuyển ${balance.productSku} vượt tồn tại vị trí nguồn.`);
        }
        if (balance.sealedOnly && base % BigInt(balance.piecesPerCarton) !== 0n) {
          throw Error(`${balance.productSku}: chỉ chuyển nguyên ${packagingName.toLocaleLowerCase('vi')}, không tách viên khỏi ${packagingName.toLocaleLowerCase('vi')}.`);
        }
        return [{
          sourceBalanceId: id,
          sourceBalanceVersion: balance.version,
          toLocationId: destination,
          enteredUnit: choice.unit,
          enteredQty: choice.quantity,
        }];
      });
      if(lines.length>100)throw Error(`Một lệnh tối đa 100 phần hàng; hãy chia nhỏ số dòng ${packagingName.toLocaleLowerCase('vi')} nguyên và hàng rời.`);
      const payload = {
        idempotencyKey: crypto.randomUUID(),
        reason: reason.trim(),
        lines,
        ...(initial ? { expectedVersion: initial.version } : { warehouseId: warehouse }),
      };
      const result = (await retry.run('relocation', payload, (value) =>
        initial
          ? edit({ id: initial.id, body: { ...value, expectedVersion: initial.version } }).unwrap()
          : create({ ...value, warehouseId: warehouse }).unwrap(),
      )) as { id: string };
      onDone(result.id);
    } catch (cause) {
      const message = (cause as { data?: { message?: string } })?.data?.message;
      setError(message || (cause instanceof Error ? cause.message : 'Không lưu được lệnh. Hãy thử lại.'));
    }
  };

  const packaging = packagingName.toLocaleLowerCase('vi');
  const setChoice = (row: BalanceRow, choice: Selection) => setSelected((prev) => ({ ...prev, [row.id]: choice }));
  const toggle = (row: BalanceRow, checked: boolean) => setSelected((prev) => {
    const next = { ...prev };
    if (checked) {
      try { next[row.id] = fullSelection(row); setError(''); } catch (cause) { setError((cause as Error).message); }
    } else delete next[row.id];
    return next;
  });
  /** 10/12/2026: stock lines of the whole warehouse, searchable by product code, so the source location can be found from the product. */
  const productOptions = (data?.balances ?? []).map((row) => ({
    value: row.id,
    label: `${row.productSku ?? '—'} · ${row.productName ?? '—'} · Lô ${row.manufacturerLot ?? '—'} · tại ${row.locationCode ?? locations.find(l => l.id === row.locationId)?.code ?? '—'} · ${row.qtyBase} ${unitName(row.baseUnit)}`,
    disabled: !!locations.find(l => l.id === row.locationId)?.lockedByStocktake,
  }));
  const pickProduct = (balanceId: string) => {
    const row = data?.balances.find((item) => item.id === balanceId);
    if (!row) return;
    setPendingPrefill(false);
    if (row.locationId !== source) {
      setSource(row.locationId);
      if (row.locationId === destination) setDestination('');
      setSearch('');
    }
    try {
      const choice = fullSelection(row);
      setSelected((prev) => ({ ...(row.locationId === source ? prev : {}), [row.id]: choice }));
      setError('');
    } catch (cause) {
      setError((cause as Error).message);
    }
  };

  // 10/12/2026: four compact columns; quality, owner and lot sit beside the product, packing detail on one line.
  const columns: ColumnsType<BalanceRow> = [
    {
      title: <span className="sr-only">Chọn</span>,
      key: 'select',
      width: 48,
      align: 'center',
      render: (_value, row) => (
        <Checkbox aria-label={`Chọn ${row.productSku} ${row.manufacturerLot}`} checked={!!selected[row.id]} disabled={formDisabled}
          onChange={(event) => toggle(row, event.target.checked)} />
      ),
    },
    {
      title: 'Hàng',
      key: 'product',
      render: (_value, row) => (
        <div className="min-w-56">
          <div><span className="font-semibold text-text-main">{row.productSku || '—'}</span> <span className="text-text-main">{row.productName || '—'}</span></div>
          <div className="flex flex-wrap items-center gap-1 text-sm text-text-secondary">
            <span>Lô {row.manufacturerLot || '—'}</span>
            {row.qualityCode === 'GOOD' ? null : <Tag color={row.qualityCode === 'DAMAGED' ? 'error' : undefined} className="m-0">{row.qualityCode === 'DAMAGED' ? 'Hàng hỏng' : row.qualityCode}</Tag>}
            {row.ownerType !== 'STORE' && <Tag color="purple" className="m-0">Giữ hộ</Tag>}
          </div>
        </div>
      ),
    },
    {
      title: 'Tồn tại ô',
      key: 'qtyBase',
      align: 'right',
      render: (_value, row) => (
        <div className="whitespace-nowrap tabular-nums" title={`${row.piecesPerCarton} ${unitName(row.baseUnit)}/${packaging}`}>
          <div className="font-semibold text-text-main">{row.qtyBase} {unitName(row.baseUnit)}</div>
          <div className="text-sm text-text-secondary">{row.packaging
            ? [`${row.packaging.sealedCartons} ${packaging} nguyên`, row.packaging.openQtyBase !== '0' && `${row.packaging.openQtyBase} trong ${packaging} mở`, row.packaging.looseQtyBase !== '0' && `${row.packaging.looseQtyBase} rời`].filter(Boolean).join(' · ')
            : 'Chưa đủ dữ liệu đóng gói'}</div>
        </div>
      ),
    },
    {
      title: 'Số lượng chuyển',
      key: 'quantity',
      render: (_value, row) => {
        const choice = selected[row.id];
        const unitSelect = (
          <Select aria-label={`Đơn vị ${row.id}`} className="w-36 shrink-0" disabled={formDisabled || !choice} value={choice?.unit ?? row.baseUnit}
            onChange={(value) => setChoice(row, value === MIXED_UNIT
              ? { unit: MIXED_UNIT, quantity: '', cartons: row.packaging?.sealedCartons ?? '', loose: row.packaging?.looseQtyBase ?? '' }
              : { unit: value as string, quantity: '' })}
            options={[...row.units.map((u) => ({ value: u.unit, label: u.name || u.unit })),
              ...(row.packaging ? [{ value: MIXED_UNIT, label: `${packagingName} + rời` }] : [])]} />
        );
        if (choice?.unit === MIXED_UNIT) {
          const valid = /^\d*$/.test(choice.cartons ?? '') && /^\d*$/.test(choice.loose ?? '') && /^[1-9]\d*$/.test(row.piecesPerCarton);
          const total = valid ? String(BigInt(choice.cartons || '0') * BigInt(row.piecesPerCarton) + BigInt(choice.loose || '0')) : '—';
          return <div className="flex items-center gap-2 whitespace-nowrap">
            {unitSelect}
            <Input aria-label={`${packagingName} nguyên ${row.id}`} className="w-28" inputMode="numeric" placeholder="0" suffix={packaging} disabled={formDisabled} value={choice.cartons ?? ''}
              onChange={event => { if (/^\d*$/.test(event.target.value)) setChoice(row, { ...choice, cartons: event.target.value }); }} />
            <Input aria-label={`Viên rời ${row.id}`} className="w-28" inputMode="numeric" placeholder="0" suffix="rời" disabled={formDisabled} value={choice.loose ?? ''}
              onChange={event => { if (/^\d*$/.test(event.target.value)) setChoice(row, { ...choice, loose: event.target.value }); }} />
            <span className="text-sm text-text-secondary tabular-nums">= {total} {unitName(row.baseUnit)}</span>
          </div>;
        }
        return <div className="flex items-center gap-2">
          {unitSelect}
          <Input aria-label={`Số lượng ${row.id}`} className="w-28 tabular-nums" disabled={formDisabled || !choice} inputMode="numeric" placeholder="0" value={choice?.quantity ?? ''}
            onChange={(event) => { if (/^\d*$/.test(event.target.value)) setChoice(row, { ...choice!, quantity: event.target.value }); }} />
        </div>;
      },
    },
  ];

  return (
    <form onSubmit={submit} className="space-y-6">
      {mapField && <Suspense fallback={<p role="status">Đang mở bản đồ…</p>}><MoveSlotMap warehouse={warehouse} field={mapField}
        current={mapField==='source'?source:destination} warning={mapField==='source'?()=>'':warningFor}
        allowed={id=>locations.some(slot=>slot.id===id && !slot.lockedByStocktake && (mapField==='source'
          ? !!data?.balances.some(row=>row.locationId===id) : destinationFits(slot,true)))}
        onPick={id=>{if(mapField==='source')chooseSource(id);else setDestination(id);setMapField(undefined);}}
        onClose={()=>setMapField(undefined)}/></Suspense>}
      <SectionCard
        className="mb-0!"
        title={
          <div>
            <h2 className="m-0 text-base font-semibold text-text-main">
              {initial ? 'Thông tin cập nhật' : 'Bước 1, Chọn kho và vị trí chuyển'}
            </h2>
            <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
              Chọn kho, ô/kệ đang chứa gạch và ô/kệ muốn chuyển tới.
            </p>
          </div>
        }
      >
        <fieldset disabled={formDisabled} className="m-0 min-w-0 space-y-5 border-0 p-0">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0">
              <label htmlFor="move-warehouse-select" className="mb-2 block text-xs font-semibold text-text-main">
                Kho <span className="text-text-danger">*</span>
              </label>
              <Select
                id="move-warehouse-select"
                aria-label="Kho"
                className="w-full"
                showSearch
                optionFilterProp="label"
                placeholder="Chọn kho"
                disabled={formDisabled || !!initial}
                value={warehouse || undefined}
                onChange={(value) => {
                  setPendingPrefill(false);
                  setWarehouse((value as string) ?? '');
                  setSource('');
                  setDestination('');
                  reset();
                }}
                options={(catalogue.data?.warehouses ?? []).map((w) => ({
                  value: w.id,
                  label: w.name || w.code,
                }))}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="move-product-search" className="mb-2 block text-xs font-semibold text-text-main">Tìm theo mã sản phẩm</label>
              <Select
                id="move-product-search"
                aria-label="Tìm theo mã sản phẩm"
                className="w-full"
                showSearch
                optionFilterProp="label"
                popupMatchSelectWidth={false}
                placeholder="Nhập mã hoặc tên sản phẩm"
                suffixIcon={<SearchOutlined aria-hidden="true" />}
                disabled={formDisabled || !warehouse || query.isFetching}
                value={null}
                onChange={(value) => pickProduct(String(value))}
                options={productOptions}
                notFoundContent="Không có hàng phù hợp trong kho"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="move-source-select" className="mb-2 block text-xs font-semibold text-text-main">
                Vị trí nguồn <span className="text-text-danger">*</span>
              </label>
              <div className="flex items-center gap-1">
              <Select
                id="move-source-select"
                aria-label="Vị trí nguồn"
                className="min-w-0 flex-1"
                showSearch
                optionFilterProp="label"
                placeholder="Chọn vị trí nguồn"
                disabled={formDisabled || !warehouse || query.isFetching}
                loading={query.isFetching}
                value={source || undefined}
                onChange={(value) => {
                  chooseSource((value as string) ?? '');
                }}
                options={locations.map(locationOption)}
              />
                <Tooltip title="Chọn vị trí nguồn bằng bản đồ"><Button htmlType="button" variant="ghost" size="sm" aria-label="Chọn vị trí nguồn bằng bản đồ" leftIcon={<EnvironmentOutlined aria-hidden="true" />} disabled={formDisabled || !warehouse || query.isFetching} onClick={()=>setMapField('source')} /></Tooltip>
              </div>
            </div>

            <div className="min-w-0">
              <label htmlFor="move-destination-select" className="mb-2 block text-xs font-semibold text-text-main">
                Vị trí đích <span className="text-text-danger">*</span>
              </label>
              <div className="flex items-center gap-1">
              <Select
                id="move-destination-select"
                aria-label="Vị trí đích"
                className="min-w-0 flex-1"
                showSearch
                optionFilterProp="label"
                placeholder="Chọn vị trí đích"
                disabled={formDisabled || !source}
                value={destination || undefined}
                onChange={(value) => setDestination((value as string) ?? '')}
                options={locations.filter(slot => destinationFits(slot, true)).map(slot => {
                  const option = locationOption(slot);
                  return (slot.id===destination || destinationFits(slot)) ? option : {...option, label: option.label + " · Có thể vượt sức chứa"};
                })}
              />
                <Tooltip title="Chọn vị trí đích bằng bản đồ"><Button htmlType="button" variant="ghost" size="sm" aria-label="Chọn vị trí đích bằng bản đồ" leftIcon={<EnvironmentOutlined aria-hidden="true" />} disabled={formDisabled || !source || query.isFetching} onClick={()=>setMapField('destination')} /></Tooltip>
              </div>
              {destination && (() => { const text = rows.filter(row=>selected[row.id]).flatMap(row=>{const capacity=slotCapacity(locations.find(slot=>slot.id===destination)??{},row.productDimensions,Number(row.piecesPerCarton));return capacity?[`${row.productSku ?? row.productName}: tối đa ${capacity.maxCartons??0} ${packagingName.toLocaleLowerCase('vi')}`]:[];}).join(' · '); return text ? <p className="m-0 mt-1 text-sm text-text-secondary">Ô đích chứa được (thể tích) {text}</p> : null; })()}
              {!mapField && warningFor(destination) && <Alert type="warning" title={warningFor(destination)} showIcon/>}
            </div>
          </div>

          {!source && (
            <div className="rounded-md border border-border-divider bg-bg-surface/60 px-4 py-3 text-sm text-text-secondary">
              Chọn <strong className="text-text-main">Kho</strong> và <strong className="text-text-main">Vị trí nguồn</strong> ở trên để hiển thị danh sách gạch đang có tại kệ/ô đó.
            </div>
          )}

          {source && (
            <div className="space-y-3 border-t border-border-divider pt-4">
              <div>
                <h3 className="m-0 text-sm font-semibold text-text-main">Bước 2, Chọn gạch & số lượng cần chuyển</h3>
                <p className="m-0 mt-0.5 text-xs text-text-secondary">
                  Tick chọn dòng hàng cần chuyển (ưu tiên chuyển nguyên {packagingName.toLocaleLowerCase('vi')}). Có thể tìm hàng theo mã sản phẩm ở bước 1.
                </p>
              </div>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="w-full lg:max-w-sm">
                  <Input
                    aria-label="Tìm hàng theo tên hoặc mã"
                    placeholder="Tìm tên, mã hàng hoặc lô…"
                    prefix={<SearchOutlined className="text-text-muted" />}
                    allowClear
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    htmlType="button"
                    variant="secondary"
                    disabled={formDisabled || !rows.length}
                    leftIcon={<CheckSquareOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => {
                      try {
                        setSelected(Object.fromEntries(rows.map((r) => [r.id, fullSelection(r)])));
                        setSearch('');
                        setError('');
                      } catch (cause) {
                        setError((cause as Error).message);
                      }
                    }}
                  >
                    Chuyển toàn bộ vị trí nguồn ({rows.length} dòng)
                  </Button>
                  <Button
                    htmlType="button"
                    variant="outline"
                    disabled={formDisabled || !Object.keys(selected).length}
                    leftIcon={<ClearOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => setSelected({})}
                  >
                    Bỏ chọn tất cả
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                <span>
                  Đã chọn <strong className="tabular-nums text-text-main">{Object.keys(selected).length}</strong> /{' '}
                  <strong className="tabular-nums text-text-main">{rows.length}</strong> dòng.
                </span>
              </div>

              <Table<BalanceRow>
                rowKey="id"
                columns={columns}
                dataSource={visible}
                pagination={false}
                scroll={{ x: 'max-content' }}
                locale={{
                  emptyText: (
                    <EmptyState
                      variant="simple"
                      description={
                        rows.length
                          ? 'Không tìm thấy hàng phù hợp với từ khóa.'
                          : 'Vị trí này chưa có hàng đủ điều kiện chuyển.'
                      }
                    />
                  ),
                }}
              />
            </div>
          )}

          <div className="min-w-0 space-y-2 border-t border-border-divider pt-4">
            <label htmlFor="move-reason-input" className="block text-xs font-semibold text-text-main">
              Bước 3, Lý do chuyển <span className="text-text-danger">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_MOVE_REASONS.map((sample) => (
                <Button
                  key={sample}
                  htmlType="button"
                  size="sm"
                  variant={reason === sample ? 'primary' : 'outline'}
                  disabled={formDisabled}
                  onClick={() => setReason(sample)}
                >
                  {sample}
                </Button>
              ))}
            </div>
            <Input
              id="move-reason-input"
              aria-label="Lý do chuyển"
              placeholder="Ví dụ: Sắp xếp lại kệ hàng, dồn lô cùng mã…"
              value={reason}
              maxLength={2000}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </fieldset>

        <div className="mt-4 space-y-3">
          {query.isFetching && <Alert type="info" showIcon title="Đang tải hàng trong kho…" />}
          {(query.error || catalogue.error) && (
            <Alert type="error" showIcon title="Không tải được dữ liệu kho. Hãy thử lại." />
          )}
          {error && <Alert type="error" showIcon title={error} />}
          {retry.uncertain && (
            <Alert
              type="warning"
              showIcon
              title="Chưa xác định kết quả. Bấm kiểm tra / thử lại để xác nhận đúng lệnh đã gửi."
            />
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-border-divider pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0 text-xs text-text-secondary">Lưu đơn chưa làm thay đổi tồn kho.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              htmlType="button"
              variant="outline"
              disabled={busy || retry.uncertain}
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Quay lại
            </Button>
            <Button
              htmlType="submit"
              variant="primary"
              loading={busy}
              disabled={busy}
              leftIcon={<SaveOutlined aria-hidden="true" />}
              className="w-full sm:w-auto"
            >
              {busy ? 'Đang lưu…' : retry.uncertain ? 'Kiểm tra / thử lại' : 'Lưu lệnh chuyển'}
            </Button>
          </div>
        </div>
      </SectionCard>
    </form>
  );
}
