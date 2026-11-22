import { Table, type ColumnsType } from '@shared/ui';
import { formatQuantity } from '@shared/lib/format';
import type { CountSheet, CountSheetRow } from '../countSheetApi';
import { ownerLabels, qualityLabels } from '../model';
import { stocktakeTime } from './StocktakeOverview';

type BlankRow = { key: number };

const BLANK_ROW_COUNT = 8;
const blankRows: BlankRow[] = Array.from({ length: BLANK_ROW_COUNT }, (_, key) => ({ key }));
const blank = () => null;

const ownerText = (row: CountSheetRow) => {
  const type = ownerLabels[row.ownerType] ?? row.ownerType;
  const name = row.owner?.name ?? row.owner?.code;
  return name ? `${type} · ${name}` : type;
};

const rowColumns: ColumnsType<CountSheetRow> = [
  { title: 'Sản phẩm', key: 'product', width: '24%', render: (_, row) => <><strong>{row.sku ?? 'Chưa có mã'}</strong><div>{row.productName ?? 'Chưa có tên'}</div></> },
  { title: 'Lô', key: 'lot', width: '12%', render: (_, row) => row.manufacturerLot ?? 'Chưa có dữ liệu' },
  { title: 'Chất lượng', key: 'quality', width: '10%', render: (_, row) => qualityLabels[row.qualityStatus] ?? row.qualityStatus },
  { title: 'Chủ hàng', key: 'owner', width: '14%', render: (_, row) => ownerText(row) },
  { title: 'Số lượng tồn', key: 'book', width: '12%', render: (_, row) => formatQuantity(row.bookQtyBase, row.uomName || row.uomCode || row.baseUnit) },
  { title: 'Số lượng thực đếm', key: 'counted', width: '14%', render: blank },
  { title: 'Ghi chú tình trạng', key: 'note', width: '15%', render: blank },
];

const foundColumns: ColumnsType<BlankRow> = [
  { title: 'Vị trí', key: 'location', width: '12%', render: blank },
  { title: 'Sản phẩm / SKU', key: 'product', width: '20%', render: blank },
  { title: 'Lô', key: 'lot', width: '12%', render: blank },
  { title: 'Chất lượng', key: 'quality', width: '10%', render: blank },
  { title: 'Chủ hàng', key: 'owner', width: '12%', render: blank },
  { title: 'Đơn vị', key: 'unit', width: '8%', render: blank },
  { title: 'Số lượng thực đếm', key: 'counted', width: '13%', render: blank },
  { title: 'Ghi chú tình trạng', key: 'note', width: '13%', render: blank },
];

const tableProps = { pagination: false, scroll: { x: undefined } } as const;

/**
 * Count sheet for printing. It renders what the count-sheet read returns (frozen book quantity with its unit)
 * plus blank cells to fill by hand.
 */
export function CountSheetDocument({ sheet }: { sheet: CountSheet }) {
  const { stocktake, warehouse, counters, locations } = sheet;
  const counterNames = counters.map(counter => counter.fullName || counter.username).filter(Boolean).join(', ');
  return <article className="space-y-6" aria-label="Phiếu đếm kiểm kho">
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold">Phiếu đếm kiểm kho</h1>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
        <div><dt className="font-semibold">Số phiếu</dt><dd>{stocktake.documentNo}</dd></div>
        <div><dt className="font-semibold">Kho</dt><dd>{warehouse.code} · {warehouse.name}</dd></div>
        <div><dt className="font-semibold">Mốc chốt số sổ (UTC+7)</dt><dd>{stocktakeTime(stocktake.cutoffAt)}</dd></div>
        <div><dt className="font-semibold">Người đếm</dt><dd>{counterNames || 'Chưa phân công'}</dd></div>
      </dl>
      <p>Ghi số lượng thực đếm vào ô trống và đối chiếu với số lượng tồn trên phiếu.</p>
    </header>

    {locations.map(location => { const label = [location.code, location.name].filter(Boolean).join(' · ') || 'Vị trí chưa có dữ liệu'; return <section key={location.locationId} className="space-y-2" aria-label={`Vị trí ${location.code ?? label}`}>
      <h2 className="count-sheet-location text-lg font-semibold">{label}</h2>
      {location.emptyConfirmation
        ? <p className="count-sheet-empty flex items-center gap-2 border border-text-main p-2">
          <span className="inline-block size-4 shrink-0 border border-text-main" aria-hidden="true"/>
          Xác nhận vị trí trống: không có hàng tại vị trí này.
        </p>
        : <Table<CountSheetRow> {...tableProps} columns={rowColumns} dataSource={location.rows} rowKey="snapshotId"/>}
    </section>; })}

    <section className="space-y-2" aria-label="Hàng phát hiện ngoài sổ">
      <h2 className="count-sheet-location text-lg font-semibold">Hàng phát hiện ngoài sổ</h2>
      <p>Ghi các mặt hàng tìm thấy nhưng không có trong danh sách trên.</p>
      <Table<BlankRow> {...tableProps} columns={foundColumns} dataSource={blankRows}/>
    </section>
  </article>;
}
