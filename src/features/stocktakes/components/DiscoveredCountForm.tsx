import { useState } from 'react';
import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input, Select } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useStocktakeLotsQuery } from '../api';
import type { Labels } from '../labels';
import { OBJECT_ID, ownerLabels, qualityLabels } from '../model';
import { EvidenceUploadField, evidenceRules } from './EvidenceUploadField';
import { quantityRules } from './CountForms';
import { requiredRule } from './PlanFields';

function LotSelect({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  const [search, setSearch] = useState('');
  const query = useStocktakeLotsQuery(useDebounce(search.trim()));
  return <Select aria-label="Lô hàng" showSearch filterOption={false} value={value} onChange={onChange} onSearch={setSearch}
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

type Props = { stocktakeId: string; version: number; locationIds: string[]; labels: Labels; correction?: { emptyCountId: string; locationId: string }; onDone: () => void };

/** Stock physically found in a frozen location that is not in the book (book quantity 0). */
export function DiscoveredCountForm({ stocktakeId, version, locationIds, labels, correction, onDone }: Props) {
  return <ActionForm title={correction ? 'Sửa xác nhận trống bằng hàng phát hiện' : 'Ghi nhận hàng phát hiện ngoài sổ'}
    url={correction ? `/stocktakes/${stocktakeId}/correct-empty-location` : `/stocktakes/${stocktakeId}/counts`} version={version}
    initial={{ locationId: correction?.locationId, ownerType: 'STORE', qualityStatus: 'GOOD', evidenceIds: [] }} onDone={onDone}
    prepare={v => {
      const discovered = {
        locationId: correction?.locationId ?? v.locationId,
        batchId: v.batchId,
        ownerType: v.ownerType,
        ...(v.ownerType !== 'STORE' ? { ownerId: v.ownerId } : {}),
        qualityStatus: v.qualityStatus,
      };
      return correction ? {
        emptyCountId: correction.emptyCountId,
        discovered,
        countedQtyBase: v.countedQtyBase,
        correctionReason: v.correctionReason,
        evidenceIds: v.evidenceIds,
        ...(v.conditionNote ? { conditionNote: v.conditionNote } : {}),
      } : {
        targetType: 'STOCK', discovered, countedQtyBase: v.countedQtyBase, evidenceIds: v.evidenceIds,
        ...(v.conditionNote ? { conditionNote: v.conditionNote } : {}),
      };
    }}>
    <Alert type="info" showIcon message={correction
      ? 'Xác nhận trống trước đó được giữ trong lịch sử. Hãy nhập số hàng thực tế, lý do sửa và ảnh bằng chứng; hệ thống sẽ ghi thêm dòng phát hiện với số sổ bằng 0.'
      : 'Dùng cho hàng tìm thấy nhưng sổ không có. Hệ thống tạo dòng phát hiện với số sổ bằng 0 và bắt buộc có ảnh bằng chứng.'}/>
    {correction
      ? <>
        <Form.Item name="locationId" hidden><Input/></Form.Item>
        <p className="text-sm leading-normal">Vị trí: {labels.location(correction.locationId)}</p>
        <Form.Item name="correctionReason" label="Lý do sửa xác nhận trống" rules={requiredRule}><Input aria-label="Lý do sửa xác nhận trống" maxLength={1000}/></Form.Item>
      </>
      : <Form.Item name="locationId" label="Vị trí tìm thấy" rules={requiredRule}>
        <Select aria-label="Vị trí tìm thấy" showSearch optionFilterProp="label" options={locationIds.map(id => ({ value: id, label: labels.location(id) }))}/>
      </Form.Item>}
    <Form.Item name="batchId" label="Lô hàng" rules={requiredRule}><LotSelect/></Form.Item>
    <Form.Item name="qualityStatus" label="Chất lượng" rules={requiredRule}>
      <Select aria-label="Chất lượng" options={Object.entries(qualityLabels).map(([value, label]) => ({ value, label }))}/>
    </Form.Item>
    <Form.Item name="ownerType" label="Chủ sở hữu hàng" rules={requiredRule}>
      <Select aria-label="Chủ sở hữu" options={Object.entries(ownerLabels).map(([value, label]) => ({ value, label }))}/>
    </Form.Item>
    <OwnerIdField/>
    <Form.Item name="countedQtyBase" label="Số lượng tìm thấy (đơn vị gốc)" rules={[...quantityRules, { pattern: /[1-9]/, message: 'Số lượng phải lớn hơn 0' }]}>
      <Input inputMode="decimal" aria-label="Số lượng tìm thấy"/>
    </Form.Item>
    <Form.Item name="evidenceIds" label="Bằng chứng (ảnh hoặc PDF)" required rules={evidenceRules}><EvidenceUploadField stocktakeId={stocktakeId} label="Bằng chứng hàng phát hiện"/></Form.Item>
    <Form.Item name="conditionNote" label="Ghi chú tình trạng hàng"><Input aria-label="Ghi chú tình trạng hàng"/></Form.Item>
  </ActionForm>;
}
