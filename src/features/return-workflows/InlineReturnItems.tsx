import { BranchesOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Select, Table, Typography } from '@shared/ui';
import type { LookupFilters, LookupRow } from './api';
import { RecordPicker } from './RecordPicker';
import { ReturnQuantityField, ReturnUnitField } from './ReturnQuantityFields';
import { ReturnRequestProductCell } from './ReturnProductCell';
import { quantityLabel, useReturnQuantityDisplay } from './WorkflowQuantity';
import { quantityUnits, type customerReturnQuantityLimits } from './quantity';
import { useIsMobile } from '@shared/hooks';
import { SupplierLineMobileCards, type SupplierLineColumn } from './SupplierLineMobileCards';
import { required, ReturnPlannedDateField } from './workflow-ui';

export function quantityFromSource(row: LookupRow, quantity: string | undefined, format = quantityLabel) {
  return format(quantity, row);
}

export function sourceLineQuantity(row: LookupRow, quantity: string | undefined, format = quantityLabel) {
  return quantityFromSource(row.sourceLots && row.sourceLots.length > 1
    ? { ...row, baseUnitsPerPackage: undefined, packagingSnapshot: undefined } : row, quantity, format);
}

export function lotAllowance(row: LookupRow, lotQty: string) {
  const sourceQty = row.sourceAvailableQty ?? row.availableQty;
  const source = quantityUnits(sourceQty || '');
  const lot = quantityUnits(lotQty);
  return sourceQty && source !== undefined && lot !== undefined && source < lot ? sourceQty : lotQty;
}

export function withLot(row: LookupRow, lotId?: string) {
  if (!row.sourceLots) return row;
  const lot = row.sourceLots.find(option => option.lotId === lotId);
  const sourceAvailableQty = row.sourceAvailableQty ?? row.availableQty ?? undefined;
  return { ...row, lotId: lot?.lotId, lotCode: lot?.manufacturerLot, sourceAvailableQty,
    baseUnitsPerPackage: lot?.baseUnitsPerPackage ?? (row.sourceLots.length === 1 ? row.baseUnitsPerPackage : undefined),
    packageUnit: lot?.packageUnit ?? (row.sourceLots.length === 1 ? row.packageUnit : undefined),
    packagingSnapshot: row.sourceLots.length === 1 ? row.packagingSnapshot : undefined,
    availableQty: lot ? lotAllowance(row, lot.availableQty) : sourceAvailableQty };
}

const allowanceBasisLabels = { RECEIVED: 'Khách đã nhận', ISSUE: 'Hạn mức từ phiếu xuất', HISTORICAL: 'Hạn mức đã xác minh' };

function AllowanceFacts({ label, format, facts }: { label: string; format: (quantity: string | undefined) => string; facts: [string, string | undefined][] }) {
  return <dl aria-label={label} className="mt-2 space-y-1 text-sm text-text-secondary">
    {facts.map(([name, quantity]) => <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-2">
      <dt>{name}</dt>
      <dd className="m-0 font-medium tabular-nums text-text-main">{format(quantity)}</dd>
    </div>)}
  </dl>;
}

