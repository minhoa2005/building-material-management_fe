import { SupplierInspectionEditor } from './components/SupplierInspectionEditor';
import { ReturnInspectionSnapshot } from './components/ReturnInspectionSnapshot';
import { ReturnDraftEditor } from './components/ReturnDraftEditor';
import { ReturnProductCell } from '../ReturnProductCell';
import { useReturnQuantityDisplay } from '../WorkflowQuantity';
import { QuantityProgressDetails, QuantityProgressTable } from '../QuantityProgressTable';
import { useState } from 'react';
import { receiptCreatePermission } from '@features/receipts/api/receiptPermissions';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftOutlined, CheckSquareOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Modal, PageContainer, PageHeader, Table, Tag, DetailPageSkeleton } from '@shared/ui';
import { formatDate } from '@shared/lib';
import { useIsMobile } from '@shared/hooks';
import { formatQuantity } from '@shared/lib/format';
import { compareDecimal } from '@shared/lib/decimal';
import { type Line, type QuantityProgress, type WorkflowCommandResult, useWorkflowDetailQuery, useWorkflowOptionsQuery } from '../api';
import { WorkflowRecordTabs } from './components/WorkflowRecordTabs';
import { customerInspectionBatches } from './components/inspectionDocuments';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { CommandForm, type Action } from '../command';
import { commandLimit } from '../commandQuantities';
import { customerLinePlannedDate, errorText, paths, returnPlannedDateLabel, status, statusColor, titles, type Resource } from '../workflow-ui';
import { inspectionPath } from '../inspectionLabels';
import { issuePath } from '@features/goods-issues/presentation';
import { CustomerInspectionCorrection } from './components/CustomerInspectionCorrection';
import { ReturnRequestReview } from './components/ReturnRequestReview';
import { ReturnWithdrawAction } from './components/ReturnWithdrawAction';

