import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Dialog } from '@shared/ui';
import { useHasPermission } from '@shared/hooks';
import { errorText } from '@shared/lib/documentError';
import { useRetryableCommand } from '@shared/hooks/useRetryableCommand';
import { fitsSlot } from '@shared/lib/rackFit';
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
  const gap = Number(load.heightMm) + Number(destination.rack!.liftMm) - Number(destination.rack!.heightMm);
  const tooLarge = !fitsSlot(destination, 1, 1, undefined, load);
  const usableHeight = Number(destination.rack!.heightMm) - Number(destination.rack!.liftMm);
  const reviewedWarning = tooLarge ? `Ô ${destination.code}: pallet ${load.lengthMm} × ${load.widthMm} × ${load.heightMm} mm; ô ${Number(destination.usableLengthMm)} × ${Number(destination.usableWidthMm)} mm, cao khả dụng ${usableHeight} mm sau khi trừ khoảng nâng.` : undefined;

  async function submit() {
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
        if (!retry.uncertain && (!ids.length || balances.length !== ids.length || balances.some(row => !ids.includes(row.id)) || !dest || dest.rackOccupied || dest.lockedByStocktake))
          throw new Error('Tồn kho hoặc ô đích đã thay đổi. Hãy chọn lại pallet và ô trống.');
        doc = await retry.run('create', {
          warehouseId, reason: 'Chuyển nguyên pallet từ sơ đồ 3D',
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
        await retry.runWithRackFit('confirm', {id: doc.id, body: {expectedVersion: current.version,
          idempotencyKey: crypto.randomUUID(), lines: current.lines.map(line => ({lineId: line.id, actualQtyBase: line.remainingQtyBase}))}},
          command => confirm(command).unwrap(), reviewedWarning);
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

  return <Dialog open title="Chuyển nguyên pallet" onClose={() => { if (!busy && !retry.uncertain) onClose(); }}>
    <div className="space-y-3">
      <p><strong>{source.code} → {destination.code}</strong></p>
      <p>Lô {load.lot} · {load.cartons} {packagingName.toLocaleLowerCase('vi')} nguyên · cao {load.heightMm} mm gồm đế.</p>
      {tooLarge && <Alert type="warning" showIcon title={gap > 0
        ? `Thiếu ${Number(gap.toFixed(3))} mm khoảng nâng`
        : 'Mặt đáy pallet vượt kích thước ô'}
        description={`Pallet ${load.lengthMm} × ${load.widthMm} × ${load.heightMm} mm. Ô ${destination.usableLengthMm} × ${destination.usableWidthMm} × ${destination.rack!.heightMm} mm, cần chừa ${destination.rack!.liftMm} mm để nâng.`}/>}
      {error && <Alert type="error" title={error}/>}
      {order && <p>Phiếu chuyển <Link to={'/location-moves/'+encodeURIComponent(order.id)}>{order.documentNo}</Link>. Nếu rời bước xác nhận, bạn có thể tiếp tục hoặc hủy tại phiếu.</p>}
      <div className="flex justify-end gap-2">
        {order && canCancel && <Button disabled={busy || (retry.uncertain && retry.pendingKind !== 'cancel')} onClick={()=>void cancelOrder()}>Hủy phiếu và chọn lại</Button>}
        <Button disabled={busy || retry.uncertain} onClick={onClose}>{order ? 'Đóng' : 'Chọn lại ô'}</Button>
        <Button variant="primary" disabled={retry.pendingKind === 'cancel'} loading={busy} onClick={()=>void submit()}>{retry.uncertain ? 'Kiểm tra / thử lại' : tooLarge ? 'Bỏ qua cảnh báo và chuyển pallet' : 'Xác nhận chuyển pallet'}</Button>
      </div>
    </div>
  </Dialog>;
}
