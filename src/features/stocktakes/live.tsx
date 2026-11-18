import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button, Result, Skeleton, Tag } from '@shared/ui';
import { getCurrentUser, useHasPermission } from '@shared/hooks/useCurrentRole';
import { ActionForm, errorText } from '@features/sales-execution';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useStocktakeDetailQuery, useStocktakePlanningOptionsQuery } from './api';
import { useStocktakeLabels } from './labels';
import { byPlanVersionDesc, coverage, hasDiscrepancy, isFullyExecuted, reconRows, selectedCountsOf, stocktakeStatusLabels } from './model';
import { CANCELLABLE_STATUSES, CancelStocktake } from './components/CancelStocktake';
import { REOPENABLE_STATUSES, ReopenCounting } from './components/ReopenCounting';
import { ClosePanel } from './components/ClosePanel';
import { CountPanel } from './components/CountPanel';
import { ExecutionPanel } from './components/ExecutionPanel';
import { CountSheetPrint } from './components/CountSheetPrint';
import { PlanEditPanel } from './components/PlanEditPanel';
import { PlanFields, planFieldsBody } from './components/PlanFields';
import { PlanHistory } from './components/PlanHistory';
import { PlanReviewPanel } from './components/PlanReviewPanel';
import { ReconcileTable } from './components/ReconcileTable';
import { ResolutionPlanForm } from './components/ResolutionPlanForm';
import { StocktakeOverview, stocktakeTime } from './components/StocktakeOverview';

export { stocktakeStatusLabels };
export { LiveStocktakesPage } from './list/LiveStocktakesPage';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;
const BackToList = () => <Button type="link" to="/stocktakes" icon={<ArrowLeftOutlined/>} className="!px-0">Danh sách kiểm kê</Button>;

/** Who acts next, so every role sees why the session is waiting. */
function nextStep(status: string, discrepancy: boolean, readyToClose: boolean): string | undefined {
  switch (status) {
    case 'PLANNED': return 'nhân viên kho được giao kích hoạt đóng băng phạm vi.';
    case 'COUNTING': return 'nhân viên được giao đếm đủ mọi mục rồi đối chiếu phạm vi.';
    case 'RECONCILING': return discrepancy ? 'nhân viên được giao gửi phương án xử lý chênh lệch.' : 'Chủ cửa hàng chốt kiểm kê.';
    case 'PENDING_APPROVAL': return 'Chủ cửa hàng duyệt hoặc từ chối phương án.';
    case 'APPROVED': case 'IN_PROGRESS': return readyToClose ? 'Chủ cửa hàng chốt kiểm kê.' : 'nhân viên được giao ghi nhận thực hiện đủ mọi dòng phương án.';
    default: return undefined;
  }
}

export function LiveStocktakeCreatePage() {
  const navigate = useNavigate();
  const allowed = useHasPermission('stocktake:create');
  const options = useStocktakePlanningOptionsQuery(undefined, { skip: !allowed });
  if (!allowed) return <main className={pageClass} style={pageStyle}><Alert type="warning" showIcon message="Chỉ Chủ cửa hàng được lập kế hoạch kiểm kê."/></main>;
  return <main className={pageClass} style={pageStyle}>
    <BackToList/>
    <h1 className="text-2xl font-semibold">Lập kế hoạch kiểm kê</h1>
    {options.error && <Alert type="error" showIcon message={errorText(options.error)}/>}
    <ActionForm title="Tạo kế hoạch kiểm kê" url="/stocktakes" prepare={v => ({ ...planFieldsBody(v), warehouseId: v.warehouseId })}
      onDone={id => navigate('/stocktakes/' + id)}>
      <PlanFields options={options.data}/>
    </ActionForm>
  </main>;
}

