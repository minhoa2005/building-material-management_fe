import { SolutionOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Checkbox, Form, Input, Modal, Table } from '@shared/ui';
import { useLazyReturnDraftReviewQuery, useWorkflowCommandMutation, type Line, type LookupRow, type WorkflowDocument } from '../../api';
import { useReturnQuantityDisplay } from '../../WorkflowQuantity';
import { InspectionQuantityInput } from './InspectionQuantityInput';
import { errorText, required, ReturnPlannedDateField, customerLinePlannedDate, type Resource } from '../../workflow-ui';
import { customerReturnQuantityLimits, normalizeReturnRequestQuantity, quantityError } from '../../quantity';
import { RecordPicker } from '../../RecordPicker';
import { ReturnProductCell } from '../../ReturnProductCell';
import { InlineReturnItems } from '../../InlineReturnItems';

type SupplierDraftLine = { originLineId?: string; balanceId?: string; defectHoldId?: string; enteredQty?: string; enteredUnit?: string };
type DraftForm = { lines?: SupplierDraftLine[]; note: string; cancelReason?: string; plannedDate?: string; plannedDates?: string[]; customerPhone?: string; quantities: string[]; reasons: string[]; relatedStocktakeId?: string };
type DraftAction = 'edit' | 'submit' | 'cancel';

