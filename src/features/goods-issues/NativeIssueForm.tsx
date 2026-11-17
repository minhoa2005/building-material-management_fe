import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Select, Table } from '@shared/ui';
import { SectionCard, Loader } from '@shared/components';
import { useDebounce } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '@features/return-workflows/api';
import { CommandForm } from '@features/return-workflows/command';
import { WorkflowQuantityInput } from '@features/return-workflows/WorkflowQuantity';
import { useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery, useCreateDispatchMutation } from '@features/transfers/live/api';
import { allocateSourceLines, type LineInputs } from '@features/transfers/live/dispatchAllocation';
import { errorText } from './presentation';

export function NativeIssueForm({ reason, initialSourceId = '', locked, setLocked }: { reason: 'TRANSFER' | 'SUPPLIER_RETURN' | 'SCRAP'; initialSourceId?: string; locked: boolean; setLocked: (value: boolean) => void }) {
  const navigate = useNavigate(), [sourceId, setSource] = useState(initialSourceId), [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const q = useDebounce(search.trim(), 300), resource = reason === 'SUPPLIER_RETURN' ? 'supplier-returns' : 'defects';
  const transfers = useLiveTransfersQuery({ page, limit: 25, ...(q && { q }), status: 'APPROVED' }, { skip: reason !== 'TRANSFER' });
  const workflows = useWorkflowListQuery({ resource, page, ...(q && { search: q }), ...(reason === 'SCRAP' && { filters: { disposition: 'SCRAP' } }) }, { skip: reason === 'TRANSFER' });
  const detail = useWorkflowDetailQuery({ resource, id: sourceId }, { skip: reason === 'TRANSFER' || !sourceId });
  const options = useWorkflowOptionsQuery(undefined, { skip: reason === 'TRANSFER' || !sourceId });
  const records = reason === 'TRANSFER' ? (transfers.currentData?.items || []).map(d => ({ id: d.id, documentNo: d.documentNo })) : (workflows.currentData?.items || []).filter(d => reason === 'SUPPLIER_RETURN' ? ['READY', 'PARTIAL'].includes(d.workflowStatus) : !['CANCELLED', 'CLOSED', 'COMPLETED'].includes(d.workflowStatus)).map(d => ({ id: d._id, documentNo: d.documentNo }));
  const total = reason === 'TRANSFER' ? transfers.currentData?.total || 0 : workflows.currentData?.total || 0;
  const source = detail.currentData;
  const sourceRule = reason === 'TRANSFER' ? 'Chọn yêu cầu điều chuyển đã duyệt còn lượng chưa xuất.' : reason === 'SUPPLIER_RETURN' ? 'Chọn đề nghị có thỏa thuận trả NCC, ở trạng thái sẵn sàng hoặc đang trả dở.' : 'Chọn báo cáo có phương án hủy đã duyệt còn lượng chưa thực hiện.';
  const sourcePath = reason === 'TRANSFER' ? '/transfers' : reason === 'SUPPLIER_RETURN' ? '/supplier-returns' : '/defective-goods';
  const scrapSource = source && { ...source, dispositions: source.dispositions?.map(plan => ({ ...plan, lines: plan.lines.filter(line => line.details?.outcome === 'SCRAP') })).filter(plan => plan.document.workflowStatus === 'APPROVED' && plan.lines.some(line => (line.remainingQtyBase ?? line.qtyBase) !== '0')) };
  return <>
    <SectionCard title="Chứng từ nguồn"><label className="block space-y-2"><span>{reason === 'TRANSFER' ? 'Yêu cầu điều chuyển đã duyệt' : reason === 'SUPPLIER_RETURN' ? 'Đề nghị trả nhà cung cấp' : 'Báo cáo có phương án hủy đã duyệt'} *</span>
      <Select aria-label="Chứng từ nguồn" className="w-full" disabled={locked} showSearch filterOption={false} searchValue={search} value={sourceId || undefined} loading={reason === 'TRANSFER' ? transfers.isFetching : workflows.isFetching} onSearch={value => { setSearch(value); setPage(1); }} options={records.map(d => ({ value: d.id, label: d.documentNo }))} onChange={value => { setSource(value); setSearch(''); }} notFoundContent={<div role="status" className="space-y-2 p-2 text-text-main"><p>Không có chứng từ phù hợp. {sourceRule}</p><div className="flex flex-wrap gap-2">{search && <Button variant="outline" onClick={() => { setSearch(''); setPage(1); }}>Xóa tìm kiếm</Button>}<Button variant="outline" to={sourcePath}>Mở danh sách nguồn</Button></div></div>} />
    </label><div className="mt-4 flex items-center gap-3"><Button variant="outline" disabled={locked || page <= 1} onClick={() => setPage(page - 1)}>Trước</Button><span>Trang {page}</span><Button variant="outline" disabled={locked || page * 25 >= total} onClick={() => setPage(page + 1)}>Sau</Button></div>
      {(transfers.error || workflows.error) && <Alert type="error" title="Chưa tải được chứng từ nguồn." action={<Button onClick={() => void (reason === 'TRANSFER' ? transfers.refetch() : workflows.refetch())}>Thử lại</Button>} />}
    </SectionCard>
    {reason === 'TRANSFER' ? sourceId && <TransferIssueForm key={sourceId} id={sourceId} setLocked={setLocked} /> : sourceId && (detail.isFetching || options.isFetching) ? <Loader label="Đang tải chứng từ nguồn…" /> : (detail.error || options.error) ? <Alert type="error" title="Không tải được chứng từ nguồn." /> : source && options.data ? reason === 'SCRAP' && !scrapSource?.dispositions?.length ? <Alert type="info" title="Chứng từ chưa có phần hủy được duyệt còn cần thực hiện." /> : <SectionCard title={reason === 'SUPPLIER_RETURN' ? 'Xuất trả theo thỏa thuận NCC' : 'Thực hiện hủy theo phương án'}>
      <CommandForm key={sourceId + reason} resource={resource} doc={reason === 'SCRAP' ? scrapSource! : source} action={reason === 'SCRAP' ? 'execute' : 'dispatch'} o={options.data} onDone={() => navigate((reason === 'SCRAP' ? '/defective-goods/' : '/supplier-returns/') + encodeURIComponent(sourceId))} />
    </SectionCard> : null}
  </>;
}

function TransferIssueForm({ id, setLocked }: { id: string; setLocked: (value: boolean) => void }) {
  const query = useLiveTransferQuery(id), doc = query.currentData, options = useTransferOptionsQuery(doc?.sourceWarehouseId, { skip: !doc || doc.status !== 'APPROVED' });
  const [inputs, setInputs] = useState<LineInputs>({}), [error, setError] = useState(''), [dispatch, state] = useCreateDispatchMutation(), retry = useRetryableCommand(), navigate = useNavigate();
  const locked = state.isLoading || retry.uncertain;
  if (query.error || options.error) return <Alert type="error" title="Không tải được yêu cầu hoặc tồn nguồn." />;
  if (!doc) return <Loader label="Đang tải yêu cầu điều chuyển…" />;
  if (doc.status !== 'APPROVED') return <Alert type="warning" title="Chỉ lập phiếu xuất cho đơn chuyển kho đã được duyệt." />;
  if (!options.currentData) return <Loader label="Đang tải tồn kho nguồn…" />;
  const submit = async () => {
    const allocation = allocateSourceLines(options.currentData, doc, inputs);
    if (!retry.uncertain && (allocation.error || !allocation.lines.length)) { setError(allocation.error || 'Nhập ít nhất một số lượng xuất.'); return; }
    setError('');
    setLocked(true);
    try { await retry.run('dispatch', { id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: doc.version, lines: allocation.lines } }, payload => dispatch(payload).unwrap()); navigate('/transfers/' + encodeURIComponent(id)); }
    catch (cause) { setError(errorText(cause)); const status = (cause as { status?: number })?.status; setLocked(!(typeof status === 'number' && status < 500)); }
  };
  return <SectionCard title={`Xuất theo ${doc.documentNo}`}><p className="mb-4">{doc.sourceWarehouseName} → {doc.destinationWarehouseName}. Phiếu xuất thuộc đơn chuyển kho này; lấy hàng và bàn giao được xác nhận sau.</p>
    <Table rowKey="id" dataSource={doc.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm', dataIndex: 'productName' }, { title: 'Được duyệt', align: 'right', render: (_, row) => `${row.approvedQtyBase ?? row.qtyBase} ${row.baseUnit || 'đơn vị gốc'}` },
      { title: 'Đã xuất', align: 'right', render: (_, row) => `${doc.lineProgress?.find(progress => progress.lineId === row.id)?.dispatchedQtyBase ?? '0'} ${row.baseUnit || 'đơn vị gốc'}` },
      { title: 'Số lượng đợt này', render: (_, row) => {
        const batches = (options.currentData?.batches || []).filter(b => b.productId === row.productId && (!row.lotId || b.id === row.lotId));
        const sizes = [...new Set(batches.map(b => b.piecesPerCarton))];
        const product = options.currentData?.products.find(p => p.id === row.productId);
        return <WorkflowQuantityInput allowFractionalCartons label={`Lượng xuất ${row.productName}`} disabled={locked} value={inputs[row.id]?.qtyBase || ''} onChange={value => setInputs({ ...inputs, [row.id]: { qtyBase: value } })} line={{ _id: row.id, baseUnitSnapshot: product?.baseUnit, baseUnitsPerPackage: sizes.length === 1 ? String(sizes[0]) : undefined }} />;
      } },
    ]} />{error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại đúng lệnh đã gửi." />}
    <Button className="mt-4 w-full min-[769px]:w-auto" loading={state.isLoading} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo phiếu xuất điều chuyển'}</Button>
  </SectionCard>;
}
