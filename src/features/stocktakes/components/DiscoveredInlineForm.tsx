import { useState } from 'react';
import { errorText } from '@features/sales-execution';
import { Alert, Button, Form, Input, Select } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useStocktakeLotsQuery, type Stocktake } from '../api';
import { useStocktakeCommand } from '../commands';
import type { Labels } from '../labels';
import { OBJECT_ID, ownerLabels, qualityLabels, unitOf } from '../model';
import { EvidenceUploadField, evidenceRules } from './EvidenceUploadField';
import { quantityRules, requiredRule } from './formRules';

function LotSelect({ value, onChange, onUnit }: { value?: string; onChange?: (value: string) => void; onUnit: (unit?: string) => void }) {
  const [search, setSearch] = useState('');
  const query = useStocktakeLotsQuery(useDebounce(search.trim()));
  return <Select aria-label="Lô hàng" showSearch filterOption={false} value={value} onChange={(id: string) => { onChange?.(id); onUnit(unitOf((query.data ?? []).find(lot => lot.id === id) ?? {})); }} onSearch={setSearch}
    loading={query.isFetching} placeholder="Tìm theo mã lô của nhà sản xuất"
    notFoundContent={query.isError ? 'Không tải được danh sách lô' : 'Không có lô đã xác minh phù hợp'}
    options={(query.data ?? []).map(l => ({ value: l.id, label: `${l.product ? `${l.product.sku} · ${l.product.name} · ` : ''}Lô ${l.manufacturerLot}` }))}/>;
}

// Only third-party owners (supplier/customer) need an owner id; the store owns its own stock.
function OwnerIdField() {
  const ownerType = Form.useWatch('ownerType', Form.useFormInstance()) as string | undefined;
  if (!ownerType || ownerType === 'STORE') return null;
  return <Form.Item name="ownerId" label="Mã chủ hàng" rules={[...requiredRule, { pattern: OBJECT_ID, message: 'Mã chủ hàng không hợp lệ' }]}>
    <Input aria-label="Mã chủ hàng"/>
  </Form.Item>;
}

type Props = {
  doc: Stocktake;
  /** The location is implied by the table group it was opened from, so it is never asked again. */
  locationId: string;
  labels: Labels;
  /** Set when the location was confirmed empty: found stock then corrects that confirmation (reason required). */
  correction?: { emptyCountId: string; locationId: string };
  onDone: () => void;
  onCancel: () => void;
};

/** Inline form for stock found in a frozen location that is not in the book (book quantity 0). */
export function DiscoveredInlineForm({ doc, locationId, labels, correction, onDone, onCancel }: Props) {
  const command = useStocktakeCommand();
  const [error, setError] = useState('');
  // Base unit of the chosen lot; shown beside the quantity as soon as a lot is picked.
  const [unit, setUnit] = useState<string>();
  return <section className="min-w-0 space-y-4 rounded-lg bg-bg-app p-6" aria-label="Hàng phát hiện ngoài sổ">
    <h3 className="text-lg font-semibold">{correction ? 'Sửa xác nhận trống bằng hàng phát hiện' : 'Hàng phát hiện ngoài sổ'} · {labels.location(locationId)}</h3>
    <Alert type="info" showIcon message={correction
      ? 'Xác nhận trống trước đó được giữ trong lịch sử. Nhập số hàng thực tế, lý do sửa và ảnh bằng chứng; hệ thống ghi thêm dòng phát hiện với số sổ bằng 0.'
      : 'Dùng cho hàng tìm thấy nhưng sổ không có. Hệ thống tạo dòng phát hiện với số sổ bằng 0 và bắt buộc có ảnh bằng chứng.'}/>
    {error && <Alert type="error" showIcon message={error}/>}
    <Form layout="vertical" initialValues={{ ownerType: 'STORE', qualityStatus: 'GOOD', evidenceIds: [] }}
      onFinish={async (v: Record<string, unknown>) => {
        setError('');
        const discovered = { locationId, batchId: v.batchId, ownerType: v.ownerType, ...(v.ownerType !== 'STORE' ? { ownerId: v.ownerId } : {}), qualityStatus: v.qualityStatus };
        const note = v.conditionNote ? { conditionNote: v.conditionNote } : {};
        try {
          await command.run(correction ? `/stocktakes/${doc.id}/correct-empty-location` : `/stocktakes/${doc.id}/counts`,
            correction
              ? { emptyCountId: correction.emptyCountId, discovered, countedQtyBase: v.countedQtyBase, correctionReason: v.correctionReason, evidenceIds: v.evidenceIds, ...note }
              : { targetType: 'STOCK', discovered, countedQtyBase: v.countedQtyBase, evidenceIds: v.evidenceIds, ...note },
            doc.version);
          onDone();
        } catch (cause) { setError(errorText(cause)); }
      }}>
      <div className="grid gap-x-6 lg:grid-cols-2">
        <Form.Item name="batchId" label="Lô hàng" rules={requiredRule}><LotSelect onUnit={setUnit}/></Form.Item>
        <Form.Item name="countedQtyBase" label={unit ? `Số lượng tìm thấy (${unit})` : 'Số lượng tìm thấy (theo đơn vị gốc của mặt hàng)'} rules={[...quantityRules, { pattern: /[1-9]/, message: 'Số lượng phải lớn hơn 0' }]}>
          <Input inputMode="decimal" aria-label="Số lượng tìm thấy" suffix={unit}/>
        </Form.Item>
        <Form.Item name="qualityStatus" label="Chất lượng" rules={requiredRule}>
          <Select aria-label="Chất lượng" options={Object.entries(qualityLabels).map(([value, label]) => ({ value, label }))}/>
        </Form.Item>
        <Form.Item name="ownerType" label="Chủ sở hữu hàng" rules={requiredRule}>
          <Select aria-label="Chủ sở hữu" options={Object.entries(ownerLabels).map(([value, label]) => ({ value, label }))}/>
        </Form.Item>
        <OwnerIdField/>
        {correction && <Form.Item name="correctionReason" label="Lý do sửa xác nhận trống" rules={requiredRule}><Input aria-label="Lý do sửa xác nhận trống" maxLength={1000}/></Form.Item>}
        <Form.Item name="conditionNote" label="Ghi chú tình trạng hàng"><Input aria-label="Ghi chú tình trạng hàng"/></Form.Item>
      </div>
      <Form.Item name="evidenceIds" label="Bằng chứng (ảnh hoặc PDF)" required rules={evidenceRules}><EvidenceUploadField stocktakeId={doc.id} label="Bằng chứng hàng phát hiện"/></Form.Item>
      <div className="flex flex-wrap gap-2">
        <Button htmlType="submit" loading={command.isLoading}>{correction ? 'Sửa xác nhận trống' : 'Ghi nhận hàng phát hiện'}</Button>
        <Button variant="outline" onClick={onCancel}>Đóng</Button>
      </div>
    </Form>
  </section>;
}
