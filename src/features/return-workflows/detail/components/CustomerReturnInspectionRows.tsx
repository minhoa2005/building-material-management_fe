import { Button, Card, Form, Input, Select, Table } from '@shared/ui';
import { ReturnProductCell } from '../../ReturnProductCell';
import type { Line } from '../../api';
import { volumeError, quantityError, receiptPackagingOptions } from '../../quantity';
import { required } from '../../workflow-ui';
import { InspectionQuantityInput } from './InspectionQuantityInput';

type InspectionRow = { key: number; name: number; line?: Line };

const packagingConditions = [
  { value: 'SEALED', label: 'Nguyên niêm phong' },
  { value: 'OPENED', label: 'Đã mở' },
  { value: 'TORN', label: 'Rách' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
  { value: 'LOOSE', label: 'Hàng lẻ' },
];
const installationStatuses = [
  { value: 'UNUSED', label: 'Chưa sử dụng' },
  { value: 'INSTALLED', label: 'Đã thi công' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
];
const damageCauses = [
  { value: 'NONE', label: 'Không hỏng' },
  { value: 'CUSTOMER', label: 'Do khách' },
  { value: 'SUPPLIER', label: 'Do NCC' },
  { value: 'OTHER', label: 'Khác' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
];
const deadlineStatuses = [
  { value: 'WITHIN', label: 'Còn hạn đã xác minh' },
  { value: 'EXCEEDED', label: 'Quá hạn đã xác minh' },
  { value: 'NOT_APPLICABLE', label: 'Không áp dụng theo thỏa thuận' },
  { value: 'UNKNOWN', label: 'Chưa rõ' },
];

export function CustomerReturnInspectionRows({ rows, liveLines, initialInspection, limit, expandedRows, onToggle, split, remove }: {
  rows: InspectionRow[];
  liveLines?: Record<string, string>[];
  initialInspection: boolean;
  limit: (line: Line) => string;
  expandedRows: number[];
  onToggle: (index: number) => void;
  split?: (index: number) => void;
  remove?: (index: number) => void;
}) {
  const assessmentFields = (name: number) => <>
    <Form.Item name={[name, 'packagingCondition']} label="Bao bì" rules={required}><Select options={packagingConditions} /></Form.Item>
    <Form.Item name={[name, 'installationStatus']} label="Đã sử dụng / thi công?" rules={required}><Select options={installationStatuses} /></Form.Item>
    <Form.Item name={[name, 'damageCause']} label="Nguyên nhân hỏng" rules={required}><Select options={damageCauses} /></Form.Item>
    <Form.Item name={[name, 'deadlineStatus']} label="Điều kiện thời hạn" rules={required}><Select options={deadlineStatuses} /></Form.Item>
    <Form.Item name={[name, 'deadlineReference']} label="Căn cứ thời hạn / lý do chưa rõ" rules={[...required, {
      validator: async (_, value?: string) => {
        if (value && !value.trim()) throw new Error('Nhập căn cứ hoặc lý do chưa xác minh.');
      },
    }]}>
      <Input />
    </Form.Item>
    <Form.Item name={[name, 'assessmentReason']} label="Kết luận kiểm tra dòng" rules={required}>
      <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
    </Form.Item>
  </>;

  return <Card title="Chi tiết kiểm hàng" className="min-w-0" aria-label="Chi tiết kiểm hàng khách trả">
    <Table<InspectionRow> aria-label="Các dòng kiểm hàng trả" rowKey="key" bordered size="small" pagination={false}
      className="[&_.ant-table-tbody>tr>td]:align-top" dataSource={rows} scroll={{ x: initialInspection ? 960 : 800 }}
      expandable={{
        showExpandColumn: false,
        expandedRowKeys: rows.filter(row => expandedRows.includes(row.name)).map(row => row.key),
        expandedRowRender: (row, _index, _indent, expanded) => expanded
          ? <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">{assessmentFields(row.name)}</div>
          : null,
      }}
      columns={[
        { title: 'STT', key: 'sequence', width: 42, render: (_, { name }) => name + 1 },
        { title: 'Mặt hàng', key: 'source', width: 170, render: (_, { name, line }) => <>
          <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
          {line ? <ReturnProductCell line={line} /> : `Dòng ${name + 1}`}
        </> },
        { title: 'Số lô', key: 'lot', width: 105, render: (_, { line }) => <span className="break-words">{line?.lotCode || '—'}</span> },
        { title: 'Thực kiểm / Đề nghị', key: 'quantity', width: 184, render: (_, { name, line }) => {
          const label = `Số lượng thực tế (${line?.baseUnitSnapshot || 'đơn vị gốc'})`;
          return <>
            <Form.Item name={[name, 'qtyBase']} className="mb-1" rules={[...required, {
              validator: async (_, value: string) => {
                const error = quantityError(value, line ? limit(line) : undefined, true, line?.wholeBaseUnits);
                if (error) throw new Error(error);
              },
            }]}>
              <InspectionQuantityInput line={line} label={label} index={name} limit={line ? limit(line) : undefined} />
            </Form.Item>
          </>;
        } },
        ...(initialInspection ? [{ title: 'Quy cách thực nhận', key: 'packaging', width: 150, render: (_: unknown, { name }: InspectionRow) => <>
              <Form.Item name={[name, 'packagingState']} initialValue="SEALED">
                <Select aria-label="Quy cách thực nhận" options={[...receiptPackagingOptions]} />
              </Form.Item>
              {['OPEN', 'LOOSE'].includes(liveLines?.[name]?.packagingState || '') &&
                <Form.Item name={[name, 'measuredVolumeMm3']} label="Thể tích chiếm chỗ thực đo (m³, tùy chọn)" rules={[{
                  validator: async (_, value?: string) => {
                    const error = value && volumeError(value);
                    if (error) throw new Error(error);
                  },
                }]}>
                  <Input inputMode="decimal" placeholder="Để trống = tự ước tính theo lô" />
                </Form.Item>}
        </> }] : []),
        { title: 'Đánh giá', key: 'assessment', width: 260, render: (_, { name }) => {
          const open = expandedRows.includes(name);
          const checked = liveLines?.[name];
          const summary = [
            installationStatuses.find(option => option.value === checked?.installationStatus && option.value !== 'UNKNOWN')?.label,
            damageCauses.find(option => option.value === checked?.damageCause && option.value !== 'UNKNOWN')?.label,
            deadlineStatuses.find(option => option.value === checked?.deadlineStatus && option.value !== 'UNKNOWN')?.label,
          ].filter(Boolean).join(' · ');
          return <>
            <Button size="small" variant="outline" aria-expanded={open} onClick={() => onToggle(name)}>
              {open ? 'Thu gọn đánh giá' : 'Đánh giá dòng hàng'}
            </Button>
            {!open && summary && <div className="mt-1 text-sm text-text-secondary">{summary}</div>}
            {!open && <div hidden>{assessmentFields(name)}</div>}
          </>;
        } },
        ...(split ? [{ title: 'Thao tác', key: 'actions', width: 130, render: (_: unknown, row: InspectionRow) =>
          <div className="flex flex-col items-start gap-2">
            <Button size="small" variant="outline" onClick={() => split(row.name)}>Tách dòng</Button>
            {rows.length > 1 && <Button size="small" variant="ghost" onClick={() => remove?.(row.name)}>Bỏ phần</Button>}
          </div> }] : []),
      ]} />
  </Card>;
}