export function LiveStocktakePage() {
  const { id = '' } = useParams();
  const canRead = useHasPermission('stocktake:read');
  const q = useStocktakeDetailQuery(id, { skip: !canRead || !id });
  const doc = q.currentData;
  const labels = useStocktakeLabels(doc?.lookups, true);
  const canEditPlan = useHasPermission('stocktake:create');
  const canExport = useHasPermission('stocktake:export');
  const canUpdate = useHasPermission('stocktake:update');
  const canReconcile = useHasPermission('stocktake:reconcile');
  const canSubmitPlan = useHasPermission('stock_adjustment:create');
  const canExecute = useHasPermission('stock_adjustment:update');
  const canReview = useHasPermission('stock_adjustment:approve');
  const canClose = useHasPermission('stock_adjustment:post');
  const rows = useMemo(() => (doc ? reconRows(doc) : []), [doc]);
  const progress = useMemo(() => (doc ? coverage(doc) : undefined), [doc]);

  if (!canRead) return <main className={pageClass} style={pageStyle}><Result status="403" title="Bạn không có quyền xem đợt kiểm kê"/></main>;
  if (q.error) {
    const code = 'status' in q.error ? q.error.status : undefined;
    return <main className={pageClass} style={pageStyle}>
      <Result status={code === 403 ? '403' : code === 404 ? '404' : 'error'}
        title={code === 403 ? 'Bạn không có quyền xem đợt kiểm kê này' : code === 404 ? 'Không tìm thấy đợt kiểm kê' : 'Không tải được chi tiết kiểm kê'}
        subTitle={code === 403 || code === 404 ? undefined : errorText(q.error)}
        extra={<div className="flex flex-col justify-center gap-4 md:flex-row"><Button type="default" to="/stocktakes">Về danh sách kiểm kê</Button>{code !== 403 && code !== 404 && <Button className="w-full md:w-auto" onClick={() => q.refetch()}>Thử lại</Button>}</div>}/>
    </main>;
  }
  if (!doc || !progress) return <main className={pageClass} style={pageStyle}><section className="!p-6"><div role="status" aria-label="Đang tải chi tiết kiểm kê"><Skeleton active paragraph={{ rows: 6 }}/></div></section></main>;

  const status = doc.workflowStatus;
  const userId = getCurrentUser()?.id;
  const assigned = !!userId && doc.header.assignedCounterIds.includes(userId);
  const plans = [...doc.resolutionPlans].sort(byPlanVersionDesc);
  const pendingPlan = plans.find(p => p.workflowStatus === 'PENDING_APPROVAL');
  const activePlan = plans.find(p => p.workflowStatus === 'APPROVED' || p.workflowStatus === 'EXECUTED');
  // A session cancelled before any reconciliation stays blind: the server omits its book quantities.
  const bookVisible = status !== 'PLANNED' && status !== 'COUNTING' && (status !== 'CANCELLED' || doc.snapshots.some(row => row.bookQtyBase !== undefined));
  const discrepancy = bookVisible && hasDiscrepancy(rows);
  // progress.missing counts the latest attempts; the row check below validates the explicitly selected attempt.
  const comparisonReady = progress.missing === 0 && rows.every(row => row.count && row.bookQtyBase !== undefined);
  // Mirrors the backend: only an activated session has a snapshot; the Owner or an assigned counter may print it.
  const canPrintSheet = canExport && status !== 'PLANNED' && status !== 'CANCELLED' && (getCurrentUser()?.role === 'owner' || assigned);
  const staffBlocked = (canUpdate || canReconcile || canSubmitPlan || canExecute) && !assigned && status !== 'COMPLETED';

  const closeWithoutPlan = status === 'RECONCILING' && comparisonReady && !discrepancy;
  const closeWithPlan = comparisonReady && (status === 'APPROVED' || status === 'IN_PROGRESS') && !!activePlan && isFullyExecuted(activePlan);

  const next = nextStep(status, discrepancy, closeWithPlan);
  const canCancel = canEditPlan && CANCELLABLE_STATUSES.includes(status);
  const canReopen = canEditPlan && REOPENABLE_STATUSES.includes(status);

  return <main className={pageClass} style={pageStyle}>
    <BackToList/>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-4 !text-2xl !leading-tight font-semibold">{doc.documentNo} <Tag>{stocktakeStatusLabels[status] ?? status}</Tag></h1>
        {next && <p className="text-sm leading-normal text-text-secondary">Bước tiếp theo: {next}</p>}
      </div>
      {(canPrintSheet || canCancel || canReopen) && <div className="flex flex-wrap items-center gap-2">
        {canPrintSheet && <ExcelDocumentExportButton document={{ ...doc, items: rows }} title={doc.documentNo} />}
        {canPrintSheet && <CountSheetPrint stocktakeId={doc.id}/>}
        {canReopen && <ReopenCounting doc={doc}/>}
        {canCancel && <CancelStocktake doc={doc}/>}
      </div>}
    </div>
    {status === 'CANCELLED' && <Alert type="warning" showIcon message="Đợt kiểm kê đã hủy. Các vị trí đã được mở khóa, tồn kho không thay đổi."
      description={doc.cancelReason ? `Lý do: ${doc.cancelReason}${doc.cancelledAt ? ` · ${stocktakeTime(doc.cancelledAt)}` : ''}` : undefined}/>}
    <StocktakeOverview doc={doc} labels={labels}/>
    {q.isFetching && <Alert type="info" message="Đang cập nhật…"/>}
    {staffBlocked && <Alert type="warning" showIcon message="Bạn không được giao thực hiện đợt kiểm kê này."/>}

    {status === 'PLANNED' && canEditPlan && <PlanEditPanel doc={doc}/>}
    {status === 'PLANNED' && canUpdate && assigned && <ActionForm title="Kích hoạt đóng băng phạm vi" url={`/stocktakes/${doc.id}/activate`} version={doc.version} prepare={() => ({})}>
      <Alert type="warning" showIcon message="Kích hoạt chụp nhanh số liệu sổ và khóa toàn bộ vị trí trong phạm vi. Nếu không đóng băng được an toàn, hệ thống không để lại khóa hay ảnh chụp từng phần."/>
    </ActionForm>}

    {status === 'COUNTING' && (canUpdate || canReconcile) && assigned
      ? <CountPanel doc={doc} labels={labels} canCount={canUpdate} canReconcile={canReconcile}/>
      : status === 'COUNTING' && <Alert type="info" showIcon message={`Đang đếm: đã đếm ${progress.counted}/${progress.total} mục. Số sổ được ẩn cho đến khi đối chiếu.`}/>}

    <ReconcileTable stocktakeId={doc.id} rows={rows} labels={labels} counts={doc.counts} blind={!bookVisible} planned={status === 'PLANNED'}/>
    {bookVisible && status !== 'CANCELLED' && !comparisonReady && <Alert type="warning" showIcon message="Chưa đủ số sổ hoặc kết quả đếm hợp lệ để đối chiếu. Không thể kết luận khớp sổ hoặc chốt trực tiếp."/>}

    {status === 'RECONCILING' && comparisonReady && !discrepancy && <Alert type="success" showIcon message="Số đếm khớp số sổ. Chủ cửa hàng có thể chốt trực tiếp, không cần phương án xử lý."/>}
    {status === 'RECONCILING' && discrepancy && (canSubmitPlan && assigned
      ? <ResolutionPlanForm doc={doc} rows={rows} labels={labels}/>
      : <Alert type="info" showIcon message="Có chênh lệch. Nhân viên kho được giao cần gửi phương án xử lý để Chủ cửa hàng duyệt."/>)}

    {status === 'PENDING_APPROVAL' && pendingPlan && <PlanReviewPanel doc={doc} plan={pendingPlan} canReview={canReview} currentUserId={userId}/>}
    {(status === 'APPROVED' || status === 'IN_PROGRESS') && activePlan && <ExecutionPanel doc={doc} plan={activePlan} canRecord={canExecute && assigned}/>}

    {canClose && (closeWithoutPlan || closeWithPlan) && <ClosePanel doc={doc} plan={closeWithPlan ? activePlan : undefined} selectedCounts={selectedCountsOf(doc, rows)}/>}
    {canClose && (status === 'APPROVED' || status === 'IN_PROGRESS') && !closeWithPlan && <Alert type="info" showIcon message="Chưa thể chốt: kho cần ghi nhận đủ số lượng và bằng chứng cho mọi dòng của phương án."/>}

    {status === 'COMPLETED' && <Alert type="success" showIcon message="Đợt kiểm kê đã hoàn tất, tồn kho đã ghi sổ và các vị trí đã mở khóa."/>}
    <PlanHistory plans={status === 'COMPLETED' ? plans : plans.filter(p => p._id !== pendingPlan?._id && p._id !== activePlan?._id)}/>
  </main>;
}
