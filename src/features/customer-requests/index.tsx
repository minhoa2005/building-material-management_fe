import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAccessibleHref } from '@app/useAccessibleHref';
import { useCurrentRole, useDebounce, useHasPermission, useNavigateBack } from '@shared/hooks';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { commandConflict, commandError } from '@shared/lib/commandReceipt';
import { compareDecimal } from '@shared/lib/decimal';
import { formatDateTimeVi, formatDayVi, formatQuantity } from '@shared/lib/format';
import { Alert, Button, Dialog, EmptyState, Input, Loader, PageContainer, PageHeader, SectionCard, Select, Table, Tag } from '@shared/ui';
import { type Draft, type Detail, requestId, requestPath, useCreateCustomerRequestMutation, useCustomerRequestActivityQuery,
  useCustomerRequestQuery, useCustomerRequestsQuery, useUpdateCustomerRequestMutation } from './api';
import { RequestDraftForm, storeDay, validQty } from './RequestDraftForm';

export { requestId, requestPath, useCustomerRequestsQuery, type Summary as CustomerRequestSummary } from './api';
export { storeDay } from './RequestDraftForm';

const statuses: Record<string, string> = {
  DRAFT: 'Nháp', CONFIRMED: 'Đã xác nhận', PARTIAL: 'Đã giao một phần', COMPLETED: 'Hoàn tất', CLOSED: 'Đã đóng', CANCELLED: 'Đã hủy',
};
const statusLabel = (status: string) => statuses[status] ?? status;
export { statusLabel as customerRequestStatusLabel };
const listPath = '/orders';
const createPath = '/orders/create';
const pageSize = 20;

export function CustomerRequestListPage() {
  const createHref = useAccessibleHref()(createPath);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>();
  const [search, setSearch] = useState('');
  const [neededFrom, setNeededFrom] = useState('');
  const [neededTo, setNeededTo] = useState('');
  const q = useDebounce(search.trim(), 250);
  const invalid = Boolean(neededFrom && neededTo && neededFrom > neededTo);
  const list = useCustomerRequestsQuery({ page, limit: pageSize, status, q: q || undefined,
    neededFrom: neededFrom || undefined, neededTo: neededTo || undefined }, { skip: invalid, refetchOnMountOrArgChange: true });

  return <PageContainer>
    <PageHeader title="Yêu cầu khách" extra={createHref && <Button variant="primary" to={createHref}>Lập yêu cầu khách</Button>} />
    <SectionCard title="Danh sách yêu cầu">
      <div className="mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <label className="flex flex-col gap-2">Tìm kiếm<Input allowClear maxLength={80} placeholder="Mã yêu cầu, tên hoặc số điện thoại"
          value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
        <label className="flex flex-col gap-2">Trạng thái<Select allowClear value={status} onChange={value => { setStatus(value); setPage(1); }}
          options={Object.entries(statuses).map(([value, label]) => ({ value, label }))} /></label>
        <label className="flex flex-col gap-2">Cần hàng từ ngày<Input type="date" value={neededFrom} onChange={event => { setNeededFrom(event.target.value); setPage(1); }} /></label>
        <label className="flex flex-col gap-2">Cần hàng đến ngày<Input type="date" value={neededTo} onChange={event => { setNeededTo(event.target.value); setPage(1); }} /></label>
      </div>
      {invalid ? <Alert type="warning" title="Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." />
        : list.isError ? <Alert type="error" title={commandError(list.error, 'Không tải được danh sách yêu cầu.')}
          action={<Button variant="outline" onClick={() => void list.refetch()}>Thử lại</Button>} />
        : <Table rowKey={requestId} loading={list.isFetching} dataSource={list.currentData?.items ?? []}
          scroll={{ x: 'max-content' }} pagination={{ current: page, pageSize, total: list.currentData?.total ?? 0, onChange: setPage, showSizeChanger: false }}
          locale={{ emptyText: <EmptyState description={q || status || neededFrom || neededTo ? 'Không có yêu cầu khớp bộ lọc.' : 'Chưa có yêu cầu khách.'} /> }}
          columns={[
            { title: 'Mã yêu cầu', render: (_, row) => <Link to={requestPath(requestId(row))}>{row.documentNo}</Link> },
            { title: 'Khách hàng', render: (_, row) => row.header.customerName },
            { title: 'Số điện thoại', render: (_, row) => row.header.customerPhone },
            { title: 'Ngày cần hàng', render: (_, row) => formatDayVi(storeDay(row.header.neededOn)) },
            { title: 'Trạng thái', render: (_, row) => <Tag>{statusLabel(row.workflowStatus)}</Tag> },
          ]} />}
    </SectionCard>
  </PageContainer>;
}

