import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Descriptions, Spin, Table, Tag, type ColumnsType } from '@shared/ui';
import { getCurrentUser, useHasPermission } from '@shared/hooks/useCurrentRole';
import { ActionForm, errorText } from '@features/sales-execution';
import { useStocktakeDetailQuery, useStocktakeListQuery, useStocktakePlanningOptionsQuery, type StocktakeSummary } from './api';
import { useStocktakeLabels } from './labels';
import { byPlanVersionDesc, coverage, hasDiscrepancy, isFullyExecuted, reconRows, selectedCountsOf, stocktakeStatusLabels } from './model';
import { ClosePanel } from './components/ClosePanel';
import { CountPanel } from './components/CountPanel';
import { ExecutionPanel } from './components/ExecutionPanel';
import { PlanEditPanel } from './components/PlanEditPanel';
import { PlanFields, planFieldsBody } from './components/PlanFields';
import { PlanHistory } from './components/PlanHistory';
import { PlanReviewPanel } from './components/PlanReviewPanel';
import { ReconcileTable } from './components/ReconcileTable';
import { ResolutionPlanForm } from './components/ResolutionPlanForm';

export { stocktakeStatusLabels };

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;

const dateTime = (s?: string | null) => (s ? new Date(s).toLocaleString('vi-VN') : '—');

function buildListColumns(warehouse: (id: string) => string): ColumnsType<StocktakeSummary> {
  return [
    { title: 'Mã đợt', dataIndex: 'documentNo', fixed: 'left', width: 260, render: (v: string, d) => <Link to={'/stocktakes/' + d.id}>{v}</Link> },
    { title: 'Trạng thái', dataIndex: 'workflowStatus', width: 210, render: (s: string) => <Tag>{stocktakeStatusLabels[s] ?? s}</Tag> },
    { title: 'Kho', key: 'warehouse', width: 200, render: (_: unknown, d) => (d.header?.warehouseId ? warehouse(d.header.warehouseId) : '—') },
    { title: 'Phạm vi', key: 'scope', width: 120, render: (_: unknown, d) => (d.header?.scopeLocationIds ? `${d.header.scopeLocationIds.length} vị trí` : '—') },
    { title: 'Người đếm', key: 'counters', width: 120, render: (_: unknown, d) => (d.header?.assignedCounterIds ? `${d.header.assignedCounterIds.length} người` : '—') },
    { title: 'Lịch dự kiến', key: 'plannedAt', width: 180, render: (_: unknown, d) => dateTime(d.header?.plannedAt) },
    { title: 'Đối chiếu lúc', key: 'reconciledAt', width: 180, render: (_: unknown, d) => dateTime(d.header?.lastReconciledAt) },
    { title: 'Lý do', key: 'reason', ellipsis: true, render: (_: unknown, d) => d.header?.reason ?? '—' },
    { title: 'Ngày lập', dataIndex: 'createdAt', width: 180, render: (s: string) => dateTime(s) },
  ];
}

export function LiveStocktakesPage() {
  const [page, setPage] = useState(1);
  const q = useStocktakeListQuery(page);
  const canCreate = useHasPermission('stocktake:create');
  const labels = useStocktakeLabels();
  const columns = useMemo(() => buildListColumns(labels.warehouse), [labels]);
  return <main className={pageClass} style={pageStyle}>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold">Kiểm kê</h1>
      <div className="flex gap-4">
        <Button onClick={() => q.refetch()}>Tải lại</Button>
        {canCreate && <Button to="/stocktakes/create">Lập kế hoạch kiểm kê</Button>}
      </div>
    </div>
    {q.error ? <Alert type="error" showIcon message={errorText(q.error)}/> : <Table<StocktakeSummary>
      loading={q.isLoading} rowKey="id" columns={columns} scroll={{ x: 1500 }}
      locale={{ emptyText: 'Chưa có đợt kiểm kê nào' }}
      dataSource={q.data?.items ?? []}
      pagination={{ current: page, pageSize: 20, total: q.data?.total ?? 0, onChange: setPage }}/>}
  </main>;
}

