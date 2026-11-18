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

type Props = { stocktakeId: string; version: number; locationIds: string[]; labels: Labels; onDone: () => void };

/** Stock physically found in a frozen location that is not in the book (book quantity 0). */
export function DiscoveredCountForm({ stocktakeId, version, locationIds, labels, onDone }: Props) {
  return <ActionForm title="Ghi nhận hàng phát hiện ngoài sổ" url={`/stocktakes/${stocktakeId}/counts`} version={version}
    initial={{ ownerType: 'STORE', qualityStatus: 'GOOD', evidenceIds: [] }} onDone={onDone}
    prepare={v => ({
      targetType: 'STOCK',
      discovered: {
        locationId: v.locationId,
        batchId: v.batchId,
        ownerType: v.ownerType,
        ...(v.ownerType !== 'STORE' ? { ownerId: v.ownerId } : {}),
        qualityStatus: v.qualityStatus,
      },
      countedQtyBase: v.countedQtyBase,
      evidenceIds: v.evidenceIds,
      ...(v.conditionNote ? { conditionNote: v.conditionNote } : {}),
    })}>
    <Alert type="info" showIcon message="Dùng cho hàng tìm thấy nhưng sổ không có. Hệ thống tạo dòng phát hiện với số sổ bằng 0 và bắt buộc có ảnh bằng chứng."/>
    <Form.Item name="locationId" label="Vị trí tìm thấy" rules={requiredRule}>
      <Select aria-label="Vị trí tìm thấy" showSearch optionFilterProp="label" options={locationIds.map(id => ({ value: id, label: labels.location(id) }))}/>
    </Form.Item>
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
