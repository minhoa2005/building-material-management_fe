import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { baseApi } from '@shared/lib';
import { Alert, Button, Form, Input, Select, Table } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { ActionForm, errorText } from '@features/sales-execution';
import type { Document } from '@features/sales-execution';
type Count = {
    id: string;
    snapshotId?: string;
    attemptNo: number;
    countedQtyBase: string;
    targetType: string;
    locationId: string;
};
type Plan = Document & {
    selectedCounts: {
        snapshotId: string;
        countId: string;
    }[];
};
type Stocktake = Document & {
    resolutionPlans: Plan[];
    snapshots: {
        id: string;
        locationId: string;
        batchId: string;
        qualityStatus: string;
        bookQtyBase: string;
    }[];
    counts: Count[];
    locks: {
        id: string;
        status: string;
        locationId: string;
    }[];
};
const api = baseApi.injectEndpoints({ endpoints: b => ({ liveStocktakes: b.query<{
            items: Document[];
            total: number;
        }, number>({ query: page => ({ url: '/stocktakes', params: { page, limit: 20 } }), transformResponse: (r: {
                data: {
                    items: Document[];
                    total: number;
                };
            }) => r.data, providesTags: ['Orders'] }), liveStocktake: b.query<Stocktake, string>({ query: id => `/stocktakes/${id}`, transformResponse: (r: {
                data: Stocktake;
            }) => r.data, providesTags: ['Orders'] }) }) });
export function LiveStocktakesPage() { const [page, setPage] = useState(1), q = api.useLiveStocktakesQuery(page); return <main className="operations-page p-6 space-y-4"><h1 className="text-2xl font-semibold">Kiểm kê</h1><Button onClick={() => q.refetch()}>Tải lại</Button>{q.error ? <Alert type="error" message={errorText(q.error)}/> : <Table loading={q.isLoading} rowKey="id" dataSource={q.data?.items || []} pagination={{ current: page, pageSize: 20, total: q.data?.total || 0, onChange: setPage }} columns={[{ title: 'Mã đợt', dataIndex: 'documentNo', render: (v: string, d: Document) => <Link to={'/stocktakes/' + d.id}>{v}</Link> }, { title: 'Trạng thái', dataIndex: 'workflowStatus' }]}/>}</main>; }
export function LiveStocktakePage() {
    const { id = '' } = useParams(), q = api.useLiveStocktakeQuery(id), allowed = useHasPermission('stock_adjustment:post'), [planId, setPlanId] = useState<string>();
    const doc = q.data;
    if (q.error)
        return <Alert type="error" message={errorText(q.error)}/>;
    if (!doc)
        return <p>Đang tải kiểm kê…</p>;
    const plans = doc.resolutionPlans.filter(p => ['APPROVED', 'EXECUTED'].includes(p.workflowStatus));
    const plan = plans.find(p => p._id === planId);
    const rows = doc.snapshots.map(s => { const count = doc.counts.filter(c => c.snapshotId === s.id).sort((a, b) => b.attemptNo - a.attemptNo)[0]; return { ...s, countedQtyBase: count?.countedQtyBase ?? 'Chưa đếm', attemptNo: count?.attemptNo }; });
    return <main className="operations-page p-6 space-y-4"><Button to="/stocktakes">Kiểm kê</Button><h1 className="text-2xl font-semibold">{doc.documentNo} · {doc.workflowStatus}</h1><p>{doc.locks.filter(l => l.status === 'LOCKED').length} vị trí đang khóa.</p><Table rowKey="id" dataSource={rows} columns={[{ title: 'Lô', dataIndex: 'batchId' }, { title: 'Chất lượng', dataIndex: 'qualityStatus' }, { title: 'Sổ đầu kỳ kiểm', dataIndex: 'bookQtyBase' }, { title: 'Lần đếm mới nhất', dataIndex: 'attemptNo' }, { title: 'Thực đếm', dataIndex: 'countedQtyBase' }]}/>{allowed && doc.workflowStatus !== 'COMPLETED' && <><Select aria-label="Phương án chốt" value={planId} onChange={setPlanId} allowClear placeholder="Không có chênh lệch" options={plans.map(p => ({ value: p._id, label: p.documentNo }))} style={{ minWidth: 300 }}/>{plan && <Table rowKey="_id" dataSource={plan.items} columns={[{ title: 'Sản phẩm', dataIndex: 'productNameSnapshot' }, { title: 'Lượng xử lý', dataIndex: 'qtyBase' }, { title: 'Xử lý', render: (_, row) => row.details.actionKind }]}/>}<ActionForm title="Chốt kiểm kê và mở khóa" url={`/stocktakes/${id}/close`} version={doc.version} prepare={v => { const { measuredVolumes, ...values } = v; const volumes = measuredVolumes as Record<string, string> | undefined; return ({ ...values, ...(plan ? { planId: plan._id, expectedPlanVersion: plan.version } : { selectedCounts: doc.snapshots.map(s => ({ snapshotId: s.id, countId: doc.counts.filter(c => c.snapshotId === s.id).sort((a, b) => b.attemptNo - a.attemptNo)[0]?.id })) }), ...(plan && volumes && { packaging: plan.items.filter(i => volumes[i._id]).map(i => ({ lineId: i._id, portions: [{ packagingState: 'LOOSE', quantityBase: i.qtyBase, measuredVolumeMm3: volumes[i._id] }] })) }) }); }}><Alert type="info" message="Chỉ chốt khi đủ kết quả, phương án được duyệt và kho đã ghi đủ bằng chứng thực hiện. Nếu kiểm tra không đạt, các vị trí tiếp tục khóa."/>{plan?.items.filter(i => i.details.actionKind === 'DELTA' && !i.details.deltaQty.startsWith('-')).map(i => <Form.Item key={i._id} name={['measuredVolumes', i._id]} label={i.productNameSnapshot + ' · thể tích thực đo phần tăng (mm³, nếu hàng mở/lẻ)'}><Input inputMode="decimal" placeholder="Để trống nếu toàn bộ là thùng nguyên theo quy cách lô"/></Form.Item>)}<Form.Item name="reason" label="Lý do chốt" rules={[{ required: true }]}><Input /></Form.Item></ActionForm></>}</main>;
}
