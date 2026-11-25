import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Alert, Button, Result, Skeleton, Tag } from '@shared/ui';
import { getCurrentUser, useHasPermission } from '@shared/hooks/useCurrentRole';
import { ActionForm } from '@shared/components/DocumentActionForm';
import { errorText } from '@shared/lib/documentError';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useStocktakeDetailQuery, useStocktakePlanningOptionsQuery } from './api';
import { useStocktakeLabels } from './labels';
import { byPlanVersionDesc, coverage, isDifferent, isLegacyStatus, lineStatusLabels, stocktakeStatusLabels } from './model';
import { CANCELLABLE_STATUSES, CancelStocktake } from './components/CancelStocktake';
import { CountSheetPrint } from './components/CountSheetPrint';
import { CountTable } from './components/CountTable';
import { PlanHistory } from './components/PlanHistory';
import { ReconcileAction } from './components/ReconcileAction';
import { ReconciliationTable } from './components/ReconciliationTable';
import { SlipEditPanel } from './components/SlipEditPanel';
import { SlipFields, slipFieldsBody } from './components/SlipFields';
import { StocktakeOverview, stocktakeTime } from './components/StocktakeOverview';

export { stocktakeStatusLabels };
export { LiveStocktakesPage } from './list/LiveStocktakesPage';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;
const BackToList = () => <Button type="link" to="/stocktakes" icon={<ArrowLeftOutlined/>} className="!px-0">Danh sách phiếu kiểm kho</Button>;

/** Who acts next, so every role sees why the slip is waiting. */
function nextStep(status: string, recounting: boolean, discrepancy: boolean): string | undefined {
  switch (status) {
    case 'PLANNED': return 'nhân viên kho được giao kích hoạt đóng băng vị trí.';
    case 'COUNTING': return recounting
      ? 'nhân viên được giao đếm lại các dòng được yêu cầu rồi đối chiếu.'
      : 'nhân viên được giao nhập số lượng thực tế cho mọi dòng rồi đối chiếu.';
    case 'RECONCILING': return discrepancy
      ? 'Chủ cửa hàng duyệt chênh lệch (tồn kho cập nhật theo số thực tế) hoặc yêu cầu đếm lại.'
      : 'Chủ cửa hàng duyệt để đóng phiếu (không có chênh lệch).';
    default: return isLegacyStatus(status) ? 'Chủ cửa hàng yêu cầu đếm lại để đưa phiếu về quy trình hiện tại.' : undefined;
  }
}

export function LiveStocktakeCreatePage() {
  const navigate = useNavigate();
  const allowed = useHasPermission('stocktake:create');
  const options = useStocktakePlanningOptionsQuery(undefined, { skip: !allowed });
  if (!allowed) return <main className={pageClass} style={pageStyle}><Alert type="warning" showIcon message="Chỉ Chủ cửa hàng được tạo phiếu kiểm kho."/></main>;
  return <main className={pageClass} style={pageStyle}>
    <BackToList/>
    <h1 className="text-2xl font-semibold">Tạo phiếu kiểm kho</h1>
    <Alert type="info" showIcon message="Phiếu kiểm kho này tạo thủ công, không thuộc kế hoạch nào."
      description={<>Với kiểm kho định kỳ (tháng/quý/năm), hãy lập <Button type="link" to="/stocktake-plans/create" className="!px-0">kế hoạch kiểm kê</Button> rồi tạo phiếu từ kế hoạch.</>}/>
    {options.error && <Alert type="error" showIcon message={errorText(options.error)}/>}
    <ActionForm title="Tạo phiếu kiểm kho" url="/stocktakes" prepare={v => ({ ...slipFieldsBody(v), warehouseId: v.warehouseId })}
      onDone={id => navigate('/stocktakes/' + id)}>
      <SlipFields options={options.data}/>
    </ActionForm>
  </main>;
}