export function CustomerRequestCreatePage() {
  const [create, state] = useCreateCustomerRequestMutation();
  const [error, setError] = useState('');
  const retry = useRetryableCommand();
  const navigate = useNavigate();
  const goBack = useNavigateBack(listPath);
  const accessibleHref = useAccessibleHref();
  const save = async (draft: Draft) => {
    setError('');
    try {
      const result = await retry.run('create', () => ({ ...draft, idempotencyKey: crypto.randomUUID() }), body => create(body).unwrap());
      navigate(accessibleHref(requestPath(result.id)) ?? listPath, { replace: true });
    } catch (cause) {
      setError(commandError(cause, 'Không lưu được yêu cầu khách.'));
    }
  };

  return <PageContainer>
    <PageHeader title="Lập yêu cầu khách" />
    {error && <Alert type={retry.uncertain ? 'warning' : 'error'} title={error}
      description={retry.uncertain ? 'Kiểm tra lại bằng đúng thông tin đã gửi.' : undefined} />}
    <RequestDraftForm busy={state.isLoading} uncertain={retry.uncertain} onSave={draft => void save(draft)} onCancel={goBack} />
  </PageContainer>;
}

type Action = 'confirm' | 'reopen' | 'cancel' | 'close-short' | 'goods-issues';
const actionLabel: Record<Action, string> = {
  confirm: 'Xác nhận yêu cầu', reopen: 'Đưa về nháp', cancel: 'Hủy yêu cầu', 'close-short': 'Chốt phần còn lại',
  'goods-issues': 'Lập phiếu xuất bán',
};
const activityLabels: Record<string, string> = {
  CREATE_CUSTOMER_REQUEST: 'Lập yêu cầu', UPDATE_CUSTOMER_REQUEST: 'Sửa yêu cầu', CONFIRM_CUSTOMER_REQUEST: 'Xác nhận yêu cầu',
  REOPEN_CUSTOMER_REQUEST: 'Đưa về nháp', CANCEL_CUSTOMER_REQUEST: 'Hủy yêu cầu', CLOSE_SHORT_CUSTOMER_REQUEST: 'Chốt phần còn lại',
  CREATE_CUSTOMER_REQUEST_GOODS_ISSUE: 'Lập phiếu xuất bán', RELEASE_GOODS_ISSUE: 'Phát hành phiếu xuất',
  UPDATE_GOODS_ISSUE: 'Cập nhật phiếu xuất', CANCEL_GOODS_ISSUE: 'Hủy phiếu xuất', POST_GOODS_ISSUE: 'Ghi sổ phiếu xuất',
};

export function CustomerRequestDetailPage() {
  const { id = '' } = useParams();
  return <RequestDetail key={id} id={id} />;
}

