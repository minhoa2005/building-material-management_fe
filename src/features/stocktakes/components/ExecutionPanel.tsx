import { useState } from 'react';
import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input, Modal } from '@shared/ui';
import type { Plan, PlanItem, Stocktake } from '../api';
import { remainingQuantity } from '../model';
import { quantityRules } from './CountForms';
import { EvidenceUploadField, evidenceRules } from './EvidenceUploadField';
import { PlanItemsTable } from './PlanItemsTable';

type Props = { doc: Stocktake; plan: Plan; canRecord: boolean };

/** Warehouse Staff records performed quantities with evidence against an approved plan. */
export function ExecutionPanel({ doc, plan, canRecord }: Props) {
  const [item, setItem] = useState<PlanItem>();
  const close = () => setItem(undefined);
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Thực hiện phương án {plan.documentNo}</h2>
    <PlanItemsTable plan={plan} stocktakeId={doc.id} onRecord={canRecord ? setItem : undefined}/>
    {canRecord && <Alert type="info" showIcon message="Ghi nhận không ghi sổ tồn kho. Chủ cửa hàng chỉ chốt được khi mọi dòng đã đủ số lượng và bằng chứng."/>}
    <Modal open={!!item} onCancel={close} footer={null} destroyOnHidden title={item ? `Ghi nhận: ${item.productNameSnapshot}` : ''}>
      {item && <ActionForm title="Ghi nhận thực hiện" url={`/stocktakes/${doc.id}/resolution-plans/${plan._id}/executions`} version={doc.version}
        initial={{ quantityBase: remainingQuantity(plan, item._id, item.qtyBase), evidenceIds: [] }} onDone={close}
        prepare={v => ({ expectedPlanVersion: plan.version, itemId: item._id, quantityBase: v.quantityBase, evidenceIds: v.evidenceIds, ...(v.note ? { note: v.note } : {}) })}>
        <Form.Item name="quantityBase" label="Số lượng đã thực hiện (đơn vị gốc)" rules={quantityRules}><Input inputMode="decimal" aria-label="Số lượng đã thực hiện"/></Form.Item>
        <Form.Item name="evidenceIds" label="Bằng chứng thực hiện (ảnh hoặc PDF)" required rules={evidenceRules}><EvidenceUploadField stocktakeId={doc.id} label="Bằng chứng thực hiện"/></Form.Item>
        <Form.Item name="note" label="Ghi chú"><Input aria-label="Ghi chú thực hiện"/></Form.Item>
      </ActionForm>}
    </Modal>
  </section>;
}
