import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Select } from '@shared/ui';
import { SectionCard, Loader } from '@shared/components';
import { useDebounce } from '@shared/hooks';
import { useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '@features/return-workflows/api';
import { CommandForm } from '@features/return-workflows/command';
import { useLiveTransfersQuery } from '@features/transfers/live/api';
import { TransferIssueForm } from '@features/transfers/live/TransferIssueForm';

export { TransferIssueForm };

export function NativeIssueForm({ reason, initialSourceId = '', locked, setLocked, reasonSelector }: { reason: 'TRANSFER' | 'SUPPLIER_RETURN' | 'SCRAP'; initialSourceId?: string; locked: boolean; setLocked: (value: boolean) => void; reasonSelector?: ReactNode }) {
  const navigate = useNavigate(), [sourceId, setSource] = useState(initialSourceId), [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const q = useDebounce(search.trim(), 300), resource = reason === 'SUPPLIER_RETURN' ? 'supplier-returns' : 'defects';
  const transfers = useLiveTransfersQuery({ page, limit: 25, ...(q && { q }), status: 'APPROVED' }, { skip: reason !== 'TRANSFER' });
  const workflows = useWorkflowListQuery({ resource, page, ...(q && { search: q }), filters: reason === 'SUPPLIER_RETURN' ? { status: 'READY,PARTIAL' } : { disposition: 'SCRAP' } }, { skip: reason === 'TRANSFER' });
  const detail = useWorkflowDetailQuery({ resource, id: sourceId }, { skip: reason === 'TRANSFER' || !sourceId });
  const options = useWorkflowOptionsQuery(undefined, { skip: reason === 'TRANSFER' || !sourceId });
  const records = reason === 'TRANSFER' ? (transfers.currentData?.items || []).map(d => ({ id: d.id, documentNo: d.documentNo })) : (workflows.currentData?.items || []).filter(d => reason === 'SUPPLIER_RETURN' || !['CANCELLED', 'CLOSED', 'COMPLETED'].includes(d.workflowStatus)).map(d => ({ id: d._id, documentNo: d.documentNo }));
  const total = reason === 'TRANSFER' ? transfers.currentData?.total || 0 : workflows.currentData?.total || 0;
  const source = detail.currentData;
  const supplierReturn = reason === 'SUPPLIER_RETURN';
  const sourceRule = reason === 'TRANSFER' ? 'Chọn yêu cầu điều chuyển đã duyệt còn lượng chưa xuất.' : reason === 'SUPPLIER_RETURN' ? 'Chọn đề nghị có thỏa thuận trả NCC, ở trạng thái sẵn sàng hoặc đang trả dở.' : 'Chọn báo cáo có phương án hủy đã duyệt còn lượng chưa thực hiện.';
  const sourcePath = reason === 'TRANSFER' ? '/transfers' : reason === 'SUPPLIER_RETURN' ? '/supplier-returns' : '/defective-goods';
  const scrapSource = source && { ...source, dispositions: source.dispositions?.map(plan => ({ ...plan, lines: plan.lines.filter(line => line.details?.outcome === 'SCRAP') })).filter(plan => plan.document.workflowStatus === 'APPROVED' && plan.lines.some(line => (line.remainingQtyBase ?? line.qtyBase) !== '0')) };
  const isFetching = reason === 'TRANSFER' ? transfers.isFetching : workflows.isFetching;
  const pagination = <div className={`flex items-center gap-3 ${supplierReturn ? 'justify-between' : ''}`}>
    <Button size={supplierReturn ? 'small' : undefined} variant="outline" disabled={locked || page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
    <span>Trang {page}</span>
    <Button size={supplierReturn ? 'small' : undefined} variant="outline" disabled={locked || page * 25 >= total} onClick={() => setPage(page + 1)}>Sau</Button>
  </div>;
  const sourceOptions = records.map(d => ({ value: d.id, label: d.documentNo }));
  if (supplierReturn && source && !records.some(record => record.id === sourceId)) sourceOptions.unshift({ value: sourceId, label: source.documentNo });
  const picker = <Select aria-label="Chứng từ nguồn" className="w-full" disabled={locked}
    placeholder={supplierReturn ? 'Tìm theo mã đề nghị trả NCC' : undefined}
    showSearch filterOption={false} searchValue={search} value={sourceId || undefined} loading={isFetching}
    onSearch={value => { setSearch(value); setPage(1); }} options={sourceOptions}
    onChange={value => { setSource(value); setSearch(''); if (supplierReturn) setPage(1); }}
    popupRender={supplierReturn && (page > 1 || total > 25) ? menu => <>{menu}<div className="border-t border-border-divider p-2" onMouseDown={event => event.preventDefault()}>{pagination}</div></> : undefined}
    notFoundContent={<div role="status" className="space-y-2 p-2 text-text-main"><p>Không có chứng từ phù hợp. {sourceRule}</p><div className="flex flex-wrap gap-2">{search && <Button variant="outline" onClick={() => { setSearch(''); setPage(1); }}>Xóa tìm kiếm</Button>}<Button variant="outline" to={sourcePath}>Mở danh sách nguồn</Button></div></div>} />;
  const listError = (transfers.error || workflows.error) && <Alert type="error" title="Chưa tải được chứng từ nguồn." action={<Button onClick={() => void (reason === 'TRANSFER' ? transfers.refetch() : workflows.refetch())}>Thử lại</Button>} />;
  const sourceLoading = sourceId && (detail.isFetching || options.isFetching) ? <Loader label="Đang tải chứng từ nguồn…" /> : (detail.error || options.error) ? <Alert type="error" title="Không tải được chứng từ nguồn." action={<Button onClick={() => { void detail.refetch(); void options.refetch(); }}>Thử lại</Button>} /> : null;
  const sourceUrl = `${sourcePath}/${encodeURIComponent(sourceId)}`;
  if (supplierReturn) {
    const allowedStatus = source && ['READY', 'PARTIAL'].includes(source.workflowStatus);
    const confirmed = source?.preDispatchInspections?.slice().reverse().find(record => record.status === 'CONFIRMED')?.lines.some(line => Number(line.qtyBase) > 0);
    return <div className="space-y-6">
      <SectionCard title="Nguồn xuất" className="mb-0">
        <Form layout="vertical" component={false}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-x-6">
            {reasonSelector}
            <Form.Item label="Đề nghị trả nhà cung cấp" required>{picker}</Form.Item>
          </div>
        </Form>
        {source && <dl className="m-0 mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-border-divider pt-4 sm:grid-cols-2">
          <div><dt className="text-sm text-text-secondary">Kho xuất</dt><dd className="m-0 font-medium">{source.warehouseName || '—'}</dd></div>
          <div><dt className="text-sm text-text-secondary">Nhà cung cấp</dt><dd className="m-0 font-medium">{source.counterpartyName || '—'}</dd></div>
        </dl>}
        {listError}
      </SectionCard>
      {source && options.data ? !locked && !allowedStatus
        ? <Alert type="info" title="Đề nghị không còn ở trạng thái cho phép xuất trả." action={<Button to={sourceUrl}>Xem đề nghị</Button>} />
        : !locked && source.header?.inspectionRequired && !confirmed
          ? <Alert type="info" title="Chốt kiểm hàng trả trước khi lập phiếu xuất." action={<Button to={`${sourceUrl}?inspection=supplier`}>Mở phiếu kiểm</Button>} />
          : <CommandForm key={sourceId} resource="supplier-returns" doc={source} action="dispatch" o={options.data}
              onLockChange={setLocked} onPostingBack={() => navigate(sourceUrl)} onDone={() => navigate(sourceUrl)} />
        : sourceLoading}
    </div>;
  }
  return <>
    <SectionCard title="Chứng từ nguồn"><label className="block space-y-2"><span>{reason === 'TRANSFER' ? 'Yêu cầu điều chuyển đã duyệt' : 'Báo cáo có phương án hủy đã duyệt'} *</span>
      {picker}</label><div className="mt-4">{pagination}</div>{listError}
    </SectionCard>
    {reason === 'TRANSFER' ? sourceId && <TransferIssueForm key={sourceId} id={sourceId} setLocked={setLocked} /> : source && options.data ? !scrapSource?.dispositions?.length ? <Alert type="info" title="Chứng từ chưa có phần hủy được duyệt còn cần thực hiện." /> : <SectionCard title="Thực hiện hủy theo phương án">
      <CommandForm key={sourceId + reason} resource="defects" doc={scrapSource} action="execute" o={options.data} onDone={() => navigate(sourceUrl)} />
    </SectionCard> : sourceLoading}
  </>;
}
