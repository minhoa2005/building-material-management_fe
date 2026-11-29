import { SupplierInspectionEditor } from './components/SupplierInspectionEditor';
import { ReturnInspectionSnapshot } from './components/ReturnInspectionSnapshot';
import { ReturnDraftEditor } from './components/ReturnDraftEditor';
import { ReturnProductCell } from '../ReturnProductCell';
import { QuantityProgressTable } from '../QuantityProgressTable';
import { useState } from 'react';
import { receiptCreatePermission } from '@features/receipts/api/receiptPermissions';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Modal, PageContainer, PageHeader, Table, Tag, DetailPageSkeleton } from '@shared/ui';
import { formatDate } from '@shared/lib';
import { formatQuantity } from '@shared/lib/format';
import { compareDecimal } from '@shared/lib/decimal';
import { type Line, type WorkflowCommandResult, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowRecordTabs } from './components/WorkflowRecordTabs';
import { ReturnWorkflowProgress } from './components/ReturnWorkflowProgress';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { CommandForm, type Action } from '../command';
import { commandLimit } from '../commandQuantities';
import { errorText, paths, returnPlannedDateLabel, status, statusColor, titles, type Resource } from '../workflow-ui';
import { inspectionPath } from '../inspectionLabels';
import { issuePath } from '@features/goods-issues/presentation';
import { CustomerInspectionCorrection } from './components/CustomerInspectionCorrection';
import { ReturnWithdrawAction } from './components/ReturnWithdrawAction';

