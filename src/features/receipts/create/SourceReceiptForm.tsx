import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DetailPageSkeleton, Input, Modal, Select, TableSkeleton, Tag, message } from '@shared/ui';
import { useGetWarehouseLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { commandError, refOf } from '@shared/lib/commandReceipt';
import { useWorkflowCommandMutation, useWorkflowDetailQuery, useWorkflowListQuery } from '@features/return-workflows/api';
import { quantityError, quantityUnits, receiptPortions, volumeError } from '@features/return-workflows/quantity';
import { useEvidenceCommandVersion } from '@features/return-workflows/workflow-ui';
import { useDispatchReceiptSourceQuery, useReceivableDispatchesQuery, useReceiveTransferMutation } from '@features/transfers/live/api';
import { ReceiptEvidence } from '../components/ReceiptEvidence';
import { useReceiveReturnSourceMutation, type SourceReceiptInput } from '../api/receiptsApi';
import { allowedLocation, damagedKey, initialEntry, SourceReceiptLinesGrid, type EligibleLine, type Entry, type SourceKind } from './SourceReceiptLinesGrid';

const sources = {
  CUSTOMER_RETURN: { resource: 'customer-returns', status: 'ACCEPTED,PARTIAL', label: 'Phiếu khách trả', party: 'Khách hàng' },
  FAILED_DELIVERY: { resource: 'failed-deliveries', status: 'INSPECTED,PARTIAL', label: 'Phiếu giao thất bại', party: 'Người giao' },
  TRANSFER: { resource: '', status: '', label: 'Phiếu xuất điều chuyển', party: 'Kho xuất' },
};

export function SourceReceiptPicker({ kind, id, locked, className = 'min-w-64', onChange }: {
  kind: SourceKind; id: string; locked: boolean; className?: string; onChange: (id?: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const source = sources[kind];
  const transfer = kind === 'TRANSFER';
  const list = useWorkflowListQuery({ resource: source.resource, page, search: search || undefined,
    filters: { status: source.status, receivable: 'true' } }, { skip: !open || locked || transfer });
  const dispatches = useReceivableDispatchesQuery({ page, q: search || undefined }, { skip: !open || locked || !transfer });
  const detail = useWorkflowDetailQuery({ resource: source.resource, id }, { skip: !id || transfer });
  const dispatch = useDispatchReceiptSourceQuery(id, { skip: !id || !transfer });
  const active = transfer ? dispatches : list;
  const items = active.currentData?.items ?? [];
  const selected = transfer ? dispatch.currentData : detail.currentData;
  const options = items.map(row => ({ value: row._id, label: row.documentNo }));
  if (id && !options.some(option => option.value === id)) options.unshift({ value: id, label: selected?.documentNo ?? id });
  return <Select aria-label={source.label} className={className} placeholder={`Tìm ${source.label.toLocaleLowerCase('vi-VN')}`}
    value={id || undefined} disabled={locked} allowClear={!locked} options={options} loading={active.isFetching}
    onOpenChange={setOpen} onChange={value => { onChange(value); setSearch(''); setPage(1); }}
    showSearch={{ filterOption: false, onSearch: value => { setSearch(value.trim()); setPage(1); } }}
    notFoundContent={active.isError ? 'Không tải được danh sách' : 'Không có chứng từ đủ điều kiện'}
    popupRender={menu => <>{menu}<div className="flex items-center justify-between border-t border-border-divider p-2" onMouseDown={e => e.preventDefault()}>
      <Button size="small" disabled={page <= 1 || active.isFetching} onClick={() => setPage(page - 1)}>Trước</Button>
      <span>Trang {page}</span>
      <Button size="small" disabled={page * (transfer ? 20 : 25) >= (active.currentData?.total ?? 0) || active.isFetching}
        onClick={() => setPage(page + 1)}>Sau</Button>
    </div></>} />;
}

/** `onDone`/`onCancel` let a host screen (e.g. transfer detail) keep the user in place instead of navigating. */
export function SourceReceiptForm({ kind, id, onDone, onCancel, headerActions }: {
  kind: SourceKind; id: string; onDone?: (receiptId?: string) => void; onCancel?: () => void; headerActions?: ReactNode;
}) {
  const navigate = useNavigate();
  const goBack = useNavigateBack('/receipts');
  const source = sources[kind];
  const isTransfer = kind === 'TRANSFER';
  const detail = useWorkflowDetailQuery({ resource: source.resource, id }, { skip: !id || isTransfer });
  const dispatch = useDispatchReceiptSourceQuery(id, { skip: !id || !isTransfer });
  const doc = detail.currentData;
  const { commandVersion, recordUpload } = useEvidenceCommandVersion(doc?.version ?? 0);
  const transfer = dispatch.currentData;
  const warehouseId = (isTransfer ? transfer?.header?.destinationWarehouseId : doc?.header?.warehouseId) ?? '';
  const locationQuery = useGetWarehouseLocationsQuery({ warehouseId }, { skip: !warehouseId });
  const locations = locationQuery.currentData?.data.items ?? [];
  const [receive, returnCommand] = useReceiveReturnSourceMutation();
  const [receiveTransfer, transferCommand] = useReceiveTransferMutation();
  const command = useCommandAttempt<
    { kind: 'TRANSFER'; input: Parameters<typeof receiveTransfer>[0] } | { kind: 'RETURN'; input: SourceReceiptInput }
  >();
  const [saveDraft, draftCommand] = useWorkflowCommandMutation();
  const saveAttempt = useCommandAttempt<{ path: string; body: unknown }>();
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [noteOverride, setNote] = useState<string>();
  const [evidenceOverride, setEvidenceIds] = useState<string[]>();
  const [uploadedIds, setUploadedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [arrival] = useState(() => new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const [error, setError] = useState('');
  const busy = returnCommand.isLoading || transferCommand.isLoading || draftCommand.isLoading;
  const query = isTransfer ? dispatch : detail;
  const sourceDoc = isTransfer ? transfer : doc;
  const availableEvidence = new Map((doc?.evidence ?? []).flatMap(item => {
    const id = item._id ?? item.id;
    return id ? [[id, item.originalName ?? 'Tệp đính kèm']] : [];
  }));
  for (const id of uploadedIds) if (!availableEvidence.has(id)) availableEvidence.set(id, 'Tệp vừa tải');

  const lines: EligibleLine[] = isTransfer ? (transfer?.items ?? []).flatMap(row => {
    const available = transfer?.receivableLines?.find(line => line.lineId === row._id);
    if (!available || Number(available.remainingQtyBase) <= 0) return [];
    return [{
      id: row._id, productName: row.productNameSnapshot ?? row.productId, lot: row.lotLabelSnapshot ?? row.lotId ?? '—',
      unit: row.baseUnitSnapshot, variants: ['GOOD', 'DAMAGED'].map(quality => ({
        quality: quality as 'GOOD' | 'DAMAGED', remaining: available.remainingQtyBase, packaging: 'SEALED',
      })),
    }];
  }) : (doc?.lines ?? []).flatMap(row => {
    const variants: EligibleLine['variants'] = (doc?.receivableLines ?? []).filter(line => line.lineId === row._id)
      .flatMap(line => line.allowedQualities.map(quality => ({
        quality, remaining: line.remainingQtyBase,
        packaging: line.packagingCondition === 'SEALED' ? 'SEALED' : line.packagingCondition === 'LOOSE' ? 'LOOSE' : 'OPEN',
      })));
    if (!variants.length) return [];
    return [{ id: row._id, productName: row.productNameSnapshot ?? row.productId, lot: row.lotCode ?? row.lotId ?? '—',
      productImageUrl: row.productImageUrl, productSku: row.productSku,
      unit: row.baseUnitSnapshot, whole: row.wholeBaseUnits, perPackage: row.baseUnitsPerPackage, variants }];
  });
  const receiptDraft = kind === 'CUSTOMER_RETURN'
    ? doc?.linkedDocuments?.find(link => link.document?.documentKind === 'CUSTOMER_RETURN' && link.document.workflowStatus === 'DRAFT')
    : undefined;
  const note = noteOverride ?? receiptDraft?.document?.note ?? '';
  const evidenceIds = evidenceOverride ?? receiptDraft?.document?.evidenceIds ?? [];
  const restoredEntries = Object.fromEntries(lines.flatMap(row => {
    const saved = receiptDraft?.lines?.find(line => line.sources?.some(link => link.itemId === row.id));
    if (!saved) return [];
    const initial = initialEntry(row, true);
    const quality = row.variants.find(variant => variant.quality === saved.qualityCode)?.quality || initial.quality;
    return [[row.id, { ...initial, quality, quantity: saved.qtyBase, locationId: saved.destinationLocationId }]];
  }));
  const visibleEntries = { ...restoredEntries, ...entries };
  const filled = ({ entry }: { entry: Entry }) => entry.quantity !== '' && quantityUnits(entry.quantity) !== 0n;
  const goodRows = lines.map(row => ({ row, entry: visibleEntries[row.id] ?? initialEntry(row, kind === 'CUSTOMER_RETURN') })).filter(filled);
  // Transfer receipts may split one dispatch line into good and damaged quantities.
  const damagedRows = isTransfer ? lines.flatMap(row => entries[damagedKey(row.id)] ? [{ row, entry: { ...entries[damagedKey(row.id)], quality: 'DAMAGED' as const } }] : []).filter(filled) : [];
  const rows = [...goodRows, ...damagedRows];

  function validate() {
    if (!rows.length) return 'Nhập số lượng nhận cho ít nhất một dòng.';
    if (!isTransfer && !evidenceIds.length) return 'Chọn ít nhất một tệp đính kèm.';
    for (const { row, entry } of rows) {
      const limit = isTransfer ? row.variants[0] : row.variants.find(variant => variant.quality === entry.quality);
      const error = quantityError(entry.quantity, limit?.remaining, false, row.whole);
      if (error || !limit) return `${row.productName}, ${error ?? 'Chất lượng không khớp dòng đã kiểm.'}`;
      if (!locations.some(loc => loc.id === entry.locationId && allowedLocation(kind, entry.quality, loc))) return `Chọn vị trí nhận cho ${row.productName}.`;
      if (isTransfer && entry.quality === 'DAMAGED' && !entry.damageReason.trim()) return `Nhập lý do hư hỏng cho ${row.productName}.`;
      if (isTransfer) {
        const total = rows.filter(other => other.row.id === row.id).reduce((sum, other) => sum + (quantityUnits(other.entry.quantity) ?? 0n), 0n);
        const remaining = quantityUnits(limit.remaining);
        if (remaining !== undefined && total > remaining) return `${row.productName}, Tổng số lượng tốt và hư hỏng vượt số còn được nhập.`;
      }
      if (kind !== 'FAILED_DELIVERY') continue;
      if (entry.packaging === 'SEALED') {
        const carton = quantityUnits(row.perPackage ?? '');
        const quantity = quantityUnits(entry.quantity);
        if (!carton || quantity === undefined || quantity % carton !== 0n) return `${row.productName}, SL phải là bội số của quy cách thùng nguyên.`;
      } else if (entry.volume && volumeError(entry.volume)) return `Thể tích thực đo (m³) của ${row.productName} phải là số dương hợp lệ.`;
    }
  }

  const post = async () => {
    if (!sourceDoc) return;
    setError('');
    try {
      const response = await command.run(() => {
        const base = { expectedVersion: kind === 'TRANSFER' ? sourceDoc.version : commandVersion(), idempotencyKey: crypto.randomUUID() };
        return kind === 'TRANSFER' ? {
          kind: 'TRANSFER', input: { id, body: { ...base, lines: rows.map(({ row, entry }) => ({
            dispatchLineId: row.id, qtyBase: entry.quantity, qualityCode: entry.quality === 'DAMAGED' ? 'DAMAGED' : 'GOOD',
            locationId: entry.locationId!, damageReason: entry.quality === 'DAMAGED' ? entry.damageReason.trim() : undefined,
          })) } },
        } : {
          kind: 'RETURN', input: { kind, id, body: { ...base, note: note.trim() || undefined, evidenceIds,
            lines: rows.map(({ row, entry }) => ({
              lineId: row.id, qtyBase: entry.quantity, qualityCode: entry.quality, locationId: entry.locationId!,
              portions: kind === 'FAILED_DELIVERY' ? receiptPortions(entry.packaging, entry.quantity, entry.volume) : undefined,
            })) } },
        };
      }, request => (request.kind === 'TRANSFER' ? receiveTransfer(request.input) : receive(request.input)).unwrap());
      const receiptId = isTransfer ? response.data.id : refOf(response.data, 'goods_receipts');
      message.success('Đã nhập kho');
      if (onDone) { setConfirmed(false); onDone(receiptId); return; }
      navigate(receiptId ? `/receipts/${encodeURIComponent(receiptId)}?kind=${kind}` : `/receipts?kind=${kind}`, { replace: true });
    } catch (failure) {
      setError(commandError(failure, 'Chưa xác định kết quả nhập kho. Hãy thử lại.'));
      if (!query.isFetching) void query.refetch();
    }
  };

  const persistDraft = async () => {
    if (!doc) return;
    setError('');
    if (!saveAttempt.retry && !rows.length) { setError('Nhập số lượng nhận cho ít nhất một dòng.'); return; }
    try {
      await saveAttempt.run(() => ({
        path: `customer-returns/${encodeURIComponent(id)}/posting-draft`,
        body: { expectedVersion: commandVersion(), idempotencyKey: crypto.randomUUID(), note: note.trim() || undefined, evidenceIds,
          lines: rows.map(({ row, entry }) => ({ lineId: row.id, qtyBase: entry.quantity,
            qualityCode: entry.quality, locationId: entry.locationId })) },
      }), request => saveDraft(request).unwrap());
      void detail.refetch();
      message.success('Đã lưu nháp phiếu nhập');
    } catch (failure) {
      setError(commandError(failure, 'Chưa lưu được phiếu nhập nháp.'));
      if (!query.isFetching) void query.refetch();
    }
  };

  const party = isTransfer ? transfer?.sourceWarehouse?.name
    : kind === 'CUSTOMER_RETURN' ? doc?.counterpartyName ?? doc?.header?.customerId
    : [...new Set(doc?.lines?.map(row => row.holderName).filter(Boolean))].join(', ');
  const warehouseName = isTransfer ? transfer?.destinationWarehouse?.name : doc?.warehouseName;
  const locked = busy || command.retry || saveAttempt.retry || confirmed;
  if (id && query.isFetching && !sourceDoc) {
    return <DetailPageSkeleton compact ariaLabel="Đang tải thông tin chứng từ nguồn" tableRows={4} tableColumns={5} />;
  }
  const customerReturn = kind === 'CUSTOMER_RETURN';
  const postingActions = <div role="group" aria-label="Thao tác nhập kho"
    className={customerReturn ? 'flex flex-wrap items-center justify-between gap-3' : 'flex flex-wrap items-center justify-end gap-2 py-3'}>
    <Button variant="outline" leftIcon={customerReturn ? <ArrowLeftOutlined aria-hidden /> : <CloseOutlined />}
      onClick={onCancel ?? goBack} disabled={busy || command.retry || saveAttempt.retry}>Quay lại</Button>
    <div className="flex flex-wrap items-center gap-2">
      {customerReturn && doc && <Button variant="outline" disabled={busy || command.retry || confirmed || query.isFetching || doc.hasPendingReassessment}
        onClick={() => void persistDraft()}>{saveAttempt.retry ? 'Thử lưu nháp lại' : 'Lưu nháp phiếu nhập'}</Button>}
      <Button type="primary" leftIcon={<CheckOutlined aria-hidden />} loading={busy}
        disabled={saveAttempt.retry || !command.retry && (!lines.length || query.isFetching || locationQuery.isFetching || doc?.hasPendingReassessment)}
        onClick={() => {
          const failure = command.retry ? undefined : validate();
          setError(failure ?? '');
          if (!failure) setConfirmed(true);
        }}>{command.retry ? 'Thử lại' : 'Nhập kho'}</Button>
      {headerActions}
    </div>
  </div>;
  return <>
    {customerReturn && postingActions}
    {customerReturn && doc?.hasPendingReassessment && <Alert type="info" message="Cần chốt hoặc hủy bản nháp kiểm lại trước khi nhập kho." />}
    {customerReturn && error && !confirmed && <Alert type="error" message={error} />}
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-text-secondary">{source.party}</dt><dd>{party || '—'}</dd></div>
          <div><dt className="text-text-secondary">Kho nhập</dt><dd>{warehouseName || warehouseId || '—'}</dd></div>
          <div><dt className="text-text-secondary">Thời điểm nhập</dt><dd>{arrival}</dd></div>
        </dl>
        {!isTransfer && <label className="mt-4 block">Ghi chú<Input className="mt-1" maxLength={2000}
          value={note} disabled={locked} onChange={e => setNote(e.target.value)} /></label>}
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4">
        <Tag color="warning">{receiptDraft ? `Bản nháp · ${receiptDraft.document?.documentNo}` : 'Chờ nhập kho'}</Tag>
        {sourceDoc && <p className="mt-2"><span className="text-text-secondary">Tham chiếu </span>{customerReturn
          ? <Link to={`/returns/${encodeURIComponent(sourceDoc._id)}`}>{sourceDoc.documentNo}</Link> : sourceDoc.documentNo}</p>}
      </Card>
    </div>
    {id && query.isError && <Alert type="error" message="Không tải được phiếu nguồn" />}
    {sourceDoc && !lines.length && <Alert type="warning" message="Phiếu không còn dòng đủ điều kiện nhập" />}
    {warehouseId && locationQuery.isError && <Alert type="error" message="Không tải được vị trí nhận" />}
    <Card title="Hàng hóa">
      {locationQuery.isFetching && !locations.length ? (
        <TableSkeleton rows={3} columns={5} ariaLabel="Đang tải vị trí nhận" />
      ) : (
        <SourceReceiptLinesGrid kind={kind} rows={lines} entries={visibleEntries} locations={locations} disabled={locked}
          onChange={(lineId, entry) => setEntries(previous => ({ ...previous, [lineId]: entry }))} />
      )}
    </Card>
    {!isTransfer && id && sourceDoc && <Card title="Tệp đính kèm">
      <div className="flex flex-wrap gap-2">
        <ReceiptEvidence id={id} disabled={locked} onUploaded={(attachmentId, ownerRevision) => {
          recordUpload(ownerRevision);
          setUploadedIds(ids => [...ids, attachmentId]);
          setEvidenceIds(ids => [...new Set([...(ids ?? evidenceIds), attachmentId])]);
          void detail.refetch();
        }} />
        <Select aria-label="Tệp đính kèm" mode="multiple" value={evidenceIds} onChange={setEvidenceIds} disabled={locked}
          placeholder="Chọn tệp đã đính kèm" className="w-full sm:w-auto sm:min-w-64"
          options={[...availableEvidence].map(([value, label]) => ({ value, label }))} />
      </div>
    </Card>}
    {!customerReturn && error && !confirmed && <Alert type="error" message={error} />}
    {!customerReturn && postingActions}
    <Modal open={confirmed} title="Xác nhận nhập kho" okText={command.retry ? 'Thử lại' : 'Nhập kho'} cancelText="Quay lại"
      confirmLoading={busy} closable={!busy && !command.retry} keyboard={!busy && !command.retry} maskClosable={false}
      cancelButtonProps={{ disabled: busy || command.retry }} onCancel={() => setConfirmed(false)} onOk={() => void post()}>
      <p>Thao tác sẽ cộng hàng vào tồn kho ngay.</p>
      {error && <Alert className="mt-2" type="error" message={error} />}
    </Modal>
  </>;
}
