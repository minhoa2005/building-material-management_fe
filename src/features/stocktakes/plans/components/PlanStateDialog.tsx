import { useState } from 'react';
import { errorText } from '@features/sales-execution';
import { Alert, Button, Input, Modal } from '@shared/ui';
import { useStocktakeCommand } from '../../commands';
import type { StocktakePlan } from '../api';

export type PlanStateAction = 'pause' | 'resume' | 'end';

const copy: Record<PlanStateAction, { title: string; consequence: string; confirm: string }> = {
  pause: { title: 'Tạm dừng kế hoạch', consequence: 'Kế hoạch tạm dừng sẽ không báo đến hạn và không tạo được phiếu cho tới khi tiếp tục. Phiếu đã tạo không bị ảnh hưởng.', confirm: 'Tạm dừng' },
  resume: { title: 'Tiếp tục kế hoạch', consequence: 'Kế hoạch áp dụng trở lại. Nếu kỳ tiếp theo đã quá hạn, kế hoạch sẽ báo quá hạn ngay.', confirm: 'Tiếp tục kế hoạch' },
  end: { title: 'Kết thúc kế hoạch', consequence: 'Kế hoạch kết thúc là trạng thái cuối, không thể áp dụng lại và không tạo thêm phiếu. Muốn đổi chu kỳ hãy lập kế hoạch mới. Phiếu đã tạo không bị ảnh hưởng.', confirm: 'Kết thúc kế hoạch' },
};

type Props = { plan: StocktakePlan; action: PlanStateAction; onClose: () => void };

/** Pause, resume or end a plan behind a confirmation with an optional reason; the typed reason survives a refusal. */
export function PlanStateDialog({ plan, action, onClose }: Props) {
  const command = useStocktakeCommand();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const text = copy[action];
  return <Modal open onCancel={onClose} destroyOnHidden title={`${text.title} ${plan.documentNo}`}
    footer={<div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onClick={onClose}>Hủy</Button>
      <Button variant={action === 'end' ? 'danger' : 'primary'} loading={command.isLoading} onClick={async () => {
        setError('');
        try {
          await command.run(`/stocktake-plans/${plan.id}/${action}`, reason.trim() ? { reason: reason.trim() } : {}, plan.version);
          onClose();
        } catch (cause) { setError(errorText(cause)); }
      }}>{text.confirm}</Button>
    </div>}>
    <div className="space-y-4">
      {error && <Alert type="error" showIcon message={error}/>}
      <Alert type="warning" showIcon message={text.consequence}/>
      <Input.TextArea rows={3} maxLength={1000} aria-label="Lý do (tùy chọn)" placeholder="Lý do (tùy chọn)" value={reason} onChange={event => setReason(event.target.value)}/>
    </div>
  </Modal>;
}
