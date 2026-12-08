import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { stockPeriod, type PeriodMode } from './stockPeriod';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { baseApi } from '@shared/lib';
import { formatDecimal, formatQuantity, formatDateTimeVi, vnToday, formatDayVi } from '@shared/lib/format';
import { Alert, Button, Dialog, EmptyState, Input, PageContainer, PageHeader, SectionCard, Select, Table } from '@shared/ui';
import { errorText } from '@shared/lib/documentError';
type Row = {
    id: string;
    items?: {
        product: string;
        qtyBase: string;
        unit: string;
        receivedQtyBase?: string;
        customerReceivedQtyBase?: string;
        outstandingQtyBase?: string;
        grossIssuedQtyBase?: string;
        returnedQtyBase?: string;
    }[];
    [key: string]: unknown;
};
type ReportOptions = {
    groups: string[];
    warehouses: {
        id: string;
        name: string;
    }[];
};
type Report = {
    group: string;
    capturedAt: string;
    basis?: string;
    rows: Row[];
};
export const reportApi = baseApi.injectEndpoints({ endpoints: b => ({
        operationalReport: b.query<Report, {
            group: string;
            warehouseId?: string;
            productId?: string;
            from?: string;
            to?: string;
        }>({ query: params => ({ url: '/reports', params }), transformResponse: (r: {
                data: Report;
            }) => r.data }),
        operationalReportOptions: b.query<ReportOptions, void>({ query: () => '/reports/options', transformResponse: (r: {
                data: ReportOptions;
            }) => r.data }),
    }) });
