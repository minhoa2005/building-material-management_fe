import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Select, Table } from '@shared/ui';
import { CartonQtyInput, SectionCard, Loader } from '@shared/components';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { errorText } from '@features/goods-issues/presentation';
import { useLiveTransferQuery, useTransferOptionsQuery, useCreateDispatchMutation, useCreateRequirementMutation } from './api';
import { packSizeOf, packText, stackedQuantity } from './quantityDisplay';
import { lineBaseUnit } from './TransferReviewLines';
import { allocateSourceLines, binTotal, sourceBalances, stagingLocations, type LineInputs } from './dispatchAllocation';

/**
 * "Tạo phiếu xuất kho" for an approved transfer (BF04 steps 4-5): creates the DRAFT dispatch from the quantities typed per planned bin
 * and opens its PICK task. Nothing is picked or handed over here; "Bàn giao" (HandoverDialog) confirms the real quantities later.
 */
export function TransferIssueForm({ id, setLocked, onDone }: { id: string; setLocked: (value: boolean) => void; onDone?: () => void }) {
  const {name: packagingName} = usePackagingUnit();

  const query = useLiveTransferQuery(id), doc = query.currentData, options = useTransferOptionsQuery(doc?.sourceWarehouseId, { skip: !doc || doc.status !== 'APPROVED' });
  const [inputs, setInputs] = useState<LineInputs>({}), [stagingId, setStagingId] = useState<string>(), [acceptMixed, setAcceptMixed] = useState(false), [error, setError] = useState(''), [dispatch, state] = useCreateDispatchMutation(), [createPickTask] = useCreateRequirementMutation(), retry = useRetryableCommand(), navigate = useNavigate();
  const locked = state.isLoading || retry.uncertain;
  if (query.error || options.error) return <Alert type="error" title="Không tải được yêu cầu hoặc tồn nguồn." />;
  if (!doc) return <Loader label="Đang tải yêu cầu điều chuyển…" />;
  if (doc.status !== 'APPROVED') return <Alert type="warning" title="Chỉ lập phiếu xuất cho đơn chuyển kho đã được duyệt." />;
  if (!options.currentData) return <Loader label="Đang tải tồn kho nguồn…" />;
  const allocation = allocateSourceLines(options.currentData, doc, inputs, stagingId);
  const stagings = stagingLocations(options.currentData);
  // Quantities on this form are in packs (Hộp) since 30/11/2026; the batch carton size is the fallback when the request was in pieces.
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
      if (draft?.id && draft.version) await createPickTask({ id: draft.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: draft.version } }).unwrap().catch(() => undefined);
      if (onDone) onDone(); else navigate('/transfers/' + encodeURIComponent(id)); }
    catch (cause) { setError(errorText(cause)); const status = (cause as { status?: number })?.status; setLocked(!(typeof status === 'number' && status < 500)); }
  };
  return <SectionCard title={`Xuất theo ${doc.documentNo}`}><p className="mb-4">{doc.sourceWarehouseName} → {doc.destinationWarehouseName}. Phiếu xuất thuộc đơn chuyển kho này; lấy hàng và bàn giao được xác nhận sau.</p>
    <Table rowKey="id" dataSource={doc.lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
      { title: 'Sản phẩm', dataIndex: 'productName' }, { title: 'Được duyệt', align: 'right', render: (_, row) => stackedQuantity(row.approvedQtyBase ?? row.qtyBase, row, 'tabular-nums', batchPackSize(row), packagingName) },
      { title: 'Đã xuất', align: 'right', render: (_, row) => stackedQuantity(doc.lineProgress?.find(progress => progress.lineId === row.id)?.dispatchedQtyBase ?? '0', row, 'tabular-nums', batchPackSize(row), packagingName) },
      { title: 'Lô xuất', render: (_, row) => {
        if (row.lotId) return <span className="tabular-nums">{row.lotLabel || options.currentData?.batches.find(b => b.id === row.lotId)?.manufacturerLot || '—'}</span>;
        const lots = [...new Map(sourceBalances(options.currentData, row.productId).map(b => [b.batch.id, b.batch.manufacturerLot])).entries()];
        return <Select aria-label={`Lô xuất ${row.productName}`} className="min-w-40" allowClear disabled={locked} placeholder="Tự chọn lô cũ nhất" value={inputs[row.id]?.lotId} options={lots.map(([value, label]) => ({ value, label }))} onChange={value => setInputs({ ...inputs, [row.id]: { ...inputs[row.id], lotId: value } })} />;
      } },
      // 5th column: one carton input per planned location, stacked, so the picker sets each bin (30/11/2026).
      { title: 'Vị trí lấy hàng', render: (_, row) => row.sourceLocations?.length ? (
        <ul className="m-0 list-none space-y-2 p-0 text-sm tabular-nums">
          {row.sourceLocations.map(source => <li key={source.sourceBalanceId} className="flex flex-col gap-1">
            <span>{source.locationCode}, {packText(source.qtyBase, row, batchPackSize(row), packagingName)}</span>
            <CartonQtyInput cartonOnly label={`Lượng xuất ${row.productName} tại ${source.locationCode}`} disabled={locked}
              value={inputs[row.id]?.bins?.[source.sourceBalanceId] ?? ''} perCarton={packSizeOf(row, batchPackSize(row))}
              cartonUnit={row.enteredUnit && row.enteredUnit !== row.baseUnit ? row.enteredUnit : packagingName} baseUnit={lineBaseUnit(row)}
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
          return total && total !== 'invalid' ? stackedQuantity(total, row, 'tabular-nums font-semibold text-text-main', batchPackSize(row), packagingName) : <span className="text-text-secondary">Nhập theo từng ô</span>;
        }
        return <CartonQtyInput cartonOnly label={`Lượng xuất ${row.productName}`} disabled={locked} value={inputs[row.id]?.qtyBase || ''} perCarton={per}
          cartonUnit={row.enteredUnit && row.enteredUnit !== row.baseUnit ? row.enteredUnit : packagingName} baseUnit={product?.baseUnit || lineBaseUnit(row)}
          onChange={value => setInputs({ ...inputs, [row.id]: { ...inputs[row.id], qtyBase: value } })} />;
      } },
    ]} />
    {stagings.length > 1 && <label className="mt-4 block space-y-2"><span>Ô tập kết</span><Select aria-label="Ô tập kết" className="w-full" disabled={locked} value={stagingId ?? stagings[0]?.id} options={stagings.map(s => ({ value: s.id, label: s.code }))} onChange={setStagingId} /></label>}
    {allocation.preview.length > 0 && <div className="mt-4"><p className="mb-2 font-medium">Dự kiến lấy hàng</p><Table size="small" rowKey={(r) => `${r.requestLineId}:${r.lotId}:${r.locationCode}`} dataSource={allocation.preview} pagination={false} columns={[{ title: 'Sản phẩm', dataIndex: 'productName' }, { title: 'Lô', dataIndex: 'lotLabel' }, { title: 'Vị trí', dataIndex: 'locationCode' }, { title: 'Số lượng', align: 'right', render: (_, r) => { const row = rowById(r.requestLineId); return row ? packText(r.qtyBase, row, batchPackSize(row), packagingName) : `${r.qtyBase} ${r.baseUnit ?? ''}`; } }]} /></div>}
    {allocation.mixedLines.length > 0 && <Alert className="mt-4" type="warning" title={`${allocation.mixedLines.join(', ')} sẽ xuất từ nhiều lô, có thể lệch tông màu hoặc kích thước.`} description={<label className="flex items-center gap-2"><input type="checkbox" checked={acceptMixed} disabled={locked} onChange={e => setAcceptMixed(e.target.checked)} />Tôi chấp nhận trộn lô cho phiếu xuất này</label>} />}
    {error && <Alert type="error" title={error} />}{retry.uncertain && <Alert type="warning" title="Chưa rõ kết quả. Thử lại đúng lệnh đã gửi." />}
    <Button className="mt-4 w-full min-[769px]:w-auto" loading={state.isLoading} onClick={() => void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : 'Tạo phiếu xuất điều chuyển'}</Button>
  </SectionCard>;
}
