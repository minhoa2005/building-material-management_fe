import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Button, Result, Skeleton, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { errorText } from '@features/sales-execution';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { planStatusLabels } from '@features/stocktakes';
import { useResolutionPlanDetailQuery } from '../resolutionApi';
import { buildDetailLabels } from './detailLabels';
import { AdjustmentExecutions } from './components/AdjustmentExecutions';
import { AdjustmentLinesTable } from './components/AdjustmentLinesTable';
import { AdjustmentDecisions, AdjustmentVersions } from './components/AdjustmentReview';
import { AdjustmentSummary } from './components/AdjustmentSummary';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;

export function LiveAdjustmentDetailPage() {
  const { id = '' } = useParams();
  const canRead = useHasPermission('stock_adjustment:read');
  const canOpenStocktake = useHasPermission('stocktake:read');
  const q = useResolutionPlanDetailQuery(id, { skip: !canRead || !id });
  const detail = q.currentData;
  const labels = useMemo(() => buildDetailLabels(detail?.lookups), [detail]);

  if (!canRead) return <main className={pageClass} style={pageStyle}><Result status="403" title="Bạn không có quyền xem lịch sử phương án"/></main>;
  if (q.error) {
    const code = 'status' in q.error ? q.error.status : undefined;
    return <main className={pageClass} style={pageStyle}>
      <Result status={code === 403 ? '403' : code === 404 ? '404' : 'error'}
        title={code === 403 ? 'Bạn không có quyền xem phương án này' : code === 404 ? 'Không tìm thấy phương án' : 'Không tải được chi tiết phương án'}
        subTitle={code === 403 || code === 404 ? undefined : errorText(q.error)}
        extra={<div className="flex flex-col justify-center gap-4 md:flex-row">
          <Button type="default" to="/adjustments">Về lịch sử phương án</Button>
          {code !== 403 && code !== 404 && <Button className="w-full md:w-auto" onClick={() => q.refetch()}>Thử lại</Button>}
        </div>}/>
    </main>;
  }
  if (!detail) return <main className={pageClass} style={pageStyle}><section className="!p-6"><div role="status" aria-label="Đang tải chi tiết phương án"><Skeleton active paragraph={{ rows: 6 }}/></div></section></main>;

  const { plan, stocktake } = detail;
  return <main className={pageClass} style={pageStyle}>
    <Button to="/adjustments">Lịch sử phương án</Button>
    <h1 className="flex flex-wrap items-center gap-4 !text-2xl !leading-tight font-semibold">{plan.documentNo} <Tag>{planStatusLabels[plan.workflowStatus] ?? plan.workflowStatus}</Tag></h1>
    <ExcelDocumentExportButton document={plan} title={plan.documentNo} />
    <Alert type="info" showIcon message="Phương án cũ, chỉ xem. Quy trình duyệt phương án đã bị gỡ; chênh lệch kiểm kê nay được duyệt trên phiếu kiểm kê."
      action={canOpenStocktake ? <Button to={`/stocktakes/${stocktake.id}`}>Mở phiếu kiểm kê {stocktake.documentNo}</Button> : undefined}/>
    {q.isFetching && <Alert type="info" message="Đang cập nhật…"/>}
    <AdjustmentSummary detail={detail} labels={labels} canOpenStocktake={canOpenStocktake}/>
    <section className="space-y-4" aria-label="Dòng xử lý">
      <h2 className="text-lg font-semibold">Dòng xử lý: số sổ, số đếm và chênh lệch</h2>
      <AdjustmentLinesTable lines={plan.items} snapshots={detail.snapshots} labels={labels}/>
    </section>
    <AdjustmentVersions versions={detail.versions} currentId={plan.id}/>
    <AdjustmentDecisions decisions={plan.reviewDecisions} labels={labels}/>
    <AdjustmentExecutions stocktakeId={canOpenStocktake ? stocktake.id : undefined} records={plan.executionRecords} lines={plan.items} labels={labels}/>
  </main>;
}
