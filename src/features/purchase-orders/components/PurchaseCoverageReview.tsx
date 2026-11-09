import { Alert, Button } from '@shared/ui';
export interface PurchaseCoverageEvaluation { lineId?: string; lineNo: number; evaluationKey: string; availableQtyBase: string; incomingCoverageQtyBase: string; pendingRequestCoverageQtyBase: string; suggestedQtyBase: string }
export function purchaseCoverageConflict(error: unknown): PurchaseCoverageEvaluation[] {
  const failure=error as {data?:{code?:string;details?:{latestEvaluations?:PurchaseCoverageEvaluation[]}}};
  return failure?.data?.code==='ERR-RR-409-004' ? failure.data.details?.latestEvaluations || [] : [];
}
export function PurchaseCoverageReview({rows,onConfirm}:{rows:PurchaseCoverageEvaluation[];onConfirm:(rows:Array<{lineId:string;evaluationKey:string}>)=>void}){
  if(!rows.length)return null;
  return <Alert type="warning" showIcon message="Nguồn đáp ứng đã thay đổi" description={<div className="space-y-3">{rows.map(row=><p key={row.lineId || row.lineNo}>Dòng {row.lineNo}: khả dụng {row.availableQtyBase}; nguồn sắp về {row.incomingCoverageQtyBase}; đang đề nghị {row.pendingRequestCoverageQtyBase}; còn thiếu {row.suggestedQtyBase} đơn vị gốc.</p>)}<p>Kiểm tra lại lượng đặt mua. Xác nhận số liệu không tự giảm lượng đã nhập.</p><Button variant="outline" disabled={rows.some(row=>!row.lineId)} onClick={()=>onConfirm(rows.map(row=>({lineId:row.lineId!,evaluationKey:row.evaluationKey})))}>Xác nhận số liệu mới</Button></div>}/>;
}