export function LiveStocktakeCreatePage() {
  const navigate = useNavigate();
  const allowed = useHasPermission('stocktake:create');
  const options = useStocktakePlanningOptionsQuery(undefined, { skip: !allowed });
  if (!allowed) return <main className={pageClass} style={pageStyle}><Alert type="warning" showIcon message="Chỉ Chủ cửa hàng được lập kế hoạch kiểm kê."/></main>;
  return <main className={pageClass} style={pageStyle}>
    <Button to="/stocktakes">Kiểm kê</Button>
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
  const q = useStocktakeDetailQuery(id);
  const labels = useStocktakeLabels();
  const canEditPlan = useHasPermission('stocktake:create');
  const canUpdate = useHasPermission('stocktake:update');
  const canReconcile = useHasPermission('stocktake:reconcile');
  const canSubmitPlan = useHasPermission('stock_adjustment:create');
  const canExecute = useHasPermission('stock_adjustment:update');
  const canReview = useHasPermission('stock_adjustment:approve');
  const canClose = useHasPermission('stock_adjustment:post');
  const doc = q.data;
  const rows = useMemo(() => (doc ? reconRows(doc) : []), [doc]);
  const progress = useMemo(() => (doc ? coverage(doc) : undefined), [doc]);

  if (q.error) return <main className={pageClass} style={pageStyle}><Alert type="error" showIcon message={errorText(q.error)} action={<Button onClick={() => q.refetch()}>Thử lại</Button>}/></main>;
  if (!doc || !progress) return <main className={pageClass} style={pageStyle}><Spin/></main>;

  const status = doc.workflowStatus;
  const userId = getCurrentUser()?.id;
  const assigned = !userId || doc.header.assignedCounterIds.includes(userId);
  const plans = [...doc.resolutionPlans].sort(byPlanVersionDesc);
  const pendingPlan = plans.find(p => p.workflowStatus === 'PENDING_APPROVAL');
  const activePlan = plans.find(p => p.workflowStatus === 'APPROVED' || p.workflowStatus === 'EXECUTED');
  const bookVisible = status !== 'PLANNED' && status !== 'COUNTING';
  const discrepancy = bookVisible && hasDiscrepancy(rows);
  const lockCount = doc.locks.filter(l => l.status === 'LOCKED').length;
  const staffBlocked = (canUpdate || canReconcile || canSubmitPlan || canExecute) && !assigned && status !== 'COMPLETED';

  const closeWithoutPlan = status === 'RECONCILING' && !discrepancy;
  const closeWithPlan = (status === 'APPROVED' || status === 'IN_PROGRESS') && !!activePlan && isFullyExecuted(activePlan);

  return <main className={pageClass} style={pageStyle}>
    <Button to="/stocktakes">Kiểm kê</Button>
    <h1 className="flex flex-wrap items-center gap-4 text-2xl font-semibold">{doc.documentNo} <Tag>{stocktakeStatusLabels[status] ?? status}</Tag></h1>
    <Descriptions size="small" column={{ xs: 1, md: 2, xl: 4 }} items={[
      { key: 'warehouse', label: 'Kho', children: labels.warehouse(doc.header.warehouseId) },
      { key: 'plannedAt', label: 'Lịch dự kiến', children: doc.header.plannedAt ? new Date(doc.header.plannedAt).toLocaleString('vi-VN') : '—' },
      { key: 'scope', label: 'Phạm vi', children: `${doc.header.scopeLocationIds.length} vị trí · ${lockCount} đang khóa` },
      { key: 'reason', label: 'Lý do', children: doc.header.reason ?? '—' },
    ]}/>
    {q.isFetching && <Alert type="info" message="Đang cập nhật…"/>}
    {staffBlocked && <Alert type="warning" showIcon message="Bạn không được giao thực hiện đợt kiểm kê này."/>}

    {status === 'PLANNED' && canEditPlan && <PlanEditPanel doc={doc}/>}
    {status === 'PLANNED' && canUpdate && assigned && <ActionForm title="Kích hoạt đóng băng phạm vi" url={`/stocktakes/${doc.id}/activate`} version={doc.version} prepare={() => ({})}>
      <Alert type="warning" showIcon message="Kích hoạt chụp nhanh số liệu sổ và khóa toàn bộ vị trí trong phạm vi. Nếu không đóng băng được an toàn, hệ thống không để lại khóa hay ảnh chụp từng phần."/>
    </ActionForm>}

    {status === 'COUNTING' && (canUpdate || canReconcile) && assigned
      ? <CountPanel doc={doc} labels={labels} canCount={canUpdate} canReconcile={canReconcile}/>
      : status === 'COUNTING' && <Alert type="info" showIcon message={`Đang đếm: đã đếm ${progress.counted}/${progress.total} mục. Số sổ được ẩn cho đến khi đối chiếu.`}/>}

    {bookVisible && <ReconcileTable rows={rows} labels={labels}/>}

    {status === 'RECONCILING' && !discrepancy && <Alert type="success" showIcon message="Số đếm khớp số sổ. Chủ cửa hàng có thể chốt trực tiếp, không cần phương án xử lý."/>}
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
