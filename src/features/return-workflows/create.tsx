import { WorkflowQuantityInput } from './WorkflowQuantity';
import { InlineReturnItems, lotAllowance, quantityFromSource, sourceLineQuantity, withLot } from './InlineReturnItems';
import { useReturnQuantityDisplay } from './WorkflowQuantity';
import { isDocumentKindVisible } from '@config/salesVisibility';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  Select,
  Table,
  Typography,
  message, DetailPageSkeleton,
} from '@shared/ui';
import { type LookupFilters, type LookupRow, useWorkflowCommandMutation, useWorkflowLookupQuery, useWorkflowOptionsQuery } from './api';
import { RecordPicker, recordLabel } from './RecordPicker';
import { enteredCustomerReturnLimits, enteredSupplierReturnLimits, normalizeReturnRequestQuantity, quantityError, quantityUnits } from './quantity';
import { EvidenceFile, errorText, fileFingerprint, paths, required, ReturnPlannedDateField, createLabels, recordNames, titles, type Resource, type Values } from './workflow-ui';

function SourceLine({ name, filters, selected, onSelect, disabled, supplier }: { name: number; filters: LookupFilters; selected?: LookupRow; onSelect: (row: LookupRow) => void; disabled: boolean; supplier: boolean }) {
  const { format } = useReturnQuantityDisplay();
  const lotId = Form.useWatch([name, 'lotId']) as string | undefined;
  const sourceLot = selected?.sourceLots?.find(lot => lot.lotId === lotId);
  const availableQty = selected && sourceLot ? lotAllowance(selected, sourceLot.availableQty) : selected?.availableQty;
  const quantityName = selected?.unit && !selected.baseUnitsPerPackage ? 'Số lượng đề nghị (' + selected.unit + ')' : 'Số lượng đề nghị';
  return <section className="space-y-4 border-b border-card-border pb-4">
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      <Form.Item name={[name, supplier ? 'originLineId' : 'salesIssueLineId']} label="Dòng chứng từ nguồn" help={filters.purpose === 'customer-returns' ? (filters.salesOrderId ? 'Chọn dòng phiếu xuất thuộc yêu cầu đã chọn.' : 'Chỉ hiện phiếu xuất bán độc lập và chứng từ giao ngoài đã xác minh.') : undefined} rules={required}>
        <RecordPicker kind="sources" title="Dòng nguồn" filters={filters} disabled={disabled} onSelect={onSelect} />
      </Form.Item>
      <Form.Item name={[name, 'qtyBase']} label={quantityName} extra={selected ? `Nguồn ${quantityFromSource(selected, selected.qtyBase, format)} · còn đề nghị ${quantityFromSource(selected, availableQty ?? undefined, format)}` : undefined}
        rules={[...required, { validator: async (_, value: string) => { const error = quantityError(value, availableQty ?? undefined, false, selected?.wholeBaseUnits); if (error) throw new Error(error); } }]}><WorkflowQuantityInput label={quantityName} line={selected && { ...selected, baseUnitSnapshot: selected.unit }} disabled={!selected} /></Form.Item>
      {filters.purpose === 'customer-returns' && selected?.sourceLots && <Form.Item name={[name, 'lotId']} label="Lô hàng khách trả" rules={required}>
        <Select options={selected.sourceLots.map(lot => ({ value: lot.lotId, label: `${lot.manufacturerLot} · còn ${quantityFromSource(withLot(selected, lot.lotId), lotAllowance(selected, lot.availableQty), format)}` }))} placeholder="Chọn lô đã xuất" />
      </Form.Item>}
      {filters.purpose === 'customer-returns' && selected?.sourceLots?.length === 0 && <Alert type="warning" showIcon message="Không tìm thấy lô đã ghi nhận trong xuất kho này. Cần kiểm tra lại chứng từ nguồn trước khi tạo đề nghị." />}
      {supplier && <Form.Item name={[name, 'defectHoldId']} label="Báo cáo hàng lỗi đang giữ hàng (nếu có)"><RecordPicker kind="holds" title="Báo cáo hàng lỗi" filters={filters} disabled={!filters.balanceId} /></Form.Item>}
      {filters.purpose === 'customer-returns' && <Form.Item name={[name, 'reason']} label="Lý do trả của dòng hàng"><Input /></Form.Item>}
    </div>
  </section>;
}
function SourceItems({ filters, disabled, supplier, selectedLines, onSelect, onRemove, setDraftPending }: { setDraftPending: (pending: boolean) => void; filters: LookupFilters; disabled: boolean; supplier: boolean; selectedLines: Record<number, LookupRow>; onSelect: (index: number, row: LookupRow) => void; onRemove: (index: number) => void }) {
  const { format } = useReturnQuantityDisplay();
  const [draft] = Form.useForm();
  const [selected, setSelected] = useState<LookupRow>();
  const [error, setError] = useState('');
  useEffect(() => () => setDraftPending(false), [setDraftPending]);
  const clearDraft = () => { draft.resetFields(); setDraftPending(false); setSelected(undefined); setError(''); };
  return <Form.List name="lines" rules={[{ validator: async (_, lines) => { if (!lines?.length) throw new Error('Thêm ít nhất một dòng hàng vào danh sách.'); } }]}>{(fields, { add, remove }, { errors }) => <div className="space-y-4">
    <Typography.Title level={4}>Thêm hàng vào đề nghị</Typography.Title>
    <Form form={draft} component={false} layout="vertical" onValuesChange={() => setDraftPending(Object.values(draft.getFieldValue(0) || {}).some(value => value != null && value !== ''))}>
      <SourceLine name={0} filters={filters} disabled={disabled} supplier={supplier} selected={selected} onSelect={row => { setSelected(row); draft.setFieldValue([0, supplier ? 'originLineId' : 'salesIssueLineId'], row._id); draft.setFieldValue([0, 'qtyBase'], undefined); draft.setFieldValue([0, 'lotId'], row.sourceLots?.length === 1 ? row.sourceLots[0].lotId : undefined); setError(''); }} />
      <Button type="default" disabled={disabled} onClick={async () => {
        try {
          const values = await draft.validateFields();
          if (!selected) return;
          const chosenLot = selected.sourceLots?.find(lot => lot.lotId === values[0].lotId);
          if (selected.sourceLots && !chosenLot) { setError('Chọn lô hàng đã xuất trước khi thêm dòng.'); return; }
          const selectedRow = chosenLot ? { ...selected, lotId: chosenLot.lotId, lotCode: chosenLot.manufacturerLot, sourceAvailableQty: selected.sourceAvailableQty ?? selected.availableQty ?? undefined, availableQty: lotAllowance(selected, chosenLot.availableQty) } : selected;
          if (Object.values(selectedLines).some(row => row._id === selectedRow._id && row.lotId === selectedRow.lotId)) { setError('Dòng nguồn và lô đã có trong danh sách. Xóa dòng cũ nếu cần thay đổi lượng.'); return; }
          onSelect(fields.length, selectedRow); add({ ...values[0], [supplier ? 'originLineId' : 'salesIssueLineId']: selectedRow._id }); clearDraft();
        } catch { /* Field validation shows the input to correct. */ }
      }}>Thêm vào danh sách</Button>
      {supplier && <Button className="ms-2" variant="ghost" disabled={disabled} onClick={clearDraft}>Bỏ dòng đang nhập</Button>}
    </Form>
    {error && <Alert type="error" message={error} />}
    <Typography.Title level={4}>Danh sách hàng đề nghị</Typography.Title>
    <Table rowKey="key" pagination={false} scroll={{ x: 'max-content' }} dataSource={fields} locale={{ emptyText: 'Chưa có dòng hàng' }} columns={[
      { title: 'Nguồn hàng', render: (_, field) => selectedLines[field.name] ? recordLabel(selectedLines[field.name]) : '—' },
      ...(!supplier && filters.purpose === 'customer-returns' ? [{ title: 'Lô hàng', render: (_: unknown, field: { name: number }) => { const row = selectedLines[field.name]; return row?.sourceLots ? <Form.Item name={[field.name, 'lotId']} rules={required}><Select options={row.sourceLots.map(lot => ({ value: lot.lotId, label: `${lot.manufacturerLot} · còn ${quantityFromSource(withLot(row, lot.lotId), lotAllowance(row, lot.availableQty), format)}` }))} onChange={lotId => { const lot = row.sourceLots?.find(option => option.lotId === lotId); if (lot) onSelect(field.name, withLot(row, lot.lotId)); }} /></Form.Item> : '—'; } }] : []),
      { title: 'Số lượng đề nghị', render: (_, field) => {
        const row = selectedLines[field.name];
        return <Form.Item name={[field.name, 'qtyBase']} extra={row?.availableQty == null ? undefined : `Còn đề nghị ${quantityFromSource(row, row.availableQty, format)}`} rules={[...required, { validator: async (_, value: string) => {
          const error = quantityError(value, row?.availableQty ?? undefined, false, row?.wholeBaseUnits);
          if (error) throw new Error(error);
        } }]}><WorkflowQuantityInput label={`Số lượng phần ${field.name + 1}`} line={{ ...row, baseUnitSnapshot: row?.unit }} /></Form.Item>;
      } },
      ...(!supplier && filters.purpose === 'customer-returns' ? [{ title: 'Lý do trả', render: (_: unknown, field: { name: number }) => <Form.Item name={[field.name, 'reason']}><Input aria-label={`Lý do phần ${field.name + 1}`} /></Form.Item> }] : []),
      { title: 'Thao tác', render: (_, field) => <div className="flex gap-2">{filters.purpose === 'customer-returns' && <Button onClick={() => { const row = selectedLines[field.name]; onSelect(fields.length, row); add({ salesIssueLineId: row._id, qtyBase: '', lotId: row.lotId }); }}>Chia thêm phần</Button>}<Button danger onClick={() => { remove(field.name); onRemove(field.name); }}>Xóa dòng</Button></div> },
    ]} />
    {fields.map(field => <div key={field.key} hidden>{['originLineId', 'salesIssueLineId', 'defectHoldId'].map(key => <Form.Item key={key} name={[field.name, key]}><Input /></Form.Item>)}</div>)}
    <Form.ErrorList errors={errors} />
  </div>}</Form.List>;
}
export function WorkflowCreatePage({ resource }: { resource: Resource }) {
  const { format } = useReturnQuantityDisplay();
  const [params] = useSearchParams();
  const linkedOrderId = resource === 'customer-returns' ? params.get('salesOrderId') || undefined : undefined;
  const [initialIssue, setInitialIssue] = useState(resource === 'customer-returns' ? params.get('issueId') : null);
  const navigate = useNavigate(); const [form] = Form.useForm<Values>(); const [file, setFile] = useState<File>();
  const query = useWorkflowOptionsQuery(); const [mutate, state] = useWorkflowCommandMutation();
  const [balance, setBalance] = useState<LookupRow>(); const [selectedLines, setSelectedLines] = useState<Record<number, LookupRow>>({});
  const [supplierBalances, setSupplierBalances] = useState<Record<string, LookupRow>>({});
  const draftLines = Form.useWatch('lines', form);
  const requestLimits = resource === 'customer-returns' ? enteredCustomerReturnLimits(draftLines ?? [], selectedLines)
    : resource === 'supplier-returns' ? enteredSupplierReturnLimits(draftLines ?? [], selectedLines, supplierBalances) : undefined;
  const exceedsRequestLimit = Object.values(requestLimits ?? {}).some(limit => limit.exceeded);
  const [submitError, setSubmitError] = useState(''); const pending = useRef({ fingerprint: '', key: '' }); const [draftPending, setDraftPending] = useState(false);
  const [review, setReview] = useState<{ values: Values; draft: boolean; quantities: string[] }>();
  const [selectedOrder, setSelectedOrder] = useState(linkedOrderId);
  const [pickedOrderContact, setOrderContact] = useState<Pick<LookupRow, 'customerName' | 'customerPhone'>>();
  const warehouseId = Form.useWatch('warehouseId', form) as string | undefined;
  const supplierId = Form.useWatch('supplierId', form) as string | undefined;
  const balanceId = Form.useWatch('balanceId', form) as string | undefined;
  const sourceKind = Form.useWatch('sourceKind', form) as LookupFilters['sourceKind'] | 'MANUAL' | 'STOCKTAKE';
  const proposal = Form.useWatch('includeProposal', form) as string | undefined;
  const outcome = Form.useWatch('outcome', form) as string | undefined;
  const linkedOrderQuery = useWorkflowLookupQuery({
    kind: 'return-orders', page: 1, salesOrderId: linkedOrderId, documentId: initialIssue || undefined,
  }, { skip: !linkedOrderId });
  const linkedOrder = linkedOrderQuery.currentData?.items[0];
  const orderContact = linkedOrder || pickedOrderContact;
  const warehouseOptions = query.data?.warehouses.filter(w => !linkedOrder || linkedOrder.warehouseIds?.includes(w._id)) ?? [];
  const soleWarehouseId = warehouseOptions.length === 1 && linkedOrder ? warehouseOptions[0]._id : undefined;
  const appliedOrder = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!query.data || !linkedOrder || appliedOrder.current === linkedOrder._id) return;
    appliedOrder.current = linkedOrder._id;
    form.setFieldsValue({ warehouseId: soleWarehouseId, customerName: linkedOrder.customerName, customerPhone: linkedOrder.customerPhone });
  }, [form, linkedOrder, query.data, soleWarehouseId]);

  const permission = resource === 'defects' ? 'defect:create' : resource === 'customer-returns' ? 'customer_return:create' : resource === 'supplier-returns' ? 'supplier_return:create' : 'customer_return:inspect';
  if (query.isLoading) return <DetailPageSkeleton compact ariaLabel="Đang tải biểu mẫu…" />;
  if (!query.data) return <Alert type="error" message={errorText(query.error)} action={<Button type="default" onClick={() => query.refetch()}>Thử lại</Button>} />;
  if (!query.data.permissions.includes(permission)) return <Alert type="warning" message="Tài khoản này không có quyền tạo chứng từ này." />;
  if (linkedOrderId && !linkedOrder) {
    if (!linkedOrderQuery.currentData && !linkedOrderQuery.isError) return <DetailPageSkeleton compact ariaLabel="Đang tải chứng từ nguồn…" />;
    return <Alert type="warning" message="Không tìm thấy phiếu xuất đã ghi sổ thuộc yêu cầu mua hàng này."
      action={<Button to={paths[resource]} variant="outline">Về danh sách</Button>} />;
  }
  const firstSource = Object.values(selectedLines).at(0);
  const supplierReturn = resource === 'supplier-returns';
  const inlineReturn = resource === 'customer-returns' || supplierReturn;
  const emptyLines = inlineReturn ? [{}] : [];
  const salesOrderId = selectedOrder;
  const returnSection = 'min-w-0 space-y-4 rounded-md border border-border-divider bg-bg-card p-4 sm:p-6';
  const sourceLocked = supplierReturn && (draftLines ?? []).some((line: Record<string, string>) => Boolean(line.balanceId));
  const hasStoreLine = (draftLines ?? []).some((line: Record<string, string>) => supplierBalances[line.balanceId]?.ownerType === 'STORE');
  const sourceStep = !warehouseId || !supplierId ? 'Chọn kho và nhà cung cấp để tìm hàng.' : undefined;
  const filters: LookupFilters = { purpose: resource, warehouseId, supplierId };
  if (resource === 'customer-returns') {
    if (salesOrderId) filters.salesOrderId = salesOrderId;
    else filters.withoutSalesOrder = 'true';
    if (initialIssue) filters.documentId = initialIssue;
  }
  const resetLines = () => {
    form.setFieldsValue({ lines: emptyLines, sourceLineId: undefined, customerName: linkedOrder?.customerName, customerPhone: linkedOrder?.customerPhone });
    setSelectedLines({});
    setSupplierBalances({});
    setOrderContact(undefined);
  };
  const updateSources = (next: Record<number, LookupRow>) => {
    setSelectedLines(next);
    if (resource !== 'customer-returns') return;
    const nextSource = Object.values(next).at(0);
    if (firstSource?._id === nextSource?._id) return;
    const currentPhone = form.getFieldValue('customerPhone');
    const previousPhone = orderContact?.customerPhone || firstSource?.customerPhone;
    form.setFieldsValue({
      customerName: orderContact?.customerName || nextSource?.customerName || (firstSource?.customerName ? undefined : form.getFieldValue('customerName')),
      customerPhone: currentPhone === undefined || currentPhone === previousPhone
        ? orderContact?.customerPhone || nextSource?.customerPhone : currentPhone,
    });
  };
  const selectSource = (index: number, row?: LookupRow) => {
    const next = { ...selectedLines };
    if (row) next[index] = row;
    else delete next[index];
    updateSources(next);
  };
  const removeSource = (index: number) => {
    updateSources(Object.fromEntries(Object.entries(selectedLines)
      .filter(([key]) => Number(key) !== index)
      .map(([key, row]) => [Number(key) > index ? Number(key) - 1 : Number(key), row])));
  };
  const submit = async (values: Values, saveDraft = false, confirmed = false) => {
    setSubmitError('');
    try {
      if (draftPending) throw new Error('Nhấn Thêm vào danh sách để lưu dòng hàng đang nhập trước khi tạo đề nghị.');
      const fingerprint = JSON.stringify({ values, salesOrderId, saveDraft }) + (file ? await fileFingerprint(file) : '');
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      let body: unknown;
      if (resource === 'defects') {
        if (!file) throw new Error('Chọn chứng cứ kiểm tra trước khi gửi.');
        const payload = { idempotencyKey: pending.current.key, warehouseId, balanceId, quantity: values.quantity, sourceKind, reason: values.note,
          ...(!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && { sourceLineId: values.sourceLineId }), ...(sourceKind === 'STOCKTAKE' && { stocktakeId: values.stocktakeId }),
          ...(proposal === 'yes' && sourceKind !== 'STOCKTAKE' && { disposition: { outcome: values.outcome, quantity: values.quantity, reason: values.note, ...(values.outcome !== 'SCRAP' && { targetQuality: values.targetQuality }) } }) };
        const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data;
      } else {
        const enteredLines = (values.lines || []).map((line, index) => {
          if (!inlineReturn) return line;
          const { qtyBase, error } = normalizeReturnRequestQuantity(line.enteredQty, line.enteredUnit, selectedLines[index]);
          if (error) throw new Error(error);
          return { ...line, qtyBase };
        });
        if (supplierReturn && new Set(values.lines?.map(line => line.originLineId)).size !== values.lines?.length)
          throw new Error('Mỗi dòng chứng từ nguồn chỉ được chọn một lần.');
        if (supplierReturn && Object.values(enteredSupplierReturnLimits(enteredLines, selectedLines, supplierBalances)).some(limit => limit.exceeded))
          throw new Error('Tổng lượng đề nghị vượt tồn khả dụng theo lô và vị trí.');
        const checkedSources = new Set<string>();
        for (const selected of Object.values(selectedLines)) {
          const key = `${selected._id}:${selected.lotId || ''}`;
          if (checkedSources.has(key)) continue;
          checkedSources.add(key);
          const total = enteredLines.filter((line, lineIndex) => (line.originLineId || line.salesIssueLineId) === selected._id && (supplierReturn || (line.lotId || '') === (selected.lotId || '')) && selectedLines[lineIndex]?.lotId === selected.lotId).reduce((sum, line) => sum + (quantityUnits(line.qtyBase) ?? 0n), 0n);
          if (total > (quantityUnits(selected.availableQty || '') ?? 0n)) throw new Error(selected.sourceLots ? 'Tổng các phần vượt lượng nguồn hoặc lô còn được đề nghị.' : 'Tổng các phần vượt lượng nguồn còn được đề nghị.');
        }
        const checkedSourceTotals = new Set<string>();
        for (const selected of Object.values(selectedLines)) {
          const key = selected._id;
          if (checkedSourceTotals.has(key)) continue;
          checkedSourceTotals.add(key);
          const total = enteredLines.filter((line, lineIndex) => (line.originLineId || line.salesIssueLineId) === selected._id && selectedLines[lineIndex]?._id === selected._id).reduce((sum, line) => sum + (quantityUnits(line.qtyBase) ?? 0n), 0n);
          if (total > (quantityUnits(selected.sourceAvailableQty || selected.availableQty || '') ?? 0n)) throw new Error('Tổng các phần vượt lượng nguồn còn được đề nghị.');
        }
        const lines = enteredLines.map((line, index) => {
          const selected = selectedLines[index];
          if (!selected || selected._id !== (line.originLineId || line.salesIssueLineId) || (selected.sourceLots && selected.lotId !== line.lotId)) throw new Error('Chọn lại dòng nguồn hoặc lô sau khi đổi kho hoặc đối tác.');
          if (resource === 'customer-returns' && (selected.salesOrderId || undefined) !== salesOrderId) throw new Error('Chọn yêu cầu mua hàng tương ứng trước khi chọn phiếu xuất bán.');
          return resource === 'supplier-returns' ? { originLineId: line.originLineId, balanceId: line.balanceId, qtyBase: line.qtyBase, ...(line.defectHoldId && { defectHoldId: line.defectHoldId }) }
            : { ...(selected.sourceKind === 'HISTORICAL' ? { historicalExternalLineId: line.salesIssueLineId } : { salesIssueLineId: line.salesIssueLineId }), ...(resource === 'customer-returns' && selected.sourceLots && { lotId: line.lotId }), qtyBase: line.qtyBase, ...(resource === 'customer-returns' && { reason: line.reason || values.note, plannedDate: line.plannedDate || undefined }) };
        });
        const customerPhone = typeof values.customerPhone === 'string' ? values.customerPhone.trim() : undefined;
        const overlap = Object.values(selectedLines).some(source => Number(source.returnAllowance?.claimedQty) > 0 ||
          source.sourceLots?.some(lot => lot.lotId === source.lotId && Number(lot.claimedQty) > 0)) ||
          (supplierReturn && enteredLines.some(line => {
            const stock = line.balanceId && supplierBalances[line.balanceId];
            return stock && Number(stock.quantityBase) > Number(stock.availableQty);
          }));
        if (inlineReturn && !confirmed && (!saveDraft || overlap)) {
          setReview({ values, draft: saveDraft, quantities: lines.map(line => line.qtyBase) });
          return;
        }
        const payload = { warehouseId, ...(saveDraft && { saveDraft: true }), idempotencyKey: pending.current.key, lines, note: values.note, ...(supplierReturn && typeof values.plannedDate === 'string' && values.plannedDate && { plannedDate: values.plannedDate }), ...(resource === 'customer-returns' && { customerName: values.customerName, ...(salesOrderId && { salesOrderId }), customerPhone }), ...(resource === 'supplier-returns' && { supplierId, inspectionRequired: true, ...(hasStoreLine && typeof values.stocktakeId === 'string' && { relatedStocktakeId: values.stocktakeId }) }) };
        if (resource === 'failed-deliveries') { if (!file) throw new Error('Chọn chứng cứ giao thất bại trước khi gửi.'); const data = new FormData(); data.append('payload', JSON.stringify(payload)); data.append('file', file); body = data; } else body = payload;
      }
      const result = await mutate({ path: resource, body }).unwrap();
      const id = result.data?.id || result.data?.documentId || result.data?._id;
      message.success(saveDraft ? 'Đã lưu nháp' : `Đã tạo ${recordNames[resource]}`); navigate(id ? `${paths[resource]}/${id}` : paths[resource]);
    } catch (error) { setSubmitError(errorText(error)); }
  };
  return (
    <PageContainer>
      <PageHeader
        title={createLabels[resource]}
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, createLabels[resource]]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button to={paths[resource]} variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />}>Quay lại</Button>
      </div>
        <Form
          form={form}
          layout="vertical"
          className={inlineReturn ? 'flex min-w-0 flex-col gap-6' : 'flex min-w-0 flex-col gap-6 rounded-xl border border-border-divider bg-bg-card p-6'}
          disabled={state.isLoading}
          onFinish={values => void submit(values)}
          initialValues={{ sourceKind: 'MANUAL', includeProposal: 'no', lines: emptyLines }}
          scrollToFirstError
          onValuesChange={(changed) => {
            setSubmitError('');
            if ('warehouseId' in changed || 'supplierId' in changed) {
              if (!linkedOrder) {
                if (warehouseId) setSelectedOrder(undefined);
                setInitialIssue(null);
              }
              form.setFieldsValue({ balanceId: undefined, stocktakeId: undefined });
              setBalance(undefined);
              resetLines();
            }
            if ('balanceId' in changed) {
              setBalance(undefined);
              resetLines();
              form.setFieldValue('quantity', undefined);
            }
            if ('sourceKind' in changed) form.setFieldsValue({ sourceLineId: undefined, stocktakeId: undefined });
          }}
        >
          <section className={inlineReturn ? returnSection : 'space-y-4'}>
          <Typography.Title level={4} className={inlineReturn ? 'm-0! border-b border-border-divider pb-3' : 'mb-4'}>
            {inlineReturn ? 'Thông tin chung' : 'Nguồn hàng'}
          </Typography.Title>
          <div className={`grid min-w-0 grid-cols-1 gap-4 ${supplierReturn ? 'sm:grid-cols-2 lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
            <Form.Item name="warehouseId" label={supplierReturn ? 'Kho xuất' : 'Kho xử lý'} rules={required}>
              <Select
                allowClear
                disabled={sourceLocked || state.isLoading || Boolean(soleWarehouseId)}
                options={warehouseOptions.map((w) => ({ value: w._id, label: `${w.code}, ${w.name}` }))}
              />
            </Form.Item>
            {resource === 'customer-returns' && <>
              <Form.Item label="Yêu cầu mua hàng của khách (trong hệ thống)">
                <RecordPicker key={warehouseId} kind="return-orders" title="Yêu cầu mua hàng" filters={{ warehouseId }} disabled={!warehouseId || Boolean(linkedOrder)}
                  value={selectedOrder} selectedRow={linkedOrder}
                  onChange={id => { setSelectedOrder(id); setInitialIssue(null); resetLines(); }}
                  onSelect={({ customerName, customerPhone }) => {
                    setOrderContact({ customerName, customerPhone });
                    form.setFieldsValue({ customerName, customerPhone });
                  }} />
              </Form.Item>
              <Form.Item name="customerName" label="Tên khách hàng" rules={required}>
                <Input disabled={Boolean(orderContact?.customerName || firstSource?.customerName)} />
              </Form.Item>
              <Form.Item name="customerPhone" label="Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)" rules={[{ max: 30 }]}>
                <Input type="tel" maxLength={30} />
              </Form.Item>
              <p className="text-sm text-text-secondary lg:col-span-2">Thông tin khách hàng được điền từ yêu cầu mua hàng hoặc phiếu xuất đã chọn. Bạn có thể bổ sung thông tin còn thiếu.</p>
              {linkedOrder && <p className="text-sm text-text-secondary lg:col-span-2">{initialIssue
                ? 'Chỉ chọn dòng hàng từ phiếu xuất đã mở.'
                : 'Chọn dòng hàng từ các phiếu xuất của yêu cầu này trong cùng kho.'}</p>}
            </>}
            {resource === 'supplier-returns' && (
              <Form.Item name="supplierId" label="Nhà cung cấp" rules={required}>
                <RecordPicker kind="suppliers" title="Nhà cung cấp" disabled={sourceLocked || state.isLoading} />
              </Form.Item>
            )}
            {supplierReturn && <ReturnPlannedDateField supplier />}
            {resource === 'defects' && (
              <Form.Item name="balanceId" label="Hàng tồn để xử lý (theo lô và vị trí)" rules={required}>
                <RecordPicker
                  key={`${warehouseId}-${supplierId}`}
                  kind="balances"
                  title="Hàng tồn"
                  filters={{ purpose: resource, warehouseId, supplierId }}
                  disabled={state.isLoading || !warehouseId}
                  onSelect={(row) => {
                    setBalance(row);
                    resetLines();
                    form.setFieldsValue({ quantity: undefined });
                  }}
                />
              </Form.Item>
            )}
          </div>
          {sourceLocked && <p className="text-sm text-text-secondary">Bỏ chọn hàng tồn ở các dòng để đổi kho hoặc nhà cung cấp.</p>}
          </section>
          {resource === 'defects' ? (
            <>
              <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                <Form.Item
                  name="quantity"
                  label={`Số lượng nghi lỗi${balance?.unit ? ` (${balance.unit})` : ''}`}
                  rules={[
                    ...required,
                    {
                      validator: async (_, value: string) => {
                        const error = quantityError(value, balance?.qtyBase ?? undefined, false, balance?.wholeBaseUnits);
                        if (error) throw new Error(error);
                      },
                    },
                  ]}
                >
                  <WorkflowQuantityInput label="Số lượng nghi lỗi" line={balance && { ...balance, baseUnitSnapshot: balance.unit }} disabled={!balance} />
                </Form.Item>
                <Form.Item name="sourceKind" label="Nguồn phát hiện" rules={required}>
                  <Select
                    options={['MANUAL', 'STOCKTAKE', 'RECEIPT', 'ISSUE', 'TRANSFER', 'CUSTOMER_RETURN'].map(
                      (value, i) => ({
                        value,
                        label: [
                          'Kiểm tra tại kho',
                          'Kiểm kê đang khóa',
                          'Phiếu nhập',
                          'Phiếu xuất',
                          'Nhận điều chuyển',
                          'Nhận khách trả',
                        ][i],
                      })
                    ).filter(option => isDocumentKindVisible(option.value))}
                  />
                </Form.Item>
                {!['MANUAL', 'STOCKTAKE'].includes(sourceKind || '') && (
                  <Form.Item name="sourceLineId" label="Dòng chứng từ nguồn cùng lô" rules={required}>
                    <RecordPicker
                      key={`${balanceId}-${sourceKind}`}
                      kind="sources"
                      title="Dòng nguồn"
                      filters={{
                        purpose: 'defects',
                        warehouseId,
                        lotId: balance?.lotId,
                        sourceKind: sourceKind as LookupFilters['sourceKind'],
                      }}
                      disabled={!balance}
                    />
                  </Form.Item>
                )}
                {sourceKind === 'STOCKTAKE' && (
                  <Form.Item name="stocktakeId" label="Phiên kiểm kê đang khóa" rules={required}>
                    <RecordPicker
                      kind="stocktakes"
                      title="Phiên kiểm kê"
                      filters={{ warehouseId, balanceId }}
                      disabled={!balanceId}
                    />
                  </Form.Item>
                )}
              </div>
              {sourceKind !== 'STOCKTAKE' && (
                <>
                  <Form.Item name="includeProposal" label="Đề xuất xử lý">
                    <Select
                      options={[
                        { value: 'no', label: 'Chỉ ghi nhận và chặn hàng; đề xuất sau' },
                        { value: 'yes', label: 'Lập đề xuất cùng báo cáo này' },
                      ]}
                    />
                  </Form.Item>
                  {proposal === 'yes' && (
                    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                      <Form.Item name="outcome" label="Hướng xử lý đề xuất" rules={required}>
                        <Select
                          options={[
                            { value: 'SCRAP', label: 'Hủy hàng' },
                            { value: 'REGRADE', label: 'Đổi phẩm cấp' },
                            { value: 'RELEASE', label: 'Giải phóng hàng' },
                          ]}
                        />
                      </Form.Item>
                      {outcome && outcome !== 'SCRAP' && (
                        <Form.Item name="targetQuality" label="Phẩm cấp đích" rules={required}>
                          <Select
                            options={['GOOD', 'DAMAGED', 'BLOCKED'].map((value) => ({
                              value,
                              label: { GOOD: 'Tốt', DAMAGED: 'Hỏng', BLOCKED: 'Bị chặn' }[value],
                            }))}
                          />
                        </Form.Item>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <section className="space-y-4">
            {supplierReturn && sourceStep && <Alert type="info" showIcon message={sourceStep} />}
            {inlineReturn ? <InlineReturnItems
              key={JSON.stringify([warehouseId, supplierId, balanceId, selectedOrder])}
              filters={filters} supplier={supplierReturn} selectedLines={selectedLines} requestLimits={requestLimits}
              disabled={state.isLoading || !warehouseId || (supplierReturn && !supplierId)}
              onSelect={selectSource} onRemove={removeSource}
              balances={supplierBalances} onSelectBalance={row => setSupplierBalances(previous => ({ ...previous, [row._id]: row }))}
            /> : <SourceItems
              key={warehouseId}
              setDraftPending={setDraftPending} filters={filters} supplier={false} selectedLines={selectedLines}
              disabled={state.isLoading || !warehouseId} onSelect={selectSource} onRemove={removeSource}
            />}
            </section>
          )}
          <section className={inlineReturn ? returnSection : 'flex min-w-0 flex-col gap-4'}>
            {supplierReturn && <Typography.Title level={4} className="m-0! border-b border-border-divider pb-3">Ghi chú và chứng từ</Typography.Title>}
            {supplierReturn && hasStoreLine && query.data.permissions.includes('stocktake:read') && (
              <Form.Item name="stocktakeId" label="Chứng từ kiểm kê liên quan" preserve={false}>
                <RecordPicker kind="stocktakes" title="Chứng từ kiểm kê liên quan" filters={{ warehouseId, purpose: 'supplier-returns' }} />
              </Form.Item>
            )}
            <Form.Item name="note" label="Lý do / ghi chú chung" rules={required}>
              <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} style={{ resize: 'none' }} />
            </Form.Item>
            {['defects', 'failed-deliveries'].includes(resource) && (
              <Form.Item label="Chứng cứ" required>
                <EvidenceFile value={file} onChange={setFile} />
              </Form.Item>
            )}
            {submitError && !review && <Alert type="error" showIcon message={submitError} />}
            <div className="flex flex-col gap-2 border-t border-border-divider pt-4 min-[769px]:flex-row min-[769px]:flex-wrap">
              <Button
                className="w-full min-[769px]:w-auto"
                type={supplierReturn ? 'primary' : undefined}
                htmlType="submit"
                loading={state.isLoading}
                disabled={exceedsRequestLimit}
              >
                {resource === 'defects'
                  ? 'Ghi nhận và chặn hàng'
                  : resource === 'failed-deliveries'
                    ? 'Ghi nhận giao thất bại'
                    : (resource === 'customer-returns' || supplierReturn) ? 'Gửi chủ cửa hàng duyệt' : 'Tạo đề nghị'}
              </Button>
              {inlineReturn && <Button variant="outline" loading={state.isLoading} disabled={exceedsRequestLimit}
                onClick={() => void form.validateFields().then(values => submit(values, true), () => undefined)}>
                Lưu nháp
              </Button>}
              <Button to={paths[resource]} className="w-full min-[769px]:w-auto" variant="outline">
                Về danh sách
              </Button>
            </div>
          </section>
        </Form>
        <Modal title={review?.draft ? 'Kiểm tra trước khi lưu nháp' : 'Kiểm tra trước khi gửi'} open={Boolean(review)}
          confirmLoading={state.isLoading} okText={review?.draft ? 'Xác nhận lưu nháp' : 'Xác nhận gửi'}
          cancelText="Quay lại" onCancel={() => { if (!state.isLoading) setReview(undefined); }}
          onOk={() => { if (review) void submit(review.values, review.draft, true); }}>
          {review?.quantities.map((qty, index) => {
            const source = selectedLines[index];
            if (!source) return null;
            const stock = supplierBalances[review.values.lines?.[index]?.balanceId || ''];
            return <div key={index} className="border-b border-border-divider py-2">
              <strong>{[source.documentNo, source.manufacturerLot, source.productNameSnapshot || source.name].filter(Boolean).join(' · ')}</strong>
              <div>Lần này {quantityFromSource(source, qty, format)} · Còn theo nguồn {quantityFromSource(source, source.availableQty ?? undefined, format)}</div>
              {!supplierReturn && review.values.lines?.[index]?.plannedDate && <div>Ngày dự kiến mang đến {review.values.lines[index].plannedDate.split('-').reverse().join('/')}</div>}
              {source.returnAllowance && <div>Theo nguồn {sourceLineQuantity(source, source.returnAllowance.basisQty, format)} · Đã dùng hạn mức {sourceLineQuantity(source, source.returnAllowance.claimedQty, format)}</div>}
              {supplierReturn && stock?.quantityBase != null && <div>{stock.locationCode && `${stock.locationCode} · `}Tồn vật lý {quantityFromSource(source, stock.quantityBase, format)} · Tồn khả dụng {quantityFromSource(source, stock.availableQty ?? undefined, format)}</div>}
            </div>;
          })}
          {submitError && <Alert type="error" showIcon message={submitError} />}
        </Modal>
    </PageContainer>
  );
}
