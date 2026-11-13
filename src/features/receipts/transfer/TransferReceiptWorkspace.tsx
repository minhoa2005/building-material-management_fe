import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftOutlined, InboxOutlined } from '@ant-design/icons';
import { useHasPermission } from '@shared/hooks';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { useLiveTransferQuery, useReceiveTransferMutation, useTransferOptionsQuery, type TransferDetail } from '@features/transfers/live/api';

type ReceiptInput = { locationId?: string; qtyBase?: string; damageReason?: string };

export function TransferReceiptWorkspace({ transferId, dispatchId }: { transferId: string; dispatchId?: string }) {
  const canReceive = useHasPermission('stock_transfer:receive');
  const transferQuery = useLiveTransferQuery(transferId, { refetchOnMountOrArgChange: true });
  const transfer = transferQuery.data;
  const options = useTransferOptionsQuery(transfer?.destinationWarehouseId, { skip: !transfer?.destinationWarehouseId || !canReceive });
  const [receive, receiveState] = useReceiveTransferMutation();
  const [inputs, setInputs] = useState<Record<string, ReceiptInput>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const dispatches = useMemo(() => (transfer?.dispatches ?? []).filter(document => (!dispatchId || document.id === dispatchId) && document.status === 'POSTED' && transfer?.progress?.find(progress => progress.dispatchId === document.id)?.lines.some(line => line.remainingQtyBase !== '0')), [dispatchId, transfer]);
  const receivingLocations = (options.data?.locations ?? []).filter(location => location.locationType === 'RECEIVING' && location.isActive);
  const quarantineLocations = (options.data?.locations ?? []).filter(location => location.locationType === 'QUARANTINE' && location.isActive);

  if (!canReceive) return <main className="operations-page p-6"><Link to={`/transfers/${transferId}`}><ArrowLeftOutlined /> Quay lại đơn chuyển kho</Link><p role="alert" className="mt-4">Chỉ nhân viên được phân công tại kho đích mới được mở Goods Receipt kiểm nhận.</p></main>;
  if (transferQuery.isLoading) return <main className="operations-page p-6">Đang tải Goods Receipt…</main>;
  if (transferQuery.error || !transfer) return <main className="operations-page p-6"><Link to="/receipts"><ArrowLeftOutlined /> Danh sách Goods Receipt</Link><p role="alert" className="mt-4">Không tải được phiếu kiểm nhận chuyển kho.</p></main>;

  const update = (key: string, value: ReceiptInput) => setInputs(current => ({ ...current, [key]: value }));
  const submit = async (document: TransferDetail['dispatches'][number]) => {
    setError(''); setMessage('');
    const lines = document.lines.flatMap(line => (['GOOD', 'DAMAGED'] as const).flatMap(quality => {
      const input = inputs[`${line.id}_${quality}`];
      if (!input?.qtyBase?.trim()) return [];
      return [{ dispatchLineId: line.id, qtyBase: input.qtyBase.trim(), locationId: input.locationId ?? '', qualityCode: quality, ...(quality === 'DAMAGED' && { damageReason: input.damageReason?.trim() }) }];
    }));
    if (!lines.length || lines.some(line => !line.locationId || (line.qualityCode === 'DAMAGED' && !line.damageReason))) { setError('Nhập số lượng, vị trí nhận và lý do cho mọi dòng hàng lỗi.'); return; }
    try {
      await receive({ id: document.id, body: { idempotencyKey: crypto.randomUUID(), expectedVersion: document.version, lines } }).unwrap();
      setInputs({}); setMessage(`Đã ghi nhận Goods Receipt ${document.documentNo}.`); await transferQuery.refetch();
    } catch (cause) { setError((cause as { data?: { message?: string } })?.data?.message || 'Không ghi nhận được Goods Receipt.'); }
  };

  return <main className="operations-page movement-detail space-y-5">
    <header className="movement-document-header"><Link className="movement-back" to={`/transfers/${transferId}`}><ArrowLeftOutlined /> Quay lại đơn chuyển kho</Link><div className="movement-document-title"><div><span className="movement-eyebrow">GOODS RECEIPT / ĐIỀU CHUYỂN LIÊN KHO</span><h1>Kiểm nhận hàng chuyển kho</h1><p>{transfer.documentNo} · {transfer.sourceWarehouseName} → {transfer.destinationWarehouseName}</p></div></div></header>
    {message && <p role="status" className="transfer-completion-note is-ready">{message}</p>}{error && <p role="alert" className="transfer-completion-note is-pending">{error}</p>}
    {!dispatches.length && <section className="movement-workspace"><div className="movement-empty"><InboxOutlined aria-hidden="true" /><strong>Chưa có phiếu xuất đang chờ nhận</strong><span>Kho nguồn cần hoàn tất bàn giao trước khi kho đích kiểm nhận.</span></div></section>}
    {dispatches.map(document => <section className="movement-workspace transfer-receipt-workspace" key={document.id}><div className="movement-list-heading"><div><h2>{document.documentNo}</h2><p>Nhập thực nhận vào Goods Receipt. Hàng lỗi sẽ vào kho hàng lỗi / cách ly.</p></div><span className="movement-status status-posted">Đang chờ nhận</span></div><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Sản phẩm</th><th>Đang chuyển</th><th>Hàng tốt</th><th>Hàng lỗi</th></tr></thead><tbody>{document.lines.map(line => { const lineProgress = transfer.progress?.find(progress => progress.dispatchId === document.id)?.lines.find(item => item.lineId === line.id); const remaining = lineProgress?.remainingQtyBase ?? line.qtyBase; const perCarton = lineProgress?.piecesPerCarton; const baseUnit = options.data?.products.find(product => product.id === line.productId)?.baseUnit ?? 'Viên'; const good = inputs[`${line.id}_GOOD`] ?? {}; const damaged = inputs[`${line.id}_DAMAGED`] ?? {}; return <tr key={line.id}><td>{line.productName}</td><td>{formatCartons(remaining, perCarton, baseUnit)}</td><td><div className="transfer-receipt-cell"><CartonQtyInput label={`${line.productName} hàng tốt`} perCarton={perCarton} baseUnit={baseUnit} value={good.qtyBase ?? ''} onChange={qtyBase => update(`${line.id}_GOOD`, { ...good, qtyBase })} /><select aria-label={`${line.productName} vị trí hàng tốt`} value={good.locationId ?? ''} onChange={event => update(`${line.id}_GOOD`, { ...good, locationId: event.target.value })}><option value="">Vị trí nhận</option>{receivingLocations.map(location => <option key={location.id} value={location.id}>{location.code}</option>)}</select></div></td><td><div className="transfer-receipt-cell"><CartonQtyInput label={`${line.productName} hàng lỗi`} perCarton={perCarton} baseUnit={baseUnit} value={damaged.qtyBase ?? ''} onChange={qtyBase => update(`${line.id}_DAMAGED`, { ...damaged, qtyBase })} /><select aria-label={`${line.productName} vị trí hàng lỗi`} value={damaged.locationId ?? ''} onChange={event => update(`${line.id}_DAMAGED`, { ...damaged, locationId: event.target.value })}><option value="">Kho hàng lỗi</option>{quarantineLocations.map(location => <option key={location.id} value={location.id}>{location.code}</option>)}</select><input aria-label={`${line.productName} lý do hàng lỗi`} placeholder="Lý do nếu có" value={damaged.damageReason ?? ''} onChange={event => update(`${line.id}_DAMAGED`, { ...damaged, damageReason: event.target.value })} /></div></td></tr>; })}</tbody></table></div><div className="movement-form-footer"><span>Goods Receipt chỉ ghi nhận hàng đã đến kho đích.</span><button className="movement-primary" disabled={receiveState.isLoading} onClick={() => void submit(document)}>{receiveState.isLoading ? 'Đang ghi nhận…' : 'Ghi nhận Goods Receipt'}</button></div></section>)}
  </main>;
}
