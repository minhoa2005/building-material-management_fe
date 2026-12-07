/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Input, InputNumber, Modal, Space, Table, Typography } from 'antd';
import { message } from '@shared/ui';
import { hasPermission } from '@shared/hooks/useCurrentRole';
import { useSdCancelOrderMutation, useSdOrderQuery, useSdUpdateOrderMutation } from './api';
import { DELIVERY_STATUS, DO_STATUS, SO_STATUS, StatusTag, dayOf, errText, fmtDate, fmtDateTime, newKey, num, toIsoVn, trimNum } from './helpers';

type EditDelivery = { id: string; day: string; warehouseId: string; warehouseName: string; hasDo: boolean; removed: boolean; qty: Record<string, string> };
type EditState = { lines: Record<string, string>; deliveries: EditDelivery[]; reason: string };
const EDITABLE = ['PLANNED', 'ON_HOLD'];
const lineId = (it: any) => String(it.id ?? it._id);

export function SalesDeliveryDetailPage() {
  const { id = '' } = useParams();
  const query = useSdOrderQuery(id);
  const [cancelOrder, cancelState] = useSdCancelOrderMutation();
  const [updateOrder, updateState] = useSdUpdateOrderMutation();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [edit, setEdit] = useState<EditState | null>(null);
  const order = query.data;
  const items: any[] = order?.items ?? [];
  const deliveries: any[] = order?.deliverySchedule?.deliveries ?? [];
  const deliveryOrders: any[] = order?.deliveryOrders ?? [];
  const editable = deliveries.filter(d => EDITABLE.includes(d.status));
  const itemOf = (soLineId: string) => items.find(it => lineId(it) === String(soLineId));
  // Delivery line quantities are in base units; the update API takes the unit of the order line.
  const entered = (l: any) => trimNum(num(l.qtyBase) / (num(itemOf(l.soLineId)?.baseUnitsPerUnit) || 1));
  const openReports = deliveryOrders.flatMap(d => (d.issueReports ?? []).filter((r: any) => r.status === 'OPEN').map((r: any) => ({ ...r, doNo: d.documentNo, doId: d.id ?? d._id })));
  const canUpdate = order?.workflowStatus === 'OPEN' && hasPermission('sales_order:update');
  // Sales do not pick locations: warehouse staff choose them when they create the delivery order.
  const seeLocations = hasPermission('delivery_order:create');

  const planOf = (d: any) => ({ id: d.id, plannedOn: d.plannedOn, warehouseId: String(d.warehouseId), lines: d.lines.map((l: any) => ({ lineKey: String(l.soLineId), quantity: entered(l) })) });

  async function retryHold() {
    try {
      await updateOrder({ id, body: { idempotencyKey: newKey(), expectedVersion: order.version, reason: 'Thử giữ lại hàng', deliveries: editable.map(planOf) } }).unwrap();
      message.success('Đã giữ lại hàng, DO chạy lại với số DO cũ');
    } catch (e) { message.error(errText(e)); }
  }

  function openEdit() {
    setEdit({
      reason: '',
      lines: Object.fromEntries(items.map(it => [lineId(it), String(it.enteredQty)])),
      deliveries: editable.map(d => ({
        id: d.id, day: dayOf(d.plannedOn), warehouseId: String(d.warehouseId), warehouseName: d.warehouseName ?? '', hasDo: Boolean(d.doId), removed: false,
        qty: Object.fromEntries(d.lines.map((l: any) => [String(l.soLineId), entered(l)])),
      })),
    });
  }

  async function saveEdit() {
    if (!edit) return;
    if (!edit.reason.trim()) { message.error('Nhập lý do sửa'); return; }
    const changed = items.filter(it => num(edit.lines[lineId(it)]) !== num(it.enteredQty)).map(it => ({ lineId: lineId(it), quantity: String(edit.lines[lineId(it)]) }));
    const wanted = edit.deliveries.filter(d => !d.removed).map(d => ({
      id: d.id, plannedOn: toIsoVn(d.day), warehouseId: d.warehouseId,
      lines: Object.entries(d.qty).filter(([, q]) => num(q) > 0).map(([lineKey, quantity]) => ({ lineKey, quantity: String(quantity) })),
    })).filter(d => d.lines.length > 0);
    try {
      await updateOrder({ id, body: { idempotencyKey: newKey(), expectedVersion: order.version, reason: edit.reason.trim(), ...(changed.length ? { lines: changed } : {}), deliveries: wanted } }).unwrap();
      message.success('Đã cập nhật đơn bán và lịch giao');
      setEdit(null);
    } catch (e) { message.error(errText(e)); }
  }

  async function cancel() {
    if (!reason.trim()) { message.error('Nhập lý do hủy'); return; }
    try {
      await cancelOrder({ id, body: { idempotencyKey: newKey(), expectedVersion: order.version, reason: reason.trim() } }).unwrap();
      message.success('Đã hủy đơn bán');
      setCancelOpen(false);
      setReason('');
    } catch (e) { message.error(errText(e)); }
  }

  if (query.isLoading) return <div style={{ padding: 16 }}>Đang tải…</div>;
  if (query.error || !order) return <div style={{ padding: 16 }}><Alert type="error" message={errText(query.error) || 'Không tìm thấy đơn bán'} /></div>;

  return (
    <div style={{ padding: 16 }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
        <Space>
          <Link to="/sales-delivery">← Danh sách</Link>
          <Typography.Title level={4} style={{ margin: 0 }}>{order.documentNo}</Typography.Title>
          <StatusTag map={SO_STATUS} value={order.workflowStatus} />
        </Space>
        {canUpdate && (
          <Space wrap>
            {order.hasOnHoldDo && <Button type="primary" loading={updateState.isLoading} onClick={retryHold}>Thử giữ lại hàng</Button>}
            <Button onClick={openEdit}>Sửa số lượng / lịch giao</Button>
            {hasPermission('sales_order:cancel') && <Button danger onClick={() => setCancelOpen(true)}>Hủy đơn</Button>}
          </Space>
        )}
      </Space>

      {openReports.map((r: any) => (
        <Alert key={r.id} type="warning" showIcon style={{ marginBottom: 8 }}
          message={`DO ${r.doNo} đang tạm dừng: kho báo ${r.kind === 'SHORTAGE' ? 'thiếu' : 'hỏng'} ${r.shortQtyBase} tại ${r.locationCode ?? '—'}, còn thiếu ${r.shortfallQtyBase}.`}
          description={<>Lý do: {r.reason}. Bạn có thể bấm "Thử giữ lại hàng" khi kho đã có hàng, hoặc sửa số lượng/lịch giao hoặc hủy lần giao.</>} />
      ))}

      <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }} items={[
        { key: 'c', label: 'Khách hàng', children: order.header?.customerName ?? '—' },
        { key: 'p', label: 'Điện thoại', children: order.header?.customerPhone ?? '—' },
        { key: 'a', label: 'Địa chỉ giao', children: order.header?.deliveryAddressSnapshot ?? order.header?.deliveryAddress ?? '—' },
        { key: 'n', label: 'Cần hàng ngày', children: fmtDate(order.header?.neededOn) },
        { key: 'd', label: 'Ngày tạo', children: fmtDateTime(order.createdAt) },
      ]} />

      <Typography.Title level={5}>Dòng hàng</Typography.Title>
      <Table size="small" rowKey={(r: any) => lineId(r)} pagination={false} dataSource={items} style={{ marginBottom: 16 }} columns={[
        { title: '#', dataIndex: 'lineNo', width: 50 },
        { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
        { title: 'Số lượng', render: (_: unknown, r: any) => `${r.enteredQty} ${r.enteredUnit}` },
        { title: 'Số lượng (đơn vị gốc)', dataIndex: 'qtyBase' },
        { title: `Đơn giá (${order.currencyCode ?? 'VND'})`, render: (_: unknown, r: any) => r.unitSellingPrice ?? '—' },
      ]} />

      <Typography.Title level={5}>Lịch giao hàng {order.deliverySchedule?.documentNo ? `(${order.deliverySchedule.documentNo})` : ''}</Typography.Title>
      {deliveries.length === 0 && <Alert type="info" message="Đơn này chưa có lịch giao." />}
      {Object.entries(deliveries.reduce((acc: Record<string, any[]>, d) => { (acc[dayOf(d.plannedOn)] ??= []).push(d); return acc; }, {}))
        .sort(([a], [b]) => a.localeCompare(b)).map(([day, legs], gi) => (
          <Card key={day} size="small" style={{ marginBottom: 8 }} title={`Lần giao ${gi + 1} — ${fmtDate(legs[0].plannedOn)}${legs.length > 1 ? ` — ${legs.length} kho` : ''}`}>
            {legs.map((d: any) => (
              <div key={d.id} style={{ marginBottom: 8 }}>
                <Space style={{ marginBottom: 4 }}>
                  <Typography.Text strong>{d.warehouseName ?? 'Kho'}</Typography.Text>
                  <StatusTag map={DELIVERY_STATUS} value={d.status} />
                  {d.doId ? <Link to={`/delivery-orders/${encodeURIComponent(d.doId)}`}>Xem DO {(deliveryOrders.find(x => String(x.id ?? x._id) === String(d.doId)) ?? {}).documentNo ?? ''}</Link> : null}
                </Space>
                <Table size="small" rowKey={(r: any) => String(r.id ?? r.soLineId)} pagination={false} dataSource={d.lines ?? []} columns={[
                  { title: 'Sản phẩm', render: (_: unknown, l: any) => itemOf(l.soLineId)?.productNameSnapshot ?? '—' },
                  { title: 'Số lượng (đơn vị gốc)', dataIndex: 'qtyBase' },
                  ...(seeLocations ? [{ title: 'Vị trí lấy hàng', render: (_: unknown, l: any) => (l.allocations ?? []).map((a: any) => `${a.locationCode ?? '?'}: ${a.qtyBase}`).join(' · ') || '—' }] : []),
                ]} />
              </div>
            ))}
          </Card>
        ))}
      {deliveryOrders.length > 0 && (
        <>
          <Typography.Title level={5} style={{ marginTop: 16 }}>Lệnh giao hàng (DO)</Typography.Title>
          <Table size="small" rowKey={(r: any) => String(r.id ?? r._id)} pagination={false} dataSource={deliveryOrders} columns={[
            { title: 'Số DO', dataIndex: 'documentNo', render: (v: string, r: any) => <Link to={`/delivery-orders/${encodeURIComponent(r.id ?? r._id)}`}>{v}</Link> },
            { title: 'Trạng thái', render: (_: unknown, r: any) => <StatusTag map={DO_STATUS} value={r.workflowStatus} /> },
          ]} />
        </>
      )}

      <Modal open={cancelOpen} title="Hủy đơn bán" okText="Hủy đơn" okButtonProps={{ danger: true }} cancelText="Đóng" confirmLoading={cancelState.isLoading} onOk={cancel} onCancel={() => setCancelOpen(false)}>
        <Typography.Paragraph>Chỉ hủy được khi chưa có lần giao nào đã xuất kho. Hàng đang giữ sẽ được nhả.</Typography.Paragraph>
        <Input.TextArea rows={3} placeholder="Lý do hủy" value={reason} onChange={e => setReason(e.target.value)} />
      </Modal>

      <Modal open={Boolean(edit)} width={760} title="Sửa số lượng và lịch giao" okText="Lưu" cancelText="Đóng" confirmLoading={updateState.isLoading} onOk={saveEdit} onCancel={() => setEdit(null)}>
        {edit && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
            <Typography.Text strong>Số lượng đặt của từng dòng (đơn vị của dòng)</Typography.Text>
            {items.map(it => (
              <Space key={lineId(it)}>{it.productNameSnapshot}
                <InputNumber stringMode min="0" value={edit.lines[lineId(it)]} onChange={v => setEdit({ ...edit, lines: { ...edit.lines, [lineId(it)]: String(v ?? '0') } })} /> {it.enteredUnit}
              </Space>
            ))}
            <Typography.Text strong>Các lần giao còn sửa được</Typography.Text>
            <Typography.Text type="secondary">Tổng số lượng các lần giao của mỗi dòng phải bằng số lượng đặt. Tích "Bỏ lần giao" hoặc đặt mọi số lượng về 0 để hủy lần giao. Lần giao đã có DO chỉ đổi ngày hoặc số lượng, không đổi kho.</Typography.Text>
            {edit.deliveries.map((d, di) => (
              <Card key={d.id} size="small" title={`${d.day.split('-').reverse().join('/')} — ${d.warehouseName}${d.hasDo ? ' (đã có DO tạm dừng)' : ''}`}
                extra={<label><input type="checkbox" checked={d.removed} onChange={e => setEdit({ ...edit, deliveries: edit.deliveries.map((x, i) => (i === di ? { ...x, removed: e.target.checked } : x)) })} /> Bỏ lần giao</label>}>
                <Space wrap>
                  <span>Ngày giao <input type="date" value={d.day} onChange={e => setEdit({ ...edit, deliveries: edit.deliveries.map((x, i) => (i === di ? { ...x, day: e.target.value } : x)) })} /></span>
                  {Object.keys(d.qty).map(key => (
                    <span key={key}>{itemOf(key)?.productNameSnapshot ?? key}{' '}
                      <InputNumber stringMode min="0" value={d.qty[key]} onChange={v => setEdit({ ...edit, deliveries: edit.deliveries.map((x, i) => (i === di ? { ...x, qty: { ...x.qty, [key]: String(v ?? '0') } } : x)) })} /></span>
                  ))}
                </Space>
              </Card>
            ))}
            <Input.TextArea rows={2} placeholder="Lý do sửa (bắt buộc)" value={edit.reason} onChange={e => setEdit({ ...edit, reason: e.target.value })} />
          </div>
        )}
      </Modal>
    </div>
  );
}
