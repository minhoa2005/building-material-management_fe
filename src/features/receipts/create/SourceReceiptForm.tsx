import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DetailPageSkeleton, Input, Modal, Select, TableSkeleton, Tag, message } from '@shared/ui';
import { useGetWarehouseLocationsQuery } from '@shared/api/warehouseLocationsApi';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { useNavigateBack } from '@shared/hooks';
import { exactOrZero, parseExactDecimal } from '@shared/lib/exactDecimal';
import { readDocumentDecimal } from '@shared/lib/unitQuantity';
import { commandConflict, refOf } from '@shared/lib/commandReceipt';
import { useWorkflowCommandMutation, useWorkflowDetailQuery, useWorkflowListQuery } from '@features/return-workflows/api';
import { receiptPortions, volumeError } from '@features/return-workflows/quantity';
import { customerInspectionBatches } from '@features/return-workflows/detail/components/inspectionDocuments';
import { ReturnConfirmationReferences } from '@features/return-workflows/ReturnConfirmationReferences';
import { useReturnQuantityDisplay } from '@features/return-workflows/WorkflowQuantity';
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

export function SourceReceiptPicker({ kind, id, locked, className = 'w-full sm:min-w-64', onChange }: {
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

function sourceQuantity(row: EligibleLine, entry: Entry) {
  const result = readDocumentDecimal(entry.quantity, { allowZero: true, optional: true, whole: row.whole });
  const limit = row.variants.find(variant => variant.quality === entry.quality);
  const error = result.error ?? (entry.invalidQuantity ? 'Nhập số lượng hợp lệ.'
    : result.value?.gt(exactOrZero(limit?.remaining)) ? 'Tối đa ' + (limit?.remaining ?? '0') : undefined);
  return { ...result, error };
}

/** `onDone`/`onCancel` let a host screen (e.g. transfer detail) keep the user in place instead of navigating. */
export function SourceReceiptForm({ kind, id, onDone, onCancel, headerActions }: {
  kind: SourceKind; id: string; onDone?: (receiptId?: string) => void; onCancel?: () => void; headerActions?: ReactNode;
}) {
  const {name: packagingName} = usePackagingUnit();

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
  const [enteredSources, setEnteredSources] = useState<Record<string, EligibleLine>>({});
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [enteredGroups, setEnteredGroups] = useState<Record<string, ReturnType<typeof transferGroups>[number]>>({});
  const [transferGood, setTransferGood] = useState<Record<string, TransferGood>>({});
  const [damageRows, setDamageRows] = useState<DamageRow[]>([]);
  const [noteOverride, setNote] = useState<string>();
  const [evidenceOverride, setEvidenceIds] = useState<string[]>();
  const [uploadedIds, setUploadedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [arrival] = useState(() => new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  const [quantityErrorsShown, setQuantityErrorsShown] = useState<Set<string>>(new Set());
  const [checkingSource, setCheckingSource] = useState(false);
  const checkingSourceRef = useRef(false);
  const [validation, setValidation] = useState<'draft' | 'post'>();
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const busy = returnCommand.isLoading || transferCommand.isLoading || draftCommand.isLoading || evidenceBusy || checkingSource;
  const query = isTransfer ? dispatch : detail;
  const sourceDoc = isTransfer ? transfer : doc;
  const availableEvidence = new Map((doc?.evidence ?? []).flatMap(item => {
    const id = item._id ?? item.id;
    return id ? [[id, item.originalName ?? 'Tệp đính kèm']] : [];
  }));
  for (const id of uploadedIds) if (!availableEvidence.has(id)) availableEvidence.set(id, 'Tệp vừa tải');

  // Transfers merge dispatch lines by product and lot and keep damaged goods in their own section (30/11/2026).
  const eligibleGroups = (source: typeof transfer) => {
    const live = transferGroups(source);
    return [...live, ...Object.values(enteredGroups)
      .filter(group => !live.some(item => item.key === group.key))
      .map(group => ({ ...group, lines: [], remaining: '0' }))];
  };
  const groups = isTransfer ? eligibleGroups(transfer) : [];
  const eligibleLines = (source: typeof doc): EligibleLine[] => {
    const available = (source?.lines ?? []).flatMap(row => {
      const variants: EligibleLine['variants'] = (source?.receivableLines ?? []).filter(line => line.lineId === row._id)
        .flatMap(line => line.allowedQualities.map(quality => ({
          quality, remaining: parseExactDecimal(line.remainingQtyBase)?.toFixed() ?? line.remainingQtyBase,
          packaging: line.packagingCondition === 'SEALED' ? 'SEALED' : line.packagingCondition === 'LOOSE' ? 'LOOSE' : 'OPEN',
        })));
      if (!variants.length) return [];
      return [{ id: row._id, productName: row.productNameSnapshot ?? row.productId, lot: row.lotCode ?? row.lotId ?? '—',
        productImageUrl: row.productImageUrl, productSku: row.productSku,
        unit: row.baseUnitSnapshot, whole: row.wholeBaseUnits, perPackage: row.baseUnitsPerPackage ?? row.packagingSnapshot?.baseUnitsPerPackage,
        packageUnit: row.packageUnit ?? row.packagingSnapshot?.packageUnit, variants }];
    });
    return [...available, ...Object.values(enteredSources)
      .filter(row => !available.some(item => item.id === row.id))
      .map(row => ({ ...row, variants: row.variants.map(variant => ({ ...variant, remaining: '0' })) }))];
  };
  const lines = isTransfer ? [] : eligibleLines(doc);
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
    return [[row.id, { ...initial, quality, quantity: parseExactDecimal(saved.qtyBase)?.toFixed() ?? saved.qtyBase, locationId: saved.destinationLocationId }]];
  }));
  const visibleEntries = { ...restoredEntries, ...entries };
  const { format: returnQuantity } = useReturnQuantityDisplay();
  const hasLines = isTransfer ? groups.length > 0 : lines.length > 0;

  function validate(action: 'draft' | 'post', activeLines = lines, activeGroups = groups) {
    const lineErrors: Record<string, SourceLineErrors> = {};
    const rows = activeLines.flatMap(row => {
      const entry = visibleEntries[row.id] ?? initialEntry(row, kind === 'CUSTOMER_RETURN');
      const quantity = sourceQuantity(row, entry);
      return quantity.error || quantity.value?.gt(0)
        ? [{ row, entry, quantity }] : [];
    });
    const transfer = isTransfer ? transferReceiptLines(activeGroups, transferGood, damageRows, locations) : undefined;
    const transferErrors: TransferErrors | undefined = transfer && 'errors' in transfer ? transfer.errors : undefined;
    const selection = isTransfer ? transferErrors?.selection : !rows.length ? 'Nhập số lượng nhận cho ít nhất một dòng.'
      : rows.length > 100 ? 'Tối đa 100 dòng cho mỗi phiếu nhập.' : undefined;
    const evidence = action === 'post' && kind === 'FAILED_DELIVERY' && !evidenceIds.length
      ? 'Chọn ít nhất một tệp đính kèm.' : evidenceIds.length > 20 ? 'Chọn tối đa 20 tệp.' : undefined;
    const noteError = note.trim().length > 2000 ? 'Ghi chú tối đa 2.000 ký tự.' : undefined;
    for (const { row, entry, quantity } of rows) {
      const limit = row.variants.find(variant => variant.quality === entry.quality);
      const errors: SourceLineErrors = {};
      if (!limit) errors.quality = 'Chất lượng không khớp dòng đã kiểm.';
      if (quantity.error) errors.quantity = quantity.error;
      if ((action === 'post' || entry.locationId) &&
        !locations.some(loc => loc.id === entry.locationId && allowedLocation(kind, entry.quality, loc)))
        errors.location = 'Chọn vị trí nhận phù hợp.';
      if (kind === 'FAILED_DELIVERY') {
        if (entry.packaging === 'SEALED') {
          const carton = parseExactDecimal(row.perPackage);
          if (!quantity.error && (!carton?.gt(0) || (quantity.value && !quantity.value.mod(carton).isZero())))
            errors.packaging = `SL phải là bội số của quy cách ${packagingName.toLocaleLowerCase('vi')} nguyên.`;
        } else if (entry.volume.trim() && volumeError(entry.volume)) errors.volume = volumeError(entry.volume);
      }
      if (Object.keys(errors).length) lineErrors[row.id] = errors;
    }
    return { selection, evidence, note: noteError, lineErrors, transferErrors, transfer, rows };
  }
  const errors = validation ? validate(validation) : undefined;
  const quantityErrorVisible = (key: string, fields?: { quantity?: string }) => (
    { ...fields, quantity: quantityErrorsShown.has(key) ? fields?.quantity : undefined }
  );
  const goodErrors = Object.fromEntries(Object.entries(errors?.transferErrors?.good ?? {}).map(
    ([key, fields]) => [key, { ...fields, ...quantityErrorVisible('good-' + key, fields) }],
  ));
  const damageErrors = Object.fromEntries(Object.entries(errors?.transferErrors?.damage ?? {}).map(
    ([key, fields]) => [key, { ...fields, ...quantityErrorVisible('damage-' + key, fields) }],
  ));
  const lineErrors = Object.fromEntries(lines.map(row => {
    const entry = visibleEntries[row.id];
    return [row.id, {
      ...errors?.lineErrors[row.id],
      quantity: (quantityErrorsShown.has(row.id) ? errors?.lineErrors[row.id]?.quantity : undefined) ?? (entry?.quantityTouched ? sourceQuantity(row, entry).error : undefined),
    }];
  }));
  const check = (action: 'draft' | 'post', activeLines?: EligibleLine[], activeGroups?: ReturnType<typeof transferGroups>) => {
    const result = validate(action, activeLines, activeGroups);
    setValidation(action);
    setQuantityErrorsShown(new Set([
      ...Object.entries(result.lineErrors).flatMap(([key, fields]) => fields.quantity ? [key] : []),
      ...Object.entries(result.transferErrors?.good ?? {}).flatMap(([key, fields]) => fields.quantity ? ['good-' + key] : []),
      ...Object.entries(result.transferErrors?.damage ?? {}).flatMap(([key, fields]) => fields.quantity ? ['damage-' + key] : []),
    ]));
    if (result.selection || result.evidence || result.note || result.transferErrors || Object.keys(result.lineErrors).length) {
      focusFirstFieldError(formRef.current);
      return null;
    }
    return result;
  };

  const post = async () => {
    if (!sourceDoc || busy || checkingSourceRef.current) return;
    checkingSourceRef.current = true;
    setCheckingSource(true);
    try {
      let version = sourceDoc.version;
      let checked: ReturnType<typeof check> | undefined;
      if (!command.retry) {
        if (isTransfer) {
          const fresh = await dispatch.refetch().unwrap();
          version = fresh.version;
          checked = check('post', [], eligibleGroups(fresh));
        } else {
          const fresh = await detail.refetch().unwrap();
          version = Math.max(commandVersion(), fresh.version);
          checked = check('post', eligibleLines(fresh));
        }
        if (!checked) { setConfirmed(false); return; }
      }
      const response = await command.run(() => {
        const base = { expectedVersion: version, idempotencyKey: crypto.randomUUID() };
        return kind === 'TRANSFER' ? {
          kind: 'TRANSFER', input: { id, body: { ...base, lines: checked?.transfer && 'lines' in checked.transfer ? checked.transfer.lines : [] } },
        } : {
          kind: 'RETURN', input: { kind, id, body: { ...base, note: note.trim() || undefined, evidenceIds,
            lines: checked!.rows.map(({ row, entry, quantity }) => {
              const qtyBase = quantity.value!.toFixed();
              return {
                lineId: row.id, qtyBase, qualityCode: entry.quality, locationId: entry.locationId!,
                portions: kind === 'FAILED_DELIVERY' ? receiptPortions(entry.packaging, qtyBase, entry.volume) : undefined,
              };
            }) } },
        };
      }, async (request) => {
        const result = await (request.kind === 'TRANSFER' ? receiveTransfer(request.input) : receive(request.input)).unwrap();
        if (!result?.data?.id) throw new Error('Chưa nhận được kết quả nhập kho. Hãy thử lại.');
        return result;
      });
      const receiptId = isTransfer ? response.data.id : refOf(response.data, 'goods_receipts');
      message.success('Nhập kho thành công');
      if (onDone) { setConfirmed(false); onDone(receiptId); return; }
      navigate(receiptId ? `/receipts/${encodeURIComponent(receiptId)}?kind=${kind}` : `/receipts?kind=${kind}`, { replace: true });
    } catch (failure) {
      if (failure instanceof Error) message.error(failure.message);
      if (commandConflict(failure)) {
        setConfirmed(false);
        if (!query.isFetching) void query.refetch();
      }
    } finally {
      checkingSourceRef.current = false;
      setCheckingSource(false);
    }
  };

  const persistDraft = async () => {
    if (!doc || busy) return;
    const checked = saveAttempt.retry ? undefined : check('draft');
    if (!saveAttempt.retry && !checked) return;
    try {
      await saveAttempt.run(() => ({
        path: `customer-returns/${encodeURIComponent(id)}/posting-draft`,
        body: { expectedVersion: commandVersion(), idempotencyKey: crypto.randomUUID(), note: note.trim() || undefined, evidenceIds,
          lines: checked!.rows.map(({ row, entry, quantity }) => ({ lineId: row.id, qtyBase: quantity.value!.toFixed(),
            qualityCode: entry.quality, locationId: entry.locationId })) },
      }), request => saveDraft(request).unwrap());
      void detail.refetch();
      message.success('Đã lưu nháp phiếu nhập');
    } catch (failure) {
      if (failure instanceof Error) message.error(failure.message);
      if (commandConflict(failure) && !query.isFetching) void query.refetch();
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
    className={customerReturn
      ? 'flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between'
      : 'sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t border-border-divider bg-bg-card px-4 pt-3 mobile-sticky-bar sm:flex-row sm:flex-wrap sm:items-center sm:justify-end md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:py-3'}>
    <Button variant="outline" leftIcon={customerReturn ? <ArrowLeftOutlined aria-hidden /> : <CloseOutlined />}
      className={customerReturn ? 'w-fit' : 'w-full sm:w-auto'}
      onClick={onCancel ?? goBack} disabled={busy || command.retry || saveAttempt.retry}>Quay lại</Button>
    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center md:w-auto">
      {customerReturn && doc && <Button variant="outline" className="w-full sm:w-auto" disabled={busy || command.retry || confirmed || query.isFetching || doc.hasPendingReassessment}
        onClick={() => void persistDraft()}>{saveAttempt.retry ? 'Thử lưu nháp lại' : 'Lưu nháp phiếu nhập'}</Button>}
      <Button type="primary" leftIcon={<CheckOutlined aria-hidden />} loading={busy} className="w-full sm:w-auto"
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
        <Tag color="warning">{receiptDraft ? `Nháp · ${receiptDraft.document?.documentNo}` : 'Chờ nhập kho'}</Tag>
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
        <TransferGoodsTable groups={groups} good={transferGood} locations={locations} disabled={locked} errors={goodErrors}
          onChange={(key, next) => {
            const group = groups.find(item => item.key === key)!;
            const nextGood = { ...transferGood, [key]: next };
            setEnteredGroups(previous => ({ ...previous, [key]: group }));
            setTransferGood(nextGood);
            const result = transferReceiptLines(groups, nextGood, damageRows, locations);
            if (!('errors' in result) || !result.errors.good[key]?.quantity) {
              setQuantityErrorsShown(previous => new Set([...previous].filter(item => item !== 'good-' + key)));
            }
          }} />
      ) : (
        <SourceReceiptLinesGrid kind={kind} rows={lines} entries={visibleEntries} locations={locations} disabled={locked} errors={lineErrors}
          onQuantityBlur={(lineId) => {
            const row = lines.find(item => item.id === lineId)!;
            const entry = visibleEntries[lineId] ?? initialEntry(row, kind === 'CUSTOMER_RETURN');
            setEntries(previous => ({ ...previous, [lineId]: { ...entry, quantityTouched: Boolean(sourceQuantity(row, entry).error) } }));
          }}
          onChange={(lineId, entry) => {
            const row = lines.find(item => item.id === lineId)!;
            setEnteredSources(previous => ({ ...previous, [lineId]: row }));
            if (!sourceQuantity(row, entry).error) {
              setQuantityErrorsShown(previous => new Set([...previous].filter(item => item !== lineId)));
            }
            setEntries(previous => ({ ...previous, [lineId]: {
              ...entry, quantityTouched: Boolean(lineErrors[lineId]?.quantity && sourceQuantity(row, entry).error),
            } }));
          }} />
      )}
    </Card>
    {isTransfer && groups.length > 0 && <TransferDamageSection groups={groups} rows={damageRows} locations={locations} disabled={locked} errors={damageErrors} onChange={(next) => {
        setDamageRows(next);
        const result = transferReceiptLines(groups, transferGood, next, locations);
        setQuantityErrorsShown(previous => new Set([...previous].filter(
          key => !key.startsWith('damage-') || ('errors' in result && result.errors.damage[key.slice(7)]?.quantity),
        )));
      }} />}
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
      <div className="space-y-3 py-2">
        <p>Thao tác sẽ ghi sổ phiếu và cộng hàng vào tồn kho ngay.</p>
        {customerReturn && doc && <>
          <ReturnConfirmationReferences request={doc} receipt={receiptDraft?.document}
            inspections={customerInspectionBatches(doc).flatMap(({ batch, sequence }) => {
              const selected = batch.some(record => lines.some(line => line.id === record.returnLineId
                && exactOrZero(visibleEntries[line.id]?.quantity).gt(0)));
              return selected && !doc.inspectionCorrections?.some(row => row.returnVersion === batch[0].returnVersion)
                ? [{ id: batch[0]._id, sequence }] : [];
            })} />
          <ul className="m-0 list-none divide-y divide-border-divider p-0">
            {lines.filter(row => exactOrZero(visibleEntries[row.id]?.quantity).gt(0)).map(row => {
              const line = doc.lines?.find(item => item._id === row.id);
              return <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>{line?.productNameSnapshot || row.id}{line?.lotCode && ` · ${line.lotCode}`}</span>
                <strong className="tabular-nums">{returnQuantity(visibleEntries[row.id]?.quantity, line)}</strong>
              </li>;
            })}
          </ul>
        </>}
      </div>
      {command.retry && <Alert className="mt-2" type="warning" message="Chưa xác định kết quả nhập kho. Hãy thử lại cùng lệnh." />}
    </Modal>
  </div>;
}
