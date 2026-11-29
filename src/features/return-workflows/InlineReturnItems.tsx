import { Button, Form, Input, Select, Table, Typography } from '@shared/ui';
import type { LookupFilters, LookupRow } from './api';
import { RecordPicker } from './RecordPicker';
import { quantityLabel, WorkflowQuantityInput } from './WorkflowQuantity';
import { quantityError, quantityUnits } from './quantity';
import { required } from './workflow-ui';

export function quantityFromSource(row: LookupRow, quantity: string | undefined) {
  return quantityLabel(quantity, { ...row, baseUnitSnapshot: row.unit });
}

export function lotAllowance(row: LookupRow, lotQty: string) {
  const sourceQty = row.sourceAvailableQty ?? row.availableQty;
  const source = quantityUnits(sourceQty || '');
  const lot = quantityUnits(lotQty);
  return sourceQty && source !== undefined && lot !== undefined && source < lot ? sourceQty : lotQty;
}

function withLot(row: LookupRow, lotId?: string) {
  if (!row.sourceLots) return row;
  const lot = row.sourceLots.find(option => option.lotId === lotId);
  const sourceAvailableQty = row.sourceAvailableQty ?? row.availableQty ?? undefined;
  return { ...row, lotId: lot?.lotId, lotCode: lot?.manufacturerLot, sourceAvailableQty,
    availableQty: lot ? lotAllowance(row, lot.availableQty) : sourceAvailableQty };
}

export function InlineReturnItems({ filters, supplier, disabled, selectedLines, onSelect, onRemove }: {
  filters: LookupFilters;
  supplier: boolean;
  disabled: boolean;
  selectedLines: Record<number, LookupRow>;
  onSelect: (index: number, row?: LookupRow) => void;
  onRemove: (index: number) => void;
}) {
  const form = Form.useFormInstance();
  const sourceField = supplier ? 'originLineId' : 'salesIssueLineId';

  return <Form.List name="lines" rules={[{ validator: async (_, rows) => {
    if (!rows?.length) throw new Error('Thêm ít nhất một dòng hàng.');
  } }]}>{(fields, { add, remove }, { errors }) => (
    <section className="min-w-0 space-y-4">
      <Typography.Title level={4}>Hàng hóa</Typography.Title>
      {filters.withoutSalesOrder && <p className="text-sm text-text-secondary">Chỉ hiện phiếu xuất bán độc lập và chứng từ giao ngoài đã xác minh.</p>}
      <Table bordered size="small" rowKey="key" pagination={false} scroll={{ x: 1080 }} dataSource={fields}
        locale={{ emptyText: 'Chưa có dòng hàng' }} columns={[
          { title: 'STT', width: 56, render: (_, field) => field.name + 1 },
          { title: 'Dòng chứng từ nguồn', width: 300, render: (_, { name }) => {
            const otherSource = Object.entries(selectedLines).find(([index]) => Number(index) !== name)?.[1];
            const documentId = filters.documentId || (filters.withoutSalesOrder ? otherSource?.documentId : undefined);
            const resetSource = (row?: LookupRow) => {
              const selected = row && withLot(row, row.sourceLots?.length === 1 ? row.sourceLots[0].lotId : undefined);
              form.setFieldValue(['lines', name, 'qtyBase'], undefined);
              form.setFieldValue(['lines', name, 'lotId'], selected?.sourceLots ? selected.lotId : undefined);
              form.setFieldValue(['lines', name, 'defectHoldId'], undefined);
              onSelect(name, selected);
            };
            return <Form.Item className="mb-0" name={[name, sourceField]} rules={required}>
              <RecordPicker kind="sources" title="Dòng nguồn" selectedRow={selectedLines[name]} filters={documentId ? { ...filters, documentId } : filters} disabled={disabled}
                onSelect={resetSource} onChange={value => { if (!value) resetSource(); }} />
            </Form.Item>;
          } },
          { title: 'Lô hàng', width: 184, render: (_, { name }) => {
            const row = selectedLines[name];
            if (!row?.sourceLots) return row?.manufacturerLot || row?.lotCode || '—';
            return <Form.Item className="mb-0" name={[name, 'lotId']} rules={required}>
              <Select<string> aria-label="Lô hàng khách trả" placeholder={row.sourceLots.length ? 'Chọn lô đã xuất' : 'Không có lô đã xuất'} disabled={disabled}
                options={row.sourceLots.map(lot => ({
                  value: lot.lotId, label: lot.manufacturerLot + ' · còn ' + quantityFromSource(row, lotAllowance(row, lot.availableQty)),
                }))}
                onChange={lotId => {
                  form.setFieldValue(['lines', name, 'qtyBase'], undefined);
                  onSelect(name, withLot(row, lotId));
                }} />
            </Form.Item>;
          } },
          { title: 'Số lượng đề nghị', width: 232, render: (_, { name }) => {
            const row = selectedLines[name];
            const available = row?.availableQty ?? undefined;
            return <Form.Item className="mb-0" name={[name, 'qtyBase']}
              extra={row && available != null && (!row.sourceLots || row.lotId) ? 'Còn đề nghị ' + quantityFromSource(row, available) : undefined}
              rules={[...required, { validator: async (_, value: string) => {
                const error = quantityError(value, available, false, row?.wholeBaseUnits);
                if (error) throw new Error(error);
              } }]}>
              <WorkflowQuantityInput label={'Số lượng phần ' + (name + 1)} line={row && { ...row, baseUnitSnapshot: row.unit }}
                disabled={disabled || !row || Boolean(row.sourceLots && !row.lotId)} />
            </Form.Item>;
          } },
          supplier
            ? { title: 'Hàng lỗi giữ chỗ', width: 176, render: (_, { name }) => <Form.Item className="mb-0" name={[name, 'defectHoldId']}>
              <RecordPicker kind="holds" title="Báo cáo hàng lỗi" filters={filters} disabled={disabled || !selectedLines[name]} />
            </Form.Item> }
            : { title: 'Lý do trả', width: 176, render: (_, { name }) => <Form.Item className="mb-0" name={[name, 'reason']}>
              <Input aria-label={'Lý do phần ' + (name + 1)} disabled={disabled} />
            </Form.Item> },
          { title: 'Thao tác', width: 132, render: (_, { name }) => (
            <div className="flex flex-wrap gap-2">
              {!supplier && selectedLines[name] && <Button disabled={disabled} onClick={() => {
                const row = selectedLines[name];
                add({ [sourceField]: row._id, lotId: row.sourceLots ? row.lotId : undefined });
                onSelect(fields.length, row);
              }}>Chia thêm phần</Button>}
              <Button danger disabled={disabled} aria-label={'Xóa dòng ' + (name + 1)} onClick={() => {
                remove(name);
                onRemove(name);
              }}>Xóa dòng</Button>
            </div>
          ) },
        ]} />
      <Button disabled={disabled} onClick={() => add({})}>Thêm dòng hàng</Button>
      <Form.ErrorList errors={errors} />
    </section>
  )}</Form.List>;
}
