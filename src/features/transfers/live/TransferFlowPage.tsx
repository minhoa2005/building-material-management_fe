import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import {
  useLiveTransfersQuery,
  useLiveTransferQuery,
  useCreateTransferMutation,
  useReviewTransferMutation,
  useCreateDispatchMutation,
  useCreateRequirementMutation,
  useConfirmTransferTaskMutation,
  useCloseTransferMutation,
} from './api';

const field = 'block w-full rounded border px-3 py-2';
const btn = 'rounded border px-3 py-2 disabled:opacity-50';
const key = () => crypto.randomUUID();
const statusLabels: Record<string, string> = {
  OPEN: 'Đang mở', DRAFT: 'Bản nháp', PENDING_APPROVAL: 'Chờ duyệt', APPROVED: 'Đã duyệt',
  COMPLETED: 'Hoàn tất', POSTED: 'Đã ghi tồn', CONFIRMED: 'Đã xác nhận',
  CANCELLED: 'Đã hủy', REJECTED: 'Đã từ chối', REVISE: 'Yêu cầu chỉnh sửa',
};

function err(e: unknown): string {
  const errObj = e as { data?: { message?: string } } | undefined;
  return errObj?.data?.message ?? 'Không thực hiện được thao tác.';
}

export function TransferFlowPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const role = useCurrentRole();
  const user = getCurrentUser();
  const canReceive = useHasPermission('stock_transfer:receive');
  const detail = useLiveTransferQuery(id ?? '', { skip: !id });
  const list = useLiveTransfersQuery({ page: 1, limit: 50 }, { skip: Boolean(id) });
  const [create] = useCreateTransferMutation(),
    [review] = useReviewTransferMutation(),
    [dispatch] = useCreateDispatchMutation(),
    [requirement] = useCreateRequirementMutation(),
    [confirm] = useConfirmTransferTaskMutation(),
    [close] = useCloseTransferMutation();
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    productId: '',
    conversionId: '',
    qty: '',
    reason: '',
  });

  const run = async (fn: () => Promise<unknown>) => {
    try {
      const r = (await fn()) as { data?: { id?: string } } | undefined;
      setMessage('Đã lưu.');
      if (r?.data?.id && !id) navigate(`/transfers/${r.data.id}`);
    } catch (e) {
      setMessage(err(e));
    }
  };

  if (!id)
    return (
      <main className="space-y-5 p-6">
        <header>
          <h1 className="text-2xl font-bold">Điều chuyển giữa kho</h1>
        </header>
        {role === 'warehouse' && (
          <form
            className="grid gap-3 rounded border bg-white p-4 md:grid-cols-2"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void run(() =>
                create({
                  ...form,
                  idempotencyKey: key(),
                  lines: [
                    {
                      productId: form.productId,
                      conversionId: form.conversionId,
                      enteredQty: form.qty,
                    },
                  ],
                }).unwrap()
              );
            }}
          >
            <h2 className="md:col-span-2 font-semibold">Tạo Transfer Request</h2>
            {[
              ['sourceWarehouseId', 'ID kho nguồn'],
              ['destinationWarehouseId', 'ID kho đích'],
              ['productId', 'ID sản phẩm'],
              ['conversionId', 'ID quy đổi'],
              ['qty', 'Số lượng'],
              ['reason', 'Lý do'],
            ].map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  className={field}
                  value={form[k as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  required
                />
              </label>
            ))}
            <button className={btn}>Tạo TR</button>
          </form>
        )}
        {message && <p role="status">{message}</p>}
        {list.isLoading && <p>Đang tải…</p>}
        {list.error && <p role="alert">{err(list.error)}</p>}
        <div className="space-y-2">
          {list.data?.items.map((t) => (
            <Link
              className="block rounded border bg-white p-4 hover:bg-slate-50"
              key={t.id}
              to={`/transfers/${t.id}`}
            >
              <b>{t.documentNo}</b> · {statusLabels[t.status] ?? '—'} · {t.lines?.length ?? 0} dòng
            </Link>
          ))}
        </div>
      </main>
    );

  const t = detail.data;
  if (detail.isLoading) return <main className="p-6">Đang tải phiếu…</main>;
  if (detail.error || !t)
    return (
      <main className="p-6">
        <Link to="/transfers">← Danh sách</Link>
        <p role="alert">{err(detail.error)}</p>
      </main>
    );

  const warehouse = role === 'warehouse';
  const assigned = user?.warehouseIds ?? (user?.warehouseId ? [user.warehouseId] : []);
  const source = warehouse && assigned.includes(t.sourceWarehouseId);
  const destination = warehouse && assigned.includes(t.destinationWarehouseId);
  const pending = t.status === 'PENDING_APPROVAL';
  const action = (title: string, fn: () => Promise<unknown>) => (
    <button className={btn} onClick={() => void run(fn)}>
      {title}
    </button>
  );

  return (
    <main className="space-y-5 p-6">
      <Link to="/transfers">← Danh sách điều chuyển</Link>
      <header>
        <h1 className="text-2xl font-bold">{t.documentNo}</h1>
        <p>
          {statusLabels[t.status] ?? '—'} · phiên bản {t.version}
        </p>
        <p>{t.reason}</p>
      </header>
      <section className="flex flex-wrap gap-2">
        {role === 'owner' && pending && (
          <>
            {action('Duyệt', () =>
              review({
                id: t.id,
                body: {
                  idempotencyKey: key(),
                  expectedVersion: t.version,
                  decision: 'APPROVE',
                  reason: 'Approved',
                },
              }).unwrap()
            )}
            {action('Từ chối', () =>
              review({
                id: t.id,
                body: {
                  idempotencyKey: key(),
                  expectedVersion: t.version,
                  decision: 'REJECT',
                  reason: prompt('Lý do từ chối') || 'Rejected',
                },
              }).unwrap()
            )}
          </>
        )}
        {source &&
          t.status === 'APPROVED' &&
          action('Tạo phiếu xuất', () =>
            dispatch({
              id: t.id,
              body: {
                idempotencyKey: key(),
                expectedVersion: t.version,
                lines: JSON.parse(
                  prompt('JSON dòng xuất: requestLineId, sourceBalanceId, stagingLocationId, qtyBase') || '[]'
                ),
              },
            }).unwrap()
          )}
        {source &&
          t.dispatches
            ?.filter((d) => d.status === 'DRAFT')
            .map((d) =>
              action('Sinh TO picking', () =>
                requirement({
                  id: d.id,
                  body: { idempotencyKey: key(), expectedVersion: d.version },
                }).unwrap()
              )
            )}
        {destination && canReceive && t.status === 'APPROVED' && t.dispatches
          ?.filter(doc => doc.status === 'POSTED' && doc.dispatchedBy !== user?.id
            && t.progress?.find(row => row.dispatchId === doc.id)?.lines.some(row => Number(row.remainingQtyBase) > 0))
          .map(doc => <Link className={btn} key={doc.id} to={`/receipts/create?kind=TRANSFER&sourceId=${encodeURIComponent(doc.id)}`}>
            Lập phiếu nhập · {doc.documentNo}
          </Link>)}
        {destination &&
          t.receipts
            ?.filter((r) => !t.internalRequirements?.some((x) => x.sourceDocumentId === r.id))
            .map((r) =>
              action('Sinh TO putaway', () =>
                requirement({
                  id: r.id,
                  body: {
                    idempotencyKey: key(),
                    expectedVersion: r.version,
                    destinations: JSON.parse(
                      prompt('JSON vị trí đích cho dòng GOOD: [{"receiptLineId":"...","locationId":"..."}]') || '[]'
                    ),
                  },
                }).unwrap()
              )
            )}
        {t.tasks
          ?.filter((x) => x.status === 'OPEN')
          .map((task) =>
            action(`Xác nhận TO ${task.taskKind}`, () =>
              confirm({
                id: task.id,
                body: { idempotencyKey: key(), expectedVersion: task.version },
              }).unwrap()
            )
          )}
        {destination &&
          action('Đóng TR', () =>
            close({
              id: t.id,
              body: { idempotencyKey: key(), expectedVersion: t.version },
            }).unwrap()
          )}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Dòng yêu cầu</h2>
        {t.lines?.map((l) => (
          <div className="rounded border p-3" key={l.id}>
            {l.productName} · yêu cầu {l.qtyBase} · duyệt {l.approvedQtyBase ?? '—'}
          </div>
        ))}
        <h2 className="font-semibold">Phiếu xuất và nhận</h2>
        {[...(t.dispatches ?? []), ...(t.receipts ?? [])].map((d) => (
          <div className="rounded border p-3" key={d.id}>
            <b>{d.documentNo}</b> · {statusLabels[d.status] ?? '—'} · phiên bản {d.version}
            {d.lines?.map((l) => (
              <p key={l.id}>
                {l.productName} · {l.qtyBase} · {l.qualityCode === 'GOOD' ? 'Đạt' : l.qualityCode === 'DAMAGED' ? 'Hư hỏng' : ''}
              </p>
            ))}
          </div>
        ))}
        <h2 className="font-semibold">TO tự sinh</h2>
        {t.tasks?.map((task) => (
          <p key={task.id}>
            {task.documentNo} · {task.taskKind === 'PICK' ? 'Soạn hàng' : 'Cất hàng'} · {statusLabels[task.status] ?? '—'}
          </p>
        ))}
      </section>
    </main>
  );
}
