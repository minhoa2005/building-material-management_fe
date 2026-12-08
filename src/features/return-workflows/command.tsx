import { mm3ToM3 } from '@shared/lib/units';
import { ArrowLeftOutlined, CheckOutlined, SaveOutlined } from '@ant-design/icons';
import { commandLimit } from './commandQuantities';
import { WorkflowQuantityInput, useReturnQuantityDisplay } from './WorkflowQuantity';
import { useRef, useState } from 'react';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { Alert, Button, Card, Form, Input, Modal, Select, Table, Typography, message } from '@shared/ui';
import { type WorkflowDocument, type WorkflowOptions, type WorkflowCommandResult, useWorkflowCommandMutation } from './api';
import { RecordPicker } from './RecordPicker';
import { quantityUnits, quantityError, receiptPackagingOptions, receiptPortions, volumeError } from './quantity';
import { EvidenceUpload, errorText, required, status, useEvidenceCommandVersion, type Resource, type Values } from './workflow-ui';
import { ReturnConfirmationReferences } from './ReturnConfirmationReferences';
import { ReturnProductCell } from './ReturnProductCell';
import { CustomerReturnInspectionRows } from './detail/components/CustomerReturnInspectionRows';
import { inspectionPackagingOptions, inspectionPackagingState, inspectionQualityOptions } from './detail/components/returnInspectionFields';
import { supplierInspectionIssues } from './detail/components/inspectionDocuments';
import { ReturnInspectionOverview } from './detail/components/ReturnInspectionOverview';
export type Action = 'proposals' | 'decision' | 'execute' | 'inspect' | 'reassess' | 'handback' | 'receipt' | 'agreement' | 'dispatch' | 'acknowledgement' | 'close' | 'short-close';
export function CommandForm({ resource, doc, action, o, onDone, onLockChange, onPostingBack, postingDraftId }: { resource: Resource; doc: WorkflowDocument; action: Action; o: WorkflowOptions; onDone: (savedInspectionDraft?: boolean, result?: WorkflowCommandResult) => void; onLockChange?: (locked: boolean) => void; onPostingBack?: () => void; postingDraftId?: string }) {
  const { format: quantityLabel } = useReturnQuantityDisplay();

  const plans = resource === 'defects' ? (doc.dispositions ?? []).filter(plan => action === 'decision' ? plan.document.workflowStatus === 'SUBMITTED' : action === 'execute' && plan.document.workflowStatus === 'APPROVED' && plan.lines.some(line => (line.remainingQtyBase ?? line.qtyBase) !== '0')) : [];
  const [planId, setPlanId] = useState(plans[0]?.document._id);
  const activePlan = plans.find(plan => plan.document._id === planId) ?? plans[0] ?? doc.dispositions?.[0];
  const [form] = Form.useForm<Values>(); const [mutate, state] = useWorkflowCommandMutation(); const pending = useRef({ fingerprint: '', key: '', version: doc.version });
  const { commandVersion, recordUpload } = useEvidenceCommandVersion(doc.version);
  const [submitError, setSubmitError] = useState(''); const [review, setReview] = useState<Values>();
  const retry = useRetryableCommand();
  const busy = useRef(false);
  const [uncertainDraft, setUncertainDraft] = useState<Values>();
  const supplierReturn = resource === 'supplier-returns';
  const customerInspection = resource === 'customer-returns' && (action === 'inspect' || action === 'reassess');
  const acceptedOnly = doc.header?.arrivalMode === 'MULTIPLE' && doc.header?.inspectionMode === 'ACCEPTED_ONLY';
  const locked = supplierReturn && (state.isLoading || retry.uncertain);
  const acknowledgement = action === 'acknowledgement';
  const agreement = action === 'agreement';
  const supplierQuantityTable = agreement || acknowledgement;
  const isDecisionAction = action === 'decision';
  const correction = Form.useWatch('supersedesAcknowledgementId', form) as string | undefined;
  const decision = Form.useWatch('decision', form) as string | undefined;
  const isRejectDecision = isDecisionAction && decision === 'REJECT';
  const liveLines = Form.useWatch('lines', form) as Record<string, string>[] | undefined;
  const effects: Partial<Record<Action, string>> = { execute: 'Ghi nhận thực hiện theo phương án được duyệt; tồn hoặc phẩm cấp sẽ thay đổi.', receipt: resource === 'failed-deliveries' ? 'Nhập lượng thực quay về và mở lại nhu cầu nguồn cùng giao dịch.' : doc.header?.intakeMode === 'DIRECT' ? 'Nhập lượng được chấp nhận vào tồn cửa hàng.' : 'Chuyển lượng được nhận từ giữ hộ khách sang sở hữu cửa hàng.', inspect: resource === 'customer-returns' ? doc.header?.intakeMode === 'DIRECT' ? (acceptedOnly ? 'Chỉ nhập lượng chấp nhận đợt này. Phiếu nhập nháp lấy đúng lượng đó. Phần còn lại vẫn mở trên đề nghị.' : doc.header?.arrivalMode === 'MULTIPLE' ? 'Hàng đủ điều kiện được lập phiếu nhập nháp. Ghi bàn giao khi khách nhận lại hàng bị từ chối.' : 'Lưu lượng thực đến, tình trạng và chứng cứ. Chưa thay đổi tồn kho.') : 'Ghi nhận lượng thực đến vào khu giữ hộ khách; chưa nhận sở hữu.' : 'Lưu kết quả kiểm tra thực tế.', dispatch: 'Trừ lượng thực bàn giao khỏi tồn nguồn. Xác nhận người nhận và chứng cứ trước khi gửi.', handback: doc.header?.intakeMode === 'DIRECT' ? 'Ghi nhận trả lại hàng bị từ chối cho khách. Không thay đổi tồn kho.' : 'Xuất lượng thực bàn giao khỏi hàng đang giữ hộ khách.', decision: 'Lưu quyết định theo phiên bản chứng từ và lượng được xác nhận.', close: 'Đối chiếu và đóng đề nghị trả hàng NCC. Thao tác này không ghi thêm biến động tồn.' };
  const supplierEffects: Partial<Record<Action, string>> = {
    agreement: 'Xác minh tất cả dòng trong một lần. Nhập 0 cho từng dòng NCC từ chối. Nếu tất cả đều bằng 0, đề nghị kết thúc và hàng được bỏ giữ chỗ.',
    dispatch: 'Ghi lượng thực bàn giao: giảm tồn sở hữu đối với hàng của cửa hàng hoặc giải phóng hàng đang giữ hộ NCC.',
    acknowledgement: 'Ghi phản hồi của NCC theo từng dòng đã xuất. Không phát sinh biến động tồn kho.',
    'short-close': 'Đóng phần còn thiếu sau khi đối chiếu. Giải phóng số lượng chưa giao đang giữ, ghi lại lý do và không phát sinh biến động tồn kho.',
    close: 'Đóng đề nghị sau khi đối chiếu. Không phát sinh thêm biến động tồn kho.',
  };
  const effect = supplierReturn ? supplierEffects[action] : action === 'short-close'
    ? 'Giải phóng hạn mức phần còn lại và lưu lý do chốt thiếu.' : effects[action];
  const dispatchLinks = acknowledgement ? (doc.linkedDocuments || []).filter(link =>
    link.relationCode === 'SUPPLIER_RETURN_DISPATCH' && link.document?.workflowStatus === 'POSTED') : [];
  const priorAcknowledgements = dispatchLinks.flatMap(link => link.document?.acknowledgements || []).filter(entry => entry.workflowStatus !== 'SUPERSEDED');
  const eligibleIds = customerInspection ? doc.arrivalLineIds : undefined;
  const allLines = (action === 'execute' || action === 'decision') ? activePlan?.lines || [] : acknowledgement
    ? dispatchLinks.flatMap(link => link.lines || []) : (doc.lines || []).filter(line => !eligibleIds || eligibleIds.includes(line._id));
  const limit = (line: import('./api').Line) => commandLimit(action, line, doc, Boolean(correction));
  const dispatchDrafts = action === 'dispatch' ? doc.linkedDocuments?.filter(link => link.relationCode === 'SUPPLIER_RETURN_DISPATCH' && link.document?.workflowStatus === 'DRAFT' &&
    (!postingDraftId || link.document._id === postingDraftId)) : undefined;
  const savedDispatchLines = dispatchDrafts?.flatMap(link => link.lines ?? []);
  const dispatchDraft = dispatchDrafts?.[0]?.document;
  const reviewIssues = (dispatchDrafts ?? dispatchLinks).flatMap(({ document, lines }) =>
    document && (!acknowledgement || lines?.some(line => review?.lines?.some(row => row.lineId === line._id)))
      ? [document] : []);
  const reviewInspections = (doc.preDispatchInspections ?? []).flatMap((record, index) =>
    supplierInspectionIssues(doc, record).some(issue => reviewIssues.some(current => current._id === issue._id))
      ? [{ id: record._id, sequence: index + 1 }] : []);
  const checked = action === 'dispatch' ? doc.preDispatchInspections?.slice().reverse().find(record => record.status === 'CONFIRMED')?.lines : undefined;
  const checkedQuantity = (id: string) => checked?.find(line => line.itemId === id)?.qtyBase;
  const lines = allLines.filter(line => !postingDraftId || savedDispatchLines?.some(saved => saved.sources?.some(link => link.itemId === line._id)))
    .filter(line => !checked || Number(checkedQuantity(line._id) || '0') > 0).filter(line => !['execute', 'dispatch', 'handback', 'proposals', 'acknowledgement'].includes(action) || limit(line) !== '0');
  const lineAction = ['inspect', 'reassess', 'handback', 'receipt', 'agreement', 'dispatch', 'acknowledgement', 'execute', 'decision', 'proposals'].includes(action);
  const evidenceOptional = resource === 'customer-returns' || supplierReturn;
  const evidenceNeeded = !['decision', 'close', 'short-close'].includes(action);
  const submit = async (values: Values, inspectionDraft?: true | 'cancel' | 'dispatch-draft') => {
    if (busy.current) return;
    busy.current = true;
    onLockChange?.(true);
    setSubmitError('');
    try {
      const fingerprint = JSON.stringify({ values, inspectionDraft });
      if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID(), version: commandVersion() };
      const prepared = { ...values, lines: values.lines?.map(({ packagingState, measuredVolumeMm3, ...line }) => ({ ...line, lineId: line.lineId, qtyBase: line.qtyBase, portions: receiptPortions(packagingState, line.qtyBase, measuredVolumeMm3) })) };
      let body: Record<string, unknown> = { ...prepared, expectedVersion: pending.current.version, idempotencyKey: pending.current.key };
      if (action === 'decision') {
        body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, reason: values.note, planId: activePlan?.document._id, decision: values.decision ?? 'APPROVE', lines: values.lines?.map(({ lineId, qtyBase }) => ({ lineId, qtyBase })) };
      }
      if (action === 'execute') body = { planId: activePlan?.document._id, expectedVersion: pending.current.version, idempotencyKey: pending.current.key, evidenceIds: values.evidenceIds, note: values.note, lines: values.lines?.map(({ lineId, qtyBase, locationId }) => ({ lineId, qtyBase, ...(locationId && { locationId }) })) };
      if (action === 'close' || action === 'short-close') body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, note: values.note, ...(supplierReturn && action === 'short-close' && { shortClose: true }) };
      const note = typeof values.note === 'string' ? values.note.trim() : '';
      if (customerInspection && acceptedOnly) body.note = note || 'Ghi nhận lượng hàng khách trả';
      if (customerInspection) body.lines = values.lines?.map(({ lineId, qtyBase, qualityCode, packagingCondition, assessmentReason, measuredVolumeMm3 }) => ({
        returnLineId: lineId, qtyReceived: qtyBase, qualityCode: acceptedOnly ? 'GOOD' : qualityCode, packagingCondition,
        assessmentReason: assessmentReason?.trim() || undefined,
        portions: receiptPortions(inspectionPackagingState(packagingCondition), qtyBase, measuredVolumeMm3),
      }));
      if (inspectionDraft === true) body.saveDraft = true;
      if (inspectionDraft === 'dispatch-draft') body = {
        expectedVersion: pending.current.version, idempotencyKey: pending.current.key,
        note: typeof values.note === 'string' ? values.note.trim() || undefined : undefined, evidenceIds: values.evidenceIds,
        recipientName: typeof values.recipientName === 'string' ? values.recipientName.trim() || undefined : undefined,
        lines: values.lines?.map(({ lineId, qtyBase }) => ({ lineId, qtyBase })),
      };
      if (inspectionDraft === 'cancel') body = { expectedVersion: pending.current.version, idempotencyKey: pending.current.key, note: note || 'Hủy bản nháp kiểm hàng' };
      if (postingDraftId) body.postingDraftId = postingDraftId;
      const suffix = inspectionDraft === 'dispatch-draft' ? 'posting-draft' : inspectionDraft === 'cancel' ? 'inspection/cancel' : action === 'short-close' && supplierReturn ? 'close' : action;
      const path = `${resource}/${doc._id}/${suffix}`;
      let result: WorkflowCommandResult | undefined;
      if (supplierReturn) await retry.run(action, body, payload => mutate({ path, body: payload }).unwrap());
      else result = (await mutate({ path, body }).unwrap())?.data;
      onLockChange?.(false);
      message.success('Đã ghi nhận thao tác'); onDone(inspectionDraft === true, result);
    } catch (error) {
      const code = (error as { status?: number | string }).status;
      const uncertain = supplierReturn && !(typeof code === 'number' && code < 500);
      if (code === 409) pending.current.fingerprint = '';
      setUncertainDraft(uncertain && inspectionDraft === 'dispatch-draft' ? values : undefined);
      if (!uncertain) setReview(undefined);
      onLockChange?.(uncertain);
      setSubmitError(errorText(error));
    } finally { busy.current = false; }
  };
  const draft = customerInspection && doc.pendingInspection?.reassess === (action === 'reassess') ? doc.pendingInspection : undefined;
  const fromInspectionDraft = ({ returnLineId, qtyReceived, portions, ...facts }: NonNullable<WorkflowDocument['pendingInspection']>['lines'][number]) => ({
    lineId: returnLineId, qtyBase: qtyReceived, assessmentReason: facts.assessmentReason,
    qualityCode: facts.qualityCode ?? (facts.damageCause === 'NONE' && facts.installationStatus === 'UNUSED' &&
      ['WITHIN', 'NOT_APPLICABLE'].includes(String(facts.deadlineStatus)) && facts.deadlineReference ? 'GOOD'
      : ['CUSTOMER', 'SUPPLIER', 'OTHER'].includes(String(facts.damageCause)) ? 'DAMAGED' : undefined),
    packagingCondition: facts.packagingCondition === 'UNKNOWN'
      ? ({ SEALED: 'SEALED', OPEN: 'OPENED', LOOSE: 'LOOSE' } as Record<string, string>)[portions?.[0]?.packagingState ?? ''] ?? 'UNKNOWN'
      : facts.packagingCondition,
    measuredVolumeMm3: mm3ToM3(portions?.[0]?.measuredVolumeMm3) ?? undefined,
  });
  const draftLine = (itemId: string) => {
    const saved = draft?.lines.find(line => line.returnLineId === itemId);
    return saved ? fromInspectionDraft(saved) : {};
  };
  const dispatch = action === 'dispatch';
  const recipientFields = <Form.Item name="recipientName" label="Người thực nhận bàn giao" rules={required}><Input /></Form.Item>;
  const evidenceFields = evidenceNeeded ? <>
    <Form.Item name="evidenceIds" label={evidenceOptional ? "Chứng cứ (tùy chọn)" : "Bằng chứng của chứng từ"} rules={evidenceOptional ? undefined : required} className={supplierQuantityTable ? 'mb-2' : undefined}><Select mode="multiple" options={doc.evidence?.map((x, i) => ({ value: x._id || x.id, label: `Ảnh ${i + 1}, ${x.uploadedAt || ''}` }))} /></Form.Item>
    {!locked && <div className={supplierQuantityTable ? undefined : 'mb-4'}><EvidenceUpload documentId={doc._id} onUploaded={(id, ownerRevision) => {
      recordUpload(ownerRevision);
      if (id) form.setFieldValue('evidenceIds', [...(form.getFieldValue('evidenceIds') || []), id]);
    }} /></div>}
  </> : null;
  const noteField = <Form.Item name="note" label="Lý do / ghi chú" rules={customerInspection && acceptedOnly ? undefined : required} className={supplierQuantityTable ? 'mb-0' : undefined}><Input.TextArea autoSize={{ minRows: supplierQuantityTable ? 2 : 3, maxRows: supplierQuantityTable ? 4 : 6 }} style={{ resize: 'none' }} /></Form.Item>;
  const submitButton = <Button htmlType="submit" type="primary" loading={state.isLoading}
    className={dispatch || customerInspection ? undefined : 'w-full min-[769px]:w-auto min-[769px]:self-start'}
    leftIcon={onPostingBack || customerInspection ? <CheckOutlined aria-hidden /> : undefined}>
    {onPostingBack ? 'Xuất kho' : customerInspection ? 'Chốt kiểm' : effect ? 'Kiểm tra trước khi xác nhận' : 'Lưu kết quả'}
  </Button>;
  const saveDispatch = <Button disabled={state.isLoading || (locked && !uncertainDraft)} variant="outline"
      onClick={() => {
        if (uncertainDraft) void submit(uncertainDraft, 'dispatch-draft');
        else void form.validateFields(['lines'], { recursive: true }).then(() => submit(form.getFieldsValue(), 'dispatch-draft'), () => undefined);
      }}>
      {uncertainDraft ? 'Thử lưu nháp lại' : 'Lưu nháp phiếu xuất'}
    </Button>;
  const dispatchLine = (name: number) => lines.find(line => line._id === form.getFieldValue(['lines', name, 'lineId'])) || lines[name];
  const lineFields = lineAction ? <Form.List name="lines" rules={[{ validator: async (_, rows) => { if (!rows?.length) throw new Error('Giữ ít nhất một dòng để thực hiện.'); for (const line of lines) { const group = rows.filter((row: Record<string, string>) => row.lineId === line._id); const sum = group.reduce((total: bigint, row: Record<string, string>) => total + (quantityUnits(row.qtyBase || '') ?? 0n), 0n); if (sum > (quantityUnits(limit(line)) ?? 0n)) throw new Error('Tổng các phần vượt lượng còn được xử lý.'); } } }]}>{(fields, { add, remove }, { errors }) => customerInspection ? <>
      <CustomerReturnInspectionRows rows={fields.map(({ key, name }) => ({ key, name, line: dispatchLine(name) }))}
        liveLines={liveLines} initialInspection={action === 'inspect'} acceptedOnly={acceptedOnly} limit={limit} legacyDate={doc.header?.plannedDate}
        split={doc.arrivalLineIds ? index => {
          const part = form.getFieldValue(['lines', index]);
          add({ ...part, qtyBase: '0', packagingCondition: 'LOOSE', measuredVolumeMm3: undefined }, index + 1);
        } : undefined} remove={remove} />
      <Form.ErrorList errors={errors} />
    </> : dispatch ? <>
      <Table rowKey="key" bordered size="small" pagination={false} scroll={{ x: 760 }} dataSource={fields} columns={[
        { title: 'Sản phẩm', width: 250, render: (_, field) => <ReturnProductCell line={dispatchLine(field.name)} /> },
        { title: 'Lô hàng', width: 150, render: (_, field) => dispatchLine(field.name).lotCode || '—' },
        { title: 'Vị trí xuất', width: 130, render: (_, field) => dispatchLine(field.name).sourceBinCode || '—' },
        { title: checked ? 'Số lượng đã chốt kiểm' : 'Số lượng xuất', width: 230, align: checked ? 'right' : 'left', render: (_, field) => {
          const line = dispatchLine(field.name);
          return checked ? <>
            <Form.Item name={[field.name, 'lineId']} hidden><Input /></Form.Item>
            <Form.Item name={[field.name, 'qtyBase']} hidden><Input /></Form.Item>
            <span className="tabular-nums">{quantityLabel(checkedQuantity(line._id), line)}</span>
          </> : <>
            <Form.Item name={[field.name, 'lineId']} hidden><Input /></Form.Item>
            <Form.Item name={[field.name, 'qtyBase']} className="mb-0" rules={[...required, { validator: async (_, value: string) => {
              const error = quantityError(value, limit(line), false, line.wholeBaseUnits);
              if (error) throw new Error(error);
            } }]}>
              <WorkflowQuantityInput disabled={locked} allowFractionalCartons line={line} label={`Số lượng thực tế (${line.baseUnitSnapshot || 'đơn vị gốc'})`} />
            </Form.Item>
            <span className="text-sm text-text-secondary">Còn được xuất {quantityLabel(limit(line), line)}</span>
          </>;
        } },
        ...(checked ? [{ title: 'Kết quả kiểm', width: 200, render: (_: unknown, field: { name: number }) => {
          const line = dispatchLine(field.name);
          const result = checked.find(part => part.itemId === line._id);
          return (result?.parts?.length ? result.parts : result ? [result] : []).map((part, index) => <div key={index}>
            {[
              result?.parts?.length && quantityLabel(part.qtyBase, line),
              inspectionQualityOptions.find(option => option.value === part.qualityCode)?.label,
              inspectionPackagingOptions.find(option => option.value === part.packagingCondition)?.label,
              part.condition,
            ].filter(Boolean).join(' · ')}
          </div>);
        } }] : []),
        ...(!checked ? [{ key: 'remove', title: 'Thao tác', width: 100, render: (_: unknown, field: { name: number }) =>
          <Button variant="ghost" size="small" onClick={() => remove(field.name)} aria-label="Bỏ dòng khỏi lần xử lý này">Bỏ</Button> }] : []),
      ]} />
      <Form.ErrorList errors={errors} />
    </> : supplierQuantityTable ? <>
      <Table rowKey="key" bordered size="small" pagination={false} scroll={{ x: agreement ? 520 : 760, y: 'min(38vh, 320px)' }}
        className="[&_tbody>tr>td.ant-table-cell]:align-top!"
        locale={{ emptyText: 'Chưa có dòng ghi nhận' }} dataSource={fields} columns={[
          { title: 'Mặt hàng', width: 220, render: (_, { name }) => {
            const line = allLines.find(row => row._id === form.getFieldValue(['lines', name, 'lineId']));
            return line && <div className="space-y-1">
              <ReturnProductCell line={line} />
              {line.lotCode && <div className="break-words text-xs text-text-secondary">{line.lotCode}</div>}
            </div>;
          } },
          { title: agreement ? 'Số lượng đề nghị' : 'Phiếu xuất', width: 150, render: (_, { name }) => {
            const lineId = form.getFieldValue(['lines', name, 'lineId']);
            if (agreement) {
              const line = allLines.find(row => row._id === lineId);
              return line ? quantityLabel(line.qtyBase, line) : '—';
            }
            return <span className="break-words">{dispatchLinks.find(link => link.lines?.some(line => line._id === lineId))?.document?.documentNo || '—'}</span>;
          } },
          { title: agreement ? 'NCC đồng ý nhận' : 'Số lượng xác nhận', width: 205, render: (_, { name }) => {
            const line = allLines.find(row => row._id === form.getFieldValue(['lines', name, 'lineId']));
            const maximum = line && limit(line);
            return <>
              <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
              <Form.Item name={[name, 'qtyBase']} className="mb-0" rules={[...required, {
                validator: async (_, value: string) => {
                  const error = quantityError(value, maximum, agreement, line?.wholeBaseUnits);
                  if (error) throw new Error(error);
                },
              }]}>
                <WorkflowQuantityInput line={line} disabled={locked || Boolean(correction)}
                  label={`Số lượng thực tế (${line?.baseUnitSnapshot || 'đơn vị gốc'})`} />
              </Form.Item>
              {acknowledgement && line && !correction && <span className="text-sm text-text-secondary">Còn chờ {quantityLabel(maximum, line)}</span>}
            </>;
          } },
          ...(acknowledgement ? [{ title: 'Kết quả NCC', width: 175, render: (_: unknown, { name }: { name: number }) =>
            <Form.Item name={[name, 'outcome']} className="mb-0" rules={required}>
              <Select aria-label="Kết quả NCC thực nhận" size="small" placeholder="Chọn kết quả" options={[
                { value: 'ACCEPTED', label: 'Chấp nhận' },
                { value: 'REJECTED', label: 'Từ chối / tranh chấp' },
                { value: 'DAMAGED', label: 'Hỏng' },
              ]} />
            </Form.Item> }] : []),
          ...(acknowledgement && !correction ? [{ key: 'remove', width: 52, render: (_: unknown, { name }: { name: number }) =>
            <Button variant="ghost" size="small" onClick={() => remove(name)} aria-label="Bỏ dòng khỏi lần xử lý này">Bỏ</Button> }] : []),
        ]} />
      <Form.ErrorList errors={errors} />
    </> : <div className="space-y-4">{fields.map(({ key, name }) => { const original = lines.find(line => line._id === form.getFieldValue(['lines', name, 'lineId'])) || lines[name]; return <Card key={key} size="small" styles={{ body: { display: 'grid', gap: 16, padding: 16 } }} title={original?.productNameSnapshot || `Dòng ${name + 1}`}>
      <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
      <Typography.Paragraph>{original?.lotCode && <>Lô {original.lotCode} · </>}Còn cho lần xử lý này: {original ? quantityLabel(limit(original), original) : '—'}</Typography.Paragraph>
      {isDecisionAction && isRejectDecision ? <>
        <Form.Item name={[name, 'qtyBase']} hidden><Input /></Form.Item>
        <Typography.Text type="secondary">Số lượng chấp nhận: 0 {original?.baseUnitSnapshot || 'đơn vị gốc'}, Dòng này sẽ bị từ chối.</Typography.Text>
      </> : <Form.Item name={[name, 'qtyBase']} label={isDecisionAction ? 'Số lượng chấp nhận' : `Số lượng thực tế (${original?.baseUnitSnapshot || 'đơn vị gốc'})`} help={isDecisionAction ? `Nhập số lượng lớn hơn 0, tối đa ${original ? limit(original) : ''} ${original?.baseUnitSnapshot || 'đơn vị gốc'}.` : undefined} rules={[...required, { validator: async (_, value: string) => { const error = quantityError(value, original ? limit(original) : undefined, (['inspect', 'reassess'].includes(action) && resource !== 'failed-deliveries'), original?.wholeBaseUnits); if (error) throw new Error(error); } }]}><WorkflowQuantityInput disabled={locked || Boolean(correction) || Boolean(checked)} allowFractionalCartons={action === 'execute' && original?.details?.outcome === 'SCRAP'} line={original} label={isDecisionAction ? 'Số lượng chấp nhận' : `Số lượng thực tế (${original?.baseUnitSnapshot || 'đơn vị gốc'})`} /></Form.Item>}
      {action === 'receipt' && resource === 'failed-deliveries' && <>
        <Form.Item name={[name, 'packagingState']} label="Quy cách thực nhận" initialValue="SEALED"><Select options={[...receiptPackagingOptions]} /></Form.Item>
        {['OPEN', 'LOOSE'].includes(liveLines?.[name]?.packagingState || '') && <Form.Item name={[name, 'measuredVolumeMm3']} label="Thể tích chiếm chỗ thực đo (m³, tùy chọn)" rules={[{ validator: async (_, value?: string) => { const error = value && volumeError(value); if (error) throw new Error(error); } }]}><Input inputMode="decimal" placeholder="Để trống = tự ước tính theo lô" /></Form.Item>}
      </>}
      {action === 'execute' && <Form.Item name={[name, 'locationId']} label="Vị trí thực tế sau đổi phẩm cấp (nếu có)"><RecordPicker kind="locations" title="Vị trí xử lý" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'RECEIVING,STORAGE,QUARANTINE' }} /></Form.Item>}
      {action === 'proposals' && <Button onClick={() => add({ lineId: original?._id })}>Chia thêm phần xử lý</Button>}
      {action === 'proposals' && <><Form.Item name={[name, 'outcome']} label="Hướng xử lý" rules={required}><Select options={[{ value: 'SCRAP', label: 'Hủy' }, { value: 'REGRADE', label: 'Đổi phẩm cấp' }, { value: 'RELEASE', label: 'Giải phóng' }]} /></Form.Item><Form.Item name={[name, 'targetQuality']} label="Phẩm cấp đích khi đổi/giải phóng"><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map(value => ({ value, label: status(value) }))} /></Form.Item></>}
      {['receipt'].includes(action) && <Form.Item name={[name, 'locationId']} label="Vị trí nhận" rules={required}><RecordPicker kind="locations" title="Vị trí nhận" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'RECEIVING,STORAGE,QUARANTINE' }} /></Form.Item>}
      {(action === 'receipt' || (action === 'inspect' && resource === 'failed-deliveries')) && <Form.Item name={[name, 'qualityCode']} label="Phẩm cấp thực tế" rules={required}><Select options={['GOOD', 'DAMAGED', 'BLOCKED'].map((x) => ({ value: x, label: status(x) }))} /></Form.Item>}
      {['inspect', 'reassess'].includes(action) && <Form.Item name={[name, 'packagingCondition']} label="Bao bì" rules={required}><Select options={['SEALED', 'OPENED', 'TORN', 'UNKNOWN', 'LOOSE'].map((x, i) => ({ value: x, label: ['Nguyên niêm phong', 'Đã mở', 'Rách', 'Chưa rõ', 'Hàng lẻ'][i] }))} /></Form.Item>}
      {!checked && !correction && !['inspect', 'reassess', 'agreement', 'decision'].includes(action) && <Button type="default" onClick={() => remove(name)}>Bỏ dòng khỏi lần xử lý này</Button>}
    </Card>; })}<Form.ErrorList errors={errors} /></div>}</Form.List> : null;
  const dispatchActions = dispatch && <div role="group" aria-label="Thao tác xuất kho" className="flex flex-wrap items-center justify-between gap-2">
      {onPostingBack && <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} disabled={locked}
        onClick={onPostingBack}>Về đề nghị trả hàng</Button>}
      <div className="flex flex-wrap items-center gap-2">
        {saveDispatch}
        {submitButton}
      </div>
    </div>;
  return <><Form form={form} layout="vertical" disabled={locked} className={`flex min-w-0 flex-col ${supplierQuantityTable ? 'gap-3' : 'gap-6'}`} onFinish={values => effect ? setReview(values) : submit(values)} scrollToFirstError initialValues={{ note: draft?.note ?? dispatchDraft?.note, evidenceIds: draft?.evidenceIds ?? dispatchDraft?.evidenceIds, recipientName: dispatchDraft?.header?.receivedByName ?? dispatchDraft?.header?.recipientName, custodyLocationId: draft?.custodyLocationId, planId: activePlan?.document._id, decision: 'APPROVE', lines: lineAction ? doc.arrivalLineIds && draft ? draft.lines.map(fromInspectionDraft) : lines.map((x) => ({ lineId: x._id, ...(isDecisionAction ? { qtyBase: limit(x) } : checked ? { qtyBase: checkedQuantity(x._id) } : savedDispatchLines ? { qtyBase: savedDispatchLines.find(saved => saved.sources?.some(link => link.itemId === x._id))?.qtyBase } : {}), ...(['inspect', 'reassess'].includes(action) && resource === 'customer-returns' ? { packagingCondition: 'UNKNOWN', qualityCode: 'GOOD' } : action === 'inspect' ? { packagingCondition: 'UNKNOWN' } : {}), ...(customerInspection && doc.arrivalLineIds && { qtyBase: '0' }), ...(customerInspection && draftLine(x._id)) })) : undefined }}
    onValuesChange={changed => {
      setSubmitError('');
      if ('decision' in changed && isDecisionAction) {
        const nextDecision = changed.decision as string;
        const currentLines = (form.getFieldValue('lines') || []) as Record<string, string>[];
        form.setFieldsValue({ lines: currentLines.map((line, index) => {
          const original = lines.find(item => item._id === line.lineId) || lines[index];
          return { ...line, qtyBase: nextDecision === 'REJECT' ? '0' : (line.qtyBase && line.qtyBase !== '0' ? line.qtyBase : original ? limit(original) : undefined) };
        }) });
      }
    }}>
    {dispatch && submitError && <Alert type="error" showIcon message={submitError} />}
    {!customerInspection && !onPostingBack && <Typography.Text strong>{doc.documentNo}</Typography.Text>}

    {Boolean(dispatchDrafts?.length) && <Alert type="info" message={dispatchDrafts?.map(link => link.document?.documentNo).join(', ')} />}
    {plans.length > 1 && <Form.Item name="planId" label="Phương án xử lý"><Select options={plans.map(plan => ({ value: plan.document._id, label: plan.document.documentNo }))} onChange={value => { const id = String(value); setPlanId(id); const selected = plans.find(plan => plan.document._id === id); form.setFieldValue('lines', selected?.lines.filter(line => action !== 'execute' || (line.remainingQtyBase ?? line.qtyBase) !== '0').map(line => ({ lineId: line._id, ...(isDecisionAction && { qtyBase: line.qtyBase }) }))); }} /></Form.Item>}
    {action === 'decision' && <Form.Item name="decision" label="Quyết định" rules={required}><Select options={[{ value: 'APPROVE', label: 'Chấp nhận' }, { value: 'REJECT', label: 'Từ chối' }]} /></Form.Item>}
    {!dispatch && !customerInspection && !supplierQuantityTable && evidenceFields}
    {action === 'handback' && recipientFields}
    {acknowledgement && <>
      {lines.length === 0 && <Alert type="info" showIcon message="Không còn dòng xuất chờ ghi nhận. Chọn biên nhận cũ nếu cần đính chính." />}
      {priorAcknowledgements.length > 0 && <Form.Item name="supersedesAcknowledgementId" className="mb-0" label="Đính chính biên nhận trước" extra={correction && 'Giữ nguyên dòng và số lượng đã ghi.'}>
        <Select allowClear options={priorAcknowledgements.map(entry => ({ value: entry._id, label: entry.documentNo }))} onChange={value => {
          const previous = priorAcknowledgements.find(entry => entry._id === value);
          form.setFieldValue('lines', previous ? (previous.items ?? previous.lines ?? []).flatMap(line => line.details?.dispatchLineId ? [{ lineId: line.details.dispatchLineId, qtyBase: line.qtyBase }] : []) : allLines.filter(line => commandLimit(action, line, doc) !== '0').map(line => ({ lineId: line._id })));
        }} />
      </Form.Item>}
    </>}
    {agreement && <Form.Item name="reference" className="mb-0" label="Số / nội dung thỏa thuận NCC" rules={required}
      extra="Điền số lượng NCC đồng ý cho tất cả các dòng. Nhập 0 nếu NCC từ chối dòng đó."><Input /></Form.Item>}
    {customerInspection && <ReturnInspectionOverview doc={doc}
      warehouse={doc.warehouseName || o.warehouses.find(warehouse => warehouse._id === doc.header?.warehouseId)?.name || doc.header?.warehouseId}
      quantities={liveLines?.map(line => line?.qtyBase) ?? []} lineCount={lines.length}>
      {action === 'inspect' && doc.header?.intakeMode !== 'DIRECT' &&
        <Form.Item className="mb-0" name="custodyLocationId" label="Vị trí giữ hộ hàng khách" rules={required}>
          <RecordPicker kind="locations" title="Vị trí giữ hộ" filters={{ warehouseId: doc.header?.warehouseId, locationKinds: 'CUSTODY' }} />
        </Form.Item>}
    </ReturnInspectionOverview>}
    {onPostingBack && dispatchActions}
    {onPostingBack ? <Card title="Danh sách sản phẩm">{lineFields}</Card> : lineFields}
    {dispatch && (onPostingBack ? <Card title="Thông tin giao hàng và chứng cứ">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-x-6">
        {recipientFields}
        <div className="min-w-0">{evidenceFields}</div>
      </div>
      {noteField}
    </Card> : <>{recipientFields}{evidenceFields}{noteField}</>)}
    {!onPostingBack && dispatchActions}
    {!dispatch && !customerInspection && !supplierQuantityTable && noteField}
    {supplierQuantityTable && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <div className="min-w-0">{evidenceFields}</div>
      {noteField}
    </div>}
    {customerInspection && <Card title="Chứng cứ và ghi chú" className="min-w-0">
      <div className="grid gap-4 md:grid-cols-2"><div className="min-w-0">{evidenceFields}</div>{noteField}</div>
    </Card>}
    {!dispatch && submitError && <Alert type="error" showIcon message={submitError} />}
    {!dispatch && !customerInspection && submitButton}
    {customerInspection && <div className="flex flex-wrap justify-end gap-2">
      {draft && <Button disabled={state.isLoading} onClick={() => void form.validateFields(['note']).then(values => submit(values, 'cancel'), () => undefined)}>Hủy phiếu kiểm nháp</Button>}
      <Button disabled={state.isLoading} variant="outline" leftIcon={<SaveOutlined aria-hidden />}
        onClick={() => void form.validateFields().then(values => submit(values, true), () => undefined)}>Lưu nháp phiếu kiểm</Button>
      {submitButton}
    </div>}
  </Form><Modal title={customerInspection ? "Xác nhận chốt kiểm" : "Xác nhận phạm vi thực hiện"} open={!!review} onCancel={() => { if (!locked && !busy.current) setReview(undefined); }} closable={!locked} keyboard={!locked} mask={{ closable: false }} cancelButtonProps={{ disabled: locked }} onOk={() => review && submit(review)} confirmLoading={state.isLoading} okText={retry.uncertain ? 'Thử lại đúng thao tác' : 'Xác nhận thực hiện'} cancelText="Quay lại chỉnh sửa" width="min(640px, calc(100vw - 32px))">
    <div className="space-y-4">{resource === "customer-returns" || supplierReturn
      ? <ReturnConfirmationReferences request={doc} issues={reviewIssues} inspections={reviewInspections} />
      : <Typography.Text strong>{doc.documentNo}{doc.counterpartyName && ` · ${doc.counterpartyName}`}</Typography.Text>}<Alert type={action === 'dispatch' || !supplierReturn ? 'warning' : 'info'} showIcon message={effect} />
      {retry.uncertain && <Alert type="warning" showIcon message="Chưa rõ thao tác đã được ghi nhận hay chưa. Thử lại sẽ gửi đúng yêu cầu trước, không tạo yêu cầu mới." description={submitError} />}
      {typeof review?.recipientName === 'string' && <p>Người thực nhận: {review.recipientName}</p>}
      {typeof review?.reference === 'string' && <p>Thỏa thuận: {review.reference}</p>}
      {Boolean(review?.lines?.length) && <ul className="m-0 list-none divide-y divide-border-divider p-0">{review?.lines?.map((line, index) => {
        const item = allLines.find(candidate => candidate._id === line.lineId);
        const source = dispatchLinks.find(link => link.lines?.some(candidate => candidate._id === line.lineId))?.document?.documentNo;
        const outcome = { ACCEPTED: 'Chấp nhận', REJECTED: 'Từ chối / tranh chấp', DAMAGED: 'Hỏng' }[line.outcome];
        const actual = line.qtyBase;
        return <li key={`${line.lineId}-${index}`} className="flex flex-wrap justify-between gap-2 py-2">
          <div className="min-w-0 flex-1 break-words">
            {item ? <ReturnProductCell line={item} /> : `Dòng ${index + 1}`}
            <div className="text-xs text-text-secondary">{[item?.lotCode, source, outcome].filter(Boolean).join(' · ')}</div>
          </div>
          <strong className="tabular-nums">{item ? quantityLabel(actual, item) : actual}</strong>
        </li>;
      })}</ul>}
      <p className="break-words">Ghi chú: {String(review?.note || '')}</p>
      {action === 'short-close' && !supplierReturn && <ul className="m-0 space-y-2 p-0">
        {doc.lines?.filter(line => doc.arrivalLineIds?.includes(line._id)).map(line =>
          <li key={line._id}>{line.productNameSnapshot} · {line.lotCode} · {quantityLabel(line.qtyBase, line)}</li>)}
      </ul>}
    </div>
  </Modal></>;
}

