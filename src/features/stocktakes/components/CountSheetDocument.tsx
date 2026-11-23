import { Table, type ColumnsType } from '@shared/ui';
import { formatQuantity } from '@shared/lib/format';
import type { CountSheet, CountSheetRow } from '../countSheetApi';
import { StockKindTags } from './LineCells';
import { stocktakeTime } from './StocktakeOverview';

type BlankRow = { key: number };

// Blank rows for stock found outside the book: printed under every location, more when the slip has one location.
const blankRowsOf = (count: number): BlankRow[] => Array.from({ length: count }, (_, key) => ({ key }));
const FEW_BLANK_ROWS = blankRowsOf(3);
const MANY_BLANK_ROWS = blankRowsOf(8);
const blank = () => null;

// Quality and owner are not columns: a tag appears in the product cell only for stock that is not good store stock.
const rowColumns: ColumnsType<CountSheetRow> = [
  { title: 'Sản phẩm', key: 'product', width: '34%', render: (_, row) => <>
    <strong>{row.sku ?? 'Chưa có mã'}</strong><div>{row.productName ?? 'Chưa có tên'}</div>
    <StockKindTags qualityStatus={row.qualityStatus} ownerType={row.ownerType} ownerName={row.owner?.name ?? row.owner?.code}/>
  </> },
  { title: 'Lô', key: 'lot', width: '16%', render: (_, row) => row.manufacturerLot ?? 'Chưa có dữ liệu' },
  { title: 'Số lượng tồn', key: 'book', width: '16%', render: (_, row) => formatQuantity(row.bookQtyBase, row.uomName || row.uomCode || row.baseUnit) },
  { title: 'Số lượng thực đếm', key: 'counted', width: '16%', render: blank },
  { title: 'Ghi chú tình trạng', key: 'note', width: '18%', render: blank },
];

// The location is the section heading, so the found-stock table never repeats a location column.
const foundColumns: ColumnsType<BlankRow> = [
  { title: 'Sản phẩm / SKU', key: 'product', width: '34%', render: blank },
  { title: 'Lô', key: 'lot', width: '16%', render: blank },
  { title: 'Đơn vị', key: 'unit', width: '12%', render: blank },
  { title: 'Số lượng tìm thấy', key: 'counted', width: '18%', render: blank },
  { title: 'Ghi chú', key: 'note', width: '20%', render: blank },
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
      <p>Ghi số lượng thực đếm vào ô trống và đối chiếu với số lượng tồn trên phiếu. Hàng tìm thấy nhưng không có trong danh sách ghi vào bảng hàng phát hiện của đúng vị trí.</p>
    </header>

    {locations.map(location => { const label = [location.code, location.name].filter(Boolean).join(' · ') || 'Vị trí chưa có dữ liệu'; return <section key={location.locationId} className="space-y-2" aria-label={`Vị trí ${location.code ?? label}`}>
      <h2 className="count-sheet-location text-lg font-semibold">{label}</h2>
      {location.emptyConfirmation
        ? <p className="count-sheet-empty flex items-center gap-2 border border-text-main p-2">
          <span className="inline-block size-4 shrink-0 border border-text-main" aria-hidden="true"/>
          Xác nhận vị trí trống: không có hàng tại vị trí này.
        </p>
        : <Table<CountSheetRow> {...tableProps} columns={rowColumns} dataSource={location.rows} rowKey="snapshotId"/>}
      <section className="space-y-2" aria-label={`Hàng phát hiện ngoài sổ tại ${location.code ?? label}`}>
        <h3 className="count-sheet-location font-semibold">Hàng phát hiện ngoài sổ tại vị trí này</h3>
        <Table<BlankRow> {...tableProps} columns={foundColumns} dataSource={locations.length > 1 ? FEW_BLANK_ROWS : MANY_BLANK_ROWS}/>
      </section>
    </section>; })}
  </article>;
}
