import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { baseApi } from '@shared/lib';
import { Alert, Button, Input, Select, Table } from '@shared/ui';
import { errorText } from '@features/sales-execution';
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
            from?: string;
            to?: string;
        }>({ query: params => ({ url: '/reports', params }), transformResponse: (r: {
                data: Report;
            }) => r.data }),
        operationalReportOptions: b.query<{
            warehouses: {
                id: string;
                name: string;
            }[];
        }, void>({ query: () => '/reports/options', transformResponse: (r: {
                data: {
                    warehouses: {
                        id: string;
                        name: string;
                    }[];
                };
            }) => r.data }),
    }) });
const groups = [['inventory', 'Tồn kho, giữ hàng và đang chuyển'], ['purchases', 'Đơn mua và lượng đã nhận'], ['receipts', 'Phiếu nhập'], ['issues', 'Lệnh giao'], ['sales', 'Đơn bán và khách thực nhận'], ['transfers', 'Điều chuyển liên kho'], ['defects', 'Hàng lỗi'], ['returns', 'Khách trả'], ['supplierReturns', 'Trả nhà cung cấp'], ['stocktakes', 'Đợt kiểm kê'], ['adjustments', 'Điều chỉnh kiểm kê']];
const labels: Record<string, string> = { warehouse: 'Kho', location: 'Vị trí', product: 'Sản phẩm', sku: 'SKU', batch: 'Lô', unit: 'Đơn vị', quality: 'Chất lượng', owner: 'Chủ hàng', physicalQtyBase: 'Tồn vật lý', transitQtyBase: 'Đang chuyển', ownedQtyBase: 'Thuộc cửa hàng', custodyQtyBase: 'Giữ hộ', reservedQtyBase: 'Đã giữ', heldQtyBase: 'Bị chặn', availableQtyBase: 'Khả dụng', frozen: 'Đang kiểm kê', documentNo: 'Mã chứng từ', kind: 'Loại', status: 'Trạng thái', createdAt: 'Ngày lập', customerReceivedQtyBase: 'Khách thực nhận', deliveredPendingPayment: 'Chờ xác nhận đủ tiền' };
export function csvCell(value: unknown) { const text = String(value ?? ''); return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"'; }
export function reportCsv(rows: Row[]) {
    const titles = { ...labels, qtyBase: 'Lượng gốc', receivedQtyBase: 'Đã nhận', outstandingQtyBase: 'Còn chờ', grossIssuedQtyBase: 'Thực xuất', returnedQtyBase: 'Giao thất bại đã về' };
    const flat = rows.flatMap(row => row.items?.length ? row.items.map(item => ({ ...row, ...item })) : [row]);
    const keys = Object.keys(titles).filter(k => flat.some(r => r[k] !== undefined));
    return '\uFEFF' + [keys.map(k => csvCell(titles[k as keyof typeof titles])).join(','), ...flat.map(row => keys.map(k => csvCell(row[k])).join(','))].join('\r\n');
}
export function OperationalReportsPage() {
    const path = useLocation().pathname, [group, setGroup] = useState(path.includes('purchase') ? 'purchases' : path.includes('stocktake') ? 'adjustments' : path.includes('transfer') ? 'transfers' : 'inventory'), [warehouseId, setWarehouse] = useState<string>(), [from, setFrom] = useState(''), [to, setTo] = useState('');
    const options = reportApi.useOperationalReportOptionsQuery();
    const query = reportApi.useOperationalReportQuery({ group, ...(warehouseId && { warehouseId }), ...(group !== 'inventory' && from && { from: new Date(from).toISOString() }), ...(group !== 'inventory' && to && { to: new Date(to).toISOString() }) });
    const rows = query.data?.rows || [];
    const keys = Object.keys(labels).filter(k => rows.some(r => r[k] !== undefined));
    const exportCsv = () => { const content = reportCsv(rows); const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `Tân Thương-${group}.csv`; a.click(); URL.revokeObjectURL(url); };
    return <main className="operations-page p-6 space-y-4"><h1 className="text-2xl font-semibold">Báo cáo vận hành</h1><div className="flex flex-wrap gap-3"><Select aria-label="Nhóm báo cáo" value={group} onChange={setGroup} options={groups.map(([value, label]) => ({ value, label }))} style={{ minWidth: 280 }}/><Select aria-label="Kho" placeholder="Tất cả kho được phép" allowClear value={warehouseId} onChange={setWarehouse} options={options.data?.warehouses.map(w => ({ value: w.id, label: w.name }))} style={{ minWidth: 200 }}/>{group !== 'inventory' && <><label>Từ<Input type="datetime-local" value={from} onChange={e => setFrom(e.target.value)}/></label><label>Đến<Input type="datetime-local" value={to} onChange={e => setTo(e.target.value)}/></label></>}<Button onClick={() => query.refetch()}>Tải lại</Button><Button onClick={exportCsv} disabled={!rows.length}>Xuất CSV</Button></div>{query.data && <p>Dữ liệu lúc {new Date(query.data.capturedAt).toLocaleString('vi-VN')}. {group === 'inventory' ? 'Tồn hiện tại, số lượng theo đơn vị gốc từng sản phẩm.' : 'Bộ lọc ngày áp dụng ngày lập chứng từ.'}</p>}{(query.error || options.error) ? <Alert type="error" message={errorText(query.error || options.error)}/> : <Table rowKey="id" loading={query.isLoading} dataSource={rows} scroll={{ x: true }} columns={keys.map(k => ({ title: labels[k], dataIndex: k, key: k, render: (v: unknown) => typeof v === 'boolean' ? (v ? 'Có' : 'Không') : String(v ?? '—') }))} expandable={{ rowExpandable: r => !!r.items?.length, expandedRowRender: r => <Table rowKey={(_, i) => String(i)} dataSource={r.items || []} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'product' }, { title: 'Lượng gốc', dataIndex: 'qtyBase' }, { title: 'Đơn vị', dataIndex: 'unit' }, { title: 'Đã nhận', dataIndex: 'receivedQtyBase' }, { title: 'Còn chờ', dataIndex: 'outstandingQtyBase' }, { title: 'Thực xuất', dataIndex: 'grossIssuedQtyBase' }, { title: 'Giao thất bại đã về', dataIndex: 'returnedQtyBase' }, { title: 'Khách thực nhận', dataIndex: 'customerReceivedQtyBase' }]}/> }}/>}</main>;
}
