import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, RightOutlined } from '@ant-design/icons';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { Alert, Button, SearchFilterInput, Select, Table, Tabs } from '@shared/ui';
import type { ColumnsType } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import { drawingSlots } from '../warehouse-3d/drawing-slots';
import { dimensionsInMetres, errorText, kinds, toggleLocationStatus } from './common';
import { WeightReadinessPanel } from './WeightReadinessPanel';
import {
  useNativeLocationsQuery,
  useSaveNativeLocationMutation,
  useWarehouseDetailQuery,
  useWarehouseProductsQuery,
  type ListQuery,
  type Location,
  type WarehouseProduct,
} from './api';

/** Rows per page offered on both tables of this page. */
const PAGE_SIZES = [5, 10, 20, 50];
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 });
/** Units are catalogue codes such as "Hộp" or "Viên"; inside a sentence they read in lower case. */
const unitText = (unit: string | null | undefined, fallback: string) => (unit || fallback).toLocaleLowerCase('vi');
const amount = (value: string | number, unit: string) => `${number.format(Number(value))} ${unit}`;

type Paging = { page: number; limit: number };
const pagination = (paging: Paging, total: number, onChange: (paging: Paging) => void) => ({
  current: paging.page,
  pageSize: paging.limit,
  total,
  showSizeChanger: true,
  pageSizeOptions: PAGE_SIZES,
  locale: { items_per_page: '/ trang' },
  showTotal: (count: number) => `${number.format(count)} bản ghi`,
  onChange: (page: number, limit: number) => onChange({ page: limit === paging.limit ? page : 1, limit }),
});
/** A quiet chevron instead of the boxed plus sign, so the first column does not read like a product thumbnail. */
const expandIcon = ({ expanded, onExpand, record, label }: { expanded: boolean; onExpand: (record: never, event: React.MouseEvent<HTMLElement>) => void; record: unknown; label: string }) => (
  <button type="button" className="wh-expand" aria-expanded={expanded} aria-label={(expanded ? 'Thu gọn ' : 'Xem lô của ') + label}
    onClick={event => onExpand(record as never, event)}>
    <RightOutlined aria-hidden="true" className={expanded ? 'rotate-90' : undefined} />
  </button>
);

/**
 * One warehouse: identity, four figures in one strip, then its stock by product and its storage locations in two tabs.
 * Redesigned 29/11/2026: no nested cards, one quantity cell per product (whole cartons, loose remainder, base total).
 */