export function InlineReturnItems({ filters, supplier, disabled, selectedLines, balances, onSelectBalance, requestLimits, onSelect, onRemove }: {
  filters: LookupFilters;
  supplier: boolean;
  disabled: boolean;
  selectedLines: Record<number, LookupRow>;
  balances?: Record<string, LookupRow>;
  onSelectBalance?: (row: LookupRow) => void;
  requestLimits?: ReturnType<typeof customerReturnQuantityLimits>;
  onSelect: (index: number, row?: LookupRow) => void;
  onRemove: (index: number) => void;
}) {
  const isMobile = useIsMobile();
  const { format } = useReturnQuantityDisplay();
  const form = Form.useFormInstance();
  const lines = Form.useWatch('lines', form) ?? [];
  const balanceFor = (index: number) => balances?.[lines[index]?.balanceId];
  const supplierFilters = (balance?: LookupRow) => ({ ...filters, lotId: balance?.lotId, balanceId: balance?._id });
  const sourceField = supplier ? 'originLineId' : 'salesIssueLineId';

  return <Form.List name="lines" rules={[{ validator: async (_, rows) => {
    if (!rows?.length) throw new Error('Thêm ít nhất một dòng hàng.');
  } }]}>{(fields, { add, remove }, { errors }) => {
    const columns: SupplierLineColumn<(typeof fields)[number]>[] = [
          {
            title: 'Sản phẩm', width: 240, render: (_, { name }) => {
              const row = selectedLines[name];
              const product = row ?? balanceFor(name);
              return <ReturnRequestProductCell sku={product?.productCode} name={product?.name || product?.productNameSnapshot} unit={product?.unit} productImageUrl={product?.productImageUrl} />;
            },
          },
          ...(supplier ? [{ title: 'Hàng tồn theo lô và vị trí', width: 240, render: (_: unknown, { name }: { name: number }) => {
            const balance = balanceFor(name);
            const resetSource = () => {
              form.setFieldValue(['lines', name, sourceField], undefined);
              form.setFieldValue(['lines', name, 'enteredQty'], undefined);
              form.setFieldValue(['lines', name, 'enteredUnit'], undefined);
              form.setFieldValue(['lines', name, 'defectHoldId'], undefined);
              onSelect(name, undefined);
            };
            return <Form.Item className="mb-0" name={[name, 'balanceId']} rules={required}>
              <RecordPicker kind="balances" title="Hàng tồn" filters={filters} selectedRow={balance} disabled={disabled}
                onChange={resetSource} onSelect={onSelectBalance} />
            </Form.Item>;
          } }] : []),
          { title: 'Dòng chứng từ nguồn', width: 260, render: (_, { name }) => {
            const row = selectedLines[name];
            const balance = balanceFor(name);
            const allowance = row?.returnAllowance;
            const otherSource = Object.entries(selectedLines).find(([index]) => Number(index) !== name)?.[1];
            const documentId = filters.documentId || (filters.withoutSalesOrder ? otherSource?.documentId : undefined);
            const resetSource = (row?: LookupRow) => {
              const selected = row && withLot(row, row.sourceLots?.length === 1 ? row.sourceLots[0].lotId : undefined);
              form.setFieldValue(['lines', name, 'enteredQty'], undefined);
              form.setFieldValue(['lines', name, 'enteredUnit'], undefined);
              form.setFieldValue(['lines', name, 'lotId'], selected?.sourceLots ? selected.lotId : undefined);
              form.setFieldValue(['lines', name, 'defectHoldId'], undefined);
              onSelect(name, selected);
            };
            return <><Form.Item className="mb-0" name={[name, sourceField]} rules={required}>
              <RecordPicker key={balance?._id} kind="sources" title="Dòng nguồn" selectedRow={row} filters={supplier ? supplierFilters(balance) : documentId ? { ...filters, documentId } : filters} disabled={disabled || (supplier && !balance)} compactDocument
                onSelect={resetSource} onChange={value => { if (!value) resetSource(); }} />
            </Form.Item>
            {!supplier && row && allowance && <AllowanceFacts label="Hạn mức dòng chứng từ" format={quantity => sourceLineQuantity(row, quantity, format)} facts={[
              [allowanceBasisLabels[allowance.basis], allowance.basisQty],
              ['Đã dùng hạn mức', allowance.claimedQty],
              ['Còn theo dòng', row.sourceAvailableQty ?? row.availableQty ?? undefined],
            ]} />}</>;
          } },
          ...(!supplier ? [{ title: 'Lô hàng', width: 190, render: (_: unknown, { name }: { name: number }) => {
            const row = selectedLines[name];
            if (!row?.sourceLots) return row?.manufacturerLot || row?.lotCode || '—';
            const lot = row.sourceLots.find(option => option.lotId === row.lotId);
            return <><Form.Item className="mb-0" name={[name, 'lotId']} rules={required}>
              <Select<string> size={supplier ? undefined : 'small'} aria-label="Lô hàng khách trả" placeholder={row.sourceLots.length ? 'Chọn lô đã xuất' : 'Không có lô đã xuất'} disabled={disabled}
                labelRender={supplier ? undefined : ({ label }) => row.lotCode || label}
                options={row.sourceLots.map(lot => ({
                  value: lot.lotId, label: lot.manufacturerLot + ' · còn ' + quantityFromSource(withLot(row, lot.lotId), lotAllowance(row, lot.availableQty), format),
                }))}
                onChange={lotId => {
                  form.setFieldValue(['lines', name, 'enteredQty'], undefined);
                  onSelect(name, withLot(row, lotId));
                }} />
            </Form.Item>
            {!supplier && lot && <AllowanceFacts label="Hạn mức lô đã chọn" format={quantity => quantityFromSource(row, quantity, format)} facts={[
              ['Đã xuất theo lô', lot.quantityBase],
              ['Đã dùng hạn mức', lot.claimedQty],
              ['Còn theo lô', lot.availableQty],
            ]} />}</>;
          } }] : []),
          { title: 'Số lượng đề nghị', width: 146, render: (_, { name }) => {
            const row = selectedLines[name];
            return <ReturnQuantityField index={name} source={row} requestLimit={requestLimits?.[name]}
              disabled={disabled || Boolean(row?.sourceLots && !row.lotId)} />;
          } },
          { title: 'Đơn vị nhập', width: 114, render: (_, { name }) => {
            const row = selectedLines[name];
            return <ReturnUnitField index={name} source={row} disabled={disabled || Boolean(row?.sourceLots && !row.lotId)} />;
          } },
          supplier
            ? { title: 'Hàng lỗi giữ chỗ', render: (_, { name }) => <Form.Item className="mb-0" name={[name, 'defectHoldId']}>
              <RecordPicker key={balanceFor(name)?._id} kind="holds" title="Báo cáo hàng lỗi" filters={supplierFilters(balanceFor(name))} disabled={disabled || !selectedLines[name]} />
            </Form.Item> }
            : { title: 'Lý do trả', render: (_, { name }) => <Form.Item className="mb-0" name={[name, 'reason']}>
              <Input.TextArea aria-label={'Lý do phần ' + (name + 1)} placeholder="Lý do của dòng (tùy chọn)" rows={2} disabled={disabled} />
            </Form.Item> },
          ...(!supplier ? [{ title: 'Ngày dự kiến mang đến', width: 165, render: (_: unknown, { name }: { name: number }) =>
            <ReturnPlannedDateField supplier={false} fieldName={[name, 'plannedDate']} index={name} disabled={disabled} /> }] : []),
          { title: 'Thao tác', width: supplier ? 80 : 104, render: (_, { name }) => (
            <div className="flex items-center justify-center gap-1">
              {!supplier && selectedLines[name] && <Button variant="ghost" size="small" icon={<BranchesOutlined aria-hidden />}
                aria-label="Chia thêm phần" title="Chia thêm phần" disabled={disabled} onClick={() => {
                const row = selectedLines[name];
                add({ [sourceField]: row._id, lotId: row.sourceLots ? row.lotId : undefined });
                onSelect(fields.length, row);
              }} />}
              <Button variant="ghost" size="small" icon={<DeleteOutlined aria-hidden className="text-text-error" />} title="Xóa dòng"
                disabled={disabled} aria-label={'Xóa dòng ' + (name + 1)} onClick={() => {
                remove(name);
                onRemove(name);
              }} />
            </div>
          ) },
    ];
    return <section className="min-w-0 space-y-4 rounded-md border border-border-divider bg-bg-card p-4 sm:p-6">
      <Typography.Title level={4} className="m-0! border-b border-border-divider pb-3">Danh sách sản phẩm</Typography.Title>
      {filters.withoutSalesOrder && <p className="text-sm text-text-secondary">Chỉ hiện phiếu xuất bán độc lập và chứng từ giao ngoài đã xác minh.</p>}
      {!supplier && Object.values(selectedLines).some(row => row.returnAllowance) &&
        <p className="text-sm text-text-secondary">Hạn mức đã dùng gồm hàng đã trả và lượng còn giữ trên các đề nghị đã gửi.</p>}
      {supplier && isMobile ? <SupplierLineMobileCards rows={fields} columns={columns} emptyText="Chưa có dòng hàng" />
        : <Table bordered size="small" rowKey="key" pagination={false} scroll={{ x: supplier ? 1350 : 1365 }} dataSource={fields}
            className="[&_tbody>tr>td.ant-table-cell]:align-top!" locale={{ emptyText: 'Chưa có dòng hàng' }} columns={columns} />}
      <Button variant="outline" icon={<PlusOutlined aria-hidden />} disabled={disabled} onClick={() => add({})}>Thêm dòng hàng</Button>
      <Form.ErrorList errors={errors} />
    </section>;
  }}</Form.List>;
}
