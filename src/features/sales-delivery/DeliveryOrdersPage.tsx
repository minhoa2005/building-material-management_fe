/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { useSdDeliveryOrdersQuery } from './api';
import { DO_STATUS, StatusTag, errText, fmtDate } from './helpers';

export function DeliveryOrdersPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const query = useSdDeliveryOrdersQuery({ page, q, status });
  return (
    <div style={{ padding: 16 }}>
      <Typography.Title level={4}>Lệnh giao hàng (DO)</Typography.Title>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search allowClear placeholder="Tìm theo số DO" style={{ width: 240 }} onSearch={v => { setQ(v); setPage(1); }} />
        <Select allowClear placeholder="Trạng thái" style={{ width: 200 }} value={status} onChange={v => { setStatus(v); setPage(1); }}
          options={Object.entries(DO_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
      </Space>
      {query.error && <Alert type="error" message={errText(query.error)} style={{ marginBottom: 12 }} />}
      <Table
        rowKey={(r: any) => r.id ?? r._id} loading={query.isFetching} dataSource={query.data?.items ?? []}
        pagination={{ current: page, pageSize: 20, total: query.data?.total ?? 0, showSizeChanger: false, onChange: setPage }}
        columns={[
          { title: 'Số DO', dataIndex: 'documentNo', render: (v: string, r: any) => <Link to={`/delivery-orders/${encodeURIComponent(r.id ?? r._id)}`}>{v}</Link> },
          { title: 'Ngày giao', render: (_: unknown, r: any) => fmtDate(r.header?.plannedOn) },
          { title: 'Người nhận', render: (_: unknown, r: any) => r.header?.recipientName ?? '—' },
          { title: 'Trạng thái', render: (_: unknown, r: any) => <StatusTag map={DO_STATUS} value={r.workflowStatus} /> },
          { title: 'Vấn đề chưa xử lý', render: (_: unknown, r: any) => { const n = (r.issueReports ?? []).filter((x: any) => x.status === 'OPEN').length; return n ? <Tag color="orange">{n}</Tag> : null; } },
        ]}
      />
    </div>
  );
}
