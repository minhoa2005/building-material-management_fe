/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, InputNumber, Modal, Radio, Select, Space, Table, Typography } from 'antd';
import { message } from '@shared/ui';
import { hasPermission } from '@shared/hooks/useCurrentRole';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useSdCreateDoMutation, useSdOptionsQuery, useSdPickOptionsQuery, useSdSchedulesQuery } from './api';
import { DELIVERY_STATUS, StatusTag, dayOf, endOfDayIsoVn, errText, fmtDate, newKey, num, toIsoVn, todayVn, trimNum } from './helpers';

const pickKey = (soLineId: string, balanceId: string) => `${soLineId}:${balanceId}`;

export function DeliverySchedulesPage() {
  const { name: packagingName } = usePackagingUnit();
  const navigate = useNavigate();
  const [from, setFrom] = useState(todayVn());
  const [to, setTo] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const query = useSdSchedulesQuery({ page, limit: 50, status, from: from ? toIsoVn(from) : undefined, to: to ? endOfDayIsoVn(to) : undefined });
  const [createDo, createState] = useSdCreateDoMutation();
  const [target, setTarget] = useState<any>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const options = useSdPickOptionsQuery({ scheduleId: target?.scheduleId ?? '', deliveryId: target?.id ?? '' }, { skip: !target });
  const lines: any[] = options.data?.lines ?? [];
  // Quantities are shown and typed in cartons by default; they are kept in base units (pieces) underneath.
  const [unit, setUnit] = useState<'carton' | 'base'>('carton');
  const lotInfo = useSdOptionsQuery(undefined, { skip: !target });
  const perCarton = new Map<string, number>((lotInfo.data?.batches ?? []).map((b: any) => [String(b.id), Number(b.piecesPerCarton) || 0]));
  const factorOf = (line: any) => (unit === 'carton' && (perCarton.get(String(line.lotId)) ?? 0) > 0 ? (perCarton.get(String(line.lotId)) as number) : 1);
  const unitName = (line: any) => (factorOf(line) > 1 ? packagingName.toLocaleLowerCase('vi') : 'viên');
  const show = (line: any, base: any) => trimNum(num(base) / factorOf(line));

  // Start from the FIFO locations already held for this delivery; warehouse staff may change them.
  useEffect(() => {
    if (!options.data) return;
    const next: Record<string, string> = {};
    for (const line of options.data.lines ?? []) {
      for (const c of line.current ?? []) {
        if ((line.selectable ?? []).some((s: any) => s.balanceId === c.balanceId)) next[pickKey(line.soLineId, c.balanceId)] = String(c.qtyBase);
      }
    }
    setPicks(next);
  }, [options.data]);

  const total = (line: any) => (line.selectable ?? []).reduce((n: number, s: any) => n + num(picks[pickKey(line.soLineId, s.balanceId)]), 0);
  const allOk = lines.length > 0 && lines.every(l => Math.abs(total(l) - num(l.qtyBase)) < 1e-9);

  function close() { setTarget(null); setPicks({}); setUnit('carton'); }

  async function make() {
    if (!target) return;
    const chosen = lines.flatMap(line => (line.selectable ?? [])
      .map((s: any) => ({ soLineId: line.soLineId, balanceId: s.balanceId, qty: picks[pickKey(line.soLineId, s.balanceId)] }))
      .filter((p: any) => num(p.qty) > 0).map((p: any) => ({ ...p, qty: String(p.qty) })));
    try {
      const res = await createDo({ idempotencyKey: newKey(), scheduleId: target.scheduleId, deliveryId: target.id, expectedVersion: target.scheduleVersion, picks: chosen }).unwrap();
      message.success('Đã tạo DO');
      close();
      navigate('/delivery-orders/' + encodeURIComponent(res.id));
    } catch (e) { message.error(errText(e)); }
  }

  return (
    <div style={{ padding: 16 }}>
      <Typography.Title level={4}>Lịch giao hàng</Typography.Title>
      <Space style={{ marginBottom: 12 }} wrap>
        <span>Từ ngày <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} /></span>
        <span>Đến ngày <input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }} /></span>
        <Select allowClear placeholder="Trạng thái" style={{ width: 200 }} value={status} onChange={v => { setStatus(v); setPage(1); }}
          options={Object.entries(DELIVERY_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
      </Space>
      {query.error && <Alert type="error" message={errText(query.error)} style={{ marginBottom: 12 }} />}
      <Table
        rowKey="id" loading={query.isFetching} dataSource={query.data?.items ?? []}
        pagination={{ current: page, pageSize: 50, total: query.data?.total ?? 0, showSizeChanger: false, onChange: setPage }}
        columns={[
          { title: 'Ngày giao', render: (_: unknown, r: any) => fmtDate(r.plannedOn) },
          { title: 'Đơn bán', render: (_: unknown, r: any) => (hasPermission('sales_order:read') ? <Link to={`/sales-delivery/${encodeURIComponent(r.salesOrderId)}`}>{r.salesOrderId}</Link> : r.salesOrderId) },
          { title: 'Lần', dataIndex: 'seq' },
          { title: 'Người nhận', dataIndex: 'recipientName' },
          { title: 'Hàng cần lấy', render: (_: unknown, r: any) => (r.lines ?? []).map((l: any) => `${l.productName ?? ''}: ${l.qtyBase}`).join('; ') },
          { title: 'Trạng thái', render: (_: unknown, r: any) => <StatusTag map={DELIVERY_STATUS} value={r.status} /> },
          {
            title: 'Thao tác', render: (_: unknown, r: any) => {
              if (r.doId) return <Link to={`/delivery-orders/${encodeURIComponent(r.doId)}`}>Xem DO</Link>;
              if (r.status !== 'PLANNED') return null;
              if (!r.canCreateNow) return <span>Tạo DO từ {fmtDate(r.createDoFrom)}</span>;
              return hasPermission('delivery_order:create') ? <Button type="primary" size="small" onClick={() => { setUnit('carton'); setTarget(r); }}>Chọn vị trí và tạo DO</Button> : null;
            },
          },
        ]}
      />
      <Typography.Text type="secondary">Ngày hôm nay: {fmtDate(dayOf(new Date().toISOString()))}. Chỉ tạo được DO trước ngày giao tối đa 2 ngày.</Typography.Text>

      <Modal open={Boolean(target)} width={820} title="Chọn vị trí lấy hàng" okText="Tạo DO" cancelText="Đóng" okButtonProps={{ disabled: !allOk }}
        confirmLoading={createState.isLoading} onOk={make} onCancel={close}>
        <Space style={{ marginBottom: 8 }}>Đơn vị hiển thị và nhập:
          <Radio.Group value={unit} onChange={e => setUnit(e.target.value)}>
            <Radio.Button value="carton">{packagingName}</Radio.Button>
            <Radio.Button value="base">Viên</Radio.Button>
          </Radio.Group>
        </Space>
        {options.isFetching && <Typography.Text>Đang tải danh sách vị trí…</Typography.Text>}
        {options.error && <Alert type="error" message={errText(options.error)} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {lines.map(line => {
            const got = total(line);
            const ok = Math.abs(got - num(line.qtyBase)) < 1e-9;
            const lost = (line.current ?? []).filter((c: any) => !(line.selectable ?? []).some((s: any) => s.balanceId === c.balanceId));
            return (
              <Card key={line.soLineId} size="small" title={`${line.productName ?? ''} — lô ${line.lotCode ?? ''} — cần lấy ${show(line, line.qtyBase)} ${unitName(line)}`}>
                {lost.length > 0 && <Alert type="warning" showIcon style={{ marginBottom: 8 }} message={`Vị trí ${lost.map((c: any) => c.locationCode ?? '?').join(', ')} không còn chọn được (hết hàng, khóa kiểm kho hoặc không hợp lệ). Hãy chọn vị trí khác.`} />}
                <Table size="small" rowKey="balanceId" pagination={false} dataSource={line.selectable ?? []} locale={{ emptyText: 'Không có vị trí nào còn hàng của lô này' }} columns={[
                  { title: 'Vị trí', dataIndex: 'locationCode' },
                  { title: `Có thể lấy (${unitName(line)})`, render: (_: unknown, s: any) => show(line, s.availableQtyBase) },
                  { title: 'Đang giữ cho lần giao này', render: (_: unknown, s: any) => (num(s.currentQtyBase) > 0 ? show(line, s.currentQtyBase) : '—') },
                  { title: 'Nhập từ', render: (_: unknown, s: any) => fmtDate(s.firstReceivedAt) },
                  {
                    title: `Lấy (${unitName(line)})`, render: (_: unknown, s: any) => {
                      const key = pickKey(line.soLineId, s.balanceId);
                      return (
                        <InputNumber stringMode min="0" max={show(line, s.availableQtyBase)} value={picks[key] ? show(line, picks[key]) : undefined}
                          onChange={v => setPicks({ ...picks, [key]: v === null || v === '' ? '' : trimNum(num(v) * factorOf(line)) })} />
                      );
                    },
                  },
                ]} />
                <Typography.Text type={ok ? 'success' : 'danger'}>Đã chọn {show(line, got)} / {show(line, line.qtyBase)} {unitName(line)} ({trimNum(got)} / {line.qtyBase} viên){ok ? '' : ' — cần chọn đủ đúng số lượng'}</Typography.Text>
                {(line.held ?? []).length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <Typography.Text type="secondary">Có hàng nhưng đang được giữ cho đơn khác (chỉ xem):</Typography.Text>
                    {(line.held ?? []).map((h: any) => (
                      <div key={h.balanceId}>{h.locationCode}: giữ {show(line, h.heldQtyBase)} {unitName(line)} — {(h.orders ?? []).map((o: any) => `${o.soDocumentNo ?? o.documentType} (${show(line, o.qtyBase)})`).join(', ')}</div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