export function ReturnDraftEditor({ doc, resource, warehouse, canLinkStocktake, onSaved }: {
  doc: WorkflowDocument; resource: Resource; warehouse: string; canLinkStocktake?: boolean; onSaved: () => void;
}) {
  const { format: quantityLabel } = useReturnQuantityDisplay();

  const [form] = Form.useForm<DraftForm>();
  const [command, { isLoading }] = useWorkflowCommandMutation();
  const [confirm, setConfirm] = useState<'submit' | 'cancel'>();
  const [readReview, review] = useLazyReturnDraftReviewQuery();
  const [reviewed, setReviewed] = useState(false);
  const [failure, setFailure] = useState('');
  const pending = useRef({ fingerprint: '', key: '' });
  const supplier = resource === 'supplier-returns';
  const lines = doc.lines ?? [];
  const editStockLines = supplier && lines.some(line => line.details?.ownerType === 'STORE');
  const initialStockLines: SupplierDraftLine[] = lines.map(line => ({
    originLineId: line.details?.originLineId, balanceId: line.details?.sourceBalanceId,
    defectHoldId: line.details?.defectHoldId, enteredQty: line.qtyBase,
  }));
  const [selectedLines, setSelectedLines] = useState<Record<number, LookupRow>>(() => Object.fromEntries(lines.flatMap((line, index) => {
    const id = line.details?.originLineId;
    return id ? [[index, { ...line, _id: id, productCode: line.productSku, documentNo: line.sources?.[0]?.documentId }]] : [];
  })));
  const [balances, setBalances] = useState<Record<string, LookupRow>>(() => Object.fromEntries(lines.flatMap(line => {
    const id = line.details?.sourceBalanceId;
    return id ? [[id, { ...line, _id: id, code: line.lotCode, lotId: line.lotId, locationCode: line.sourceBinCode,
      productCode: line.productSku, ownerType: line.details?.ownerType }]] : [];
  })));
  const stockLines = Form.useWatch('lines', form) ?? initialStockLines;
  const enteredQuantities = Form.useWatch('quantities', form) ?? [];
  const quantities = editStockLines ? stockLines.map((line, index) =>
    normalizeReturnRequestQuantity(line.enteredQty, line.enteredUnit, selectedLines[index]).qtyBase) : enteredQuantities;
  const stockLinesChanged = editStockLines && (stockLines.length !== initialStockLines.length || stockLines.some((line, index) =>
    line.originLineId !== initialStockLines[index]?.originLineId || line.balanceId !== initialStockLines[index]?.balanceId ||
    line.defectHoldId !== initialStockLines[index]?.defectHoldId));
  const hasStoreLine = stockLines.some(line => line.balanceId && balances[line.balanceId]?.ownerType === 'STORE');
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
    const values = action === 'cancel' ? await form.validateFields(['cancelReason']).catch(() => undefined)
      : await form.validateFields().catch(() => undefined);
    if (!values) return;
    const editedRows = editStockLines && action !== 'cancel' ? values.lines?.map(({ enteredQty, enteredUnit, ...source }, index) => ({
      ...source, qtyBase: normalizeReturnRequestQuantity(enteredQty, enteredUnit, selectedLines[index]).qtyBase,
    })) : undefined;
    if (editedRows && new Set(editedRows.map(line => line.originLineId)).size !== editedRows.length) {
      setFailure('Mỗi dòng chứng từ nguồn chỉ được chọn một lần.');
      return;
    }
    const payload = {
      expectedVersion: doc.version, note: action === 'cancel' ? values.cancelReason?.trim() : values.note.trim(),
      ...(action !== 'cancel' && {
        warehouseId: doc.header?.warehouseId,
        ...(supplier && { plannedDate: values.plannedDate || null }),
        ...(supplier ? { supplierId: doc.header?.supplierId, relatedStocktakeId: canLinkStocktake ? (hasStoreLine ? values.relatedStocktakeId : undefined) : doc.header?.relatedStocktakeId } : {
          customerName: doc.header?.customerName, customerPhone: values.customerPhone?.trim(),
          salesOrderReference: doc.header?.salesOrderReference,
        }),
        lines: editedRows ?? lines.map((line, index) => ({
          qtyBase: values.quantities[index],
          ...(supplier ? {
            originLineId: line.details?.originLineId, balanceId: line.details?.sourceBalanceId,
            defectHoldId: line.details?.defectHoldId,
          } : {
            historicalExternalLineId: line.details?.historicalExternalLineId,
            salesIssueLineId: line.details?.originalIssueLineId,
            lotId: doc.header?.intakeMode === 'DIRECT' && line.details?.originalIssueLineId ? line.lotId : undefined,
            reason: values.reasons[index],
            plannedDate: values.plannedDates?.[index] || null,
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
      lines: editStockLines ? initialStockLines : undefined,
      plannedDate: doc.header?.plannedDate ?? '',
      plannedDates: lines.map(line => customerLinePlannedDate(line, doc.header?.plannedDate)),
      customerPhone: doc.header?.customerPhone,
      note: doc.note || '', relatedStocktakeId: doc.header?.relatedStocktakeId, quantities: lines.map(line => line.qtyBase), reasons: lines.map(line => line.details?.reason),
    }} className="space-y-4">
      {failure && <Alert type="error" showIcon message={failure} />}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {editStockLines ? <div className="min-w-0 xl:col-span-8 2xl:col-span-9">
          <InlineReturnItems supplier disabled={isLoading} filters={{
            purpose: 'supplier-returns', warehouseId: doc.header?.warehouseId, supplierId: doc.header?.supplierId,
          }} balances={balances} selectedLines={selectedLines}
            onSelectBalance={row => setBalances(previous => ({ ...previous, [row._id]: row }))}
            onSelect={(index, row) => setSelectedLines(previous => {
              const next = { ...previous };
              if (row) next[index] = row;
              else delete next[index];
              return next;
            })}
            onRemove={index => setSelectedLines(previous => Object.fromEntries(Object.entries(previous)
              .filter(([key]) => Number(key) !== index)
              .map(([key, row]) => [Number(key) > index ? Number(key) - 1 : Number(key), row])))}
          />
        </div> : <Card className="min-w-0 border-border-divider xl:col-span-8 2xl:col-span-9">
          <h3 className="mb-4 border-b border-border-divider pb-3 text-base font-semibold">Danh sách sản phẩm</h3>
          <Table<Line> rowKey="_id" dataSource={lines} pagination={false} bordered tableLayout="fixed" scroll={{ x: supplier ? 640 : 945 }}
            className={supplier ? undefined : '[&_.ant-table-tbody>tr>td]:align-top'} columns={[
            { title: 'Hàng hóa', render: (_, line) => <ReturnProductCell line={line} /> },
            { title: 'Lô', dataIndex: 'lotCode', width: 120, className: 'break-words' },
            { title: 'Số lượng đề nghị', width: supplier ? 190 : 220, render: (_, line, index) => <Form.Item name={['quantities', index]}
              className={supplier ? undefined : 'mb-0!'}
              validateStatus={customerLimits[index]?.exceeded ? 'error' : undefined}
              extra={customerLimits[index]?.exceeded && <div role="alert" className="text-text-error">Tổng các phần vượt lượng còn được đề nghị.</div>}
              rules={[...required, {
              validator: async (_, value) => { const error = quantityError(value, undefined, false, line.wholeBaseUnits); if (error) throw new Error(error); },
            }]}><InspectionQuantityInput line={line} label="Số lượng đề nghị" index={index} limit={customerLimits[index]?.available} /></Form.Item> },
            ...(!supplier ? [{
              title: 'Ngày dự kiến mang đến', width: 165, render: (_: unknown, line: Line, index: number) =>
                <ReturnPlannedDateField supplier={false} fieldName={['plannedDates', index]} index={index}
                  existingDate={customerLinePlannedDate(line, doc.header?.plannedDate)} />,
            }, { title: 'Lý do trả', width: 260, render: (_: unknown, _line: Line, index: number) =>
              <Form.Item className="mb-0!" name={['reasons', index]} rules={required}>
                <Input.TextArea size="small" aria-label="Lý do trả" autoSize={{ minRows: 1, maxRows: 4 }} />
              </Form.Item> }] : []),
          ]} />
        </Card>}
        <Card className="min-w-0 border-border-divider xl:col-span-4 2xl:col-span-3">
          <h3 className="mb-4 flex items-center gap-2 border-b border-border-divider pb-3 text-base font-semibold">
            <SolutionOutlined aria-hidden /> Thông tin yêu cầu
          </h3>
          <Form.Item label={supplier ? 'Kho xuất' : 'Kho tiếp nhận'}><Input value={warehouse} readOnly /></Form.Item>
          <Form.Item label={supplier ? 'Nhà cung cấp' : 'Khách hàng'}><Input value={doc.counterpartyName || '—'} readOnly /></Form.Item>
          {!supplier && <Form.Item name="customerPhone" label="Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)" rules={[{ max: 30 }]}>
            <Input type="tel" maxLength={30} />
          </Form.Item>}
          {supplier && <ReturnPlannedDateField supplier existingDate={doc.header?.plannedDate} />}
          {supplier && canLinkStocktake && hasStoreLine && (
            <Form.Item name="relatedStocktakeId" label="Chứng từ kiểm kê liên quan">
              <RecordPicker kind="stocktakes" title="Chứng từ kiểm kê liên quan"
                filters={{ warehouseId: doc.header?.warehouseId, purpose: 'supplier-returns' }}
                selectedRow={doc.relatedStocktake && { _id: doc.relatedStocktake.id, documentNo: doc.relatedStocktake.documentNo }} />
            </Form.Item>
          )}
          <Form.Item name="note" label={supplier ? 'Lý do / ghi chú chung' : 'Ghi chú chung'} rules={supplier ? required : undefined}>
            <Input.TextArea maxLength={2000} />
          </Form.Item>
          <div className="grid gap-2 border-t border-border-divider pt-4">
            <Button variant="outline" disabled={exceedsCustomerLimit} onClick={() => void save('edit')}>Lưu chỉnh sửa</Button>
            {stockLinesChanged && <p className="m-0 text-sm text-text-secondary">Lưu chỉnh sửa để kiểm tra hạn mức của các dòng mới trước khi gửi.</p>}
            <Button type="primary" disabled={exceedsCustomerLimit || stockLinesChanged} onClick={() => void form.validateFields().then(() => {
              setReviewed(false);
              setConfirm('submit');
              void readReview({ resource, id: doc._id });
            }, () => undefined)}>Gửi chủ cửa hàng duyệt</Button>
            <Button variant="outline" onClick={() => setConfirm('cancel')}>Hủy bản nháp</Button>
          </div>
        </Card>
      </div>
      <Modal title={confirm === 'cancel' ? 'Hủy bản nháp' : 'Kiểm tra trước khi gửi'} open={Boolean(confirm)} confirmLoading={isLoading}
        okText={confirm === 'cancel' ? 'Xác nhận hủy' : 'Xác nhận gửi'}
        okButtonProps={{ disabled: confirm === 'submit' && (review.isFetching || !review.currentData || !!review.error || hasOverage || (hasOverlap && !reviewed)) }}
        onCancel={() => { if (!isLoading) setConfirm(undefined); }} onOk={() => confirm && void save(confirm)}>
        {confirm === 'cancel' ? <Form.Item name="cancelReason" label="Lý do hủy" rules={required} preserve={false}>
          <Input.TextArea maxLength={2000} />
        </Form.Item> : <>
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
                : `Theo nguồn ${quantityLabel(row.received, { baseUnitSnapshot: line.baseUnitSnapshot })} · Đã dùng hạn mức ${quantityLabel(row.claimed, { baseUnitSnapshot: line.baseUnitSnapshot })}`}</div>
              <div>{`Lần này ${quantityLabel(quantities[index], line)}`}{row.available != null && ` · Còn ${quantityLabel(row.available, line)}`}</div>
            </div>;
          })}
          {hasOverage && <Alert type="warning" showIcon message="Lượng nhập vượt mức hiện tại. Quay lại và sửa dòng tương ứng." />}
          {hasOverlap && <Checkbox checked={reviewed} onChange={event => setReviewed(event.target.checked)}>Đã kiểm tra phần hàng đang được giữ hoặc đã dùng hạn mức</Checkbox>}
        </>}
      </Modal>
  </Form>;
}
