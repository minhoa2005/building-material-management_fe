import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Select, Table } from '@shared/ui';
import { CartonQtyInput, SectionCard, Loader } from '@shared/components';
import { useDebounce } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '@features/return-workflows/api';
import { CommandForm } from '@features/return-workflows/command';
import { useLiveTransfersQuery, useLiveTransferQuery, useTransferOptionsQuery, useCreateDispatchMutation, useCreateRequirementMutation } from '@features/transfers/live/api';
import { PickerNameInput } from '@features/transfers/live/PickerNameInput';
import { packSizeOf, packText, stackedQuantity } from '@features/transfers/live/quantityDisplay';
import { lineBaseUnit } from '@features/transfers/live/TransferReviewLines';
import { allocateSourceLines, binTotal, sourceBalances, stagingLocations, type LineInputs } from '@features/transfers/live/dispatchAllocation';
import { errorText } from './presentation';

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

export function TransferIssueForm({ id, setLocked, onDone }: { id: string; setLocked: (value: boolean) => void; onDone?: () => void }) {
  const query = useLiveTransferQuery(id), doc = query.currentData, options = useTransferOptionsQuery(doc?.sourceWarehouseId, { skip: !doc || doc.status !== 'APPROVED' });
  const [inputs, setInputs] = useState<LineInputs>({}), [stagingId, setStagingId] = useState<string>(), [acceptMixed, setAcceptMixed] = useState(false), [pickerName, setPickerName] = useState<string>(), [error, setError] = useState(''), [dispatch, state] = useCreateDispatchMutation(), [createPickTask] = useCreateRequirementMutation(), retry = useRetryableCommand(), navigate = useNavigate();
  const locked = state.isLoading || retry.uncertain;
  if (query.error || options.error) return <Alert type="error" title="Không tải được yêu cầu hoặc tồn nguồn." />;
  if (!doc) return <Loader label="Đang tải yêu cầu điều chuyển…" />;
  if (doc.status !== 'APPROVED') return <Alert type="warning" title="Chỉ lập phiếu xuất cho đơn chuyển kho đã được duyệt." />;
  if (!options.currentData) return <Loader label="Đang tải tồn kho nguồn…" />;
  const allocation = allocateSourceLines(options.currentData, doc, inputs, stagingId);
  const stagings = stagingLocations(options.currentData);
  // Quantities on this form are in packs (Thùng) since 30/11/2026; the batch carton size is the fallback when the request was in pieces.
  const batchPackSize = (row: (typeof doc.lines)[number]) => {
    const sizes = [...new Set((options.currentData?.batches || []).filter(b => b.productId === row.productId && (!row.lotId || b.id === row.lotId)).map(b => b.piecesPerCarton))];
    return sizes.length === 1 ? sizes[0] : undefined;
  };
  const rowById = (lineId: string) => doc.lines.find(line => line.id === lineId);
  const submit = async () => {
    if (!retry.uncertain && allocation.mixedLines.length && !acceptMixed) { setError(`${allocation.mixedLines.join(', ')} sẽ xuất từ nhiều lô, có thể lệch tông màu hoặc kích thước. Chọn một lô hoặc tích xác nhận chấp nhận trộn lô.`); return; }
    if (!retry.uncertain && (allocation.error || !allocation.lines.length)) { setError(allocation.error || 'Nhập ít nhất một số lượng xuất.'); return; }
    setError('');
    setLocked(true);
    try { const created = await retry.run('dispatch', { id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: doc.version, ...(allocation.mixedLines.length && { acceptMixedLots: true }), lines: allocation.lines } }, payload => dispatch(payload).unwrap());
      // One step for the user: open the pick task right after the draft dispatch. If it fails, the transfer page still offers the button.
      const draft = created as { id?: string; version?: number } | undefined;
      if (draft?.id && draft.version) await createPickTask({ id: draft.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: draft.version, ...(pickerName?.trim() && { pickerName: pickerName.trim() }) } }).unwrap().catch(() => undefined);
      if (onDone) onDone(); else navigate('/transfers/' + encodeURIComponent(id)); }
    catch (cause) { setError(errorText(cause)); const status = (cause as { status?: number })?.status; setLocked(!(typeof status === 'number' && status < 500)); }
  };
  return <SectionCard title={`Xuất theo ${doc.documentNo}`}><p className="mb-4">{doc.sourceWarehouseName} → {doc.destinationWarehouseName}. Phiếu xuất thuộc đơn chuyển kho này; lấy hàng và bàn giao được xác nhận sau.</p>
    <Table rowKey="id" dataSource={doc.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm', dataIndex: 'productName' }, { title: 'Được duyệt', align: 'right', render: (_, row) => stackedQuantity(row.approvedQtyBase ?? row.qtyBase, row, 'tabular-nums', batchPackSize(row)) },
      { title: 'Đã xuất', align: 'right', render: (_, row) => stackedQuantity(doc.lineProgress?.find(progress => progress.lineId === row.id)?.dispatchedQtyBase ?? '0', row, 'tabular-nums', batchPackSize(row)) },
      { title: 'Lô xuất', render: (_, row) => {
        if (row.lotId) return <span className="tabular-nums">{row.lotLabel || options.currentData?.batches.find(b => b.id === row.lotId)?.manufacturerLot || '—'}</span>;
        const lots = [...new Map(sourceBalances(options.currentData, row.productId).map(b => [b.batch.id, b.batch.manufacturerLot])).entries()];
        return <Select aria-label={`Lô xuất ${row.productName}`} className="min-w-40" allowClear disabled={locked} placeholder="Tự chọn lô cũ nhất" value={inputs[row.id]?.lotId} options={lots.map(([value, label]) => ({ value, label }))} onChange={value => setInputs({ ...inputs, [row.id]: { ...inputs[row.id], lotId: value } })} />;
      } },
      // 5th column: one carton input per planned location, stacked, so the picker sets each bin (30/11/2026).
      { title: 'Vị trí lấy hàng', render: (_, row) => row.sourceLocations?.length ? (
        <ul className="m-0 list-none space-y-2 p-0 text-sm tabular-nums">
          {row.sourceLocations.map(source => <li key={source.sourceBalanceId} className="flex flex-col gap-1">
            <span>{source.locationCode}, {packText(source.qtyBase, row, batchPackSize(row))}</span>
            <CartonQtyInput cartonOnly label={`Lượng xuất ${row.productName} tại ${source.locationCode}`} disabled={locked}
              value={inputs[row.id]?.bins?.[source.sourceBalanceId] ?? ''} perCarton={packSizeOf(row, batchPackSize(row))}
              cartonUnit={row.enteredUnit && row.enteredUnit !== row.baseUnit ? row.enteredUnit : 'Thùng'} baseUnit={lineBaseUnit(row)}
              onChange={value => setInputs({ ...inputs, [row.id]: { ...inputs[row.id], bins: { ...inputs[row.id]?.bins, [source.sourceBalanceId]: value } } })} />
          </li>)}
        </ul>
      ) : '—' },
      { title: 'Số lượng đợt này', render: (_, row) => {
        const product = options.currentData?.products.find(p => p.id === row.productId);
        const per = packSizeOf(row, batchPackSize(row));
        // With planned locations the total is the sum of the per-location inputs.
        if (row.sourceLocations?.length) {
          const total = binTotal(inputs[row.id]?.bins);
          return total && total !== 'invalid' ? stackedQuantity(total, row, 'tabular-nums font-semibold text-text-main', batchPackSize(row)) : <span className="text-text-secondary">Nhập theo từng ô</span>;
        }
        return <CartonQtyInput cartonOnly label={`Lượng xuất ${row.productName}`} disabled={locked} value={inputs[row.id]?.qtyBase || ''} perCarton={per}
          cartonUnit={row.enteredUnit && row.enteredUnit !== row.baseUnit ? row.enteredUnit : 'Thùng'} baseUnit={product?.baseUnit || lineBaseUnit(row)}
          onChange={value => setInputs({ ...inputs, [row.id]: { ...inputs[row.id], qtyBase: value } })} />;
      } },
    ]} />
    {stagings.length > 1 && <label className="mt-4 block space-y-2"><span>Ô tập kết</span><Select aria-label="Ô tập kết" className="w-full" disabled={locked} value={stagingId ?? stagings[0]?.id} options={stagings.map(s => ({ value: s.id, label: s.code }))} onChange={setStagingId} /></label>}
    <div className="mt-4"><PickerNameInput value={pickerName} onChange={setPickerName} disabled={locked} /></div>
    {allocation.preview.length > 0 && <div className="mt-4"><p className="mb-2 font-medium">Dự kiến lấy hàng</p><Table size="small" rowKey={(r) => `${r.requestLineId}:${r.lotId}:${r.locationCode}`} dataSource={allocation.preview} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'productName' }, { title: 'Lô', dataIndex: 'lotLabel' }, { title: 'Vị trí', dataIndex: 'locationCode' }, { title: 'Số lượng', align: 'right', render: (_, r) => { const row = rowById(r.requestLineId); return row ? packText(r.qtyBase, row, batchPackSize(row)) : `${r.qtyBase} ${r.baseUnit ?? ''}`; } }]} /></div>}
    {allocation.mixedLines.length > 0 && <Alert className="mt-4" type="warning" title={`${allocation.mixedLines.join(', ')} sẽ xuất từ nhiều lô, có thể lệch tông màu hoặc kích thước.`} description={<label className="flex items-center gap-2"><input type="checkbox" checked={acceptMixed} disabled={locked} onChange={e => setAcceptMixed(e.target.checked)} />Tôi chấp nhận trộn lô cho phiếu xuất này</label>} />}
    {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại đúng lệnh đã gửi." />}
    <Button className="mt-4 w-full min-[769px]:w-auto" loading={state.isLoading} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo phiếu xuất điều chuyển'}</Button>
  </SectionCard>;
}
