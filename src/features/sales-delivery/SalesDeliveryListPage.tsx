/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { hasPermission } from '@shared/hooks/useCurrentRole';
import { useSdOrdersQuery } from './api';
import { SO_STATUS, StatusTag, errText, fmtDate } from './helpers';

export function SalesDeliveryListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string | undefined>();
  const query = useSdOrdersQuery({ page, q, status });
  return (
    <div style={{ padding: 16 }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>Đơn bán và lịch giao</Typography.Title>
        {hasPermission('sales_order:create') && <Button type="primary" onClick={() => navigate('/sales-delivery/create')}>Tạo đơn bán</Button>}
      </Space>
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search allowClear placeholder="Tìm theo số đơn" style={{ width: 240 }} onSearch={v => { setQ(v); setPage(1); }} />
        <Select allowClear placeholder="Trạng thái" style={{ width: 180 }} value={status} onChange={v => { setStatus(v); setPage(1); }}
          options={Object.entries(SO_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
      </Space>
      {query.error && <Alert type="error" message={errText(query.error)} style={{ marginBottom: 12 }} />}
      <Table
        rowKey={(r: any) => r.id ?? r._id} loading={query.isFetching} dataSource={query.data?.items ?? []}
        pagination={{ current: page, pageSize: 20, total: query.data?.total ?? 0, showSizeChanger: false, onChange: setPage }}
        columns={[
          { title: 'Số đơn', dataIndex: 'documentNo', render: (v: string, r: any) => <Link to={`/sales-delivery/${encodeURIComponent(r.id ?? r._id)}`}>{v}</Link> },
          { title: 'Khách hàng', render: (_: unknown, r: any) => r.header?.customerName ?? '—' },
          { title: 'Điện thoại', render: (_: unknown, r: any) => r.header?.customerPhone ?? '—' },
          { title: 'Cần hàng ngày', render: (_: unknown, r: any) => fmtDate(r.header?.neededOn) },
          { title: 'Trạng thái', render: (_: unknown, r: any) => <StatusTag map={SO_STATUS} value={r.workflowStatus} /> },
          { title: 'Số lần giao', dataIndex: 'deliveryCount' },
          { title: 'Lần giao cuối', render: (_: unknown, r: any) => fmtDate(r.latestPlannedOn) },
          { title: 'Cảnh báo', render: (_: unknown, r: any) => (r.hasOnHoldDo ? <Tag color="orange">Có DO tạm dừng</Tag> : null) },
        ]}
      />
    </div>
  );
}