export function WorkflowDetailPage({ resource }: { resource: Resource }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [action, setAction] = useState<Action>();
  const [customerDecision, setCustomerDecision] = useState<'APPROVE' | 'REJECT'>();
  const [commandLocked, setCommandLocked] = useState(false);
  const query = useWorkflowDetailQuery({ resource, id });
  const optionsQuery = useWorkflowOptionsQuery();
  const doc = query.data;

  if (query.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải chứng từ…" />;
  if (!doc)
    return (
      <PageContainer className="grid grid-cols-1 content-start gap-6 space-y-0!">
        <Alert
          type="error"
          showIcon
          message={errorText(query.error)}
          action={<Link to={paths[resource]}>Về danh sách</Link>}
        />
      </PageContainer>
    );

  const can = (permission: string) => optionsQuery.data?.permissions.includes(permission) ?? false;
  const actions: [Action, string][] = [];
  const s = doc.workflowStatus;
  const supplierReturn = resource === 'supplier-returns';
  const supplierInspection = doc.preDispatchInspections?.slice().reverse().find(record => ['DRAFT', 'CONFIRMED'].includes(record.status));
  const customerReturn = resource === 'customer-returns';
  const hasCustomerHandback = customerReturn && (
    (doc.header?.intakeMode !== 'DIRECT' && s === 'REJECTED') ||
    doc.lines?.some(line => compareDecimal(line.progress?.handbackAvailable || '0', '0') > 0) === true
  );
  const unsettledLines = (supplierReturn ? doc.lines ?? [] : []).filter(line => {
    const progress = line.progress;
    return progress?.agreed === undefined || progress.dispatched === undefined || progress.acknowledged === undefined ||
      compareDecimal(progress.dispatched, progress.agreed) !== 0 || compareDecimal(progress.acknowledged, progress.dispatched) !== 0;
  });
  const canCloseSupplierReturn = supplierReturn && (doc.canCloseSupplierReturn ?? (Boolean(doc.lines?.length) && unsettledLines.length === 0));
  if (resource === 'defects') {
    const proposals = doc.dispositions ?? [];
    if (can('defect:create') && ['OPEN', 'PARTIAL'].includes(s) && doc.lines?.some(line => line.progress?.proposable === undefined || Number(line.progress.proposable) > 0)) actions.push(['proposals', 'Đề xuất xử lý mới']);
    if (can('defect:approve') && proposals.some(plan => plan.document.workflowStatus === 'SUBMITTED'))
      actions.push(['decision', 'Duyệt / từ chối xử lý']);
    if (can('defect:execute') && proposals.some(plan => plan.document.workflowStatus === 'APPROVED' && plan.lines.some(line => (line.remainingQtyBase ?? line.qtyBase) !== '0')))
      actions.push(['execute', 'Ghi nhận thực hiện xử lý']);
  } else if (customerReturn) {
    if (can('customer_return:inspect') && s === 'OPEN') actions.push(['inspect', doc.correctionInProgress ? 'Mở phiếu kiểm thay thế' : 'Ghi nhận kiểm tra']);
    if (can('customer_return:inspect') && (doc.canReassess ?? s === 'INSPECTED'))
      actions.push(['reassess', doc.hasPendingReassessment ? 'Mở bản nháp kiểm lại' : 'Sửa kết quả kiểm']);
    if (can('customer_return:post') && hasCustomerHandback && !doc.hasPendingReassessment)
      actions.push(['handback', doc.header?.intakeMode === 'DIRECT' ? 'Trả lại hàng bị từ chối cho khách' : 'Bàn giao lại hàng giữ hộ cho khách']);
    if (can('customer_return:accept') && s === 'INSPECTED' && !doc.hasPendingReassessment && !doc.currentArrivalLineIds)
      actions.push(['decision', 'Chấp nhận / từ chối trả hàng']);
    if (doc.canShortClose) actions.push(['short-close', 'Chốt thiếu']);
  } else if (resource === 'failed-deliveries') {
    if (can('failed_delivery:inspect') && ['OPEN', 'INSPECTED', 'PARTIAL'].includes(s))
      actions.push(['inspect', 'Kiểm tra hàng quay về']);
  } else {
    const hasUnverifiedAgreement = doc.lines?.some(line => line.progress && line.progress.agreed === undefined);
    if (can('supplier_return:record_agreement') && (['AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s) || (hasUnverifiedAgreement && ['DISPATCHED', 'ACKNOWLEDGED'].includes(s))))
      actions.push(['agreement', 'Xác minh thỏa thuận NCC']);
    const hasRemainingDispatch = doc.lines?.some(line => compareDecimal(line.progress?.remaining ?? '0', '0') > 0);
    if (can('supplier_return:dispatch') && (!doc.header?.inspectionRequired || (supplierInspection?.status === 'CONFIRMED' && supplierInspection.lines.some(line => compareDecimal(line.qtyBase, '0') > 0))) && (['READY', 'PARTIAL'].includes(s) || (s === 'ACKNOWLEDGED' && hasRemainingDispatch)))
      actions.push(['dispatch', 'Ghi nhận thực xuất trả NCC']);
    if (can('supplier_return:record_agreement') && ['PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED'].includes(s))
      actions.push(['acknowledgement', 'Ghi biên nhận NCC']);
    if (
      can('supplier_return:close') &&
      canCloseSupplierReturn &&
      ['ACKNOWLEDGED', 'DISPATCHED', 'AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s)
    )
      actions.push(['close', 'Đối chiếu và đóng phiếu']);
    if (!supplierInspection && can('supplier_return:close') && ['READY', 'PARTIAL'].includes(s) &&
      doc.lines?.length && doc.lines.every(({ progress }) => progress?.agreed !== undefined &&
        compareDecimal(progress.dispatched || '0', progress.acknowledged || '0') === 0) &&
      doc.lines.some(({ progress }) => compareDecimal(progress?.remaining || '0', '0') > 0))
      actions.push(['short-close', 'Chốt thiếu']);
  }

  const receiptKind = resource === 'customer-returns' ? 'CUSTOMER_RETURN'
    : resource === 'failed-deliveries' ? 'FAILED_DELIVERY' : undefined;
  const dispatchDocs = supplierReturn ? (doc.linkedDocuments ?? []).filter(link => link.relationCode === 'SUPPLIER_RETURN_DISPATCH' && link.document?.workflowStatus === 'POSTED') : [];
  const hasDispatch = dispatchDocs.length > 0 || ['DISPATCHED', 'ACKNOWLEDGED'].includes(s);
  const hasPendingAcknowledgement = dispatchDocs.some(link => link.lines?.some(line => commandLimit('acknowledgement', resource, line, doc) !== '0'));
  const hasAgreement = Boolean(doc.agreements?.length) || ['READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED'].includes(s);
  const hasDisputedAcknowledgement = dispatchDocs.some(link => link.document?.acknowledgements?.some(entry => entry.workflowStatus !== 'SUPERSEDED' && (entry.items ?? entry.lines ?? []).some(line => ['REJECTED', 'DAMAGED'].includes(line.details?.outcome ?? ''))));
  const closed = ['COMPLETED', 'CLOSED'].includes(s);
  const preferred = (['close', ...(hasPendingAcknowledgement || s === 'DISPATCHED' ? ['acknowledgement'] : []), 'dispatch', 'agreement', 'acknowledgement'] as Action[]).find(key => actions.some(([candidate]) => candidate === key));
  const agreementIncomplete = supplierReturn && doc.lines?.some(line => line.progress?.agreed == null);
  const canInspectSupplier = supplierReturn && (Boolean(supplierInspection) || !agreementIncomplete) && can('supplier_return:dispatch') && ['READY', 'PARTIAL', 'ACKNOWLEDGED'].includes(s) &&
    Boolean(doc.header?.inspectionRequired || supplierInspection) &&
    (Boolean(supplierInspection) || Boolean(doc.lines?.some(line => compareDecimal(line.progress?.remaining || '0', '0') > 0)));
  const dispatchDrafts = (doc.linkedDocuments ?? []).flatMap(link =>
    link.relationCode === 'SUPPLIER_RETURN_DISPATCH' && link.document?.workflowStatus === 'DRAFT' ? [link.document] : []);
  const hasDispatchDraft = dispatchDrafts.length > 0;
  const receiptDraft = doc.linkedDocuments?.find(link =>
    link.document?.documentKind === 'CUSTOMER_RETURN' && link.document.workflowStatus === 'DRAFT')?.document;
  const openDispatchPosting = () => {
    const params = new URLSearchParams(searchParams);
    params.set('posting', 'dispatch');
    setSearchParams(params);
  };
  const closeDispatchPosting = () => {
    const params = new URLSearchParams(searchParams);
    params.delete('posting');
    setSearchParams(params, { replace: true });
  };
  const inspectMode = customerReturn ? searchParams.get('inspection') : null;
  const inspectionRecord = searchParams.get('inspectionRecord');
  const fromInspectionList = searchParams.get('from') === 'return-inspections';
  const parentPath = `${paths[resource]}/${encodeURIComponent(id)}`;
  const listLink = fromInspectionList && <Button variant="outline" to={inspectionPath}>Về danh sách phiếu kiểm</Button>;
  function showInspection(mode: 'inspect' | 'reassess' | 'supplier' | null, replace = false) {
    const params = new URLSearchParams(searchParams);
    if (mode) params.set('inspection', mode);
    else params.delete('inspection');
    params.delete('inspectionRecord');
    params.delete('from');
    setSearchParams(params, { replace });
  }
  async function afterSupplierInspection(result?: WorkflowCommandResult) {
    const issues = (result?.resultRefs ?? []).filter(ref => ['supplier_return_issues', 'custody_releases'].includes(ref.documentType));
    if (issues.length === 1) {
      navigate(issuePath(issues[0].documentId));
      return;
    }
    const fresh = await query.refetch();
    const latest = result && fresh?.data?.preDispatchInspections?.slice().reverse().find(record => record.status === 'CONFIRMED');
    if (latest) navigate(`${parentPath}?inspectionRecord=${encodeURIComponent(latest._id)}`);
  }
  const renderAction = ([key, label]: [Action, string], primary: boolean) => customerReturn && key === 'decision'
    ? <div key={key} className="flex flex-wrap gap-2">
        <Button variant="danger-outline" onClick={() => { setCustomerDecision('REJECT'); setAction('decision'); }}>Từ chối</Button>
        <Button type="primary" onClick={() => { setCustomerDecision('APPROVE'); setAction('decision'); }}>Chấp nhận</Button>
      </div>
    : key === 'dispatch' && hasDispatchDraft
    ? dispatchDrafts.map(draft => <Button key={draft._id} type={primary ? 'primary' : 'default'} to={issuePath(draft._id)}>
        {dispatchDrafts.length === 1 ? 'Mở phiếu xuất nháp' : draft.documentNo}
      </Button>) : (
    <Button key={key} className="w-full min-[769px]:w-auto" type={primary ? 'primary' : 'default'} onClick={() => {
      if (customerReturn && (key === 'inspect' || key === 'reassess')) showInspection(key);
      else if (key === 'dispatch' && doc.header?.inspectionRequired) openDispatchPosting();
      else setAction(key);
    }}>{label}</Button>
  );
  const canCreateReceipt = receiptKind && can(receiptCreatePermission[receiptKind]) && Boolean(doc.receivableLines?.length) && !doc.hasPendingReassessment;
  const warehouseName = doc.warehouseName ||
    optionsQuery.data?.warehouses.find((x) => x._id === doc.header?.warehouseId)?.name ||
    doc.header?.warehouseId || '—';
  const counterpartyLabel = resource === 'supplier-returns' ? 'Nhà cung cấp'
    : resource === 'defects' ? 'Chủ hàng' : 'Khách hàng';
  const details = [
    { label: 'Kho', value: warehouseName },
    { label: counterpartyLabel, value: doc.counterpartyName || '—' },
    { label: 'Phiên bản', value: String(doc.version) },
    { label: 'Ngày tạo', value: doc.createdAt ? formatDate(doc.createdAt, 'Asia/Ho_Chi_Minh') : '—' },
    ...(customerReturn || supplierReturn ? [{
      label: returnPlannedDateLabel(supplierReturn),
      value: doc.header?.plannedDate ? doc.header.plannedDate.split('-').reverse().join('/') : '—',
    }] : []),
    { label: 'Ghi chú', value: doc.note || doc.header?.reason || '—' },
  ];

  if (supplierReturn && searchParams.get('posting') === 'dispatch') {
    if (dispatchDrafts.length === 1) return <Navigate to={issuePath(dispatchDrafts[0]._id)} replace />;
    const permitted = actions.some(([key]) => key === 'dispatch');
    return <PageContainer>
      <PageHeader title={hasDispatchDraft ? 'Phiếu xuất trả NCC nháp' : 'Lập phiếu xuất trả NCC'} subtitle={doc.documentNo}
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, doc.documentNo, 'Phiếu xuất']} />
      {permitted && <div className="grid gap-6 lg:grid-cols-12">
        <Card title="Thông tin chung" className="min-w-0 lg:col-span-8">
          <dl className="m-0 grid gap-4 sm:grid-cols-3">
            <div><dt>Đề nghị nguồn</dt><dd className="m-0"><Link to={parentPath}>{doc.documentNo}</Link></dd></div>
            <div><dt>Nhà cung cấp</dt><dd className="m-0">{doc.counterpartyName || '—'}</dd></div>
            <div><dt>Kho xuất</dt><dd className="m-0">{warehouseName || '—'}</dd></div>
          </dl>
        </Card>
        <Card title="Theo dõi tình trạng" className="min-w-0 lg:col-span-4">
          <Tag color="warning">Bản nháp</Tag>
        </Card>
      </div>}
      {optionsQuery.isLoading ? <DetailPageSkeleton ariaLabel="Đang tải phiếu xuất trả" />
        : permitted && optionsQuery.data
          ? <CommandForm key={dispatchDrafts.map(draft => draft._id + ":" + draft.version).join(",")} resource={resource} doc={doc} action="dispatch" o={optionsQuery.data}
              onPostingBack={closeDispatchPosting}
              onLockChange={setCommandLocked} onDone={() => { setCommandLocked(false); closeDispatchPosting(); void query.refetch(); }} />
          : <Alert type="warning" showIcon message="Không thể lập phiếu xuất ở trạng thái hoặc với quyền hiện tại."
              action={<Button variant="outline" onClick={closeDispatchPosting}>Về đề nghị trả hàng</Button>} />}
    </PageContainer>;
  }

  const supplierInspectionMode = supplierReturn && searchParams.get('inspection') === 'supplier';
  const matchingDraft = inspectionRecord && supplierInspection?._id === inspectionRecord && supplierInspection.status === 'DRAFT';
  if (inspectionRecord && (customerReturn || supplierReturn) && !(supplierInspectionMode && matchingDraft)) {
    if (optionsQuery.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải phiếu kiểm hàng trả…" />;
    const canReadInspection = can(customerReturn ? 'customer_return:inspect' : 'supplier_return:dispatch') ||
      (customerReturn && can('customer_return:accept'));
    if (!canReadInspection) return <PageContainer><Alert type="warning" showIcon message="Phiếu kiểm không khả dụng với tài khoản này."
      action={<Button variant="outline" to={parentPath}>Về đề nghị trả hàng</Button>} /></PageContainer>;
    return <ReturnInspectionSnapshot doc={doc} inspectionId={inspectionRecord} parentPath={parentPath} warehouse={warehouseName} customer={customerReturn}
      canOpenSupplierEditor={canInspectSupplier && supplierInspection?._id === inspectionRecord}
      correctionAction={customerReturn && doc.inspectionCorrection?.inspectionVersion != null &&
        doc.inspections?.find(record => record._id === inspectionRecord)?.returnVersion === doc.inspectionCorrection.inspectionVersion
        ? <CustomerInspectionCorrection doc={doc} onDone={() => { showInspection('inspect', true); void query.refetch(); }} /> : undefined} />;
  }
  if (supplierInspectionMode) {
    return <PageContainer>
      <PageHeader title="Kiểm hàng trước khi trả NCC"
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, doc.documentNo, 'Phiếu kiểm']}
        extra={<div className="flex flex-wrap gap-2">{listLink}<Button variant="outline" onClick={() => showInspection(null, true)}>Về đề nghị trả hàng</Button></div>} />
      {optionsQuery.isLoading ? <DetailPageSkeleton ariaLabel="Đang tải quyền kiểm hàng" />
        : canInspectSupplier ? <SupplierInspectionEditor key={[doc._id, supplierInspection?._id, supplierInspection?.status, supplierInspection?.inspectedAt].join(':')} doc={doc} warehouse={warehouseName} inspection={supplierInspection} onSaved={result => void afterSupplierInspection(result)} />
          : <Alert type="warning" showIcon message="Phiếu kiểm không khả dụng ở trạng thái hiện tại hoặc với quyền của tài khoản này." />}
    </PageContainer>;
  }
  if (inspectMode === 'inspect' || inspectMode === 'reassess') {
    const title = inspectMode === 'inspect' ? (doc.correctionInProgress ? 'Phiếu kiểm thay thế' : 'Kiểm hàng khách trả') : 'Bổ sung đánh giá kiểm tra';
    const permitted = actions.some(([key]) => key === inspectMode);
    if (optionsQuery.isLoading) return <DetailPageSkeleton ariaLabel="Đang tải phiếu kiểm hàng trả…" />;
    return <PageContainer>
      <PageHeader
        title={title}
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, {
          title: doc.documentNo, path: `${paths[resource]}/${encodeURIComponent(id)}`,
        }, title]}
        extra={<div className="flex flex-wrap gap-2">{listLink}<Button variant="outline" icon={<ArrowLeftOutlined aria-hidden />} onClick={() => showInspection(null, true)}>Về đề nghị trả hàng</Button></div>}
      />
      {optionsQuery.isError ? <Alert type="error" showIcon message="Chưa tải được thao tác được phép."
        action={<Button onClick={() => void optionsQuery.refetch()}>Thử lại</Button>} />
        : permitted && optionsQuery.data ? <CommandForm key={`${doc._id}:${inspectMode}:${doc.pendingInspection?.savedAt ?? ''}`} resource={resource} doc={doc} action={inspectMode}
            o={optionsQuery.data} onDone={(savedDraft, result) => {
              const receipt = doc.arrivalLineIds && !savedDraft && can('customer_return:post') &&
                result?.resultRefs?.find(ref => ref.documentType === 'goods_receipts');
              if (receipt) {
                navigate(`/receipts/${encodeURIComponent(receipt.documentId)}?kind=CUSTOMER_RETURN`, { replace: true });
                return;
              }
              void query.refetch().then(fresh => {
                if (savedDraft) return;
                const latest = fresh?.data?.inspections?.at(-1);
                if (latest) navigate(`${parentPath}?inspectionRecord=${encodeURIComponent(latest._id)}`, { replace: true });
                else showInspection(null, true);
              });
            }} />
        : <Alert type="warning" showIcon message="Không thể kiểm tra ở trạng thái hiện tại hoặc với quyền của tài khoản này." />}
    </PageContainer>;
  }

  const generalInformation = <Card title="Thông tin chung" className={customerReturn || supplierReturn ? "min-w-0 lg:col-span-8" : "min-w-0"}>
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          {details.map(({ label, value }) => (
            <div key={label} className={label === 'Ghi chú' ? 'min-w-0 sm:col-span-2 xl:col-span-4' : 'min-w-0'}>
              <dt className="text-text-secondary">{label}</dt>
              <dd className="m-0 mt-1 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>;

  return (
    <PageContainer className="grid grid-cols-1 content-start gap-4 space-y-0!">
      <PageHeader
        title={
          <div className="flex min-w-0 flex-wrap items-center gap-3 break-words">
            <span>{doc.documentNo}</span>
            <Tag color={statusColor(s)}>{status(s)}</Tag>
          </div>
        }
        breadcrumbItems={[{ title: titles[resource], path: paths[resource] }, doc.documentNo]}
        extra={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            {(customerReturn || supplierReturn) && <ReturnWorkflowProgress supplier={supplierReturn}
              workflowStatus={s} hasHandback={hasCustomerHandback} multiArrival={customerReturn && doc.header?.arrivalMode === 'MULTIPLE'}
              withSupplierInspection={Boolean(doc.header?.inspectionRequired)}
              supplierInspectionConfirmed={supplierInspection?.status === 'CONFIRMED'} />}
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Button className="w-full sm:w-auto" to={paths[resource]} variant="outline" icon={<ArrowLeftOutlined aria-hidden />}>Danh sách</Button>
              <Button className="w-full sm:w-auto" variant="outline" loading={query.isFetching} icon={<ReloadOutlined />} onClick={() => query.refetch()}>
                Tải lại
              </Button>
              {canCreateReceipt && (
                <Button className="w-full sm:w-auto" type="primary" to={receiptDraft ? `/receipts/${encodeURIComponent(receiptDraft._id)}?kind=CUSTOMER_RETURN` : `/receipts/create?kind=${receiptKind}&sourceId=${encodeURIComponent(doc._id)}`}>
                  {receiptDraft ? `Mở ${receiptDraft.documentNo}` : 'Lập phiếu nhập'}
                </Button>
              )}
              {!supplierReturn && actions.map((item, index) => renderAction(item, !canCreateReceipt && index === 0))}
              {customerReturn && doc.inspectionCorrection && <CustomerInspectionCorrection doc={doc}
                onDone={() => { showInspection('inspect'); void query.refetch(); }} />}
              <ExcelDocumentExportButton document={doc} title={doc.documentNo} />
            </div>
          </div>
        }
      />


      {doc.canEditDraft && <ReturnDraftEditor key={doc.version} doc={doc} resource={resource} canLinkStocktake={can('stocktake:read')} onSaved={() => void query.refetch()} />}
      {doc.canWithdraw && <ReturnWithdrawAction doc={doc} supplier={supplierReturn} refresh={() => void query.refetch()} />}
      {doc.shortClosure && <Alert type="info" showIcon message="Đã chốt lượng khách chưa mang đến"
        description={`${formatDate(doc.shortClosure.closedAt, 'Asia/Ho_Chi_Minh')} · ${doc.shortClosure.reason}`} />}
      {doc.withdrawBlock && <Alert type="info" showIcon
        message={doc.withdrawBlock === 'INSPECTION' ? 'Kho đã bắt đầu kiểm hàng. Đề nghị đã qua bước thu hồi.' : 'Kế toán đã ghi thỏa thuận NCC. Đề nghị đã qua bước thu hồi.'}
        action={doc.withdrawBlock === 'INSPECTION' && doc.inspections?.length
          ? <Button variant="outline" to={`${parentPath}?inspectionRecord=${encodeURIComponent(doc.inspections.at(-1)!._id)}`}>Xem kết quả kiểm</Button>
          : doc.withdrawBlock === 'AGREEMENT' && <Button variant="outline" href="#return-agreement-history">Xem thỏa thuận</Button>} />}
      {doc.hasPendingReassessment && <Alert type="info" showIcon message="Đang kiểm lại. Cần chốt hoặc hủy bản nháp kiểm lại trước khi xử lý hàng." />}
      {query.error && <Alert type="error" showIcon message={errorText(query.error)} className="rounded-xl border-border-divider shadow-xs" />}

      {customerReturn || supplierReturn ? <div className="grid gap-6 lg:grid-cols-12">
        {generalInformation}
        <Card title="Theo dõi tình trạng" className="min-w-0 lg:col-span-4">
          <dl className="m-0 divide-y divide-border-divider text-sm">
            <div className="flex items-center justify-between gap-2 pb-3">
              <dt>Trạng thái</dt><dd className="m-0"><Tag color={statusColor(s)}>{status(s)}</Tag></dd>
            </div>
            <div className="flex items-start justify-between gap-2 pt-3">
              <dt>{supplierReturn ? 'Phiếu xuất nháp' : 'Phiếu nhập nháp'}</dt>
              <dd className="m-0 space-y-1 text-right">
                {supplierReturn ? dispatchDrafts.length ? dispatchDrafts.map(draft =>
                  <div key={draft._id}><Link to={issuePath(draft._id)}>{draft.documentNo}</Link></div>) : '—'
                  : receiptDraft ? <Link to={'/receipts/' + encodeURIComponent(receiptDraft._id) + '?kind=CUSTOMER_RETURN'}>{receiptDraft.documentNo}</Link> : '—'}
              </dd>
            </div>
          </dl>
        </Card>
      </div> : generalInformation}

      {!!(doc.sourceOrders?.length || doc.sourceIssues?.length) && <Card title="Chứng từ bán hàng">
        {doc.sourceOrders?.map(order => <p key={order.id}>Yêu cầu mua hàng: <Link to={`/orders/${encodeURIComponent(order.id)}`}>{order.documentNo}</Link>
          {can('goods_issue:read') && <> · <Link to={`/goods-issues?salesOrderId=${encodeURIComponent(order.id)}&warehouseId=${encodeURIComponent(doc.header?.warehouseId || '')}`}>Xem các phiếu xuất của yêu cầu</Link></>}</p>)}
        {doc.sourceIssues?.map(issue => <p key={issue.id}>Phiếu xuất dùng để trả: <Link to={`/goods-issues/${encodeURIComponent(issue.id)}`}>{issue.documentNo}</Link></p>)}
      </Card>}

      {supplierReturn && <Card title="Tiến độ trả nhà cung cấp" className="min-w-0 rounded-xl border-border-divider">
        <div className="space-y-4">
          <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[769px]:grid-cols-4">
            {[
              { title: 'Xác minh thỏa thuận', role: 'Kế toán', state: closed || hasAgreement ? 'Đã xác minh' : s === 'REFUSED' ? 'NCC từ chối' : 'Chờ xác minh' },
              { title: 'Xuất trả hàng', role: 'Nhân viên kho', state: hasDispatch ? s === 'PARTIAL' ? 'Đã có đợt xuất' : 'Đã xuất trả' : closed ? 'Không phát sinh xuất trả' : 'Chưa xuất' },
              { title: 'Ghi biên nhận NCC', role: 'Kế toán', state: hasDisputedAcknowledgement ? 'Có dòng cần đối chiếu' : hasDispatch ? hasPendingAcknowledgement || s === 'DISPATCHED' || s === 'PARTIAL' ? 'Đối chiếu từng đợt' : 'Đã ghi nhận' : closed ? 'Không phát sinh biên nhận' : 'Chưa có phiếu xuất' },
              { title: 'Đối chiếu và đóng phiếu', role: 'Kế toán', state: closed ? 'Đã đóng' : canCloseSupplierReturn ? 'Đã khớp số lượng' : 'Chưa khớp số lượng' },
            ].map((step, index) => <li key={step.title} className="min-w-0 space-y-1 border-t border-border-divider pt-3">
              <div className="font-semibold text-text-main">{index + 1}. {step.title}</div>
              <div className="text-sm text-text-secondary">{step.role}</div>
              <div className="text-sm text-text-main">{step.state}</div>
            </li>)}
          </ol>
          {s === 'PARTIAL' && <Alert type="info" showIcon message="Phiếu còn xử lý một phần. Có thể xuất tiếp hoặc ghi biên nhận cho các đợt đã xuất." />}
          {s === 'REFUSED' && <Alert type="warning" showIcon message="Nhà cung cấp từ chối. Xem thỏa thuận, biên nhận và chứng cứ để đối chiếu." />}
          {!closed && hasDisputedAcknowledgement && <Alert type="warning" showIcon message="Có biên nhận từ chối hoặc ghi nhận hàng hỏng. Đối chiếu chứng cứ và đính chính biên nhận nếu cần trước khi đóng phiếu." />}
          {!closed && can('supplier_return:close') && !canCloseSupplierReturn && unsettledLines.length > 0 && hasAgreement && <Alert type="info" showIcon message={`Còn ${unsettledLines.length} dòng chưa khớp lượng thỏa thuận, thực xuất và NCC xác nhận. Kiểm tra bảng tiến độ từng dòng trước khi đóng phiếu.`} />}
          {optionsQuery.isLoading && <p role="status" className="text-sm text-text-secondary">Đang tải thao tác được phép…</p>}
          {optionsQuery.isError && <Alert type="error" showIcon message="Chưa tải được thao tác được phép." action={<Button onClick={() => void optionsQuery.refetch()}>Thử lại</Button>} />}
          {agreementIncomplete && doc.header?.inspectionRequired && !closed && can('supplier_return:dispatch') &&
            <Alert type="info" showIcon message="Chờ Kế toán xác minh tất cả các dòng trước khi lập phiếu kiểm." />}
          {canInspectSupplier && <Button variant={supplierInspection?.status === 'CONFIRMED' ? 'outline' : undefined}
            onClick={() => showInspection('supplier')}>{supplierInspection ? 'Mở phiếu kiểm' : 'Lập phiếu kiểm'}</Button>}
          {actions.length > 0 && <div className="flex flex-wrap gap-2">{[...actions.filter(([key]) => key === preferred), ...actions.filter(([key]) => key !== preferred)].map(item => renderAction(item, item[0] === preferred))}</div>}
        </div>
      </Card>}

      {doc.relatedStocktake && <Card title="Chứng từ liên quan">
        <Link to={'/stocktakes/' + encodeURIComponent(doc.relatedStocktake.id)}>{doc.relatedStocktake.documentNo}</Link>
      </Card>}
      <Card title="Danh sách hàng" className="rounded-xl border-border-divider shadow-xs">
        <Table
          scroll={{ x: 'max-content' }}
          rowKey="_id"
          pagination={false}
          dataSource={doc.lines || []}
          columns={[
            {
              title: 'Sản phẩm',
              dataIndex: 'productNameSnapshot',
              render: (name: string, line: Line) => customerReturn || supplierReturn ? <ReturnProductCell line={line} /> : <span className="font-medium">{name || '—'}</span>,
            },
            {
              title: resource === 'defects' ? 'Số lượng nghi lỗi' : 'Số lượng đề nghị',
              align: 'right',
              render: (_, line: Line) => (
                <span className="font-medium tabular-nums">{line.qtyBase} {line.baseUnitSnapshot || 'đơn vị gốc'}</span>
              ),
            },
            ...(doc.sourceIssues?.length ? [{ title: 'Phiếu xuất nguồn', render: (_: unknown, line: Line) => {
              const issue = doc.sourceIssues?.find(ref => line.sources?.some(src => src.subjectCollection === 'sales_goods_issues' && src.documentId === ref.id));
              return issue ? <Link to={`/goods-issues/${encodeURIComponent(issue.id)}`}>{issue.documentNo}</Link> : '—';
            } }] : []),
            ...(resource === 'customer-returns'
              ? [{ title: 'Lý do trả', render: (_: unknown, line: Line) => line.details?.reason || '—' }]
              : []),
            {
              title: 'Lô',
              dataIndex: 'lotId',
              render: (lot: string, line: Line) =>
                lot ? (
                  can('stock_movement:read') ? (
                    <Link to={`/lots/${lot}/trace`} className="text-brand hover:underline">
                      {line.lotCode || lot}
                    </Link>
                  ) : (
                    line.lotCode || lot
                  )
                ) : (
                  '—'
                ),
            },
            ...(resource === 'supplier-returns'
              ? [
                  {
                    title: 'Thỏa thuận NCC',
                    render: (_: unknown, line: Line) => (line.details?.agreedQty ? formatQuantity(line.details.agreedQty, line.baseUnitSnapshot) : 'Chưa xác minh'),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      {!customerReturn && !supplierReturn && <QuantityProgressTable resource={resource} document={doc} />}
      <WorkflowRecordTabs
        doc={doc}
        customerInspectionPath={customerReturn && (can('customer_return:inspect') || can('customer_return:accept')) ? parentPath : undefined}
        supplierInspectionPath={supplierReturn && can('supplier_return:dispatch') ? parentPath : undefined}
        postingDraftResource={supplierReturn && can('supplier_return:dispatch') ? 'supplier-returns'
          : customerReturn && can('customer_return:post') ? 'customer-returns' : undefined}
        reversal={supplierReturn && can('supplier_return:dispatch') ? 'supplier'
          : customerReturn && can('customer_return:post') && doc.header?.intakeMode === 'DIRECT' ? 'customer' : undefined}
        progress={(customerReturn || supplierReturn) && doc.lines?.some(line => line.progress)
          ? <QuantityProgressTable resource={resource} document={doc} /> : undefined}
        canUploadEvidence={resource === 'defects'
          ? can('defect:create') || can('defect:execute')
          : resource === 'supplier-returns'
            ? can('supplier_return:create') || can('supplier_return:record_agreement') || can('supplier_return:dispatch')
            : resource === 'failed-deliveries'
              ? can('failed_delivery:inspect')
              : can('customer_return:create') || can('customer_return:inspect')}
        onUploaded={() => query.refetch()}
      />

      {doc.dispositions?.map((x) => (
        <Card
          key={x.document._id}
          title={`Đề xuất ${x.document.documentNo}`}
          extra={<Tag color={statusColor(x.document.workflowStatus)}>{status(x.document.workflowStatus)}</Tag>}
          className="rounded-xl border-border-divider shadow-xs"
        >
          <div className="space-y-4">
            {x.document.note && (
              <div>
                <div className="text-sm text-text-secondary">Lý do đề xuất</div>
                <p className="mb-0 mt-1">{x.document.note}</p>
              </div>
            )}
            <Table
              rowKey="_id"
              pagination={false}
              dataSource={x.lines}
              columns={[
                { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
                { title: 'Số lượng', dataIndex: 'qtyBase', align: 'right', render: (value: string | undefined, line: Line) => formatQuantity(value, line.baseUnitSnapshot) },
                { title: 'Hướng xử lý', render: (_, line: Line) => status(line.details?.outcome || '') },
                { title: 'Phẩm cấp đích', render: (_, line: Line) => status(line.details?.targetQuality || '') },
              ]}
            />
            {x.approval?.reason && (
              <div className="text-sm">
                <span className="font-medium">Ý kiến duyệt:</span> {x.approval.reason}
              </div>
            )}
          </div>
        </Card>
      ))}

      {doc.assessments && doc.assessments.length > 0 && (
        <Card title="Kết quả kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => `${row.returnLineId}-${row.eligibilityStatus}-${row.damageCause}-${row.assessmentReason}`}
            pagination={false}
            dataSource={doc.assessments}
            columns={[
              {
                title: 'Sản phẩm',
                render: (_, assessment) => doc.lines?.find((line) => line._id === assessment.returnLineId)?.productNameSnapshot || assessment.returnLineId,
              },
              {
                title: 'Điều kiện',
                render: (_, assessment) => <Tag color={statusColor(assessment.eligibilityStatus)}>{status(assessment.eligibilityStatus)}</Tag>,
              },
              { title: 'Nguyên nhân', render: (_, assessment) => status(assessment.damageCause) },
              { title: 'Đánh giá', dataIndex: 'assessmentReason' },
            ]}
          />
        </Card>
      )}

      {doc.agreements && doc.agreements.length > 0 && (
        <Card id="return-agreement-history" title="Lịch sử thỏa thuận nhà cung cấp" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => `${row.itemId}-${row.version}`}
            pagination={false}
            dataSource={doc.agreements}
            columns={[
              {
                title: 'Dòng hàng',
                dataIndex: 'itemId',
                render: (id: string) => doc.lines?.find((l) => l._id === id)?.productNameSnapshot || id,
              },
              { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase', render: (value: string | undefined, row) => formatQuantity(value, doc.lines?.find((l) => l._id === row.itemId)?.baseUnitSnapshot) },
              { title: 'Phiên bản', dataIndex: 'version' },
              { title: 'Người xác minh', dataIndex: 'verifiedBy' },
              { title: 'Ngày xác minh', dataIndex: 'verifiedAt', render: (value: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
            ]}
          />
        </Card>
      )}

      {doc.assessmentHistory && doc.assessmentHistory.length > 0 && (
        <Card title="Lịch sử kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => [row.returnLineId, row.inspectionNo, row.inspectedAt, row.quantityBase, row.eligibilityStatus, row.reason].join('-')}
            pagination={false}
            dataSource={doc.assessmentHistory}
            columns={[
              { title: 'Lần kiểm tra', dataIndex: 'inspectionNo', render: (value?: number) => value ? `Lần ${value}` : '—' },
              { title: 'Ngày kiểm tra', dataIndex: 'inspectedAt', render: (value?: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
              { title: 'Mã người kiểm tra', dataIndex: 'inspectedBy', render: (value?: string) => value || '—' },
              { title: 'Số lượng', dataIndex: 'quantityBase', align: 'right', render: (value: string | undefined, row) => formatQuantity(value, doc.lines?.find((l) => l._id === row.returnLineId)?.baseUnitSnapshot ?? 'đơn vị gốc') },
              {
                title: 'Kết quả',
                render: (_, inspection) => (
                  <div className="space-y-1">
                    <Tag color={statusColor(inspection.eligibilityStatus)}>{status(inspection.eligibilityStatus)}</Tag>
                    <div>{inspection.reason || '—'}</div>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}



      <Modal
        title={action === 'decision' && customerDecision ? (customerDecision === 'APPROVE' ? 'Chấp nhận trả hàng' : 'Từ chối trả hàng') : actions.find(([key]) => key === action)?.[1]}
        open={!!action}
        onCancel={() => { if (!commandLocked) setAction(undefined); }}
        closable={!commandLocked}
        keyboard={!commandLocked}
        footer={null}
        destroyOnHidden
        mask={{ closable: false }}
        width="min(900px, calc(100vw - 32px))"
      >
        {action && optionsQuery.data && (
          <CommandForm
            key={action}
            resource={resource}
            doc={doc}
            action={action}
            customerDecision={action === 'decision' ? customerDecision : undefined}
            o={optionsQuery.data}
            onLockChange={supplierReturn ? setCommandLocked : undefined}
            onDone={() => {
              setCommandLocked(false);
              setAction(undefined);
              query.refetch();
            }}
          />
        )}
      </Modal>
    </PageContainer>
  );
}
