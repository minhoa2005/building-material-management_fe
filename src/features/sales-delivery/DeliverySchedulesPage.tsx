/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Select, Space, Table, Typography } from 'antd';
import { message } from '@shared/ui';
import { hasPermission } from '@shared/hooks/useCurrentRole';
import { useSdCreateDoMutation, useSdSchedulesQuery } from './api';
import { DELIVERY_STATUS, StatusTag, dayOf, endOfDayIsoVn, errText, fmtDate, newKey, toIsoVn, todayVn } from './helpers';

export function DeliverySchedulesPage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState(todayVn());
  const [to, setTo] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const query = useSdSchedulesQuery({ page, limit: 50, status, from: from ? toIsoVn(from) : undefined, to: to ? endOfDayIsoVn(to) : undefined });
  const [createDo, createState] = useSdCreateDoMutation();
  const [busy, setBusy] = useState('');

  async function make(row: any) {
    setBusy(row.id);
    try {
      const res = await createDo({ idempotencyKey: newKey(), scheduleId: row.scheduleId, deliveryId: row.id, expectedVersion: row.scheduleVersion }).unwrap();
      message.success('Đã tạo DO');
      navigate('/delivery-orders/' + encodeURIComponent(res.id));
    } catch (e) { message.error(errText(e)); } finally { setBusy(''); }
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
              return hasPermission('delivery_order:create')
                ? <Button type="primary" size="small" loading={busy === r.id && createState.isLoading} onClick={() => make(r)}>Tạo DO</Button> : null;
            },
          },
        ]}
      />
      <Typography.Text type="secondary">Ngày hôm nay: {fmtDate(dayOf(new Date().toISOString()))}. Chỉ tạo được DO trước ngày giao tối đa 2 ngày.</Typography.Text>
    </div>
  );
}
