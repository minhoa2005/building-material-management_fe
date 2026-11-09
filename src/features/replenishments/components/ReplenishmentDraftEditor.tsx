import { useRef, useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, Checkbox, Form, Input, Select, message } from '@shared/ui';
import {
  useGetReplenishmentOptionsQuery, useCreateReplenishmentMutation,
  useUpdateReplenishmentMutation, useEvaluateReplenishmentMutation, useGetReplenishmentLotOptionsInfiniteQuery,
} from '../api/replenishmentsApi';
import type { CreateReplenishmentInput, CreateReplenishmentLineInput, ReplenishmentEvaluation, ReplenishmentSourceInput, UpdateReplenishmentInput } from '../replenishmentTypes';
import { replenishmentDateInput } from './replenishmentUtils';

interface DraftLine extends CreateReplenishmentLineInput { id?: string; sourceChoice?: string }
interface DraftValues { warehouseId: string; neededOn: string; triggerReason: string; note?: string; lines: DraftLine[] }
interface Props {
  initialData?: DraftValues & { id: string; version: number };
  onSaved: (result: { id: string; status: string }) => void;
  onCancel: () => void;
}
interface PendingSave { payload: CreateReplenishmentInput | UpdateReplenishmentInput; update: boolean }
interface RequestError { status?: number | string; data?: { message?: string; code?: string; details?: { latestEvaluations?: ReplenishmentEvaluation[] } } }
const localDate = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
const sourceChoice = (source?: ReplenishmentSourceInput) => source?.documentId
  ? `${source.documentType || 'stocktakes'}:${source.documentId}:${source.itemId || ''}`
  : source?.triggerType || 'MANUAL_OTHER';

function ReplenishmentLotSelect({ productId, warehouseId, requestId, allowed, ...field }: {
  productId?: string;
  warehouseId?: string;
  requestId?: string;
  allowed: boolean;
  value?: string;
  onChange?: (value?: string) => void;
  id?: string;
}) {
  const skip = !allowed || !productId || !warehouseId;
  const lots = useGetReplenishmentLotOptionsInfiniteQuery(
    { productId: productId ?? '', warehouseId: warehouseId ?? '', requestId },
    { skip },
  );
  const options = lots.currentData?.pages.flatMap(({ data }) => data.items.map(lot => ({
    value: lot.id, label: lot.manufacturerLot,
  }))) ?? [];
  return <Select {...field} allowClear disabled={skip} loading={lots.isFetching}
    options={options} status={lots.isError ? 'error' : undefined}
    notFoundContent={lots.isError ? 'Không thể tải lô trong phạm vi đã chọn' : undefined}
    onPopupScroll={({ currentTarget }) => {
      if (lots.hasNextPage && !lots.isFetching && currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 32) {
        void lots.fetchNextPage();
      }
    }} />;
}