export function NativeWarehouseDetailPage() {
  const {name: packagingName} = usePackagingUnit();

  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const warehouse = useWarehouseDetailQuery(id);
  const canReadStock = useHasPermission('inventory:read');
  const canCreate = useHasPermission('warehouse_location:create');
  const canEdit = useHasPermission('warehouse_location:update');
  const row = warehouse.currentData ?? warehouse.data;
  const totals = useWarehouseProductsQuery({ id, page: 1, limit: 1 }, { skip: !canReadStock || !row });
  const asked = params.get('tab');
  const tab = asked === 'weight' ? 'weight' : canReadStock && asked !== 'locations' ? 'products' : 'locations';
  const locations = row?.locations ?? [];
  const activeLocations = locations.filter(location => location.isActive).length;
  const back = <Link className="wh-back" to="/warehouses"><ArrowLeftOutlined aria-hidden="true" />Kho & vị trí lưu trữ</Link>;

  if (warehouse.error || !row) {
    return (
      <main className="operations-page wh-page">
        <header className="wh-header">{back}<h1>Chi tiết kho</h1></header>
        {warehouse.error ? <Alert type="error" message={errorText(warehouse.error)} /> : <p role="status" className="wh-muted">Đang tải thông tin kho…</p>}
      </main>
    );
  }

  const stock = totals.currentData;
  const figures: { label: string; value: ReactNode; lead?: boolean }[] = [
    ...(canReadStock ? [
      { label: `${packagingName} nguyên trong kho`, value: stock ? <>{number.format(stock.totalCartons)}<span className="wh-figure-unit">{packagingName.toLocaleLowerCase('vi')}</span></> : '—', lead: true },
      { label: 'Sản phẩm đang có', value: stock ? number.format(stock.productCount) : '—' },
    ] : []),
    { label: 'Vị trí đang hoạt động', value: <>{number.format(activeLocations)}<span className="wh-figure-unit">/ {number.format(locations.length)}</span></> },
    { label: 'Dài × rộng × cao', value: <>{dimensionsInMetres(row.lengthMm, row.widthMm, row.clearHeightMm)}<span className="wh-figure-unit">m</span></> },
  ];
  const tabLabel = (text: string, count?: number) => <span className="wh-tab">{text}{count !== undefined && <span className="wh-tab-count">{number.format(count)}</span>}</span>;
  return (
    <main className="operations-page wh-page">
      <header className="wh-header">
        {back}
        <div className="wh-title-row">
          <div className="min-w-0">
            <h1>{row.name}</h1>
            <p className="wh-meta">
              <span className="tabular-nums">{row.code}</span>
              <span aria-hidden="true">·</span>
              <span>{row.address || 'Chưa có địa chỉ'}</span>
              <span aria-hidden="true">·</span>
              <span className={row.isActive ? 'wh-state wh-state-on' : 'wh-state'}>{row.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</span>
            </p>
          </div>
          <div className="wh-actions">
            <Button variant="outline" onClick={() => navigate('/warehouses/' + id + '/design')}>Thiết kế Kho 3D</Button>
            {canEdit && <Button variant="outline" onClick={() => navigate('/warehouses/' + id + '/edit')}>Cập nhật kho</Button>}
          </div>
        </div>
      </header>

      <section aria-label="Số liệu kho" className="wh-overview">
        <dl className="wh-figures">
          {figures.map(figure => (
            <div key={figure.label} className={figure.lead ? 'wh-figure wh-figure-lead' : 'wh-figure'}>
              <dt>{figure.label}</dt><dd className="tabular-nums">{figure.value}</dd>
            </div>
          ))}
        </dl>
        {row.description && <p className="wh-muted">{row.description}</p>}
      </section>

      <Tabs
        className="wh-tabs"
        activeKey={tab}
        onChange={key => setParams(current => { const next = new URLSearchParams(current); if (key === 'products') next.delete('tab'); else next.set('tab', key); return next; }, { replace: true })}
        items={[
          ...(canReadStock ? [{
            key: 'products',
            label: tabLabel('Hàng trong kho', stock?.productCount),
            children: <ProductsPanel warehouseId={id} />,
          }] : []),
          {
            key: 'locations',
            label: tabLabel('Vị trí lưu trữ', locations.length),
            children: <LocationsPanel warehouseId={id} warehouseName={row.name} layout={row.layout3d} canCreate={canCreate} canEdit={canEdit} onChanged={() => void warehouse.refetch?.()} />,
          },
          // 09/12/2026: staged weight rollout — readiness report and the MONITOR / ENFORCED switch.
          { key: 'weight', label: 'Tải trọng', children: <WeightReadinessPanel warehouseId={id} updatedAt={row.updatedAt} canEdit={canEdit} /> },
        ]}
      />
    </main>
  );
}

/** Products on hand in this warehouse; each row opens to its lots and the bins that hold them. */
function ProductsPanel({ warehouseId }: { warehouseId: string }) {
  const {name: packagingName} = usePackagingUnit();

  const [q, setQ] = useState('');
  const [paging, setPaging] = useState<Paging>({ page: 1, limit: 10 });
  const debounced = useDebounce(q.trim(), 300);
  const search = q.trim() ? debounced : '';
  const query = useWarehouseProductsQuery({ id: warehouseId, ...paging, ...(search && { q: search }) });
  const data = query.currentData;
  const columns: ColumnsType<WarehouseProduct> = [
    { title: 'Sản phẩm', render: (_, item) => <div className="wh-product"><span className="wh-product-name">{item.product}</span><span className="wh-code">{item.sku}</span></div> },
    { title: 'Tồn kho', align: 'right', render: (_, item) => {
      return (
        <div className="wh-qty">
          <span className="wh-qty-main">{number.format(item.cartons)}<span className="wh-qty-unit">{packagingName.toLocaleLowerCase('vi')}</span></span>
          {Number(item.looseQtyBase) > 0 && <span className="wh-qty-sub">+ {amount(item.looseQtyBase, unitText(item.unit, ''))} lẻ</span>}
          {Number(item.custodyQtyBase) > 0 && <span className="wh-qty-sub">trong đó {amount(item.custodyQtyBase, unitText(item.unit, ''))} giữ hộ</span>}
        </div>
      );
    } },
    { title: 'Quy đổi đơn vị gốc', align: 'right', responsive: ['md'], render: (_, item) => <span className="tabular-nums">{amount(item.quantityBase, unitText(item.unit, ''))}</span> },
    { title: 'Lô / vị trí', align: 'right', responsive: ['lg'], render: (_, item) => <span className="tabular-nums wh-muted-cell">{item.lots.length} lô · {item.locationCount} vị trí</span> },
  ];
  return (
    <div className="wh-panel">
      <div className="wh-toolbar">
        <p className="wh-caption">{packagingName} nguyên là {packagingName.toLocaleLowerCase('vi')} còn niêm phong, {packagingName.toLocaleLowerCase('vi')} đã mở tính vào phần lẻ</p>
        <label className="wh-search"><span className="sr-only">Tìm sản phẩm trong kho</span>
          <SearchFilterInput value={q} onChange={value => { setQ(value); setPaging(old => ({ ...old, page: 1 })); }} placeholder="Tìm SKU, tên hoặc lô" allowClear width="100%" />
        </label>
      </div>
      {query.error ? <Alert type="error" message={errorText(query.error)} /> : (
        <Table className="wh-table" rowKey="productId" loading={query.isFetching} dataSource={data?.items ?? []} columns={columns} scroll={{ x: 'max-content' }}
          pagination={pagination(paging, data?.total ?? 0, setPaging)}
          expandable={{ expandedRowRender: item => <LotRows item={item} />, expandIcon: props => expandIcon({ ...props, label: props.record.product }) }}
          locale={{ emptyText: search ? 'Không có sản phẩm khớp từ khóa. Hãy thử từ khóa khác.' : 'Kho này chưa có hàng.' }} />
      )}
    </div>
  );
}

function LotRows({ item }: { item: WarehouseProduct }) {
  const {name: packagingName} = usePackagingUnit();

  const unit = unitText(item.unit, '');
  return (
    <ul className="wh-lots" aria-label={'Các lô của ' + item.product}>
      {item.lots.map(lot => (
        <li key={lot.batchId}>
          <span className="wh-lot-name">Lô {lot.batch}</span>
          <span className="wh-lot-where">{lot.locations.join(', ') || 'Chưa có vị trí'}</span>
          <span className="wh-lot-qty tabular-nums">
            {number.format(lot.cartons)} {packagingName.toLocaleLowerCase('vi')}
            {Number(lot.looseQtyBase) > 0 && <span className="wh-muted-cell"> + {amount(lot.looseQtyBase, unit)}</span>}
            <span className="wh-muted-cell"> · {amount(lot.quantityBase, unit)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

type LocationsPanelProps = { warehouseId: string; warehouseName: string; layout: Parameters<typeof drawingSlots>[0]; canCreate: boolean; canEdit: boolean; onChanged: () => void };
/** Storage locations of this warehouse with search, type and status filters. */
function LocationsPanel({ warehouseId, warehouseName, layout, canCreate, canEdit, onChanged }: LocationsPanelProps) {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ q: '', type: '', active: '' });
  const [paging, setPaging] = useState<Paging>({ page: 1, limit: 10 });
  const debounced = useDebounce(filters.q.trim(), 300);
  const search = filters.q.trim() ? debounced : '';
  const listQuery: ListQuery = { ...paging, warehouseId, ...(search && { q: search }), ...(filters.type && { type: filters.type }), ...(filters.active && { active: filters.active }) };
  const query = useNativeLocationsQuery(listQuery);
  const [saveLocation, saveState] = useSaveNativeLocationMutation();
  const [statusError, setStatusError] = useState('');
  const update = (change: Partial<typeof filters>) => { setFilters(old => ({ ...old, ...change })); setPaging(old => ({ ...old, page: 1 })); };
  const filtered = !!(search || filters.type || filters.active);
  const slots = drawingSlots(layout);
  const unlinked = slots.filter(slot => !slot.locationId).length;
  const linkedSlots = new Map<string, typeof slots>();
  for (const slot of slots) if (slot.locationId) linkedSlots.set(slot.locationId, [...(linkedSlots.get(slot.locationId) ?? []), slot]);
  const columns: ColumnsType<Location> = [
    { title: 'Vị trí', render: (_, location) => (
      <div className="wh-product">
        <Link className="wh-product-name wh-link" to={'/warehouses/locations/' + location.id}>{location.name}</Link>
        <span className="wh-code">{kinds[location.locationType] ?? location.locationType}</span>
      </div>
    ) },
    { title: 'Khu vực', responsive: ['md'], render: (_, location) => location.areaCode || <span className="wh-muted-cell">Chưa gán</span> },
    { title: 'Kích thước sử dụng', align: 'right', responsive: ['lg'], render: (_, location) => {
      const size = location.usableLengthMm && location.usableWidthMm ? `${dimensionsInMetres(location.usableLengthMm, location.usableWidthMm)} m` : 'Chưa cấu hình';
      const linked = linkedSlots.get(location.id);
      const slot = linked?.length === 1 ? linked[0] : undefined;
      const differs = slot && (Math.round(slot.length * 1000) !== Number(location.usableLengthMm) || Math.round(slot.width * 1000) !== Number(location.usableWidthMm));
      return <span className="wh-qty"><span className="tabular-nums">{size}</span>{differs && <span className="wh-qty-sub">Ô trên bản vẽ {dimensionsInMetres(String(Math.round(slot.length * 1000)), String(Math.round(slot.width * 1000)))} m</span>}</span>;
    } },
    { title: 'Trạng thái', render: (_, location) => <span className={location.isActive ? 'wh-state wh-state-on' : 'wh-state'}>{location.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</span> },
    ...(canEdit ? [{ title: <span className="sr-only">Thao tác</span>, align: 'right' as const, render: (_: unknown, location: Location) => (
      <Button size="sm" variant="ghost" disabled={saveState.isLoading}
        onClick={() => void toggleLocationStatus(location, saveLocation, setStatusError, () => { onChanged(); void query.refetch?.(); })}>
        {location.isActive ? 'Ngừng hoạt động' : 'Kích hoạt'}
      </Button>
    ) }] : []),
  ];
  return (
    <section className="wh-panel" aria-labelledby="warehouse-locations-title">
      <h2 id="warehouse-locations-title" className="sr-only">Vị trí lưu trữ trong {warehouseName}</h2>
      <div className="wh-toolbar">
        <div className="wh-filters">
          <Select<string> aria-label="Loại vị trí" allowClear placeholder="Tất cả loại" value={filters.type || undefined}
            options={Object.entries(kinds).map(([value, label]) => ({ value, label }))} onChange={value => update({ type: value ?? '' })} />
          <Select<string> aria-label="Trạng thái" allowClear placeholder="Tất cả trạng thái" value={filters.active || undefined}
            options={[{ value: 'true', label: 'Đang hoạt động' }, { value: 'false', label: 'Ngừng hoạt động' }]} onChange={value => update({ active: value ?? '' })} />
          {filtered && <Button variant="link" onClick={() => update({ q: '', type: '', active: '' })}>Xóa bộ lọc</Button>}
        </div>
        <div className="wh-filters wh-filters-end">
          <label className="wh-search"><span className="sr-only">Tìm vị trí trong kho</span>
            <SearchFilterInput value={filters.q} onChange={value => update({ q: value })} placeholder="Tìm tên hoặc khu vực" allowClear width="100%" />
          </label>
          <ExcelExportButton url="/warehouse-locations" title="Vi tri kho" params={listQuery} disabled={query.isFetching || !!query.error} />
          {canCreate && <Button onClick={() => navigate('/warehouses/locations/create?warehouseId=' + encodeURIComponent(warehouseId))}>Thêm vị trí</Button>}
        </div>
      </div>
      {unlinked > 0 && (
        <div className="wh-notice" role="status">
          <span>{number.format(unlinked)} ô trên bản vẽ chưa gán vị trí lưu trữ</span>
          <Button size="sm" variant="link" onClick={() => navigate('/warehouses/' + warehouseId + '/design')}>Mở bản vẽ để gán</Button>
        </div>
      )}
      {statusError && <Alert type="error" message={statusError} />}
      {query.error ? <Alert type="error" message={errorText(query.error)} /> : (
        <Table className="wh-table" rowKey="id" loading={query.isFetching} dataSource={query.currentData?.items ?? []} columns={columns} scroll={{ x: 'max-content' }}
          pagination={pagination(paging, query.currentData?.total ?? 0, setPaging)}
          locale={{ emptyText: filtered ? 'Không có vị trí khớp bộ lọc. Hãy xóa bộ lọc để xem tất cả.' : 'Kho này chưa có vị trí lưu trữ.' }} />
      )}
    </section>
  );
}