const groups: [string, string][] = [['stockBalance', 'Nhập xuất tồn theo kỳ'], ['inventory', 'Tồn kho, giữ hàng và đang chuyển'], ['purchases', 'Đơn mua và lượng đã nhận'], ['receipts', 'Phiếu nhập'], ['issues', 'Lệnh giao'], ['sales', 'Yêu cầu mua hàng của khách và khách thực nhận'], ['transfers', 'Điều chuyển liên kho'], ['defects', 'Hàng lỗi'], ['returns', 'Khách trả'], ['supplierReturns', 'Trả nhà cung cấp'], ['stocktakes', 'Đợt kiểm kê'], ['adjustments', 'Điều chỉnh kiểm kê']];
const labels: Record<string, string> = { warehouse: 'Kho', location: 'Vị trí', product: 'Sản phẩm', sku: 'SKU', batch: 'Lô', unit: 'Đơn vị', openingQtyBase: 'Tồn đầu kỳ', incomingQtyBase: 'Nhập trong kỳ', outgoingQtyBase: 'Xuất trong kỳ', closingQtyBase: 'Tồn cuối kỳ', quality: 'Chất lượng', owner: 'Chủ hàng', physicalQtyBase: 'Tồn vật lý', transitQtyBase: 'Đang chuyển', ownedQtyBase: 'Thuộc cửa hàng', custodyQtyBase: 'Giữ hộ', reservedQtyBase: 'Đã giữ', heldQtyBase: 'Bị chặn', availableQtyBase: 'Khả dụng', frozen: 'Đang kiểm kê', documentNo: 'Mã chứng từ', kind: 'Loại', status: 'Trạng thái', createdAt: 'Ngày lập', stocktakeId: 'Phiếu kiểm kê', customerReceivedQtyBase: 'Khách thực nhận', deliveredPendingPayment: 'Chờ xác nhận đủ tiền', quantityDeltaBase: 'Chênh lệch', beforeQty: 'Trước điều chỉnh', afterQty: 'Sau điều chỉnh', reason: 'Lý do' };
// Report cells are read by people: ISO timestamps become Vietnamese date/time and workflow codes become labels (25/11/2026).
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const STATUS_LABELS: Record<string, string> = { DRAFT: 'Nháp', OPEN: 'Đang mở', SUBMITTED: 'Đã gửi', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', RETURNED: 'Trả lại', CONFIRMED: 'Đã xác nhận', PARTIAL: 'Nhận một phần', PARTIALLY_RECEIVED: 'Nhận một phần', RECEIVED: 'Đã nhận đủ', IN_PROGRESS: 'Đang thực hiện', POSTED: 'Đã ghi sổ', REVERSED: 'Đã bỏ ghi', COMPLETED: 'Hoàn tất', CLOSED: 'Đã đóng', CANCELLED: 'Đã huỷ', DISPATCHED: 'Đã xuất', IN_TRANSIT: 'Đang chuyển', DELIVERED: 'Đã giao', AVAILABLE: 'Đạt', PENDING_INSPECTION: 'Chờ kiểm', DAMAGED: 'Hư hỏng', BLOCKED: 'Phong toả', STORE: 'Cửa hàng', SUPPLIER: 'Nhà cung cấp' };
export const shown = (row: Row, key: string) => {
    const value = row[key];
    if (typeof value !== 'string') return value;
    if (ISO_TIME.test(value)) return formatDateTimeVi(value);
    return STATUS_LABELS[value] ?? value;
};
type ReportItem = NonNullable<Row['items']>[number];
const itemQty = () => (v: string | undefined, item: ReportItem) => (v == null ? '—' : formatQuantity(v, item.unit));
// Every quantity of an item row carries the unit of that same row.
const itemColumns = [{ title: 'Sản phẩm', dataIndex: 'product' }, { title: 'Lượng gốc', dataIndex: 'qtyBase', render: itemQty() }, { title: 'Đơn vị', dataIndex: 'unit' }, { title: 'Đã nhận', dataIndex: 'receivedQtyBase', render: itemQty() }, { title: 'Còn chờ', dataIndex: 'outstandingQtyBase', render: itemQty() }, { title: 'Thực xuất', dataIndex: 'grossIssuedQtyBase', render: itemQty() }, { title: 'Giao thất bại đã về', dataIndex: 'returnedQtyBase', render: itemQty() }, { title: 'Khách thực nhận', dataIndex: 'customerReceivedQtyBase', render: itemQty() }];
const adjustmentItemColumns = [{ title: 'Sản phẩm', dataIndex: 'product' }, { title: 'Lượng điều chỉnh', dataIndex: 'qtyBase', render: itemQty() }, { title: 'Chênh lệch', dataIndex: 'quantityDeltaBase', render: itemQty() }, { title: 'Trước điều chỉnh', dataIndex: 'beforeQty', render: itemQty() }, { title: 'Sau điều chỉnh', dataIndex: 'afterQty', render: itemQty() }, { title: 'Đơn vị', dataIndex: 'unit' }, { title: 'Lý do', dataIndex: 'reason' }];
export function csvCell(value: unknown) { const text = String(value ?? ''); return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"'; }
export function reportCsv(rows: Row[]) {
    const titles = { ...labels, qtyBase: 'Lượng gốc', receivedQtyBase: 'Đã nhận', outstandingQtyBase: 'Còn chờ', grossIssuedQtyBase: 'Thực xuất', returnedQtyBase: 'Giao thất bại đã về' };
    const flat = rows.flatMap(row => row.items?.length ? row.items.map(item => ({ ...row, ...item })) : [row]);
    const keys = Object.keys(titles).filter(k => flat.some(r => r[k] !== undefined));
    return '\uFEFF' + [keys.map(k => csvCell(titles[k as keyof typeof titles])).join(','), ...flat.map(row => keys.map(k => csvCell(shown(row, k))).join(','))].join('\r\n');
}
const groupLabels = new Map(groups);
const routeGroup = (path: string) => path === '/reports/stock-balance' ? 'stockBalance' : path.includes('purchase') ? 'purchases' : path.includes('stocktake') ? 'adjustments' : path.includes('transfer') ? 'transfers' : 'inventory';
// Each report route has its own title, the same as its menu label (25/11/2026; all of them used to say "Báo cáo vận hành").
const REPORT_TITLES: Record<string, string> = { '/reports/stock-balance': 'Báo cáo nhập xuất tồn', '/reports/transfer': 'Báo cáo chuyển kho', '/reports/inventory-by-lot-location': 'Báo cáo tồn theo lô & vị trí', '/reports/stocktake-adjustment': 'Báo cáo kiểm kê & điều chỉnh', '/reports/purchase-receipt': 'Báo cáo mua hàng & nhập hàng' };
const isoOf = (value: string) => value ? new Date(value).toISOString() : undefined;
export function OperationalReportsPage() {
    const path = useLocation().pathname, [choice, setChoice] = useState<string>(), [warehouseId, setWarehouse] = useState<string>(), [from, setFrom] = useState(''), [to, setTo] = useState('');
    const [selectedProduct, setSelectedProduct] = useState<Row>();
    const today = vnToday();
    const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
    const [selected, setSelected] = useState(today.slice(0, 7));
    const [firstDay, setFirstDay] = useState(today), [lastDay, setLastDay] = useState(today);
    const period = stockPeriod(periodMode, selected, firstDay, lastDay);
    const changeMode = (mode: PeriodMode) => {
        setPeriodMode(mode);
        setSelected(mode === 'year' ? today.slice(0, 4) : mode === 'month' ? today.slice(0, 7) : today);
    };
    const options = reportApi.useOperationalReportOptionsQuery();
    // The server decides which groups the role may run; the first permitted group is the fallback.
    const permitted = options.data?.groups ?? [];
    const group = [choice, routeGroup(path)].find(g => g && permitted.includes(g)) ?? permitted[0];
    const byPeriod = group === 'stockBalance';
    const dated = group !== undefined && group !== 'inventory' && !byPeriod;
    const reversed = byPeriod ? !period.from || !period.to || period.from > period.to : dated && !!from && !!to && new Date(from) > new Date(to);
    const dates = byPeriod ? { from: period.from + 'T00:00:00.000+07:00', to: period.to + 'T23:59:59.999+07:00' }
        : { from: dated ? isoOf(from) : undefined, to: dated ? isoOf(to) : undefined };
    const query = reportApi.useOperationalReportQuery({ group: group ?? '', ...(warehouseId && { warehouseId }), ...dates }, { skip: !group || reversed });
    const detail = reportApi.useOperationalReportQuery({ group: 'stockBalance', productId: selectedProduct?.id, warehouseId, ...dates }, {
        skip: !byPeriod || reversed || !selectedProduct, refetchOnMountOrArgChange: true,
    });
    const report = query.currentData;
    const rows = reversed ? [] : report?.rows || [];
    const exportDisabled = !rows.length || query.isFetching || !!query.error;
    const keys = byPeriod ? ['sku', 'product', 'unit', 'openingQtyBase', 'incomingQtyBase', 'outgoingQtyBase', 'closingQtyBase'] : Object.keys(labels).filter(k => rows.some(r => r[k] !== undefined));
    const exportCsv = () => { const content = reportCsv(rows); const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `Tân Thương-${group}.csv`; a.click(); URL.revokeObjectURL(url); };
    const noGroups = options.isSuccess && !permitted.length;
    return <PageContainer>
        <PageHeader title={REPORT_TITLES[path] ?? 'Báo cáo vận hành'} breadcrumbItems={['Báo cáo & tra cứu', REPORT_TITLES[path] ?? 'Báo cáo vận hành']} subtitle="Tra cứu số liệu vận hành theo nhóm báo cáo và phạm vi kho được cấp." />
        <SectionCard title="Bộ lọc báo cáo">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="flex min-w-0 flex-col gap-2">
                    <label htmlFor="report-group" className="text-sm font-medium text-text-secondary">Nhóm báo cáo</label>
                    <Select id="report-group" aria-label="Nhóm báo cáo" value={group} onChange={setChoice} disabled={!permitted.length} loading={options.isLoading} options={permitted.map(value => ({ value, label: groupLabels.get(value) ?? value }))} className="w-full" />
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <label htmlFor="report-warehouse" className="text-sm font-medium text-text-secondary">Kho</label>
                    <Select id="report-warehouse" aria-label="Kho" placeholder="Tất cả kho được phép" allowClear value={warehouseId} onChange={setWarehouse} options={options.data?.warehouses.map(w => ({ value: w.id, label: w.name }))} className="w-full" />
                </div>
                {byPeriod && <>
                    <label className="flex flex-col gap-2">Kỳ báo cáo<Select aria-label="Kỳ báo cáo" value={periodMode} onChange={changeMode}
                        options={[{value:'week',label:'Tuần'},{value:'month',label:'Tháng'},{value:'year',label:'Năm'},{value:'custom',label:'Khoảng ngày tự chọn'}]} /></label>
                    {periodMode === 'custom' ? <>
                        <label className="flex flex-col gap-2">Từ ngày<Input type="date" value={firstDay} onChange={e => setFirstDay(e.target.value)} /></label>
                        <label className="flex flex-col gap-2">Đến ngày<Input type="date" value={lastDay} onChange={e => setLastDay(e.target.value)} /></label>
                    </> : <label className="flex flex-col gap-2">{periodMode === 'year' ? 'Năm báo cáo' : periodMode === 'month' ? 'Tháng báo cáo' : 'Chọn ngày trong tuần'}
                        <Input type={periodMode === 'year' ? 'number' : periodMode === 'month' ? 'month' : 'date'} value={selected} onChange={e => setSelected(e.target.value)} /></label>}
                </>}
                {dated && <>
                    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-text-secondary">Từ<Input type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /></label>
                    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-text-secondary">Đến<Input type="datetime-local" value={to} onChange={e => setTo(e.target.value)} /></label>
                </>}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
                <Button aria-label="Tải lại" type="primary" onClick={() => query.refetch()} loading={!reversed && query.isFetching} disabled={!group || reversed}>Tải lại</Button>
                <Button onClick={exportCsv} disabled={exportDisabled}>Xuất CSV</Button>
                <ExcelExportButton url="" title={"Bao cao " + group} rows={rows} params={{ group, warehouseId, ...dates, capturedAt: report?.capturedAt }} disabled={!group || reversed || exportDisabled} />
            </div>
        </SectionCard>
        {reversed && <Alert type="warning" showIcon message="Khoảng ngày không hợp lệ" description="Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Các giá trị đã nhập được giữ nguyên, hãy chỉnh lại khoảng ngày." />}
        <SectionCard title="Kết quả báo cáo">
            {report && !reversed && <p className="mb-4 text-sm text-text-secondary">Dữ liệu lúc {formatDateTimeVi(report.capturedAt)}. {byPeriod ? `Từ ${formatDayVi(period.from)} đến ${formatDayVi(period.to)} · Tồn vật lý theo đơn vị gốc.` : group === 'inventory' ? 'Tồn hiện tại, số lượng theo đơn vị gốc từng sản phẩm.' : 'Bộ lọc ngày áp dụng ngày lập chứng từ.'}</p>}
            {(query.error || options.error) ? <Alert type="error" message={errorText(query.error || options.error)} /> : noGroups ? <EmptyState description="Vai trò của bạn chưa được cấp nhóm báo cáo nào." /> : <Table rowKey="id" loading={query.isFetching || options.isLoading} dataSource={rows} locale={{ emptyText: <EmptyState description={reversed ? 'Chỉnh khoảng ngày để xem báo cáo.' : 'Không có dữ liệu cho lựa chọn này.'} /> }} scroll={{ x: 'max-content' }} columns={keys.map(k => ({ title: labels[k], dataIndex: k, key: k, render: (v: unknown, r: Row) => byPeriod && k === 'sku'
                ? <Button variant="link" onClick={() => setSelectedProduct(r)}>{String(v)}</Button>
                : typeof v === 'boolean' ? (v ? 'Có' : 'Không') : k.endsWith('QtyBase') && v != null ? formatQuantity(String(v), typeof r.unit === 'string' ? r.unit : undefined) : String(shown(r, k) ?? '—') }))} expandable={{ rowExpandable: r => !!r.items?.length, expandedRowRender: r => <Table rowKey={(_, i) => String(i)} dataSource={r.items || []} pagination={false} scroll={{ x: 'max-content' }} columns={group === 'adjustments' ? adjustmentItemColumns : itemColumns} /> }} />}
        </SectionCard>
        {byPeriod && selectedProduct && <Dialog open width={920} title={'Phiếu nhập, xuất · ' + selectedProduct.sku + ' · ' + selectedProduct.product}
            onClose={() => setSelectedProduct(undefined)} footer={<Button onClick={() => setSelectedProduct(undefined)}>Đóng</Button>}>
            <p className="mb-4 text-sm text-text-secondary">{options.data?.warehouses.find(w => w.id === warehouseId)?.name ?? 'Tất cả kho được phép'} · {formatDayVi(period.from)} – {formatDayVi(period.to)}</p>
            {detail.error ? <Alert type="error" message={errorText(detail.error)} /> :
                <Table rowKey="id" loading={detail.isFetching} dataSource={detail.currentData?.rows ?? []}
                    locale={{ emptyText: 'Không có phiếu nhập, xuất của sản phẩm trong kỳ này.' }} scroll={{ x: 'max-content' }}
                    columns={[
                        { title: 'Ngày ghi nhận', dataIndex: 'occurredAt', render: v => formatDateTimeVi(String(v)) },
                        { title: 'Mã phiếu', dataIndex: 'documentNo' }, { title: 'Kho', dataIndex: 'warehouse' },
                        { title: 'Số lượng nhập', dataIndex: 'incomingQtyBase', align: 'right', render: v => formatDecimal(String(v)) },
                        { title: 'Số lượng xuất', dataIndex: 'outgoingQtyBase', align: 'right', render: v => formatDecimal(String(v)) },
                        { title: 'Đơn vị', dataIndex: 'unit' },
                    ]} />}
        </Dialog>}
    </PageContainer>;
}
