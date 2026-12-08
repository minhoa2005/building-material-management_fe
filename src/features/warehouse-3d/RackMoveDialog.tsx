import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Dialog } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { errorText } from '@shared/lib/documentError';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { formatVolume, freeVolume, moveVolumeFit } from './rackMoveFit';
import { RackEntries } from './RackEntries';
import { usePutawayFit, PutawayFitAlerts } from '../transfers/live/PutawayFit';
import type { Location } from '../warehouse-stock/api';
import { locationMoveApi, useCreateLiveLocationMoveMutation, useConfirmLiveLocationMoveMutation, useCancelLiveLocationMoveMutation,
  type LocationMoveResult } from '../location-moves/live/api';

type Props = { warehouseId: string; source: Location; destination: Location; onClose: () => void; onDone: (documentNo: string) => void };

export function RackMoveDialog({warehouseId, source, destination, onClose, onDone}: Props) {
  const {name: packagingName} = usePackagingUnit();

  const [options] = locationMoveApi.useLazyGetLocationMoveOptionsQuery();
  const [detail] = locationMoveApi.useLazyGetLiveLocationMoveQuery();
  const [create] = useCreateLiveLocationMoveMutation();
  const [confirm] = useConfirmLiveLocationMoveMutation();
  const [cancel] = useCancelLiveLocationMoveMutation();
  const canCancel = useHasPermission('stock_relocation:cancel');
  const retry = useRetryableCommand();
  const [order, setOrder] = useState<LocationMoveResult>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const load = source.contents!;
  // 09/12/2026: the whole source (every product and lot) against the destination's free volume, both from the server.
  const warning=moveVolumeFit(source,destination);
  const free=freeVolume(destination);
  const fit=usePutawayFit(warning?[warning]:[]);

  async function submit(override=false) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      let doc = order;
      if (!doc) {
        // Fetch current versions before reserving the whole contents of the source slot.
        const snapshot = await options(warehouseId).unwrap();
        const ids = load.balanceIds ?? [];
        const balances = snapshot.balances.filter(row => row.locationId === source.id && Number(row.qtyBase) > 0);
        const dest = snapshot.locations.find(row => row.id === destination.id);
        if (!retry.uncertain && (!ids.length || balances.length !== ids.length || balances.some(row => !ids.includes(row.id)) || !dest || dest.lockedByStocktake))
          throw new Error('Tồn kho hoặc ô đích đã thay đổi. Hãy chọn lại hàng và ô đích.');
        doc = await retry.run('create', {
          warehouseId, reason: 'Chuyển nguyên hàng từ sơ đồ 3D',
          idempotencyKey: crypto.randomUUID(),
          lines: balances.map(row => ({sourceBalanceId: row.id, sourceBalanceVersion: row.version,
            toLocationId: destination.id, enteredUnit: row.baseUnit, enteredQty: row.qtyBase})),
        }, body => create(body).unwrap()) as LocationMoveResult;
        setOrder(doc);
      }
      const current = await detail(doc.id).unwrap();
      if (current.workflowStatus !== 'CONFIRMED') {
        if (current.workflowStatus !== 'OPEN') throw new Error('Phiếu đã thay đổi. Mở phiếu để xem trạng thái mới nhất.');
        if (current.version !== doc.version || current.lines.some(line => line.fromLocationId !== source.id || line.toLocationId !== destination.id))
          throw new Error('Phiếu đã được sửa. Hãy mở phiếu và kiểm tra trước khi xác nhận.');
        const done=await fit.confirm(acceptedRackFit=>retry.run('confirm', {id: doc.id, body: {expectedVersion: current.version, acceptedRackFit,
          idempotencyKey: crypto.randomUUID(), lines: current.lines.map(line => ({lineId: line.id, actualQtyBase: line.remainingQtyBase}))}},
          command => confirm(command).unwrap()),override);
        if(!done)return;
      }
      onDone(doc.documentNo);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function cancelOrder() {
    if (!order || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await retry.run('cancel', {id:order.id, body:{expectedVersion:order.version,
        idempotencyKey:crypto.randomUUID(), reason:'Chọn lại ô trên sơ đồ 3D'}}, command=>cancel(command).unwrap());
      onClose();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <Dialog open title="Chuyển nguyên hàng" onClose={() => { if (!busy && !retry.uncertain) onClose(); }}>
    <div className="space-y-3">
      <p><strong>{source.code} → {destination.code}</strong></p>
      <RackEntries contents={load} packaging={packagingName.toLocaleLowerCase('vi')} />
      {free && !load.capacityUnknown && <p>Hàng chuyển chiếm {formatVolume(load.occupiedVolumeMm3)} · ô đích {destination.contents ? 'đang có hàng, ' : ''}còn trống ước tính {formatVolume(free)}. Sức chứa theo thể tích, cần kiểm tra cách xếp thực tế.</p>}
      <PutawayFitAlerts fit={fit} onPickOther={onClose}/>
      {error && <Alert type="error" title={error}/>}
      {order && <p>Phiếu chuyển <Link to={'/location-moves/'+encodeURIComponent(order.id)}>{order.documentNo}</Link>. Nếu rời bước xác nhận, bạn có thể tiếp tục hoặc hủy tại phiếu.</p>}
      <div className="flex justify-end gap-2">
        {order && canCancel && <Button disabled={busy || (retry.uncertain && retry.pendingKind !== 'cancel')} onClick={()=>void cancelOrder()}>Hủy phiếu và chọn lại</Button>}
        <Button disabled={busy || retry.uncertain} onClick={onClose}>{order ? 'Đóng' : 'Chọn lại ô'}</Button>
        <Button variant="primary" disabled={retry.pendingKind === 'cancel' || fit.base.length>0} loading={busy} onClick={()=>void submit(fit.lift.length>0)}>{retry.uncertain ? 'Kiểm tra / thử lại' : fit.lift.length?'Bỏ qua cảnh báo và chuyển hàng':'Xác nhận chuyển hàng'}</Button>
      </div>
    </div>
  </Dialog>;
}