export function LiveStocktakePage() {
  const { id = '' } = useParams();
  const canRead = useHasPermission('stocktake:read');
  const q = useStocktakeDetailQuery(id, { skip: !canRead || !id });
  const doc = q.currentData;
  const labels = useStocktakeLabels(doc?.lookups, true);
  const canEditSlip = useHasPermission('stocktake:create');
  const canExport = useHasPermission('stocktake:export');
  const canUpdate = useHasPermission('stocktake:update');
  const canReconcile = useHasPermission('stocktake:reconcile');
  const canApprove = useHasPermission('stock_adjustment:post');
  const progress = useMemo(() => (doc ? coverage(doc) : undefined), [doc]);

  if (!canRead) return <main className={pageClass} style={pageStyle}><Result status="403" title="Bạn không có quyền xem phiếu kiểm kho"/></main>;
  if (q.error) {
    const code = 'status' in q.error ? q.error.status : undefined;
    return <main className={pageClass} style={pageStyle}>
      <Result status={code === 403 ? '403' : code === 404 ? '404' : 'error'}
        title={code === 403 ? 'Bạn không có quyền xem phiếu kiểm kho này' : code === 404 ? 'Không tìm thấy phiếu kiểm kho' : 'Không tải được chi tiết phiếu kiểm kho'}
        subTitle={code === 403 || code === 404 ? undefined : errorText(q.error)}
        extra={<div className="flex flex-col justify-center gap-4 md:flex-row"><Button type="default" to="/stocktakes">Về danh sách phiếu kiểm kho</Button>{code !== 403 && code !== 404 && <Button className="w-full md:w-auto" onClick={() => q.refetch()}>Thử lại</Button>}</div>}/>
    </main>;
  }
  if (!doc || !progress) return <main className={pageClass} style={pageStyle}><section className="!p-6"><div role="status" aria-label="Đang tải chi tiết phiếu kiểm kho"><Skeleton active paragraph={{ rows: 6 }}/></div></section></main>;

  const status = doc.workflowStatus;
  const userId = getCurrentUser()?.id;
  const assigned = !!userId && doc.header.assignedCounterIds.includes(userId);
  const legacy = isLegacyStatus(status);
  const recounting = (doc.header.recountLines ?? []).length > 0;
  const plans = [...doc.resolutionPlans].sort(byPlanVersionDesc);
  const discrepancy = doc.lines.some(isDifferent);
  const hasSettled = doc.lines.some(line => line.status === 'SETTLED');
  // Mirrors the backend: only an activated slip has a snapshot; the Owner or an assigned counter may print it.
  const canPrintSheet = canExport && status !== 'PLANNED' && status !== 'CANCELLED' && (getCurrentUser()?.role === 'owner' || assigned);
  const staffBlocked = (canUpdate || canReconcile) && !assigned && status !== 'COMPLETED' && status !== 'CANCELLED';
  const next = nextStep(status, recounting, discrepancy);
  const canCancel = canEditSlip && CANCELLABLE_STATUSES.includes(status) && !hasSettled;
  const showLines = status !== 'PLANNED' && doc.lines.length + progress.total > 0;
  const exportDocument = { ...doc, items: doc.lines.map(line => ({ ...line, location: labels.location(line.locationId), status: lineStatusLabels[line.status] })) };

  return <main className={pageClass} style={pageStyle}>
    <BackToList/>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <h1 className="flex flex-wrap items-center gap-4 !text-2xl !leading-tight font-semibold">{doc.documentNo} <Tag>{stocktakeStatusLabels[status] ?? status}</Tag></h1>
        {next && <p className="text-sm leading-normal text-text-secondary">Bước tiếp theo: {next}</p>}
      </div>
      {(canPrintSheet || canCancel) && <div className="flex flex-wrap items-center gap-2">
        {canPrintSheet && <ExcelDocumentExportButton document={exportDocument} title={doc.documentNo} />}
        {canPrintSheet && <CountSheetPrint stocktakeId={doc.id}/>}
        {canCancel && <CancelStocktake doc={doc}/>}
      </div>}
    </div>
    {status === 'CANCELLED' && <Alert type="warning" showIcon message="Phiếu kiểm kho đã hủy. Các vị trí đã được mở khóa, tồn kho không thay đổi."
      description={doc.cancelReason ? `Lý do: ${doc.cancelReason}${doc.cancelledAt ? `, ${stocktakeTime(doc.cancelledAt)}` : ''}` : undefined}/>}
    {legacy && <Alert type="info" showIcon message="Phiếu này được lập theo quy trình cũ (phương án xử lý chênh lệch đã bỏ)."
      description="Lịch sử phương án chỉ để xem. Chủ cửa hàng yêu cầu đếm lại để đưa phiếu về bước đếm, sau đó duyệt chênh lệch theo quy trình hiện tại."/>}
    <StocktakeOverview doc={doc} labels={labels}/>
    {q.isFetching && <Alert type="info" message="Đang cập nhật…"/>}
    {staffBlocked && <Alert type="warning" showIcon message="Bạn không được giao thực hiện phiếu kiểm kho này."/>}

    {status === 'PLANNED' && canEditSlip && <SlipEditPanel doc={doc}/>}
    {status === 'PLANNED' && canUpdate && assigned && <ActionForm title="Kích hoạt đóng băng vị trí" url={`/stocktakes/${doc.id}/activate`} version={doc.version} prepare={() => ({})}>
      <Alert type="warning" showIcon message="Kích hoạt chụp nhanh số sổ và khóa toàn bộ vị trí kiểm kho. Nếu không đóng băng được an toàn, hệ thống không để lại khóa hay ảnh chụp từng phần."/>
    </ActionForm>}

    {status === 'COUNTING' && <section className="min-w-0 space-y-4 !p-6" aria-label="Bảng đếm">
      <h2 className="!text-lg font-semibold">Nhập số lượng thực tế</h2>
      <Alert type="info" showIcon message={`Đã đếm ${progress.counted}/${progress.total} mục. Nhập số lượng thực tế vào từng dòng; kết quả được lưu khi rời ô nhập hoặc nhấn Enter.`}/>
      <CountTable doc={doc} labels={labels} canCount={canUpdate && assigned}/>
      {canReconcile && assigned && <ReconcileAction doc={doc}/>}
    </section>}

    {(status === 'RECONCILING' || legacy || status === 'COMPLETED' || status === 'CANCELLED') && showLines && <ReconciliationTable doc={doc} labels={labels}
      canApprove={canApprove && status === 'RECONCILING'} canRecount={canEditSlip && (status === 'RECONCILING' || legacy)} legacy={legacy}/>}
    {status === 'RECONCILING' && !canApprove && !canEditSlip && <Alert type="info" showIcon message="Đã đối chiếu. Chủ cửa hàng sẽ duyệt chênh lệch hoặc yêu cầu đếm lại."/>}
    {status === 'COMPLETED' && <Alert type="success" showIcon message="Phiếu kiểm kho đã hoàn tất, tồn kho đã cập nhật theo số thực tế và các vị trí đã mở khóa."/>}
    <PlanHistory plans={plans}/>
  </main>;
}
