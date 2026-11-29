import { Form, Input, Select, Table } from '@shared/ui';
import { ReturnProductCell } from '../../ReturnProductCell';
import type { Line } from '../../api';
import { quantityError, receiptPackagingOptions } from '../../quantity';
import { quantityLabel, WorkflowQuantityInput } from '../../WorkflowQuantity';
import { required } from '../../workflow-ui';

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

export function CustomerReturnInspectionRows({ rows, liveLines, initialInspection, limit }: {
  rows: InspectionRow[];
  liveLines?: Record<string, string>[];
  initialInspection: boolean;
  limit: (line: Line) => string;
}) {
  return <section className="min-w-0 space-y-4" aria-label="Hàng hóa kiểm tra">
    <h2 className="m-0 text-xl font-semibold text-text-main">Hàng hóa kiểm tra</h2>
    <Table<InspectionRow> aria-label="Các dòng kiểm hàng trả" rowKey="key" pagination={false} dataSource={rows} scroll={{ x: 1040 }}
      columns={[
        { title: 'STT', key: 'sequence', width: 48, render: (_, { name }) => name + 1 },
        { title: 'Hàng hóa / Lô', key: 'source', width: 200, render: (_, { name, line }) => <>
          <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
          {line ? <ReturnProductCell line={line} /> : `Dòng ${name + 1}`}
          {line?.lotCode && <div className="text-sm text-text-secondary">Lô {line.lotCode}</div>}
          {line && <div className="mt-2 text-sm text-text-secondary">Đề nghị {quantityLabel(limit(line), line)}</div>}
        </> },
        { title: 'Thực nhận', key: 'quantity', width: 264, render: (_, { name, line }) => {
          const label = `Số lượng thực tế (${line?.baseUnitSnapshot || 'đơn vị gốc'})`;
          return <>
            <Form.Item name={[name, 'qtyBase']} label={label} rules={[...required, {
              validator: async (_, value: string) => {
                const error = quantityError(value, line ? limit(line) : undefined, true, line?.wholeBaseUnits);
                if (error) throw new Error(error);
              },
            }]}>
              <WorkflowQuantityInput line={line} label={label} />
            </Form.Item>
            {initialInspection && <>
              <Form.Item name={[name, 'packagingState']} label="Quy cách thực nhận" initialValue="SEALED">
                <Select options={[...receiptPackagingOptions]} />
              </Form.Item>
              {['OPEN', 'LOOSE'].includes(liveLines?.[name]?.packagingState || '') &&
                <Form.Item name={[name, 'measuredVolumeMm3']} label="Thể tích chiếm chỗ thực đo (mm³, tùy chọn)" rules={[{
                  validator: async (_, value?: string) => {
                    const error = value && quantityError(value);
                    if (error) throw new Error(error);
                  },
                }]}>
                  <Input inputMode="decimal" placeholder="Để trống = tự ước tính theo lô" />
                </Form.Item>}
            </>}
          </>;
        } },
        { title: 'Tình trạng', key: 'condition', width: 208, render: (_, { name }) => <>
          <Form.Item name={[name, 'packagingCondition']} label="Bao bì" rules={required}><Select options={packagingConditions} /></Form.Item>
          <Form.Item name={[name, 'installationStatus']} label="Đã sử dụng / thi công?" rules={required}><Select options={installationStatuses} /></Form.Item>
          <Form.Item name={[name, 'damageCause']} label="Nguyên nhân hỏng" rules={required}><Select options={damageCauses} /></Form.Item>
        </> },
        { title: 'Đánh giá', key: 'assessment', width: 304, render: (_, { name }) => <>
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
        </> },
      ]} />
  </section>;
}
