import { SolutionOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Form, Input, Modal, Table } from '@shared/ui';
import { useLazyReturnDraftReviewQuery, useWorkflowCommandMutation, type Line, type WorkflowDocument } from '../../api';
import { quantityLabel } from '../../WorkflowQuantity';
import { InspectionQuantityInput } from './InspectionQuantityInput';
import { errorText, required, ReturnPlannedDateField, type Resource } from '../../workflow-ui';
import { customerReturnQuantityLimits, quantityError } from '../../quantity';
import { RecordPicker } from '../../RecordPicker';
import { ReturnProductCell } from '../../ReturnProductCell';

type DraftForm = { note: string; plannedDate?: string; quantities: string[]; reasons: string[]; relatedStocktakeId?: string };
type DraftAction = 'edit' | 'submit' | 'cancel';

export function ReturnDraftEditor({ doc, resource, warehouse, canLinkStocktake, onSaved }: {
  doc: WorkflowDocument; resource: Resource; warehouse: string; canLinkStocktake?: boolean; onSaved: () => void;
}) {
  const [form] = Form.useForm<DraftForm>();
  const [command, { isLoading }] = useWorkflowCommandMutation();
  const [confirm, setConfirm] = useState<'submit' | 'cancel'>();
  const [readReview, review] = useLazyReturnDraftReviewQuery();
  const [reviewed, setReviewed] = useState(false);
  const [failure, setFailure] = useState('');
  const pending = useRef({ fingerprint: '', key: '' });
  const supplier = resource === 'supplier-returns';
  const lines = doc.lines ?? [];
  const quantities = Form.useWatch('quantities', form) ?? [];
  useEffect(() => {
    if (!supplier) void readReview({ resource, id: doc._id });
  }, [doc._id, doc.version, readReview, resource, supplier]);
  const customerLimits = supplier ? {} : customerReturnQuantityLimits(lines.flatMap((line, index) => {
    const row = review.currentData?.find(candidate => candidate.lineId === line._id);
    const sourceId = line.details?.originalIssueLineId ?? line.details?.historicalExternalLineId;
    return row && sourceId ? [{ index, sourceId, lotId: line.lotId, quantity: quantities[index],
      available: row.available, sourceAvailable: row.sourceAvailable }] : [];
  }));
  const exceedsCustomerLimit = Object.values(customerLimits).some(limit => limit.exceeded);
  const hasOverlap = review.currentData?.some(line => Number(line.claimed ?? line.reserved) > 0);
  const hasOverage = exceedsCustomerLimit || review.currentData?.some(row => {
    const index = lines.findIndex(line => line._id === row.lineId);
    return row.available !== undefined && row.available !== null && Boolean(quantityError(quantities[index], row.available));
  });

  async function save(action: DraftAction) {
    const values = action === 'cancel' ? await form.validateFields(['note']).catch(() => undefined)
      : await form.validateFields().catch(() => undefined);
    if (!values) return;
    const payload = {
      expectedVersion: doc.version, ...((supplier || action === 'cancel') && { note: values.note }),
      ...(action !== 'cancel' && {
        warehouseId: doc.header?.warehouseId,
        plannedDate: values.plannedDate || null,
        ...(supplier ? { supplierId: doc.header?.supplierId, relatedStocktakeId: canLinkStocktake ? values.relatedStocktakeId : doc.header?.relatedStocktakeId } : {
          customerName: doc.header?.customerName, customerPhone: doc.header?.customerPhone,
          salesOrderReference: doc.header?.salesOrderReference,
        }),
        lines: lines.map((line, index) => ({
          qtyBase: values.quantities[index],
          ...(supplier ? {
            originLineId: line.details?.originLineId, balanceId: line.details?.sourceBalanceId,
            defectHoldId: line.details?.defectHoldId,
          } : {
            historicalExternalLineId: line.details?.historicalExternalLineId,
            salesIssueLineId: line.details?.originalIssueLineId,
            lotId: doc.header?.intakeMode === 'DIRECT' && line.details?.originalIssueLineId ? line.lotId : undefined,
            reason: values.reasons[index],
          }),
        })),
      }),
    };
    const fingerprint = JSON.stringify({ action, payload });
    if (pending.current.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
    setFailure('');
    try {
      await command({ path: `${resource}/${encodeURIComponent(doc._id)}/draft/${action}`, body: { ...payload, idempotencyKey: pending.current.key } }).unwrap();
      setConfirm(undefined);
      onSaved();
    } catch (error) { setFailure(errorText(error)); setConfirm(undefined); }
  }

  return <Form form={form} layout="vertical" disabled={isLoading} initialValues={{
      plannedDate: doc.header?.plannedDate ?? '',
      note: doc.note || '', relatedStocktakeId: doc.header?.relatedStocktakeId, quantities: lines.map(line => line.qtyBase), reasons: lines.map(line => line.details?.reason),
    }} className="space-y-4">
      {failure && <Alert type="error" showIcon message={failure} />}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card className="min-w-0 border-border-divider xl:col-span-8 2xl:col-span-9">
          <h3 className="mb-4 border-b border-border-divider pb-3 text-base font-semibold">Danh sách sản phẩm</h3>
          <Table<Line> rowKey="_id" dataSource={lines} pagination={false} bordered tableLayout="fixed" scroll={{ x: 640 }} columns={[
            { title: 'Hàng hóa', render: (_, line) => <ReturnProductCell line={line} /> },
            { title: 'Lô', dataIndex: 'lotCode', width: 120, className: 'break-words' },
            { title: 'Số lượng đề nghị', width: 190, render: (_, line, index) => <Form.Item name={['quantities', index]}
              validateStatus={customerLimits[index]?.exceeded ? 'error' : undefined}
              extra={customerLimits[index]?.exceeded && <div role="alert" className="text-text-error">Tổng các phần vượt lượng còn được đề nghị.</div>}
              rules={[...required, {
              validator: async (_, value) => { const error = quantityError(value, undefined, false, line.wholeBaseUnits); if (error) throw new Error(error); },
            }]}><InspectionQuantityInput line={line} label="Số lượng đề nghị" index={index} limit={customerLimits[index]?.available} /></Form.Item> },
            ...(!supplier ? [{ title: 'Lý do trả', width: 140, render: (_: unknown, _line: Line, index: number) =>
              <Form.Item name={['reasons', index]} rules={required}><Input aria-label="Lý do trả" /></Form.Item> }] : []),
          ]} />
        </Card>
        <Card className="min-w-0 border-border-divider xl:col-span-4 2xl:col-span-3">
          <h3 className="mb-4 flex items-center gap-2 border-b border-border-divider pb-3 text-base font-semibold">
            <SolutionOutlined aria-hidden /> Thông tin yêu cầu
          </h3>
          <Form.Item label={supplier ? 'Kho xuất' : 'Kho tiếp nhận'}><Input value={warehouse} readOnly /></Form.Item>
          <Form.Item label={supplier ? 'Nhà cung cấp' : 'Khách hàng'}><Input value={doc.counterpartyName || '—'} readOnly /></Form.Item>
          <ReturnPlannedDateField supplier={supplier} existingDate={doc.header?.plannedDate} />
          {supplier && canLinkStocktake && lines.some(line => line.details?.ownerType === 'STORE') && (
            <Form.Item name="relatedStocktakeId" label="Chứng từ kiểm kê liên quan">
              <RecordPicker kind="stocktakes" title="Chứng từ kiểm kê liên quan"
                filters={{ warehouseId: doc.header?.warehouseId, purpose: 'supplier-returns' }}
                selectedRow={doc.relatedStocktake && { _id: doc.relatedStocktake.id, documentNo: doc.relatedStocktake.documentNo }} />
            </Form.Item>
          )}
          <Form.Item name="note" label="Ghi chú / lý do hủy" rules={confirm === 'cancel' || supplier ? required : undefined}>
            <Input.TextArea />
          </Form.Item>
          <div className="grid gap-2 border-t border-border-divider pt-4">
            <Button variant="outline" disabled={exceedsCustomerLimit} onClick={() => void save('edit')}>Lưu chỉnh sửa</Button>
            <Button type="primary" disabled={exceedsCustomerLimit} onClick={() => void form.validateFields().then(() => {
              setReviewed(false);
              setConfirm('submit');
              void readReview({ resource, id: doc._id });
            }, () => undefined)}>Gửi đề nghị</Button>
            <Button variant="outline" onClick={() => setConfirm('cancel')}>Hủy bản nháp</Button>
          </div>
        </Card>
      </div>
      <Modal title={confirm === 'cancel' ? 'Hủy bản nháp' : 'Kiểm tra trước khi gửi'} open={Boolean(confirm)} confirmLoading={isLoading}
        okText={confirm === 'cancel' ? 'Xác nhận hủy' : 'Xác nhận gửi'}
        okButtonProps={{ disabled: confirm === 'submit' && (review.isFetching || !review.currentData || !!review.error || hasOverage || (hasOverlap && !reviewed)) }}
        onCancel={() => { if (!isLoading) setConfirm(undefined); }} onOk={() => confirm && void save(confirm)}>
        {confirm === 'cancel' ? 'Nhập lý do trong ô ghi chú trước khi xác nhận hủy.' : <>
          {review.isFetching && <p>Đang kiểm tra số lượng mới nhất…</p>}
          {review.error && <Alert type="error" showIcon message={errorText(review.error)}
            action={<Button onClick={() => void readReview({ resource, id: doc._id })}>Kiểm tra lại</Button>} />}
          {review.currentData?.map(row => {
            const index = lines.findIndex(line => line._id === row.lineId), line = lines[index];
            if (!line) return null;
            return <div key={row.lineId} className="border-b border-border-divider py-2">
              <ReturnProductCell line={line} />
              {line.lotCode && <div className="text-xs text-text-secondary">{line.lotCode}</div>}
              <div>{supplier ? `Tồn vật lý ${quantityLabel(row.physical, line)} · Đang giữ ${quantityLabel(row.reserved, line)}`
                : `Theo nguồn ${quantityLabel(row.received, line)} · Đã dùng hạn mức ${quantityLabel(row.claimed, line)}`}</div>
              <div>{`Lần này ${quantityLabel(quantities[index], line)}`}{row.available != null && ` · Còn ${quantityLabel(row.available, line)}`}</div>
            </div>;
          })}
          {hasOverage && <Alert type="warning" showIcon message="Lượng nhập vượt mức hiện tại. Quay lại và sửa dòng tương ứng." />}
          {hasOverlap && <Checkbox checked={reviewed} onChange={event => setReviewed(event.target.checked)}>Đã kiểm tra phần hàng đang được giữ hoặc đã dùng hạn mức</Checkbox>}
        </>}
      </Modal>
  </Form>;
}
