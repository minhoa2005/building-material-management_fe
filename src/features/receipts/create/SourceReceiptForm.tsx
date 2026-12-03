import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DetailPageSkeleton, Input, Modal, Select, TableSkeleton, Tag, message } from '@shared/ui';
import { useGetWarehouseLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { refOf } from '@shared/lib/commandReceipt';
import { useWorkflowCommandMutation, useWorkflowDetailQuery, useWorkflowListQuery } from '@features/return-workflows/api';
import { quantityError, quantityUnits, receiptPortions, volumeError } from '@features/return-workflows/quantity';
import { useEvidenceCommandVersion } from '@features/return-workflows/workflow-ui';
import { useDispatchReceiptSourceQuery, useReceivableDispatchesQuery, useReceiveTransferMutation } from '@features/transfers/live/api';
import { ReceiptEvidence } from '../components/ReceiptEvidence';
import { useReceiveReturnSourceMutation } from '../api/receiptsApi';
import type { SourceReceiptInput } from '@shared/types/receipts/receipt.types';
import type {
  DamageRow,
  EligibleLine,
  Entry,
  SourceKind,
  SourceLineErrors,
  TransferErrors,
  TransferGood,
} from '@shared/types/receipts/receipt-form.types';
import { allowedLocation, initialEntry, SourceReceiptLinesGrid } from './SourceReceiptLinesGrid';
import { TransferDamageSection, TransferGoodsTable, transferGroups, transferReceiptLines } from './TransferReceiptLines';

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
  const [transferGood, setTransferGood] = useState<Record<string, TransferGood>>({});
  const [damageRows, setDamageRows] = useState<DamageRow[]>([]);
  const [noteOverride, setNote] = useState<string>();
  const [evidenceOverride, setEvidenceIds] = useState<string[]>();
  const [uploadedIds, setUploadedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [arrival] = useState(() => new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const [validation, setValidation] = useState<'draft' | 'post'>();
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const busy = returnCommand.isLoading || transferCommand.isLoading || draftCommand.isLoading || evidenceBusy;
  const query = isTransfer ? dispatch : detail;
  const sourceDoc = isTransfer ? transfer : doc;
  const availableEvidence = new Map((doc?.evidence ?? []).flatMap(item => {
    const id = item._id ?? item.id;
    return id ? [[id, item.originalName ?? 'Tệp đính kèm']] : [];
  }));
  for (const id of uploadedIds) if (!availableEvidence.has(id)) availableEvidence.set(id, 'Tệp vừa tải');

  // Transfers merge dispatch lines by product and lot and keep damaged goods in their own section (30/11/2026).
  const groups = isTransfer ? transferGroups(transfer) : [];
  const lines: EligibleLine[] = isTransfer ? [] : (doc?.lines ?? []).flatMap(row => {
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
  const rows = lines.map(row => ({ row, entry: visibleEntries[row.id] ?? initialEntry(row, kind === 'CUSTOMER_RETURN') }))
    .filter(({ entry }) => entry.invalidQuantity || Boolean(entry.quantity.trim()) && quantityUnits(entry.quantity) !== 0n);
  const hasLines = isTransfer ? groups.length > 0 : lines.length > 0;

  function validate(action: 'draft' | 'post') {
    const lineErrors: Record<string, SourceLineErrors> = {};
    const transfer = isTransfer ? transferReceiptLines(groups, transferGood, damageRows, locations) : undefined;
    const transferErrors: TransferErrors | undefined = transfer && 'errors' in transfer ? transfer.errors : undefined;
    const selection = isTransfer ? transferErrors?.selection : !rows.length ? 'Nhập số lượng nhận cho ít nhất một dòng.'
      : rows.length > 100 ? 'Tối đa 100 dòng cho mỗi phiếu nhập.' : undefined;
    const evidence = action === 'post' && kind === 'FAILED_DELIVERY' && !evidenceIds.length
      ? 'Chọn ít nhất một tệp đính kèm.' : evidenceIds.length > 20 ? 'Chọn tối đa 20 tệp.' : undefined;
    const noteError = note.trim().length > 2000 ? 'Ghi chú tối đa 2.000 ký tự.' : undefined;
    for (const { row, entry } of rows) {
      const limit = row.variants.find(variant => variant.quality === entry.quality);
      const errors: SourceLineErrors = {};
      if (!limit) errors.quality = 'Chất lượng không khớp dòng đã kiểm.';
      const qtyError = quantityError(entry.quantity, limit?.remaining, false, row.whole);
      if (entry.invalidQuantity || qtyError) errors.quantity = qtyError ?? 'Nhập số lượng hợp lệ.';
      if ((action === 'post' || entry.locationId) &&
        !locations.some(loc => loc.id === entry.locationId && allowedLocation(kind, entry.quality, loc)))
        errors.location = 'Chọn vị trí nhận phù hợp.';
      if (kind === 'FAILED_DELIVERY') {
        if (entry.packaging === 'SEALED') {
          const carton = quantityUnits(row.perPackage ?? '');
          const quantity = quantityUnits(entry.quantity);
          if (!carton || (quantity !== undefined && quantity % carton !== 0n))
            errors.packaging = 'SL phải là bội số của quy cách thùng nguyên.';
        } else if (entry.volume.trim() && volumeError(entry.volume)) errors.volume = volumeError(entry.volume);
      }
      if (Object.keys(errors).length) lineErrors[row.id] = errors;
    }
    return { selection, evidence, note: noteError, lineErrors, transferErrors, transfer };
  }
  const errors = validation ? validate(validation) : undefined;
  const check = (action: 'draft' | 'post') => {
    const result = validate(action);
    setValidation(action);
    if (result.selection || result.evidence || result.note || result.transferErrors || Object.keys(result.lineErrors).length) {
      focusFirstFieldError(formRef.current);
      return null;
    }
    return result;
  };

  const post = async () => {
    if (!sourceDoc || busy) return;
    const checked = command.retry ? undefined : check('post');
    if (!command.retry && !checked) { setConfirmed(false); return; }
    try {
      const response = await command.run(() => {
        const base = { expectedVersion: kind === 'TRANSFER' ? sourceDoc.version : commandVersion(), idempotencyKey: crypto.randomUUID() };
        return kind === 'TRANSFER' ? {
          kind: 'TRANSFER', input: { id, body: { ...base, lines: checked?.transfer && 'lines' in checked.transfer ? checked.transfer.lines : [] } },
        } : {
          kind: 'RETURN', input: { kind, id, body: { ...base, note: note.trim() || undefined, evidenceIds,
            lines: rows.map(({ row, entry }) => ({
              lineId: row.id, qtyBase: entry.quantity, qualityCode: entry.quality, locationId: entry.locationId!,
              portions: kind === 'FAILED_DELIVERY' ? receiptPortions(entry.packaging, entry.quantity, entry.volume) : undefined,
            })) } },
        };
      }, async (request) => {
        const result = await (request.kind === 'TRANSFER' ? receiveTransfer(request.input) : receive(request.input)).unwrap();
        if (!result?.data?.id) throw new Error('Chưa nhận được kết quả nhập kho. Hãy thử lại.');
        return result;
      });
      const receiptId = isTransfer ? response.data.id : refOf(response.data, 'goods_receipts');
      message.success('Đã nhập kho');
      if (onDone) { setConfirmed(false); onDone(receiptId); return; }
      navigate(receiptId ? `/receipts/${encodeURIComponent(receiptId)}?kind=${kind}` : `/receipts?kind=${kind}`, { replace: true });
    } catch (failure) {
      if (failure instanceof Error) message.error(failure.message);
      if ((failure as { status?: number })?.status === 409 && !query.isFetching) void query.refetch();
    }
  };

  const persistDraft = async () => {
    if (!doc || busy || (!saveAttempt.retry && !check('draft'))) return;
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
      if (failure instanceof Error) message.error(failure.message);
      if ((failure as { status?: number })?.status === 409 && !query.isFetching) void query.refetch();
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
        disabled={saveAttempt.retry || !command.retry && (!hasLines || query.isFetching || locationQuery.isFetching || doc?.hasPendingReassessment)}
        onClick={() => {
          if (command.retry || check('post')) setConfirmed(true);
        }}>{command.retry ? 'Thử lại' : 'Nhập kho'}</Button>
      {headerActions}
    </div>
  </div>;
  return <div ref={formRef} className="space-y-6">
    {customerReturn && postingActions}
    {customerReturn && doc?.hasPendingReassessment && <Alert type="info" message="Cần chốt hoặc hủy bản nháp kiểm lại trước khi nhập kho." />}
    <div className="grid gap-6 lg:grid-cols-12">
      <Card title="Thông tin chung" className="lg:col-span-8">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-text-secondary">{source.party}</dt><dd>{party || '—'}</dd></div>
          <div><dt className="text-text-secondary">Kho nhập</dt><dd>{warehouseName || warehouseId || '—'}</dd></div>
          <div><dt className="text-text-secondary">Thời điểm nhập</dt><dd>{arrival}</dd></div>
        </dl>
        {!isTransfer && <div className="mt-4">
          <label htmlFor="source-receipt-note" className="mb-1 block">Ghi chú</label>
          <FieldError error={errors?.note}>{(aria) => <Input {...aria} id="source-receipt-note" maxLength={2000}
            status={errors?.note ? 'error' : undefined} value={note} disabled={locked} onChange={e => setNote(e.target.value)} />}</FieldError>
        </div>}
      </Card>
      <Card title="Theo dõi tình trạng" className="lg:col-span-4">
        <Tag color="warning">{receiptDraft ? `Bản nháp · ${receiptDraft.document?.documentNo}` : 'Chờ nhập kho'}</Tag>
        {sourceDoc && <p className="mt-2"><span className="text-text-secondary">Tham chiếu </span>{customerReturn
          ? <Link to={`/returns/${encodeURIComponent(sourceDoc._id)}`}>{sourceDoc.documentNo}</Link> : sourceDoc.documentNo}</p>}
      </Card>
    </div>
    {id && query.isError && <Alert type="error" message="Không tải được phiếu nguồn" />}
    {sourceDoc && !hasLines && <Alert type="warning" message="Phiếu không còn dòng đủ điều kiện nhập" />}
    {warehouseId && locationQuery.isError && <Alert type="error" message="Không tải được vị trí nhận" />}
    <Card title="Hàng hóa">
      <FieldError error={errors?.selection} />
      {locationQuery.isFetching && !locations.length ? (
        <TableSkeleton rows={3} columns={5} ariaLabel="Đang tải vị trí nhận" />
      ) : isTransfer ? (
        <TransferGoodsTable groups={groups} good={transferGood} locations={locations} disabled={locked} errors={errors?.transferErrors?.good}
          onChange={(key, next) => setTransferGood(previous => ({ ...previous, [key]: next }))} />
      ) : (
        <SourceReceiptLinesGrid kind={kind} rows={lines} entries={visibleEntries} locations={locations} disabled={locked} errors={errors?.lineErrors}
          onChange={(lineId, entry) => setEntries(previous => ({ ...previous, [lineId]: entry }))} />
      )}
    </Card>
    {isTransfer && groups.length > 0 && <TransferDamageSection groups={groups} rows={damageRows} locations={locations} disabled={locked} errors={errors?.transferErrors?.damage} onChange={setDamageRows} />}
    {!isTransfer && id && sourceDoc && <Card title={customerReturn ? "Tệp đính kèm (tùy chọn)" : "Tệp đính kèm"}>
      <div className="flex flex-wrap gap-2">
        <ReceiptEvidence id={id} disabled={locked || evidenceIds.length >= 20} onBusy={setEvidenceBusy} onUploaded={(attachmentId, ownerRevision) => {
          recordUpload(ownerRevision);
          setUploadedIds(ids => [...ids, attachmentId]);
          setEvidenceIds(ids => [...new Set([...(ids ?? evidenceIds), attachmentId])]);
          void detail.refetch();
        }} />
        <FieldError error={errors?.evidence}>{(aria) => <Select {...aria} aria-label="Tệp đính kèm" mode="multiple" maxCount={20} value={evidenceIds} onChange={setEvidenceIds} disabled={locked}
          placeholder="Chọn tệp đã đính kèm" className="w-full sm:w-auto sm:min-w-64"
          status={errors?.evidence ? "error" : undefined}
          options={[...availableEvidence].map(([value, label]) => ({ value, label }))} />}</FieldError>
      </div>
    </Card>}
    {saveAttempt.retry && <Alert type="warning" message="Chưa xác định kết quả lưu nháp. Hãy thử lại cùng lệnh." />}
    {!customerReturn && postingActions}
    <Modal open={confirmed} title="Xác nhận nhập kho" okText={command.retry ? 'Thử lại' : 'Nhập kho'} cancelText="Quay lại"
      confirmLoading={busy} closable={!busy && !command.retry} keyboard={!busy && !command.retry} maskClosable={false}
      cancelButtonProps={{ disabled: busy || command.retry }} onCancel={() => setConfirmed(false)} onOk={() => void post()}>
      <p>Thao tác sẽ cộng hàng vào tồn kho ngay.</p>
      {command.retry && <Alert className="mt-2" type="warning" message="Chưa xác định kết quả nhập kho. Hãy thử lại cùng lệnh." />}
    </Modal>
  </div>;
}
