import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { ActionForm } from '@shared/components/DocumentActionForm';
import { errorText } from '@shared/lib/documentError';
import { Alert, Breadcrumb, Button, Descriptions, Result, Skeleton, Tag } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { stocktakeTime } from '../components/StocktakeOverview';
import { useStocktakePlanningOptionsQuery } from '../api';
import { useStocktakeCommand } from '../commands';
import { useStocktakePlanDetailQuery } from './api';
import { PlanFormFields, planUpdateBody, toDayInput } from './components/PlanFormFields';
import { PlanSlipsTable } from './components/PlanSlipsTable';
import { PlanStateDialog, type PlanStateAction } from './components/PlanStateDialog';
import { DueTag, frequencyText, planStatusColor, planStatusText } from './labels';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const descriptionStyles = { label: { color: 'var(--color-text-secondary)' } };
const BackToList = () => <Button type="link" to="/stocktake-plans" icon={<ArrowLeftOutlined/>} className="!px-0">Danh sách kế hoạch kiểm kê</Button>;

/** Detail of one plan: schedule, due notice, owner actions and the slips generated so far. */
export function StocktakePlanPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const canRead = useHasPermission('stocktake:read');
  const canWrite = useHasPermission('stocktake:create');
  const q = useStocktakePlanDetailQuery(id, { skip: !canRead || !id });
  const options = useStocktakePlanningOptionsQuery(undefined, { skip: !canWrite });
  const command = useStocktakeCommand();
  const [dialog, setDialog] = useState<PlanStateAction>();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const plan = q.currentData;

  if (!canRead) return <main className={pageClass}><Result status="403" title="Bạn không có quyền xem kế hoạch kiểm kê"/></main>;
  if (q.error) {
    const code = 'status' in q.error ? q.error.status : undefined;
    return <main className={pageClass}><Result status={code === 403 ? '403' : code === 404 ? '404' : 'error'}
      title={code === 403 ? 'Bạn không có quyền xem kế hoạch này' : code === 404 ? 'Không tìm thấy kế hoạch kiểm kê' : 'Không tải được chi tiết kế hoạch'}
      subTitle={code === 403 || code === 404 ? undefined : errorText(q.error)}
      extra={<div className="flex flex-col justify-center gap-4 md:flex-row"><Button type="default" to="/stocktake-plans">Về danh sách kế hoạch</Button>{code !== 403 && code !== 404 && <Button onClick={() => q.refetch()}>Thử lại</Button>}</div>}/></main>;
  }
  if (!plan) return <main className={pageClass}><div role="status" aria-label="Đang tải chi tiết kế hoạch"><Skeleton active paragraph={{ rows: 6 }}/></div></main>;

  const { header, lookups } = plan;
  const active = plan.workflowStatus === 'ACTIVE';
  const warehouse = lookups.warehouses.find(w => w.id === header.warehouseId);
  const counters = header.assignedCounterIds.map(counterId => { const c = lookups.counters.find(row => row.id === counterId); return c?.fullName || c?.username || counterId; });
  const locations = lookups.locations.map(l => ({ id: l.id, label: `${l.code}, ${l.name}` }));

  // Without `periodNo` the next period is generated; with it an earlier period whose slips were cancelled is regenerated.
  const generate = async (periodNo?: number) => {
    setError('');
    try {
      const receipt = await command.run(`/stocktake-plans/${plan.id}/generate`, periodNo === undefined ? {} : { periodNo }, plan.version);
      const slipId = receipt.resultRefs?.find(ref => ref.documentType === 'stocktakes')?.documentId;
      if (slipId) navigate(`/stocktakes/${slipId}`);
    } catch (cause) { setError(errorText(cause)); }
  };

  return <main className={pageClass}>
    <Breadcrumb items={[{ title: <Link to="/stocktakes">Kiểm kê</Link> }, { title: <Link to="/stocktake-plans">Kế hoạch kiểm kê</Link> }, { title: plan.documentNo }]}/>
    <BackToList/>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-4 !text-2xl !leading-tight font-semibold">{plan.documentNo}
          <Tag color={planStatusColor[plan.workflowStatus]}>{planStatusText[plan.workflowStatus] ?? plan.workflowStatus}</Tag><DueTag plan={plan}/></h1>
        <p className="text-md leading-normal text-text-secondary">{header.title}</p>
      </div>
      {canWrite && plan.workflowStatus !== 'ENDED' && <div className="flex flex-wrap items-center gap-2">
        <Button className="w-full md:w-auto" disabled={!plan.canGenerate || command.isLoading} loading={command.isLoading} onClick={() => generate()}>Tạo phiếu kiểm kho từ kế hoạch</Button>
        <Button className="w-full md:w-auto" variant="outline" onClick={() => setEditing(open => !open)}>{editing ? 'Đóng cập nhật' : 'Cập nhật'}</Button>
        {active ? <Button className="w-full md:w-auto" variant="outline" onClick={() => setDialog('pause')}>Tạm dừng</Button> : <Button className="w-full md:w-auto" variant="outline" onClick={() => setDialog('resume')}>Tiếp tục</Button>}
        <Button className="w-full md:w-auto" variant="danger-outline" onClick={() => setDialog('end')}>Kết thúc</Button>
      </div>}
    </div>
    {error && <Alert type="error" showIcon closable message={error} onClose={() => setError('')}/>}
    {active && plan.canGenerate && <Alert type={plan.dueState === 'OVERDUE' ? 'warning' : 'info'} showIcon
      message={`Kỳ ${header.nextPeriodNo + 1} ${plan.dueState === 'OVERDUE' ? 'đã đến hạn' : 'sắp đến hạn'} (${stocktakeTime(header.nextDueAt)}).`}
      description={canWrite ? 'Bấm “Tạo phiếu kiểm kho từ kế hoạch” để tạo phiếu cho kỳ này; phiếu chờ nhân viên được giao kích hoạt.' : 'Chủ cửa hàng sẽ tạo phiếu kiểm kho cho kỳ này.'}/>}
    {active && !plan.canGenerate && header.nextDueAt && <Alert type="info" showIcon message={`Chưa đến hạn: kỳ ${header.nextPeriodNo + 1} vào ${stocktakeTime(header.nextDueAt)}; có thể tạo phiếu từ ${header.reminderDays} ngày trước hạn.`}/>}
    {plan.workflowStatus === 'PAUSED' && <Alert type="warning" showIcon message="Kế hoạch đang tạm dừng: không báo đến hạn và không tạo được phiếu."/>}
    {plan.workflowStatus === 'ENDED' && <Alert type="info" showIcon message="Kế hoạch đã kết thúc."
      description={header.endReason ? `Lý do: ${header.endReason === 'END_DATE_REACHED' ? 'đã qua ngày kết thúc' : header.endReason}` : undefined}/>}

    <section className="min-w-0 space-y-4 !p-6" aria-label="Thông tin kế hoạch">
      <Descriptions size="small" styles={descriptionStyles} column={{ xs: 1, md: 2, xl: 3 }} items={[
        { key: 'warehouse', label: 'Kho', children: warehouse ? `${warehouse.code}, ${warehouse.name}` : 'Chưa có dữ liệu' },
        { key: 'frequency', label: 'Tần suất', children: frequencyText[header.frequency] },
        { key: 'start', label: 'Bắt đầu', children: stocktakeTime(header.startDate) },
        { key: 'end', label: 'Kết thúc', children: header.endDate ? stocktakeTime(header.endDate) : 'Không giới hạn' },
        { key: 'next', label: 'Kỳ tiếp theo', children: header.nextDueAt ? `Kỳ ${header.nextPeriodNo + 1}, ${stocktakeTime(header.nextDueAt)}` : '—' },
        { key: 'reminder', label: 'Nhắc trước hạn', children: `${header.reminderDays} ngày` },
        { key: 'generated', label: 'Phiếu đã tạo', children: `${header.generatedCount} phiếu` },
        { key: 'last', label: 'Lần tạo gần nhất', children: header.lastStocktakeId ? <Link to={`/stocktakes/${header.lastStocktakeId}`}>{header.lastStocktakeId}</Link> : '—' },
        { key: 'reason', label: 'Lý do', children: header.reason || '—' },
        { key: 'counters', label: 'Nhân viên đếm', children: counters.join(', ') || '—' },
        { key: 'locations', label: 'Vị trí', children: locations.length ? `${locations.length} vị trí` : '—' },
        { key: 'areas', label: 'Khu vực', children: header.scope.areaCodes?.join(', ') || '—' },
        { key: 'filters', label: 'Bộ lọc hàng', children: header.scope.productIds?.length || header.scope.batchIds?.length ? `${header.scope.productIds?.length ?? 0} sản phẩm, ${header.scope.batchIds?.length ?? 0} lô` : 'Mọi hàng trong phạm vi' },
        ...(plan.note ? [{ key: 'note', label: 'Ghi chú', children: plan.note }] : []),
      ]}/>
      {locations.length > 0 && <details className="min-w-0 rounded-md bg-bg-app p-4">
        <summary className="cursor-pointer text-sm leading-normal text-text-main">Xem danh sách {locations.length} vị trí kiểm kê</summary>
        <div tabIndex={0} role="region" aria-label="Danh sách vị trí kiểm kê" className="mt-3 max-h-48 space-y-1 overflow-y-auto break-words text-sm leading-normal text-text-secondary">
          {locations.map(location => <div key={location.id}>{location.label}</div>)}
        </div>
      </details>}
    </section>

    {editing && canWrite && plan.workflowStatus !== 'ENDED' && <ActionForm key={plan.version} title="Cập nhật kế hoạch" url={`/stocktake-plans/${plan.id}/update`} version={plan.version}
      initial={{
        title: header.title, reason: header.reason, note: plan.note, reminderDays: String(header.reminderDays), endDate: toDayInput(header.endDate),
        scopeLocationIds: header.scope.locationIds ?? [], scopeAreaCodes: header.scope.areaCodes ?? [], scopeProductIds: header.scope.productIds ?? [], assignedCounterIds: header.assignedCounterIds,
      }}
      prepare={values => planUpdateBody(values, plan)} onDone={() => setEditing(false)}>
      <PlanFormFields options={options.data} plan={plan}/>
    </ActionForm>}

    <PlanSlipsTable slips={plan.slips} regenerablePeriodNos={canWrite && active ? plan.regenerablePeriodNos ?? [] : []} busy={command.isLoading} onRegenerate={generate}/>
    {dialog && <PlanStateDialog plan={plan} action={dialog} onClose={() => setDialog(undefined)}/>}
  </main>;
}