export function WorkflowDetailPage({ resource, editDraft = false }: { resource: Resource; editDraft?: boolean }) {
  const isMobile = useIsMobile();
  const { format: quantityLabel } = useReturnQuantityDisplay();

  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queue = new URLSearchParams(searchParams.get('queue') ?? '');
  const queueSearch = queue.size ? '?' + queue.toString() : '';
  const requestListPath = paths[resource] + (searchParams.get('from') ? '' : queueSearch);
  const inspectionListPath = inspectionPath + (searchParams.get('from') === 'return-inspections' ? queueSearch : '');
  const [action, setAction] = useState<Action>();
  const [returnTab, setReturnTab] = useState('items');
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
          action={<Link to={requestListPath}>Về danh sách</Link>}
        />
      </PageContainer>
    );

  const can = (permission: string) => optionsQuery.data?.permissions.includes(permission) ?? false;
  const actions: [Action, string][] = [];
  const s = doc.workflowStatus;
  const supplierReturn = resource === 'supplier-returns';
  const supplierInspection = doc.preDispatchInspections?.slice().reverse().find(record => ['DRAFT', 'CONFIRMED'].includes(record.status));
  const customerReturn = resource === 'customer-returns';
  const acceptedOnly = customerReturn && doc.header?.arrivalMode === 'MULTIPLE' && doc.header?.inspectionMode === 'ACCEPTED_ONLY';
  const hasCustomerHandback = customerReturn && !acceptedOnly && (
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
    if (doc.canShortClose) actions.push(['short-close', 'Chốt thiếu']);
  } else if (resource === 'failed-deliveries') {
    if (can('failed_delivery:inspect') && ['OPEN', 'INSPECTED', 'PARTIAL'].includes(s))
      actions.push(['inspect', 'Kiểm tra hàng quay về']);
  } else {
    const hasUnverifiedAgreement = doc.lines?.some(line => line.progress && line.progress.agreed === undefined);
    if (can('supplier_return:record_agreement') && (['AGREEMENT_PENDING', 'READY', 'PARTIAL'].includes(s) || (hasUnverifiedAgreement && ['DISPATCHED', 'ACKNOWLEDGED'].includes(s))))
      actions.push(['agreement', 'Xác minh thỏa thuận NCC']);
    const hasRemainingDispatch = doc.lines?.some(line => compareDecimal(line.progress?.remaining ?? '0', '0') > 0);
    if (!hasUnverifiedAgreement && can('supplier_return:dispatch') && (!doc.header?.inspectionRequired || (supplierInspection?.status === 'CONFIRMED' && supplierInspection.lines.some(line => compareDecimal(line.qtyBase, '0') > 0))) && (['READY', 'PARTIAL'].includes(s) || (s === 'ACKNOWLEDGED' && hasRemainingDispatch)))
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
  const hasPendingAcknowledgement = dispatchDocs.some(link => link.lines?.some(line => commandLimit('acknowledgement', line, doc) !== '0'));
  const hasAgreement = Boolean(doc.agreements?.length) || ['READY', 'PARTIAL', 'DISPATCHED', 'ACKNOWLEDGED', 'COMPLETED'].includes(s);
  const hasDisputedAcknowledgement = dispatchDocs.some(link => link.document?.acknowledgements?.some(entry => entry.workflowStatus !== 'SUPERSEDED' && (entry.items ?? entry.lines ?? []).some(line => ['REJECTED', 'DAMAGED'].includes(line.details?.outcome ?? ''))));
  const closed = ['COMPLETED', 'CLOSED', 'REFUSED'].includes(s);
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
  const queueContext = new URLSearchParams();
  if (fromInspectionList) queueContext.set('from', 'return-inspections');
  if (queueSearch) queueContext.set('queue', queue.toString());
  const requestLink = queueContext.size ? parentPath + '?' + queueContext : parentPath;
  const listLink = fromInspectionList && <Button variant="outline" to={inspectionListPath}>Về danh sách phiếu kiểm</Button>;
  function showInspection(mode: 'inspect' | 'reassess' | 'supplier' | null, replace = false) {
    const params = new URLSearchParams(searchParams);
    if (mode) params.set('inspection', mode);
    else params.delete('inspection');
    params.delete('inspectionRecord');
    setSearchParams(params, { replace });
  }
  const inspectionRecordPath = (recordId: string) => {
    const params = new URLSearchParams(searchParams);
    params.delete('inspection');
    params.set('inspectionRecord', recordId);
    return parentPath + '?' + params;
  };
  async function afterSupplierInspection(result?: WorkflowCommandResult) {
    const issues = (result?.resultRefs ?? []).filter(ref => ['supplier_return_issues', 'custody_releases'].includes(ref.documentType));
    if (issues.length === 1) {
      navigate(issuePath(issues[0].documentId));
      return;
    }
    const fresh = await query.refetch();
    const latest = result && fresh?.data?.preDispatchInspections?.slice().reverse().find(record => record.status === 'CONFIRMED');
    if (latest) navigate(inspectionRecordPath(latest._id));
  }
  const renderAction = ([key, label]: [Action, string], primary: boolean) => key === 'dispatch' && hasDispatchDraft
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
  const sourceLinks = <>
    {doc.sourceOrders?.map(order => <div key={order.id}><Link to={`/orders/${encodeURIComponent(order.id)}`}>{order.documentNo}</Link>
      {can('goods_issue:read') && <> · <Link to={`/goods-issues?salesOrderId=${encodeURIComponent(order.id)}&warehouseId=${encodeURIComponent(doc.header?.warehouseId || '')}`}>Xem các phiếu xuất của yêu cầu</Link></>}</div>)}
    {doc.sourceIssues?.map(issue => <div key={issue.id}><Link to={`/goods-issues/${encodeURIComponent(issue.id)}`}>{issue.documentNo}</Link></div>)}
  </>;
  const details = [
    { label: 'Kho', value: warehouseName },
    { label: counterpartyLabel, value: doc.counterpartyName || '—' },
    ...(!customerReturn && !supplierReturn ? [{ label: 'Phiên bản', value: String(doc.version) }] : []),
    { label: 'Ngày tạo', value: doc.createdAt ? formatDate(doc.createdAt, 'Asia/Ho_Chi_Minh') : '—' },
    ...(customerReturn || supplierReturn ? [{
      label: returnPlannedDateLabel(supplierReturn),
      value: doc.header?.plannedDate ? doc.header.plannedDate.split('-').reverse().join('/') : '—',
    }] : []),
    ...(doc.sourceOrders?.length || doc.sourceIssues?.length ? [{ label: 'Chứng từ bán hàng', value: sourceLinks }] : []),
    ...(doc.relatedStocktake ? [{ label: 'Chứng từ kiểm kê', value: <Link to={'/stocktakes/' + encodeURIComponent(doc.relatedStocktake.id)}>{doc.relatedStocktake.documentNo}</Link> }] : []),
    { label: 'Ghi chú', value: doc.note || doc.header?.reason || '—' },
  ];

  if (editDraft) return <PageContainer>
    <PageHeader icon={<CheckSquareOutlined aria-hidden />} title={`Cập nhật đề nghị ${supplierReturn ? 'trả NCC' : 'khách trả'}, ${doc.documentNo}`}
      breadcrumbItems={[{ title: titles[resource], path: requestListPath }, { title: doc.documentNo, path: parentPath }, 'Cập nhật']} />
    <Button to={requestLink} variant="outline" icon={<ArrowLeftOutlined aria-hidden />}>Quay lại</Button>
    {optionsQuery.isLoading ? <DetailPageSkeleton ariaLabel="Đang tải quyền sửa bản nháp…" />
      : doc.canEditDraft ? <ReturnDraftEditor key={doc._id + ':' + doc.version} doc={doc} resource={resource}
        warehouse={warehouseName} canLinkStocktake={can('stocktake:read')} onSaved={() => navigate(requestLink, { replace: true })} />
        : <Alert type="warning" showIcon message="Bản nháp không thể sửa với tài khoản hoặc trạng thái hiện tại." />}
  </PageContainer>;

  if (supplierReturn && searchParams.get('posting') === 'dispatch') {
    if (dispatchDrafts.length === 1) return <Navigate to={issuePath(dispatchDrafts[0]._id)} replace />;
    const permitted = actions.some(([key]) => key === 'dispatch');
    return <PageContainer>
      <PageHeader title={hasDispatchDraft ? 'Phiếu xuất trả NCC nháp' : 'Lập phiếu xuất trả NCC'} subtitle={doc.documentNo}
        breadcrumbItems={[{ title: titles[resource], path: requestListPath }, doc.documentNo, 'Phiếu xuất']} />
      {listLink}
      {permitted && <div className="grid gap-6 lg:grid-cols-12">
        <Card title="Thông tin chung" className="min-w-0 lg:col-span-8">
          <dl className="m-0 grid gap-4 sm:grid-cols-3">
            <div><dt>Đề nghị nguồn</dt><dd className="m-0"><Link to={requestLink}>{doc.documentNo}</Link></dd></div>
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
      action={<Button variant="outline" to={requestLink}>Về đề nghị trả hàng</Button>} /></PageContainer>;
    return <ReturnInspectionSnapshot doc={doc} inspectionId={inspectionRecord} parentPath={parentPath} warehouse={warehouseName} customer={customerReturn} listPath={inspectionListPath} queueContext={queueContext}
      canOpenSupplierEditor={canInspectSupplier && supplierInspection?._id === inspectionRecord}
      correctionAction={customerReturn && doc.inspectionCorrection?.inspectionVersion != null &&
        doc.inspections?.find(record => record._id === inspectionRecord)?.returnVersion === doc.inspectionCorrection.inspectionVersion
        ? <CustomerInspectionCorrection doc={doc} onDone={() => { showInspection('inspect', true); void query.refetch(); }} /> : undefined} />;
  }
  if (supplierInspectionMode) {
    return <PageContainer>
      <PageHeader title="Kiểm hàng trước khi trả NCC"
        breadcrumbItems={[{ title: titles[resource], path: requestListPath }, doc.documentNo, 'Phiếu kiểm']}
        />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} onClick={() => showInspection(null, true)}>Về đề nghị trả hàng</Button>
        {listLink}
      </div>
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
        breadcrumbItems={[{ title: titles[resource], path: requestListPath }, {
          title: doc.documentNo, path: `${paths[resource]}/${encodeURIComponent(id)}`,
        }, title]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />} onClick={() => showInspection(null, true)}>Về đề nghị trả hàng</Button>
        {listLink}
      </div>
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
                if (latest) navigate(inspectionRecordPath(latest._id), { replace: true });
                else showInspection(null, true);
              });
            }} />
        : <Alert type="warning" showIcon message="Không thể kiểm tra ở trạng thái hiện tại hoặc với quyền của tài khoản này." />}
    </PageContainer>;
  }

  const returns = customerReturn || supplierReturn;
  const requestLines = doc.lines ?? [];
  const stockDrafts = supplierReturn ? dispatchDrafts : receiptDraft ? [receiptDraft] : [];
  const inspectionCount = supplierReturn
    ? (doc.preDispatchInspections ?? []).filter(record => ['CONFIRMED', 'DISPATCHED'].includes(record.status)).length
    : new Set(customerInspectionBatches(doc).map(({ sequence }) => sequence)).size;
  const postedCount = supplierReturn ? dispatchDocs.length
    : (doc.linkedDocuments ?? []).filter(link => link.document?.documentKind === 'CUSTOMER_RETURN' && link.document.workflowStatus === 'POSTED').length;
  const requestMetadata = [
    { label: counterpartyLabel, value: doc.counterpartyName || '—' },
    { label: supplierReturn ? 'Kho xuất' : 'Kho tiếp nhận', value: warehouseName },
    ...(customerReturn ? [{ label: 'Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)', value: doc.header?.customerPhone || '—' }] : []),
    ...(supplierReturn ? [{ label: returnPlannedDateLabel(true),
      value: doc.header?.plannedDate?.split('-').reverse().join('/') || '—',
      hint: doc.createdAt ? `Ngày tạo: ${formatDate(doc.createdAt, 'Asia/Ho_Chi_Minh')}` : undefined }]
      : [{ label: 'Ngày tạo', value: doc.createdAt ? formatDate(doc.createdAt, 'Asia/Ho_Chi_Minh') : '—' }]),
    ...(supplierReturn && doc.header?.agreementReference ? [{ label: 'Căn cứ thỏa thuận NCC', value: doc.header.agreementReference }] : []),
    { label: 'Lý do / chứng từ nguồn', value: <div className="space-y-1">
      {doc.sourceOrders?.length || doc.sourceIssues?.length ? sourceLinks : null}
      {doc.sourceDocuments?.map(source => <div key={source.id}>
        <Link to={source.kind === 'PURCHASE' ? `/receipts/${encodeURIComponent(source.id)}?kind=PURCHASE`
          : `/custody-receipts/${encodeURIComponent(source.id)}`}>{source.documentNo}</Link>
      </div>)}
      {doc.relatedStocktake && <Link to={'/stocktakes/' + encodeURIComponent(doc.relatedStocktake.id)}>{doc.relatedStocktake.documentNo}</Link>}
      <div className="whitespace-pre-wrap">{doc.note || doc.header?.reason || '—'}</div>
    </div> },
  ];
  const visibleProgress: [keyof QuantityProgress, string][] = supplierReturn
    ? [['dispatched', 'Đã bàn giao'], ['acknowledged', 'NCC xác nhận'], ['remaining', 'Còn bàn giao']]
    : [['received', 'Đã nhập'], ['awaitingArrival', acceptedOnly ? 'Còn theo đề nghị' : 'Chưa mang đến']];
  const lotLabel = (line: Line) => {
    const code = line.lotCode || line.lotId;
    if (!code) return '—';
    return line.lotId && can('stock_movement:read')
      ? <Link to={`/lots/${line.lotId}/trace`} className="text-brand hover:underline">{code}</Link> : code;
  };
  const arrivalDate = (line: Line) => customerLinePlannedDate(line, doc.header?.plannedDate)?.split('-').reverse().join('/') || '—';
  const agreedQuantity = (line: Line) => {
    const agreed = line.progress?.agreed ?? line.details?.agreedQty;
    return agreed == null ? 'Chưa xác minh' : quantityLabel(agreed, line);
  };
  const requestItems = returns && isMobile ? <div className="space-y-3">
    {requestLines.map(line => <article key={line._id} className="rounded-lg border border-border-divider bg-bg-card p-3.5 space-y-3">
      <div className="min-w-0"><ReturnProductCell line={line} /><div className="text-xs text-text-secondary">{lotLabel(line)}</div></div>
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-bg-app p-2.5 text-sm tabular-nums">
        {customerReturn && <div><dt className="text-text-secondary">Ngày dự kiến mang đến</dt><dd className="m-0 font-semibold">{arrivalDate(line)}</dd></div>}
        <div><dt className="text-text-secondary">Số lượng đề nghị</dt><dd className="m-0 font-semibold">{quantityLabel(line.qtyBase, line)}</dd></div>
        {supplierReturn && <div><dt className="text-text-secondary">NCC đồng ý</dt><dd className="m-0 font-semibold">{agreedQuantity(line)}</dd></div>}
        {visibleProgress.map(([key, title]) => <div key={key}><dt className="text-text-secondary">{title}</dt>
          <dd className="m-0 font-semibold">{quantityLabel(line.progress?.[key], line)}</dd></div>)}
      </dl>
      {line.details?.reason && <p className="m-0 text-sm text-text-secondary">{line.details.reason}</p>}
      {supplierReturn && line.progress && <details className="text-sm">
        <summary className="cursor-pointer font-medium text-brand">Chi tiết số lượng</summary>
        <div className="mt-2"><QuantityProgressDetails resource={resource} document={doc} line={line} /></div>
      </details>}
    </article>)}
  </div> : <Table<Line>
      tableLayout={supplierReturn ? 'fixed' : undefined}
      scroll={{ x: supplierReturn ? 900 : 'max-content' }}
      rowKey="_id"
      pagination={false}
      dataSource={requestLines}
      bordered={supplierReturn}
      expandable={returns ? {
        columnWidth: 108,
        rowExpandable: line => Boolean(line.details?.reason || Object.values(line.progress ?? {}).some(value => value != null)),
        expandIcon: ({ expanded, onExpand, record, expandable }) => expandable && <Button size="small" variant="ghost"
          aria-expanded={expanded} aria-label={`${expanded ? 'Ẩn' : 'Xem'} tiến độ ${record.productNameSnapshot || 'dòng hàng'}`}
          onClick={event => onExpand(record, event)}>{expanded ? 'Thu gọn' : 'Chi tiết ›'}</Button>,
        expandedRowRender: line => <div className="space-y-3">
          {line.details?.reason && <div className="break-words"><span className="font-medium">Lý do trả</span> · <span>{line.details.reason}</span></div>}
          {line.progress && <QuantityProgressDetails resource={resource} document={doc} line={line} />}
        </div>,
      } : undefined}
      columns={[
        {
          title: returns ? 'Tên hàng hoá' : 'Sản phẩm',
          dataIndex: 'productNameSnapshot',
          render: (name: string, line: Line) => returns
            ? <div><ReturnProductCell line={line} /><div className="break-words text-xs text-text-secondary">{lotLabel(line)}</div></div>
            : <span className="font-medium">{name || '—'}</span>,
        },
        ...(customerReturn || doc.sourceIssues?.length ? [{ title: 'Phiếu xuất nguồn', width: returns ? 165 : undefined, className: 'break-words', render: (_: unknown, line: Line) => {
          const issue = doc.sourceIssues?.find(ref => line.sources?.some(src => src.subjectCollection === 'sales_goods_issues' && src.documentId === ref.id));
          return issue ? <Link to={`/goods-issues/${encodeURIComponent(issue.id)}`}>{issue.documentNo}</Link> : '—';
        } }] : []),
        ...(customerReturn ? [{ title: 'Ngày dự kiến mang đến', width: 150, render: (_: unknown, line: Line) => arrivalDate(line) }] : []),
        {
          title: resource === 'defects' ? 'Số lượng nghi lỗi' : 'Số lượng đề nghị',
          align: 'right', width: returns ? 128 : undefined,
          render: (_, line: Line) => (
            <span className="font-medium tabular-nums">{returns ? quantityLabel(line.qtyBase, line) : formatQuantity(line.qtyBase, line.baseUnitSnapshot || 'đơn vị gốc')}</span>
          ),
        },
        ...(!returns ? [{ title: 'Lô', render: (_: unknown, line: Line) => lotLabel(line) }] : []),
        ...(supplierReturn ? [{
          title: 'NCC đồng ý', align: 'right' as const, width: 108,
          render: (_: unknown, line: Line) => agreedQuantity(line),
        }] : []),
        ...(returns ? visibleProgress.map(([key, title]) => ({
          title, align: 'right' as const, width: 122,
          render: (_: unknown, line: Line) => <span className="tabular-nums">{quantityLabel(line.progress?.[key], line)}</span>,
        })) : []),
        ...(returns ? [Table.EXPAND_COLUMN] : []),
      ]}
    />;

  const inspectionDetails = Boolean(doc.assessments?.length || doc.assessmentHistory?.length) && <>
      {doc.assessments && doc.assessments.length > 0 && (
        <Card title="Kết quả kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => `${row.returnLineId}-${row.eligibilityStatus}-${row.damageCause}-${row.assessmentReason}`}
            pagination={false} scroll={{ x: 'max-content' }}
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

      {doc.assessmentHistory && doc.assessmentHistory.length > 0 && (
        <Card title="Lịch sử kiểm tra" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => [row.returnLineId, row.inspectionNo, row.inspectedAt, row.quantityBase, row.eligibilityStatus, row.reason].join('-')}
            pagination={false} scroll={{ x: 'max-content' }}
            dataSource={doc.assessmentHistory}
            columns={[
              { title: 'Lần kiểm tra', dataIndex: 'inspectionNo', render: (value?: number) => value ? `Lần ${value}` : '—' },
              { title: 'Ngày kiểm tra', dataIndex: 'inspectedAt', render: (value?: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
              { title: 'Mã người kiểm tra', dataIndex: 'inspectedBy', render: (value?: string) => value || '—' },
              { title: 'Số lượng', dataIndex: 'quantityBase', align: 'right', render: (value: string | undefined, row) => quantityLabel(value, doc.lines?.find((l) => l._id === row.returnLineId)) },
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
  </>;

  const agreementHistory = doc.agreements && doc.agreements.length > 0 && (
        <Card id="return-agreement-history" title="Lịch sử thỏa thuận nhà cung cấp" className="rounded-xl border-border-divider shadow-xs">
          <Table
            rowKey={(row) => `${row.itemId}-${row.version}`}
            pagination={false} scroll={{ x: 'max-content' }}
            dataSource={doc.agreements}
            columns={[
              {
                title: 'Dòng hàng',
                dataIndex: 'itemId',
                render: (id: string) => doc.lines?.find((l) => l._id === id)?.productNameSnapshot || id,
              },
              { title: 'Lượng thỏa thuận', dataIndex: 'agreedQtyBase', render: (value: string | undefined, row) => quantityLabel(value, doc.lines?.find((l) => l._id === row.itemId)) },
              { title: 'Phiên bản', dataIndex: 'version' },
              { title: 'Người xác minh', render: (_, row) => row.verifiedByName || '—' },
              { title: 'Ngày xác minh', dataIndex: 'verifiedAt', render: (value: string) => formatDate(value, 'Asia/Ho_Chi_Minh') || '—' },
            ]}
          />
        </Card>
      );

  return (
    <PageContainer className="grid grid-cols-1 content-start gap-4 space-y-0!">
      <PageHeader
        title={returns ? `${supplierReturn ? 'Đề nghị trả NCC' : 'Đề nghị khách trả'} ${doc.documentNo}`
          : <span className="flex min-w-0 flex-wrap items-center gap-3 break-words">
            {doc.documentNo}<Tag color={statusColor(s)}>{status(s)}</Tag>
          </span>}
        breadcrumbItems={[{ title: titles[resource], path: requestListPath }, doc.documentNo]}
      />
      <div className={returns
        ? "flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between"
        : "flex min-w-0 flex-wrap items-center justify-between gap-3"}>
        <Button className={returns ? 'self-start' : undefined} to={requestListPath} variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden />}>Quay lại</Button>
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:w-full">
          <Button variant="outline" loading={query.isFetching} icon={<ReloadOutlined />} onClick={() => query.refetch()}>Làm mới</Button>
          {doc.canWithdraw && <ReturnWithdrawAction doc={doc} supplier={supplierReturn} refresh={() => void query.refetch()} />}
          {(resource === 'customer-returns' || resource === 'supplier-returns') && s === 'PENDING_APPROVAL' &&
            can(supplierReturn ? 'supplier_return:review' : 'customer_return:review') && <ReturnRequestReview doc={doc} resource={resource} />}
          {returns && doc.canEditDraft && <Button type="primary" to={`${parentPath}/edit${queueContext.size ? '?' + queueContext : ''}`}>
            {s === 'REVISION_REQUIRED' ? 'Sửa đề nghị' : 'Sửa bản nháp'}
          </Button>}
          {canCreateReceipt && (
            <Button type="primary" to={receiptDraft ? `/receipts/${encodeURIComponent(receiptDraft._id)}?kind=CUSTOMER_RETURN` : `/receipts/create?kind=${receiptKind}&sourceId=${encodeURIComponent(doc._id)}`}>
              {receiptDraft ? `Mở ${receiptDraft.documentNo}` : 'Lập phiếu nhập'}
            </Button>
          )}
          {canInspectSupplier && <Button type={supplierInspection?.status === 'CONFIRMED' ? 'default' : 'primary'}
            variant={supplierInspection?.status === 'CONFIRMED' ? 'outline' : undefined}
            leftIcon={!supplierInspection ? <PlusOutlined aria-hidden /> : undefined} className="w-full md:w-auto"
            onClick={() => showInspection('supplier')}>{supplierInspection ? 'Mở phiếu kiểm' : 'Kiểm hàng'}</Button>}
          {actions.map((item, index) => renderAction(item, supplierReturn
            ? item[0] === preferred && (!canInspectSupplier || supplierInspection?.status === 'CONFIRMED')
            : !canCreateReceipt && index === 0))}
          {customerReturn && doc.inspectionCorrection && <CustomerInspectionCorrection doc={doc}
            onDone={() => { showInspection('inspect'); void query.refetch(); }} />}
          <div className={supplierReturn ? 'w-full md:w-auto [&_button]:w-full md:[&_button]:w-auto' : undefined}>
            <ExcelDocumentExportButton document={doc} title={doc.documentNo} />
          </div>
        </div>
      </div>

      {returns && s === 'PENDING_APPROVAL' && <Alert type="info" showIcon
        message="Chờ chủ cửa hàng duyệt trước khi Kho kiểm hàng." />}
      {returns && s === 'REVISION_REQUIRED' && <Alert type="warning" showIcon
        message="Chủ cửa hàng đã trả lại đề nghị" description={doc.requestReview?.reason} />}
      {customerReturn && s === 'OPEN' && doc.requestReview?.decision === 'APPROVE' && !inspectionCount &&
        <Alert type="success" showIcon message="Chủ cửa hàng đã duyệt toàn bộ đề nghị. Kho có thể bắt đầu kiểm hàng." />}
      {supplierReturn && s === 'AGREEMENT_PENDING' && doc.requestReview?.decision === 'APPROVE' &&
        <Alert type="success" showIcon message="Chủ cửa hàng đã duyệt toàn bộ đề nghị. Kế toán có thể xác minh thỏa thuận NCC." />}
      {doc.shortClosure && <Alert type="info" showIcon message={acceptedOnly ? 'Đã chốt lượng còn lại' : 'Đã chốt lượng khách chưa mang đến'}
        description={`${formatDate(doc.shortClosure.closedAt, 'Asia/Ho_Chi_Minh')} · ${doc.shortClosure.reason}`} />}
      {doc.withdrawBlock && <Alert type="info" showIcon
        message={doc.withdrawBlock === 'INSPECTION' ? 'Kho đã bắt đầu kiểm hàng. Đề nghị đã qua bước thu hồi.' : 'Kế toán đã ghi thỏa thuận NCC. Đề nghị đã qua bước thu hồi.'}
        action={doc.withdrawBlock === 'INSPECTION' && doc.inspections?.length
          ? <Button variant="outline" to={`${parentPath}?inspectionRecord=${encodeURIComponent(doc.inspections.at(-1)!._id)}`}>Xem kết quả kiểm</Button>
          : doc.withdrawBlock === 'AGREEMENT' && <Button variant="outline" onClick={() => setReturnTab('history')}>Xem thỏa thuận</Button>} />}
      {doc.hasPendingReassessment && <Alert type="info" showIcon message="Đang kiểm lại. Cần chốt hoặc hủy bản nháp kiểm lại trước khi xử lý hàng." />}
      {query.error && <Alert type="error" showIcon message={errorText(query.error)} className="rounded-xl border-border-divider shadow-xs" />}

      {returns ? <div className="grid min-w-0 gap-4 md:gap-6 lg:grid-cols-12">
        <Card title="Thông tin chung" className="min-w-0 lg:col-span-8">
          <dl className={`m-0 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 ${supplierReturn ? 'lg:grid-cols-3' : ''}`}>
            {requestMetadata.map(({ label, value, hint }) => (
              <div key={label} className={supplierReturn && label === 'Lý do / chứng từ nguồn' ? 'min-w-0 space-y-1 sm:col-span-full' : 'min-w-0 space-y-1'}>
                <dt className="text-xs text-text-secondary">{label}</dt>
                <dd className="m-0 break-words font-medium">{value}</dd>
                {hint && <dd className="m-0 text-xs text-text-secondary">{hint}</dd>}
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Theo dõi tình trạng" className="min-w-0 lg:col-span-4">
          <dl className="m-0 grid gap-2 text-sm">
            <div className="flex justify-between gap-2">
              <dt>Trạng thái</dt><dd className="m-0"><Tag color={statusColor(s)}>{status(s)}</Tag></dd>
            </div>
            <div className="flex justify-between gap-2"><dt>Số đợt kiểm</dt><dd className="m-0 tabular-nums">{inspectionCount}</dd></div>
            <div className="flex justify-between gap-2">
              <dt>{supplierReturn ? 'Phiếu xuất đã ghi sổ' : 'Phiếu nhập đã ghi sổ'}</dt><dd className="m-0 tabular-nums">{postedCount}</dd>
            </div>
            {stockDrafts.length > 0 && <div className="flex justify-between gap-2">
              <dt className="shrink-0">{supplierReturn ? 'Phiếu xuất nháp' : 'Phiếu nhập nháp'}</dt>
              <dd className="m-0 min-w-0 break-words text-right">{stockDrafts.map(draft => <div key={draft._id}>
                <Link to={supplierReturn ? issuePath(draft._id) : `/receipts/${encodeURIComponent(draft._id)}?kind=CUSTOMER_RETURN`}>{draft.documentNo}</Link>
              </div>)}</dd>
            </div>}
          </dl>
        </Card>
      </div> : <Card title="Thông tin chung" className="min-w-0">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
          {details.map(({ label, value }) => (
            <div key={label} className={label === 'Ghi chú' ? 'min-w-0 sm:col-span-2 xl:col-span-3' : 'min-w-0'}>
              <dt className="text-text-secondary">{label}</dt>
              <dd className="m-0 mt-1 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>}

      {supplierReturn && <>
          {s === 'PARTIAL' && <Alert type="info" showIcon message="Phiếu còn xử lý một phần. Có thể xuất tiếp hoặc ghi biên nhận cho các đợt đã xuất." />}
          {s === 'REFUSED' && <Alert type="warning" showIcon message="NCC từ chối toàn bộ. Đề nghị đã kết thúc và hàng đã được bỏ giữ chỗ." />}
          {!closed && hasDisputedAcknowledgement && <Alert type="warning" showIcon message="Có biên nhận từ chối hoặc ghi nhận hàng hỏng. Đối chiếu chứng cứ và đính chính biên nhận nếu cần trước khi đóng phiếu." />}
          {!closed && can('supplier_return:close') && !canCloseSupplierReturn && unsettledLines.length > 0 && hasAgreement && <Alert type="info" showIcon message={`Còn ${unsettledLines.length} dòng chưa khớp lượng thỏa thuận, thực xuất và NCC xác nhận. Kiểm tra bảng tiến độ từng dòng trước khi đóng phiếu.`} />}
          {optionsQuery.isLoading && <p role="status" className="text-sm text-text-secondary">Đang tải thao tác được phép…</p>}
          {optionsQuery.isError && <Alert type="error" showIcon message="Chưa tải được thao tác được phép." action={<Button onClick={() => void optionsQuery.refetch()}>Thử lại</Button>} />}
          {agreementIncomplete && doc.header?.inspectionRequired && ['AGREEMENT_PENDING', 'READY', 'PARTIAL', 'ACKNOWLEDGED'].includes(s) && can('supplier_return:dispatch') &&
            <Alert type="info" showIcon message="Chờ Kế toán xác minh tất cả các dòng trước khi lập phiếu kiểm." />}
      </>}

      {!returns && <Card title="Danh sách hàng" className="rounded-md border-border-divider">{requestItems}</Card>}

      {!customerReturn && !supplierReturn && <QuantityProgressTable resource={resource} document={doc} />}
      <WorkflowRecordTabs
        doc={doc}
        customerInspectionPath={customerReturn && (can('customer_return:inspect') || can('customer_return:accept')) ? parentPath : undefined}
        supplierInspectionPath={supplierReturn && can('supplier_return:dispatch') ? parentPath : undefined}
        postingDraftResource={supplierReturn && can('supplier_return:dispatch') ? 'supplier-returns'
          : customerReturn && can('customer_return:post') ? 'customer-returns' : undefined}
        reversal={supplierReturn && can('supplier_return:dispatch') ? 'supplier'
          : customerReturn && can('customer_return:post') && doc.header?.intakeMode === 'DIRECT' ? 'customer' : undefined}
        requestItems={returns ? requestItems : undefined}
        activeTab={returns ? returnTab : undefined}
        onTabChange={returns ? setReturnTab : undefined}
        agreementHistory={returns ? agreementHistory : undefined}
        inspectionDetails={returns && !doc.inspections?.length ? inspectionDetails : undefined}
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

      {!returns && inspectionDetails}
      {!returns && agreementHistory}

      <Modal
        title={actions.find(([key]) => key === action)?.[1]}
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
