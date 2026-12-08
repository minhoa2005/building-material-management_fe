import type { ReactNode } from 'react';
import { useIsMobile } from '@shared/hooks';
import { Button, Card, Form, Input, Select, Table } from '@shared/ui';
import { ReturnProductCell } from '../../ReturnProductCell';
import type { Line } from '../../api';
import { volumeError, quantityError, quantityUnits } from '../../quantity';
import { customerLinePlannedDate, required } from '../../workflow-ui';
import { inspectionPackagingOptions, inspectionQualityOptions } from './returnInspectionFields';
import { InspectionQuantityInput } from './InspectionQuantityInput';

type InspectionRow = { key: number; name: number; line?: Line };

export function CustomerReturnInspectionRows({ rows, liveLines, initialInspection, limit, split, remove, legacyDate, acceptedOnly }: {
  rows: InspectionRow[];
  liveLines?: Record<string, string>[];
  initialInspection: boolean;
  acceptedOnly?: boolean;
  limit: (line: Line) => string;
  split?: (index: number) => void;
  remove?: (index: number) => void;
  legacyDate?: string;
}) {
  const isMobile = useIsMobile();
  const columns: { title: string; key: string; width: number; render: (value: unknown, row: InspectionRow) => ReactNode }[] = [
        { title: 'STT', key: 'sequence', width: 42, render: (_, { name }) => name + 1 },
        { title: 'Mặt hàng', key: 'source', width: 170, render: (_, { name, line }) => <>
          <Form.Item name={[name, 'lineId']} hidden><Input /></Form.Item>
          {line ? <ReturnProductCell line={line} /> : `Dòng ${name + 1}`}
        </> },
        { title: 'Số lô', key: 'lot', width: 105, render: (_, { line }) => <span className="break-words">{line?.lotCode || '—'}</span> },
        { title: 'Ngày dự kiến mang đến', key: 'plannedDate', width: 140, render: (_, { line }) =>
          line ? customerLinePlannedDate(line, legacyDate)?.split('-').reverse().join('/') || '—' : '—' },
        { title: acceptedOnly ? 'Chấp nhận đợt này' : 'Thực kiểm đợt này', key: 'quantity', width: 184, render: (_, { name, line }) => {
          const label = `${acceptedOnly ? 'Số lượng chấp nhận' : 'Số lượng thực tế'} (${line?.baseUnitSnapshot || 'đơn vị gốc'})`;
          return <>
            <Form.Item name={[name, 'qtyBase']} className="mb-1" rules={[...required, {
              validator: async (_, value: string) => {
                const error = quantityError(value, line ? limit(line) : undefined, true, line?.wholeBaseUnits);
                if (error) throw new Error(error);
              },
            }]}>
              <InspectionQuantityInput line={line} label={label} index={name} limit={line ? limit(line) : undefined}
                limitLabel={initialInspection ? 'còn theo đề nghị' : 'được kiểm lại'} />
            </Form.Item>
          </>;
        } },
        ...(!acceptedOnly ? [{ title: 'Chất lượng', key: 'quality', width: 120, render: (_: unknown, { name }: InspectionRow) =>
          <Form.Item name={[name, 'qualityCode']} className="mb-0" rules={required}>
            <Select size="small" aria-label={`Chất lượng dòng hàng ${name + 1}`} options={inspectionQualityOptions} />
          </Form.Item> }] : []),
        { title: 'Bao bì', key: 'packaging', width: 148, render: (_, { name }) => <>
          <Form.Item name={[name, 'packagingCondition']} className="mb-0" rules={required}>
            <Select size="small" aria-label={`Bao bì dòng hàng ${name + 1}`} options={inspectionPackagingOptions} />
          </Form.Item>
          {initialInspection && liveLines?.[name]?.packagingCondition !== 'SEALED' && (quantityUnits(liveLines?.[name]?.qtyBase || '') ?? 0n) > 0n &&
            <Form.Item name={[name, 'measuredVolumeMm3']} className="mb-0 mt-2" rules={[{
              validator: async (_, value?: string) => {
                const error = value && volumeError(value);
                if (error) throw new Error(error);
              },
            }]}>
              <Input size="small" inputMode="decimal" aria-label="Thể tích chiếm chỗ thực đo (m³, tùy chọn)" placeholder="Thể tích thực đo (m³)" />
            </Form.Item>}
        </> },
        { title: 'Ghi chú', key: 'note', width: 145, render: (_, { name }) =>
          <Form.Item name={[name, 'assessmentReason']} className="mb-0">
            <Input size="small" maxLength={2000} aria-label={`Ghi chú dòng hàng ${name + 1}`} />
          </Form.Item> },
        ...(split ? [{ title: 'Thao tác', key: 'actions', width: 130, render: (_: unknown, row: InspectionRow) =>
          <div className="flex flex-col items-start gap-2">
            <Button size="small" variant="outline" onClick={() => split(row.name)}>Tách dòng</Button>
            {rows.length > 1 && <Button size="small" variant="ghost" onClick={() => remove?.(row.name)}>Bỏ phần</Button>}
          </div> }] : []),
  ];
  return <Card title="Chi tiết kiểm hàng" className="min-w-0 rounded-md border border-border-divider bg-bg-card" aria-label="Chi tiết kiểm hàng khách trả">
    {isMobile ? <div className="space-y-4">
      {rows.map(row => <article key={row.key} className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-3">
        {columns.find(column => column.key === 'source')?.render(undefined, row)}
        <dl className="m-0 grid grid-cols-2 gap-3 rounded-md bg-bg-app p-2.5 text-sm">
          {columns.filter(column => !['sequence', 'source'].includes(column.key)).map(column => <div key={column.key}>
            <dt className="mb-1 text-text-secondary">{column.title}</dt>
            <dd className="m-0">{column.render(undefined, row)}</dd>
          </div>)}
        </dl>
      </article>)}
    </div> : <Table<InspectionRow> aria-label="Các dòng kiểm hàng trả" rowKey="key" bordered size="small" pagination={false}
      className="[&_.ant-table-tbody>tr>td]:align-top" dataSource={rows} scroll={{ x: 'max-content' }} columns={columns} />}
  </Card>;
}