export function ReplenishmentDraftEditor({ initialData, onSaved, onCancel }: Props) {
  const authorized = useHasPermission(initialData ? 'replenishment_request:update' : 'replenishment_request:create');
  const canRead = useHasPermission('replenishment_request:read');
  const canEvaluate = authorized && (!initialData || canRead);
  const [form] = Form.useForm<DraftValues>();
  const [error, setError] = useState('');
  const [evaluations, setEvaluations] = useState<ReplenishmentEvaluation[]>([]);
  const [reviewNeeded, setReviewNeeded] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<PendingSave | null>(null);
  const busy = useRef(false);
  const { data: options, isLoading: loadingOptions } = useGetReplenishmentOptionsQuery(
    { mode: 'CREATE', requestId: initialData?.id }, { skip: !authorized },
  );
  const [create, { isLoading: creating }] = useCreateReplenishmentMutation();
  const [update, { isLoading: updating }] = useUpdateReplenishmentMutation();
  const [evaluate, { isLoading: evaluating }] = useEvaluateReplenishmentMutation();
  const saving = creating || updating;
  const products = options?.data?.products || [];
  const sources = options?.data?.sources || [];
  const lines: DraftLine[] = Form.useWatch('lines', form) || [];
  const warehouseId = Form.useWatch('warehouseId', form);

  const invalidateEvaluation = () => { setEvaluations([]); setReviewNeeded(false); };
  const sourceFor = (line: DraftLine): ReplenishmentSourceInput => {
    if (line.source && (line.sourceChoice === undefined || line.sourceChoice === sourceChoice(line.source))) {
      const {triggerType, documentType, documentId, itemId, version} = line.source;
      return {triggerType, ...(documentType && {documentType}), ...(documentId && {documentId}), ...(itemId && {itemId}), ...(version && {version})};
    }
    if (line.sourceChoice === 'MANUAL_OTHER') return { triggerType: 'MANUAL_OTHER' };
    if (line.sourceChoice === 'STOCK_THRESHOLD') return { triggerType: 'STOCK_THRESHOLD' };
    const selected = sources.flatMap(doc => doc.items.map(item => ({ doc, item }))).find(({doc, item}) => `${doc.documentType}:${doc.id}:${doc.documentType === 'stocktakes' ? '' : item.id}` === line.sourceChoice);
    if (!selected) throw new Error('Nguồn đã chọn không còn khả dụng. Chọn lại nguồn và kiểm tra trước khi lưu.');
    const {doc, item} = selected;
    return { triggerType: doc.documentType === 'stocktakes' ? 'STOCKTAKE_LOW_STOCK' : 'SALES_SHORTAGE',
      documentType: doc.documentType, documentId: doc.id,
      ...(doc.documentType !== 'stocktakes' && { itemId: item.id }), version: doc.version };
  };
  const captureError = (cause: unknown) => {
    const failure = cause as RequestError;
    setError(failure.data?.message || 'Không thể xử lý yêu cầu. Kiểm tra kết nối và thử lại.');
    const latest = failure.data?.details?.latestEvaluations;
    if (failure.data?.code === 'ERR-RR-409-004' && latest?.length) {
      setEvaluations(latest); setReviewNeeded(true);
    }
    return failure;
  };
  const handleEvaluate = async () => {
    if (!canEvaluate || busy.current || uncertain) return;
    busy.current = true; setError('');
    try {
      const values = await form.validateFields(['warehouseId', 'neededOn']);
      const current = form.getFieldValue('lines') as DraftLine[];
      if (!current?.length || current.some(line => !line.productId)) { setError('Chọn sản phẩm và nguồn cho từng dòng trước khi kiểm tra.'); return; }
      const response = await evaluate({ warehouseId: values.warehouseId, neededOn: values.neededOn,
        ...(initialData && { requestId: initialData.id }), lines: current.map(line => ({ productId: line.productId, source: sourceFor(line) })) }).unwrap();
      setEvaluations(response.data); setReviewNeeded(true);
    } catch (cause) { captureError(cause); }
    finally { busy.current = false; }
  };
  const handleSave = async (submit: boolean) => {
    if (!canEvaluate || busy.current) return;
    busy.current = true; setError('');
    try {
      if (!pending.current) {
        const values = await form.validateFields();
        if (reviewNeeded || evaluations.length !== values.lines.length) { setError('Kiểm tra nguồn và xác nhận kết quả đánh giá trước khi lưu.'); return; }
        const payloadLines = values.lines.map((line, index) => {
          const evaluation = evaluations[index];
          if (evaluation.warningRequired && (!line.independentNeedConfirmed || !line.independentNeedReason?.trim())) throw new Error(`Dòng ${index + 1}: cần xác nhận nhu cầu độc lập và giải trình.`);
          return { ...(line.id && { id: line.id }), productId: line.productId, enteredUnit: line.enteredUnit,
            ...(line.lotId && { lotId: line.lotId }), enteredQty: String(line.enteredQty), reasonNote: line.reasonNote.trim(),
            source: sourceFor(line), evaluationKey: evaluation.evaluationKey,
            ...(line.independentNeedConfirmed && { independentNeedConfirmed: true }),
            ...(line.independentNeedReason?.trim() && { independentNeedReason: line.independentNeedReason.trim() }),
            ...(line.quantityAdjustmentReason?.trim() && { quantityAdjustmentReason: line.quantityAdjustmentReason.trim() }) };
        });
        const common = { warehouseId: values.warehouseId, neededOn: values.neededOn, triggerReason: values.triggerReason.trim(), note: values.note?.trim(), lines: payloadLines };
        pending.current = initialData ? { update: true, payload: { ...common, id: initialData.id, expectedVersion: initialData.version, operationKey: crypto.randomUUID() } }
          : { update: false, payload: { ...common, creationKey: crypto.randomUUID(), action: submit ? 'SUBMIT' : 'SAVE_DRAFT' } };
      }
      const request = pending.current;
      const response = request.update ? await update(request.payload as UpdateReplenishmentInput).unwrap()
        : await create(request.payload as CreateReplenishmentInput).unwrap();
      pending.current = null; setUncertain(false);
      message.success('Đã lưu yêu cầu bổ sung.');
      onSaved({ id: response.data.id, status: response.data.workflowStatus });
    } catch (cause) {
      if (cause instanceof Error) setError(cause.message);
      else {
        const failure = captureError(cause);
        const unknownOutcome = !failure.status || typeof failure.status === 'string' || failure.status >= 500;
        setUncertain(unknownOutcome && pending.current !== null);
        if (!unknownOutcome) pending.current = null;
      }
    } finally { busy.current = false; }
  };

  if (!canEvaluate) return <Alert type="warning" showIcon message="Bạn không có đủ quyền để lập hoặc sửa yêu cầu bổ sung." />;

  return <Form form={form} layout="vertical" disabled={saving || uncertain} onValuesChange={changed => {
    const changedLines = changed.lines || [];
    if ('warehouseId' in changed || 'neededOn' in changed || changedLines.some(line => line && ['productId', 'sourceChoice', 'enteredUnit', 'lotId'].some(key => key in line))) invalidateEvaluation();
  }} initialValues={initialData ? { ...initialData, neededOn: replenishmentDateInput(initialData.neededOn), lines: initialData.lines.map(line => ({ ...line, sourceChoice: sourceChoice(line.source) })) }
    : { neededOn: localDate(), lines: [{ sourceChoice: 'MANUAL_OTHER' }] }} className="space-y-6">
    {error && <Alert type="error" message={error} showIcon />}
    {uncertain && <Alert type="warning" message="Chưa xác định được kết quả lần lưu. Giữ nguyên biểu mẫu và thử lại đúng lần gửi này." showIcon />}
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-text-main">Thông tin yêu cầu</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        <Form.Item name="warehouseId" label="Kho nhận hàng" rules={[{ required: true, message: 'Chọn kho nhận hàng.' }]}>
          <Select loading={loadingOptions} options={(options?.data?.warehouses || []).map(w => ({ value: w.id, label: `${w.name} (${w.code})` }))} />
        </Form.Item>
        <Form.Item name="neededOn" label="Ngày cần hàng" rules={[{ required: true, message: 'Chọn ngày cần hàng.' }]}><Input type="date" /></Form.Item>
      </div>
      <Form.Item name="triggerReason" label="Lý do bổ sung chung" rules={[{ required: true, whitespace: true, message: 'Nhập lý do bổ sung.' }, { max: 200 }]}><Input.TextArea rows={2} maxLength={200} /></Form.Item>
      <Form.Item name="note" label="Ghi chú nội bộ"><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
    </section>
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-text-main">Mặt hàng và nguồn nhu cầu</h3>
      <p className="text-sm text-text-secondary">Chọn nguồn cho từng dòng. Kiểm tra chỉ đọc dữ liệu; yêu cầu chỉ được tạo khi lưu.</p>
      <Form.List name="lines">{(fields, { add, remove }) => <div className="space-y-6">{fields.map((field, index) => {
        const line = lines[index];
        const product = products.find(p => p.id === line?.productId);
        const assessment = evaluations[index];
        const sourceOptions = [...new Map(sources.flatMap(doc => doc.items.filter(item => item.productId === line?.productId).map(item => ({ value: `${doc.documentType}:${doc.id}:${doc.documentType === 'stocktakes' ? '' : item.id}`, label: `${doc.documentNo || doc.id} · ${item.label}` }))).map(option => [option.value, option])).values()];
        return <section key={field.key} className="space-y-4 border-t border-border-divider pt-4">
          <div className="flex items-center justify-between gap-4"><h4 className="font-semibold">Mặt hàng {index + 1}</h4>{fields.length > 1 && <Button variant="ghost" aria-label={`Xóa mặt hàng ${index + 1}`} leftIcon={<DeleteOutlined />} onClick={() => { remove(field.name); invalidateEvaluation(); }}>Xóa dòng</Button>}</div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Form.Item name={[field.name, 'productId']} label="Sản phẩm" rules={[{ required: true, message: 'Chọn sản phẩm.' }]}><Select showSearch optionFilterProp="label" loading={loadingOptions}
              onChange={() => { form.setFieldValue(['lines', field.name, 'enteredUnit'], undefined); form.setFieldValue(['lines', field.name, 'lotId'], undefined); form.setFieldValue(['lines', field.name, 'sourceChoice'], 'MANUAL_OTHER'); }}
              options={products.map(p => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} /></Form.Item>
            <Form.Item name={[field.name, 'sourceChoice']} label="Nguồn nhu cầu" rules={[{ required: true, message: 'Chọn nguồn nhu cầu.' }]}><Select disabled={!line?.productId} options={[{ value: 'MANUAL_OTHER', label: 'Nhu cầu khác có giải trình' }, { value: 'STOCK_THRESHOLD', label: 'Bổ sung theo ngưỡng tồn' }, ...sourceOptions]} /></Form.Item>
            <Form.Item name={[field.name, 'enteredUnit']} label="Đơn vị nhập" rules={[{ required: true, message: 'Chọn đơn vị.' }]}><Select options={[...new Set([product?.baseUnit, 'BOX', 'M2'].filter((v): v is string => Boolean(v)))].map(value => ({ value, label: value }))} /></Form.Item>
            <Form.Item name={[field.name, 'lotId']} label="Lô và quy cách thùng" rules={line?.enteredUnit === 'BOX' ? [{ required: true, message: 'Chọn lô để xác định số viên mỗi thùng.' }] : []}>
              <ReplenishmentLotSelect productId={line?.productId} warehouseId={warehouseId} requestId={initialData?.id} allowed={authorized} />
            </Form.Item>
            <Form.Item name={[field.name, 'enteredQty']} label="Số lượng yêu cầu" rules={[{ required: true, message: 'Nhập số lượng.' }, { pattern: /^(?:[1-9]\d*|0)(?:\.\d{1,6})?$/, message: 'Nhập số dương, tối đa 6 số lẻ.' }, { validator: (_, value) => /^0(?:\.0+)?$/.test(String(value)) ? Promise.reject(new Error('Số lượng phải lớn hơn 0.')) : Promise.resolve() }]}><Input inputMode="decimal" /></Form.Item>
          </div>
          <Form.Item name={[field.name, 'reasonNote']} label="Lý do cho dòng này" rules={[{ required: true, whitespace: true, message: 'Nhập lý do cho dòng.' }, { max: 2000 }]}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          <Form.Item name={[field.name, 'quantityAdjustmentReason']} label="Giải trình nếu lượng đề nghị khác lượng gợi ý"><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          {assessment && <div className="space-y-3 bg-bg-neutral p-4" aria-live="polite">
            <p className="text-sm">Khả dụng: <strong>{assessment.availableQtyBase}</strong> · Nguồn sắp về: <strong>{assessment.incomingCoverageQtyBase}</strong> · Đang đề nghị: <strong>{assessment.pendingRequestCoverageQtyBase}</strong> · Còn thiếu: <strong>{assessment.suggestedQtyBase}</strong> đơn vị gốc.</p>
            {assessment.supplyStatus === 'OPTIONS_AVAILABLE' && <Alert type="info" showIcon message={`Kho khác có ${assessment.otherWarehouseAvailableQtyBase || '0'} đơn vị gốc có thể xem xét điều chuyển. Xác nhận phương án mua bổ sung sau khi đã đối chiếu nguồn này.`} />}
            {assessment.relatedRequests.map(rr => <p key={`${rr.id}-${rr.qtyBase}`} className="text-sm">{rr.documentNo}: {rr.qtyBase} đơn vị gốc ({rr.workflowStatus})</p>)}
            {assessment.warningRequired && <><Alert type="warning" showIcon message="Đã có yêu cầu đang mở cùng kho và sản phẩm. Chỉ tiếp tục nếu đây là nhu cầu độc lập." />
              <Form.Item name={[field.name, 'independentNeedConfirmed']} valuePropName="checked"><Checkbox>Tôi xác nhận đây là nhu cầu độc lập</Checkbox></Form.Item>
              <Form.Item name={[field.name, 'independentNeedReason']} label="Giải trình nhu cầu độc lập"><Input.TextArea rows={2} maxLength={2000} /></Form.Item></>}
          </div>}
        </section>;
      })}<Button variant="outline" leftIcon={<PlusOutlined />} onClick={() => { add({ sourceChoice: 'MANUAL_OTHER' }); invalidateEvaluation(); }}>Thêm mặt hàng</Button></div>}</Form.List>
    </section>
    <div className="space-y-3">
      <Button variant="outline" loading={evaluating} onClick={() => void handleEvaluate()}>Kiểm tra nguồn và yêu cầu đang mở</Button>
      {reviewNeeded && <Alert type="info" message="Xem lại số liệu mới, giữ hoặc điều chỉnh lượng đã nhập, rồi xác nhận kết quả đánh giá." action={<Button variant="outline" onClick={() => { setReviewNeeded(false); setError(''); }}>Xác nhận đã xem</Button>} />}
    </div>
    <div className="flex flex-col justify-end gap-3 sm:flex-row">
      <Button variant="outline" disabled={saving || uncertain} onClick={onCancel}>Hủy bỏ</Button>
      <Button variant="outline" disabled={evaluating} loading={saving} onClick={() => void handleSave(false)}>{uncertain ? 'Thử lại lần lưu trước' : initialData ? 'Lưu thay đổi' : 'Lưu nháp'}</Button>
      {!initialData && !uncertain && <Button disabled={evaluating} loading={saving} onClick={() => void handleSave(true)}>Gửi duyệt ngay</Button>}
    </div>
  </Form>;
}