function RequestDetail({ id }: { id: string }) {
  const role = useCurrentRole();
  const mayUpdate = useHasPermission('customer_request:update') && role === 'sales';
  const mayCancel = useHasPermission('customer_request:cancel') && role === 'sales';
  const accessibleHref = useAccessibleHref();
  const navigate = useNavigate();
  const goBack = useNavigateBack(listPath);
  const detail = useCustomerRequestQuery(id, { skip: !id, refetchOnMountOrArgChange: true });
  const document = detail.currentData;
  const activity = useCustomerRequestActivityQuery(id, { skip: !document || detail.isError });
  const [update, state] = useUpdateCustomerRequestMutation();
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<Action>();
  const [reason, setReason] = useState('');
  const [issueQuantities, setIssueQuantities] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const retry = useRetryableCommand();

  if (!document || detail.isError) return <PageContainer>
    <PageHeader title="Chi tiết yêu cầu khách" extra={<Button variant="outline" onClick={goBack}>Quay lại</Button>} />
    {detail.isError ? <Alert type="error" title={commandError(detail.error, 'Không tải được yêu cầu khách.')}
      action={<Button variant="outline" onClick={() => void detail.refetch()}>Thử lại</Button>} /> : <Loader text="Đang tải yêu cầu khách…" />}
  </PageContainer>;

  const status = document.workflowStatus;
  const busy = state.isLoading || detail.isFetching;
  const committed = status === 'CONFIRMED' || status === 'PARTIAL';
  const lines = document.items ?? [];
  const progress = (lineId: string) => document.lineProgress?.find(item => item.lineId === lineId);
  const issueLimit = (lineId: string) => {
    const row = progress(lineId);
    const orderable = row?.orderableQtyBase ?? '0';
    const pickable = row?.pickableQtyBase ?? '0';
    return compareDecimal(orderable, pickable) < 0 ? orderable : pickable;
  };
  const issueable = lines.filter(line => compareDecimal(issueLimit(line._id), '0') > 0);
  const issueLines = issueable.flatMap(line => {
    const qtyBase = issueQuantities[line._id]?.trim();
    return qtyBase ? [{ customerRequestLineId: line._id, qtyBase }] : [];
  });
  const invalidIssue = issueLines.length === 0 || issueLines.some(line =>
    !validQty(line.qtyBase) || compareDecimal(line.qtyBase, issueLimit(line.customerRequestLineId)) > 0);
  const canUndoConfirmation = status === 'CONFIRMED'
    && !document.goodsIssues?.some(issue => !['DRAFT', 'RELEASED', 'CANCELLED'].includes(issue.workflowStatus));
  const needsReason = action === 'cancel' || action === 'close-short';
  const canCloseShort = status === 'PARTIAL' && !document.goodsIssues?.some(issue => ['DRAFT', 'RELEASED', 'IN_PROGRESS'].includes(issue.workflowStatus));

  const failure = async (cause: unknown) => {
    if (commandConflict(cause)) {
      setAction(undefined);
      setEditing(false);
      await detail.refetch();
      setError(commandError(cause, 'Yêu cầu vừa thay đổi.') + ' Kiểm tra nội dung hiện tại trước khi thử lại.');
    } else setError(commandError(cause, 'Không hoàn tất được thao tác.'));
  };

  const save = async (draft: Draft) => {
    if (!mayUpdate) return;
    setError('');
    try {
      await retry.run('update', () => ({ ...draft, expectedVersion: document.version, idempotencyKey: crypto.randomUUID() }),
        body => update({ id, action: 'update', body }).unwrap());
      setEditing(false);
      setMessage('Đã lưu bản nháp.');
    } catch (cause) { await failure(cause); }
  };

  const perform = async () => {
    if (!action || (action === 'cancel' ? !mayCancel : !mayUpdate)) return;
    setError('');
    try {
      const command = () => ({ expectedVersion: document.version, idempotencyKey: crypto.randomUUID() });
      const result = await retry.run(action, () => ({
        ...command(), reason: reason.trim(), lines: issueLines,
      }), body => {
        const versioned = { expectedVersion: body.expectedVersion, idempotencyKey: body.idempotencyKey };
        if (action === 'goods-issues') return update({ id, action, body: { ...versioned, lines: body.lines } }).unwrap();
        if (action === 'cancel' || action === 'close-short') return update({ id, action, body: { ...versioned, reason: body.reason } }).unwrap();
        return update({ id, action, body: versioned }).unwrap();
      });
      setAction(undefined);
      setMessage('Đã lưu thao tác.');
      if (action === 'goods-issues') {
        const href = accessibleHref('/goods-issues/' + encodeURIComponent(result.id));
        if (href) navigate(href);
      }
    } catch (cause) { await failure(cause); }
  };

  const openAction = (value: Action) => {
    setAction(value);
    setError('');
    setReason('');
    setIssueQuantities({});
  };

  return <PageContainer>
    <PageHeader title={document.documentNo} extra={<Button variant="outline" disabled={retry.uncertain} onClick={goBack}>Về danh sách</Button>} />
    {message && <Alert type="success" title={message} />}
    {error && !action && <Alert type={retry.uncertain ? 'warning' : 'error'} title={error} />}
    {editing && mayUpdate ? <RequestDraftForm document={document} busy={busy} uncertain={retry.pendingKind === 'update'}
      onSave={draft => void save(draft)} onCancel={() => setEditing(false)} /> : <>
      <SectionCard title="Thông tin yêu cầu">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><dt>Khách hàng</dt><dd>{document.header.customerName}</dd></div>
          <div><dt>Số điện thoại</dt><dd>{document.header.customerPhone}</dd></div>
          <div><dt>Ngày cần hàng</dt><dd>{formatDayVi(storeDay(document.header.neededOn))}</dd></div>
          <div><dt>Địa chỉ giao hàng</dt><dd>{document.header.deliveryAddressSnapshot || '—'}</dd></div>
          <div><dt>Trạng thái</dt><dd><Tag>{statusLabel(status)}</Tag></dd></div>
          <div><dt>Ghi chú</dt><dd>{document.note || '—'}</dd></div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {mayUpdate && status === 'DRAFT' && <>
            <Button variant="primary" disabled={busy || retry.uncertain} onClick={() => openAction('confirm')}>{actionLabel.confirm}</Button>
            <Button variant="outline" disabled={busy || retry.uncertain} onClick={() => { setEditing(true); setError(''); }}>Sửa bản nháp</Button>
          </>}
          {mayUpdate && canUndoConfirmation && <Button variant="outline" disabled={busy || retry.uncertain} onClick={() => openAction('reopen')}>{actionLabel.reopen}</Button>}
          {mayUpdate && canCloseShort && <Button variant="outline" disabled={busy || retry.uncertain} onClick={() => openAction('close-short')}>{actionLabel['close-short']}</Button>}
          {mayCancel && (canUndoConfirmation || status === 'DRAFT') &&
            <Button danger variant="outline" disabled={busy || retry.uncertain} onClick={() => openAction('cancel')}>{actionLabel.cancel}</Button>}
          {mayUpdate && committed && issueable.length > 0 && !document.goodsIssueWarehouseError &&
            <Button variant="primary" disabled={busy || retry.uncertain} onClick={() => openAction('goods-issues')}>{actionLabel['goods-issues']}</Button>}
        </div>
        {mayUpdate && document.goodsIssueWarehouseError && <Alert type="warning" title={document.goodsIssueWarehouseError} />}
      </SectionCard>
      <SectionCard title="Sản phẩm">
        <Table rowKey="_id" dataSource={lines} pagination={false} scroll={{ x: 'max-content' }} columns={[
          { title: 'Sản phẩm', render: (_, row) => row.productNameSnapshot ?? row.productId },
          { title: 'Lượng yêu cầu', align: 'right', render: (_, row) => formatQuantity(row.enteredQty, row.enteredUnit) },
          { title: 'Lượng gốc', align: 'right', render: (_, row) => formatQuantity(row.qtyBase, row.baseUnitSnapshot) },
          ...(document.lineProgress ? [{ title: 'Còn cần giao', align: 'right' as const,
            render: (_: unknown, row: Detail['items'][number]) => formatQuantity(progress(row._id)?.remainingQtyBase ?? '0', row.baseUnitSnapshot) }] : []),
        ]} />
      </SectionCard>
      {!!document.goodsIssues?.length && <SectionCard title="Phiếu xuất liên quan">
        <ul className="space-y-2">{document.goodsIssues.map(issue => {
          const href = accessibleHref('/goods-issues/' + encodeURIComponent(issue.id));
          return <li key={issue.id}>{href ? <Link to={href}>{issue.documentNo}</Link> : issue.documentNo}</li>;
        })}</ul>
      </SectionCard>}
      <SectionCard title="Lịch sử yêu cầu">
        {activity.isError ? <Alert type="error" title={commandError(activity.error, 'Không tải được lịch sử yêu cầu.')} />
          : <Table rowKey="id" dataSource={activity.currentData?.events ?? []} loading={activity.isFetching} scroll={{ x: 'max-content' }} columns={[
            { title: 'Thời điểm', render: (_, event) => formatDateTimeVi(event.at) },
            { title: 'Người thực hiện', render: (_, event) => event.actor?.name ?? 'Hệ thống' },
            { title: 'Thao tác', render: (_, event) => activityLabels[event.action] ?? event.action },
            { title: 'Diễn giải', render: (_, event) => event.reason ?? (event.statusAfter ? statusLabel(event.statusAfter) : '—') },
          ]} />}
      </SectionCard>
    </>}
    {action && (action === 'cancel' ? mayCancel : mayUpdate) && <Dialog open title={actionLabel[action]}
      onClose={() => { if (!busy && !retry.uncertain) setAction(undefined); }}
      footer={<div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={busy || retry.uncertain} onClick={() => setAction(undefined)}>Quay lại</Button>
        <Button variant="primary" danger={action === 'cancel'} loading={state.isLoading}
          disabled={busy || (!retry.uncertain && ((needsReason && !reason.trim()) || (action === 'goods-issues' && invalidIssue)))}
          onClick={() => void perform()}>{retry.uncertain ? 'Kiểm tra / thử lại' : actionLabel[action]}</Button>
      </div>}>
      <div className="space-y-4">
        {action === 'confirm' && <p>Xác nhận yêu cầu và giữ lượng hàng khả dụng cho khách.</p>}
        {action === 'reopen' && <p>Đưa yêu cầu về nháp và giải phóng lượng hàng đang giữ.</p>}
        {needsReason && <label className="flex flex-col gap-2">Lý do<Input.TextArea value={reason} maxLength={2000}
          disabled={busy || retry.uncertain} onChange={event => setReason(event.target.value)} /></label>}
        {action === 'goods-issues' && issueable.map(line => {
          const limit = issueLimit(line._id);
          return <label key={line._id} className="flex flex-col gap-2">{line.productNameSnapshot ?? line.productId} · Có thể xuất {formatQuantity(limit, line.baseUnitSnapshot)}
            <Input inputMode="decimal" value={issueQuantities[line._id] ?? ''} disabled={busy || retry.uncertain}
              onChange={event => setIssueQuantities(values => ({ ...values, [line._id]: event.target.value }))} />
          </label>;
        })}
        {error && <Alert type={retry.uncertain ? 'warning' : 'error'} title={error} />}
      </div>
    </Dialog>}
  </PageContainer>;
}
