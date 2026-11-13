import { ActionForm } from '@features/sales-execution';
import { Alert, Form, Input } from '@shared/ui';
import type { Plan, Stocktake } from '../api';
import { compareDecimal, isDecimal, isNegativeDecimal } from '../decimal';
import { requiredRule } from './PlanFields';

type Props = { doc: Stocktake; plan?: Plan; selectedCounts: { snapshotId: string; countId: string }[] };

/**
 * Owner closes the session: no discrepancy closes on selected counts alone, otherwise
 * on the approved, fully executed plan. Closing posts stock and releases the locks.
 */
export function ClosePanel({ doc, plan, selectedCounts }: Props) {
  const surplus = plan?.items.filter(i => i.details.actionKind === 'DELTA' && i.details.deltaQty && !isNegativeDecimal(i.details.deltaQty)) ?? [];
  return <ActionForm key={`${doc.version}-${plan?._id ?? 'none'}`} title="Chốt kiểm kê và mở khóa" url={`/stocktakes/${doc.id}/close`} version={doc.version}
    prepare={v => {
      const volumes = (v.measuredVolumes as Record<string, string | undefined> | undefined) ?? {};
      const packaging = (plan?.items ?? []).filter(i => volumes[i._id]).map(i => {
        const volume = volumes[i._id] ?? '';
        if (!isDecimal(volume) || compareDecimal(volume, '0') <= 0) throw new Error('Thể tích thực đo phải là số dương');
        return { lineId: i._id, portions: [{ packagingState: 'LOOSE', quantityBase: i.qtyBase, measuredVolumeMm3: volumes[i._id] }] };
      });
      return {
        reason: v.reason,
        ...(plan ? { planId: plan._id, expectedPlanVersion: plan.version, ...(packaging.length ? { packaging } : {}) } : { selectedCounts }),
      };
    }}>
    <Alert type="warning" showIcon message={plan
      ? 'Chốt sẽ ghi sổ chênh lệch đúng một lần theo phương án đã duyệt và mở khóa toàn bộ vị trí. Nếu kiểm tra không đạt, các vị trí tiếp tục bị khóa.'
      : 'Số đếm khớp sổ: chốt không tạo phiếu điều chỉnh, chỉ hoàn tất đợt và mở khóa các vị trí.'}/>
    {surplus.map(i => <Form.Item key={i._id} name={['measuredVolumes', i._id]} label={`${i.productNameSnapshot} · thể tích thực đo phần tăng (mm³, nếu hàng mở/lẻ)`}>
      <Input inputMode="decimal" placeholder="Để trống nếu toàn bộ là thùng nguyên theo quy cách lô"/>
    </Form.Item>)}
    <Form.Item name="reason" label="Lý do chốt" rules={requiredRule}><Input aria-label="Lý do chốt"/></Form.Item>
  </ActionForm>;
}
