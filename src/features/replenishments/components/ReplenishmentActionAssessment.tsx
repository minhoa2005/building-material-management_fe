import { useState } from 'react';
import { Alert, Button, Checkbox, Input } from '@shared/ui';
import type { EvaluationAcknowledgment, ReplenishmentDetail, ReplenishmentEvaluation, ReplenishmentSourceInput } from '../replenishmentTypes';
import { useEvaluateReplenishmentMutation } from '../api/replenishmentsApi';
import { replenishmentDateInput } from './replenishmentUtils';

export function ReplenishmentActionAssessment({ request, onConfirmed, disabled = false }: {
  disabled?: boolean; request: ReplenishmentDetail; onConfirmed: (value: EvaluationAcknowledgment[]) => void;
}) {
  const [evaluate, {isLoading}] = useEvaluateReplenishmentMutation();
  const [rows, setRows] = useState<ReplenishmentEvaluation[]>([]);
  const [error, setError] = useState('');
  const [acknowledgments, setAcknowledgments] = useState<Record<number, {confirmed?:boolean; reason?:string}>>({});
  const [confirmed, setConfirmed] = useState(false);
  const check = async () => {
    setError(''); setConfirmed(false); onConfirmed([]);
    try {
      const result = await evaluate({requestId:request.id,warehouseId:request.warehouse.id,neededOn:replenishmentDateInput(request.neededOn),lines:request.lines.map(line=>{
        const source=line.sourceInput || {triggerType:'MANUAL_OTHER' as const};
        const clean: ReplenishmentSourceInput={triggerType:source.triggerType,...(source.documentType&&{documentType:source.documentType}),...(source.documentId&&{documentId:source.documentId}),...(source.itemId&&{itemId:source.itemId}),...(source.version&&{version:source.version})};
        return {productId:line.product.id,source:clean};
      })}).unwrap();
      setRows(result.data); setAcknowledgments({});
    } catch(cause) { const failure=cause as {data?:{message?:string}};setError(failure.data?.message || 'Chưa kiểm tra được nguồn. Hãy thử lại.'); }
  };
  const confirm=()=>{
    if(rows.some((row,index)=>row.warningRequired&&(!acknowledgments[index]?.confirmed||!acknowledgments[index]?.reason?.trim()))){setError('Xác nhận và giải trình từng nhu cầu độc lập trước khi tiếp tục.');return;}
    onConfirmed(rows.map((row,index)=>({lineId:request.lines[index].id,evaluationKey:row.evaluationKey,
      ...(acknowledgments[index]?.confirmed&&{independentNeedConfirmed:true}),
      ...(acknowledgments[index]?.reason?.trim()&&{independentNeedReason:acknowledgments[index].reason!.trim()})})));
    setConfirmed(true);setError('');
  };
  return <section className="space-y-4 border-t border-border-divider py-4">
    <Button variant="outline" disabled={disabled} loading={isLoading} onClick={()=>void check()}>Kiểm tra lại nguồn bổ sung</Button>
    {error&&<Alert type="error" showIcon message={error}/>}
    {rows.map((row,index)=><div key={row.lineNo} className="space-y-3">
      <p className="text-sm">Dòng {row.lineNo}: còn thiếu {row.suggestedQtyBase}; đang đề nghị {row.pendingRequestCoverageQtyBase}; nguồn sắp về {row.incomingCoverageQtyBase} đơn vị gốc.</p>
      {row.supplyStatus === 'OPTIONS_AVAILABLE' && <Alert type="info" showIcon message={`Kho khác có ${row.otherWarehouseAvailableQtyBase || '0'} đơn vị gốc có thể xem xét điều chuyển. Kiểm tra phương án này trước khi tiếp tục mua.`} />}
      {row.warningRequired&&<><Alert type="warning" showIcon message="Có yêu cầu khác đang mở cùng kho/sản phẩm."/>
        <Checkbox disabled={disabled} checked={acknowledgments[index]?.confirmed || false} onChange={event=>{setAcknowledgments(old=>({...old,[index]:{...old[index],confirmed:event.target.checked}}));setConfirmed(false);onConfirmed([]);}}>Đây là nhu cầu độc lập</Checkbox>
        <Input.TextArea disabled={disabled} aria-label={`Giải trình nhu cầu độc lập dòng ${row.lineNo}`} value={acknowledgments[index]?.reason || ''} maxLength={2000} rows={2} onChange={event=>{setAcknowledgments(old=>({...old,[index]:{...old[index],reason:event.target.value}}));setConfirmed(false);onConfirmed([]);}}/>
      </>}
    </div>)}
    {rows.length>0&&<Button variant="outline" disabled={confirmed || disabled} onClick={confirm}>{confirmed?'Đã xác nhận số liệu':'Xác nhận số liệu đã kiểm tra'}</Button>}
  </section>;
}
