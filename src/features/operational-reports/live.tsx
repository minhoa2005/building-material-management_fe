import { useState } from 'react';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useHasPermission } from '@shared/hooks';
import { baseApi } from '@shared/lib';
import { errorText } from '@shared/lib/documentError';
import { formatQuantity, formatDateTimeVi, vnToday, formatDayVi } from '@shared/lib/format';
import { Alert, Button, Dialog, EmptyState, Input, PageContainer, PageHeader, SectionCard, Select, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui';
import { stockPeriod, type PeriodMode } from './stockPeriod';

const groupLabels = { stockBalance: 'Nhập xuất tồn theo kỳ', stockLedger: 'Sổ chi tiết tồn' };
type Group = keyof typeof groupLabels;
type Row = { id: string; sku: string; product: string; unit: string; productId?: string } & Record<string, unknown>;
type Report = { group: Group; capturedAt: string; rows: Row[] };
type Params = { group: Group; from: string; to: string; warehouseIds?: string; productId?: string };
type Options = { groups: string[]; warehouses: { id: string; name: string }[] };

export const reportApi = baseApi.injectEndpoints({ endpoints: builder => ({
  operationalReport: builder.query<Report, Params>({
    query: params => ({ url: '/reports', params }),
    transformResponse: (result: { data: Report }) => result.data,
  }),
  operationalReportOptions: builder.query<Options, void>({
    query: () => '/reports/options',
    transformResponse: (result: { data: Options }) => result.data,
  }),
}) });

const labels: Record<string, string> = {
  sku: 'SKU', product: 'Sản phẩm', unit: 'Đơn vị', openingQtyBase: 'Tồn đầu kỳ',
  incomingQtyBase: 'Nhập', outgoingQtyBase: 'Xuất', closingQtyBase: 'Tồn cuối kỳ',
  balanceQtyBase: 'Số dư', occurredAt: 'Ngày ghi nhận', documentNo: 'Mã phiếu', warehouseCode: 'Kho',
  manufacturerLot: 'Lô', operation: 'Giao dịch',
};
const keysByGroup: Record<Group, string[]> = {
  stockBalance: ['sku', 'product', 'unit', 'openingQtyBase', 'incomingQtyBase', 'outgoingQtyBase', 'closingQtyBase'],
  stockLedger: ['occurredAt', 'product', 'documentNo', 'warehouseCode', 'incomingQtyBase', 'outgoingQtyBase', 'balanceQtyBase'],
};
const ledgerMeta = ['sku', 'manufacturerLot', 'operation', 'unit'];

function shown(row: Row, key: string) {
  const value = row[key];
  if (typeof value !== 'string') return value;
  if (key === 'occurredAt') return formatDateTimeVi(value);
  if (key === 'operation' && value === 'OPENING') return 'Tồn đầu kỳ';
  if (key === 'operation' && value === 'CLOSING') return 'Tồn cuối kỳ';
  return value;
}
export function csvCell(value: unknown) {
  const text = String(value ?? '');
  return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"';
}
function reportCsv(rows: Row[], keys: string[]) {
  return '\uFEFF' + [keys.map(key => csvCell(labels[key])).join(','),
    ...rows.map(row => keys.map(key => csvCell(shown(row, key))).join(','))].join('\r\n');
}
function columns(keys: string[]): ColumnsType<Row> {
  return keys.map(key => ({
    title: labels[key], dataIndex: key,
    align: key.endsWith('QtyBase') ? 'right' : undefined,
    render: (_, row) => key.endsWith('QtyBase') && row[key] != null
      ? formatQuantity(String(row[key]), row.unit)
      : String(shown(row, key) ?? '—'),
  }));
}

export function OperationalReportsPage() {
  const permitted = useHasPermission('report:read');
  const [choice, setChoice] = useState<Group>();
  const [warehouseId, setWarehouse] = useState<string>();
  const [product, setProduct] = useState<Row>();
  const today = vnToday();
  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selected, setSelected] = useState(today.slice(0, 7));
  const [firstDay, setFirstDay] = useState(today);
  const [lastDay, setLastDay] = useState(today);
  const period = stockPeriod(periodMode, selected, firstDay, lastDay);
  const dates = { from: period.from + 'T00:00:00.000+07:00', to: period.to + 'T23:59:59.999+07:00' };
  const invalid = !period.from || !period.to || Date.parse(dates.from) > Date.parse(dates.to);
  const options = reportApi.useOperationalReportOptionsQuery(undefined, { skip: !permitted, refetchOnMountOrArgChange: true });
  const groups = (options.currentData?.groups ?? []).filter((group): group is Group => Object.hasOwn(groupLabels, group));
  const group = choice && groups.includes(choice) ? choice : groups[0];
  const warehouses = options.currentData?.warehouses ?? [];
  const warehouseIds = warehouses.some(warehouse => warehouse.id === warehouseId) ? warehouseId : undefined;
  const scope = { ...dates, ...(warehouseIds && { warehouseIds }) };
  const query = reportApi.useOperationalReportQuery({ group: group ?? 'stockBalance', ...scope }, {
    skip: !permitted || !group || invalid || options.isError,
  });
  const canDrillDown = group === 'stockBalance' && groups.includes('stockLedger');
  const detail = reportApi.useOperationalReportQuery({ group: 'stockLedger', productId: product?.id, ...scope }, {
    skip: !permitted || !canDrillDown || invalid || !product || options.isError,
  });
  const report = query.currentData;
  const rows = invalid ? [] : report?.rows ?? [];
  const keys = group ? keysByGroup[group] : [];
  const exportKeys = group === 'stockLedger' ? [...keys, ...ledgerMeta] : keys;
  const disabled = !rows.length || query.isFetching || query.isError;
  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([reportCsv(rows, exportKeys)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `Tan-Thuong-${group}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const changeMode = (mode: PeriodMode) => {
    setPeriodMode(mode);
    setSelected(mode === 'year' ? today.slice(0, 4) : mode === 'month' ? today.slice(0, 7) : today);
  };
  const tableColumns = columns(keys);
  if (canDrillDown) {
    tableColumns[0] = { title: 'SKU', render: (_, row) => <Button variant="link" onClick={() => setProduct(row)}>{row.sku}</Button> };
  }
  const ledgerDetails = { expandedRowRender: (row: Row) => <dl className="grid gap-2 sm:grid-cols-2">
    {ledgerMeta.map(key => <div key={key}><dt className="font-semibold">{labels[key]}</dt><dd>{String(shown(row, key) ?? '—')}</dd></div>)}
  </dl> };
  const title = 'Báo cáo nhập xuất tồn';
  return <PageContainer>
    <PageHeader title={title} breadcrumbItems={['Báo cáo & tra cứu', title]} />
    <SectionCard title="Bộ lọc báo cáo">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="flex flex-col gap-2">Nhóm báo cáo
          <Select aria-label="Nhóm báo cáo" value={group} onChange={value => { setChoice(value); setProduct(undefined); }}
            options={groups.map(value => ({ value, label: groupLabels[value] }))} disabled={!groups.length} loading={options.isLoading} />
        </label>
        <label className="flex flex-col gap-2">Kho
          <Select aria-label="Kho" placeholder="Tất cả kho được phép" allowClear value={warehouseIds} onChange={setWarehouse}
            options={warehouses.map(warehouse => ({ value: warehouse.id, label: warehouse.name }))} />
        </label>
        <label className="flex flex-col gap-2">Kỳ báo cáo
          <Select aria-label="Kỳ báo cáo" value={periodMode} onChange={changeMode} options={[
            { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }, { value: 'year', label: 'Năm' },
            { value: 'custom', label: 'Khoảng ngày tự chọn' },
          ]} />
        </label>
        {periodMode === 'custom' ? <>
          <label className="flex flex-col gap-2">Từ ngày<Input type="date" value={firstDay} onChange={e => setFirstDay(e.target.value)} /></label>
          <label className="flex flex-col gap-2">Đến ngày<Input type="date" value={lastDay} onChange={e => setLastDay(e.target.value)} /></label>
        </> : <label className="flex flex-col gap-2">{periodMode === 'year' ? 'Năm báo cáo' : periodMode === 'month' ? 'Tháng báo cáo' : 'Chọn ngày trong tuần'}
          <Input type={periodMode === 'year' ? 'number' : periodMode === 'month' ? 'month' : 'date'} value={selected} onChange={e => setSelected(e.target.value)} />
        </label>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void (options.isError ? options.refetch() : query.refetch())}
          loading={query.isFetching || options.isFetching} disabled={query.isUninitialized && !options.isError}>Tải lại</Button>
        <Button onClick={exportCsv} disabled={disabled}>Xuất CSV</Button>
        <ExcelExportButton url="" title={group ? groupLabels[group] : title} rows={rows.map(row =>
          Object.fromEntries(exportKeys.map(key => [labels[key], shown(row, key)])))} disabled={disabled} />
      </div>
    </SectionCard>
    {invalid && <Alert type="warning" title="Khoảng ngày không hợp lệ" description="Chọn đầy đủ ngày bắt đầu và ngày kết thúc theo đúng thứ tự." />}
    <SectionCard title={group ? groupLabels[group] : 'Kết quả báo cáo'}>
      {report && !invalid && <p className="mb-4 text-sm text-text-secondary">
        Dữ liệu lúc {formatDateTimeVi(report.capturedAt)}. Từ {formatDayVi(period.from)} đến {formatDayVi(period.to)}.
      </p>}
      {options.error || query.error ? <Alert type="error" title={errorText(options.error || query.error)} />
        : options.isSuccess && !groups.length ? <EmptyState description="Vai trò của bạn chưa được cấp nhóm báo cáo nào." />
        : <Table rowKey="id" loading={query.isFetching || options.isLoading} dataSource={rows}
          locale={{ emptyText: invalid ? 'Chỉnh khoảng ngày để xem báo cáo.' : 'Không có dữ liệu cho lựa chọn này.' }}
          scroll={{ x: 'max-content' }} columns={tableColumns} expandable={group === 'stockLedger' ? ledgerDetails : undefined} />}
    </SectionCard>
    {canDrillDown && product && <Dialog open title={'Sổ chi tiết tồn · ' + product.sku} onClose={() => setProduct(undefined)}
      footer={<Button onClick={() => setProduct(undefined)}>Đóng</Button>}>
      {detail.error ? <Alert type="error" title={errorText(detail.error)} /> : <Table rowKey="id" loading={detail.isFetching}
        dataSource={!invalid ? detail.currentData?.rows ?? [] : []} scroll={{ x: 'max-content' }}
        columns={columns(keysByGroup.stockLedger)} expandable={ledgerDetails}
        locale={{ emptyText: 'Không có dữ liệu sổ chi tiết trong kỳ này.' }} />}
    </Dialog>}
  </PageContainer>;
}
