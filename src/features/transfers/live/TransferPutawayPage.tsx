import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Loader, PageContainer, PageHeader } from '@shared/ui';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { commandConflict, commandError } from '@shared/lib/commandReceipt';
import { useGetGenericReceiptDetailQuery } from '@features/receipts/api/receiptsApi';
import { useOpenPutawayTaskMutation } from './putawayApi';
import { PutawayTaskForm } from './PutawayDialog';

export function TransferPutawayPage() {
  const { id = '' } = useParams();
  return <PutawayTaskForm key={id} id={id} />;
}

export function TransferPutawayStartPage() {
  const { id = '' } = useParams();
  return <Start key={id} id={id} />;
}

function Start({ id }: { id: string }) {
  const navigate = useNavigate();
  const receipt = useGetGenericReceiptDetailQuery(id, { skip: !id, refetchOnMountOrArgChange: true });
  const [create, state] = useOpenPutawayTaskMutation();
  const { run, uncertain } = useRetryableCommand();
  const [error, setError] = useState('');
  const document = receipt.currentData?.data;
  const taskId = document?.putawayTaskId ?? document?.purchase?.putawayTaskId;
  const eligible = document?.workflowStatus === 'POSTED' && document.version > 0 && (
    (document.documentKind === 'PURCHASE' && document.purchase?.capabilities?.putaway) ||
    (document.documentKind === 'OTHER' && document.capabilities?.putaway)
  );
  const receiptHref = '/receipts/' + encodeURIComponent(id);

  if (taskId && !uncertain && !state.isLoading) return <Navigate replace to={'/transfer-tasks/' + encodeURIComponent(taskId)} />;
  const start = async () => {
    if ((!eligible && !uncertain) || !document) return;
    setError('');
    try {
      const task = await run('prepare-putaway', () => ({ id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: document.version } }),
        payload => create(payload).unwrap());
      navigate('/transfer-tasks/' + encodeURIComponent(task.id), { replace: true });
    } catch (cause) {
      if (commandConflict(cause)) {
        await receipt.refetch();
        setError('Phiếu nhập vừa thay đổi. Kiểm tra phiên bản hiện tại trước khi mở lệnh.');
      } else {
        setError(commandError(cause, 'Không mở được lệnh cất hàng.'));
      }
    }
  };

  return <PageContainer>
    <PageHeader title="Mở lệnh cất hàng" />
    {receipt.isLoading ? <Loader text="Đang tải phiếu nhập…" />
      : receipt.isError ? <Alert type="error" title={commandError(receipt.error, 'Không tải được phiếu nhập.')} />
      : !eligible && !uncertain ? <Alert type="warning" title="Phiếu nhập chưa đủ điều kiện mở lệnh cất hàng." />
      : <p>Phiếu nhập {document?.documentNo}</p>}
    {error && <Alert type={uncertain ? 'warning' : 'error'} title={error} />}
    <div className="flex flex-wrap items-center gap-2">
      <Link to={receiptHref}>Về phiếu nhập</Link>
      {(eligible || uncertain) && <Button variant="primary" onClick={() => void start()} loading={state.isLoading} disabled={receipt.isFetching}>
        {uncertain ? 'Kiểm tra / thử lại' : 'Mở lệnh cất hàng'}
      </Button>}
    </div>
  </PageContainer>;
}
