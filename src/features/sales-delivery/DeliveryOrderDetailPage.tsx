/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Input, InputNumber, Modal, Popconfirm, Radio, Space, Table, Typography } from 'antd';
import { message } from '@shared/ui';
import { hasPermission } from '@shared/hooks/useCurrentRole';
import { useSdAlternativesQuery, useSdConfirmHandoverMutation, useSdConfirmIssueMutation, useSdDeliveryOrderQuery, useSdReportIssueMutation } from './api';
import { DO_STATUS, StatusTag, errText, fmtDate, fmtDateTime, newKey, num, trimNum } from './helpers';

const SHOW_REPORT_BUTTON = false;

export function DeliveryOrderDetailPage() {
  const { id = '' } = useParams();
  const query = useSdDeliveryOrderQuery(id);
  const [confirmIssue, issueState] = useSdConfirmIssueMutation();
  const [confirmHandover, handoverState] = useSdConfirmHandoverMutation();
  const [reportIssue, reportState] = useSdReportIssueMutation();
  const [line, setLine] = useState<any>(null);
  const [kind, setKind] = useState<'SHORTAGE' | 'DAMAGED'>('SHORTAGE');
  const [shortQty, setShortQty] = useState('');
  const [reason, setReason] = useState('');
  const [picks, setPicks] = useState<Record<string, string>>({});
  const doc = query.data;
  const qtyValid = num(shortQty) > 0 && line && num(shortQty) <= num(line.qtyBase);
  const alt = useSdAlternativesQuery({ id, lineId: line?.id ?? '', shortQty: shortQty || undefined }, { skip: !line || !qtyValid });
  const pickedTotal = Object.values(picks).reduce((n, q) => n + num(q), 0);

  function openReport(item: any) {
    setLine(item); setKind('SHORTAGE'); setShortQty(String(item.qtyBase)); setReason(''); setPicks({});
  }

  async function run(action: 'issue' | 'handover') {
    try {
      const body = { idempotencyKey: newKey(), expectedVersion: doc.version };
      if (action === 'issue') await confirmIssue({ id, body }).unwrap(); else await confirmHandover({ id, body }).unwrap();
      message.success(action === 'issue' ? 'Đã xác nhận hàng ra khỏi kho, tồn đã được trừ' : 'Đã xác nhận nhân viên vận chuyển lấy hàng');
    } catch (e) { message.error(errText(e)); }
  }

  async function submitReport() {
    if (!qtyValid) { message.error('Số lượng thiếu/hỏng không hợp lệ'); return; }
    if (!reason.trim()) { message.error('Nhập lý do'); return; }
    if (pickedTotal > 0 && Math.abs(pickedTotal - num(shortQty)) > 1e-9) { message.error(`Lấy bù phải đủ ${shortQty} (đang chọn ${trimNum(pickedTotal)}), hoặc bỏ chọn để DO tạm dừng`); return; }
    try {
      await reportIssue({
        id, body: {
          idempotencyKey: newKey(), expectedVersion: doc.version, lineId: line.id, kind, shortQty: String(shortQty), reason: reason.trim(),
          picks: Object.entries(picks).filter(([, q]) => num(q) > 0).map(([balanceId, qty]) => ({ balanceId, qty: String(qty) })),
        }
      }).unwrap();
      message.success('Đã ghi nhận báo cáo. Trạng thái DO được cập nhật bên dưới.');
      setLine(null);
    } catch (e) { message.error(errText(e)); }
  }

  if (query.isLoading) return <div style={{ padding: 16 }}>Đang tải…</div>;
  if (query.error || !doc) return <div style={{ padding: 16 }}><Alert type="error" message={errText(query.error) || 'Không tìm thấy DO'} /></div>;
  const items: any[] = doc.items ?? [];
  const reports: any[] = doc.issueReports ?? [];

  return (
    <div style={{ padding: 16 }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
        <Space>
          <Link to="/delivery-orders">← Danh sách DO</Link>
          <Typography.Title level={4} style={{ margin: 0 }}>{doc.documentNo}</Typography.Title>
          <StatusTag map={DO_STATUS} value={doc.workflowStatus} />
        </Space>
        <Space wrap>
          {doc.workflowStatus === 'CREATED' && hasPermission('delivery_order:confirm_issue') && (
            <Popconfirm title="Xác nhận hàng đã ra khỏi kho? Tồn sẽ bị trừ." okText="Xác nhận" cancelText="Đóng" onConfirm={() => run('issue')}>
              <Button type="primary" loading={issueState.isLoading}>Xác nhận hàng ra khỏi kho</Button>
            </Popconfirm>
          )}
          {doc.workflowStatus === 'ISSUED' && hasPermission('delivery_order:confirm_handover') && (
            <Popconfirm title="Xác nhận nhân viên vận chuyển đã lấy hàng?" okText="Xác nhận" cancelText="Đóng" onConfirm={() => run('handover')}>
              <Button type="primary" loading={handoverState.isLoading}>Xác nhận vận chuyển đã lấy hàng</Button>
            </Popconfirm>
          )}
        </Space>
      </Space>

      {doc.workflowStatus === 'ON_HOLD' && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="DO đang tạm dừng, chờ sales xử lý (giảm số lượng, lùi ngày, đổi lô, hủy hoặc giữ lại hàng). Chưa xuất kho được." />}

      <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }} items={[
        { key: 'd', label: 'Ngày giao', children: fmtDate(doc.header?.plannedOn) },
        { key: 'r', label: 'Người nhận', children: doc.header?.recipientName ?? '—' },
        { key: 'p', label: 'Điện thoại', children: doc.header?.recipientPhone ?? '—' },
        { key: 'a', label: 'Địa chỉ', children: doc.header?.deliveryAddress ?? '—' },
        { key: 'so', label: 'Đơn bán', children: doc.header?.salesOrderId ? (hasPermission('sales_order:read') ? <Link to={`/sales-delivery/${encodeURIComponent(doc.header.salesOrderId)}`}>{doc.header.salesOrderId}</Link> : doc.header.salesOrderId) : '—' },
        { key: 'i', label: 'Xuất kho lúc', children: fmtDateTime(doc.header?.issuedAt) },
      ]} />

      <Typography.Title level={5}>Hàng cần lấy</Typography.Title>
      <Table size="small" rowKey={(r: any) => String(r.id ?? r._id)} pagination={false} dataSource={items} style={{ marginBottom: 16 }} columns={[
        { title: '#', dataIndex: 'lineNo', width: 50 },
        { title: 'Sản phẩm', dataIndex: 'productNameSnapshot' },
        { title: 'Vị trí lấy', render: (_: unknown, r: any) => r.details?.locationCode ?? '—' },
        { title: 'Số lượng (đơn vị gốc)', dataIndex: 'qtyBase' },
        {
          title: 'Thao tác', render: (_: unknown, r: any) => (SHOW_REPORT_BUTTON && doc.workflowStatus === 'CREATED' && hasPermission('delivery_order:report_issue')
            ? <Button size="small" onClick={() => openReport(r)}>Báo cáo thiếu/hỏng</Button> : null),
        },
      ]} />

      {reports.length > 0 && (
        <>
          <Typography.Title level={5}>Báo cáo vấn đề</Typography.Title>
          <Table size="small" rowKey={(r: any) => String(r.id)} pagination={false} dataSource={reports} columns={[
            { title: 'Lúc', render: (_: unknown, r: any) => fmtDateTime(r.reportedAt) },
            { title: 'Loại', render: (_: unknown, r: any) => (r.kind === 'SHORTAGE' ? 'Thiếu' : 'Hỏng') },
            { title: 'Vị trí', dataIndex: 'locationCode' },
            { title: 'Số lượng', dataIndex: 'shortQtyBase' },
            { title: 'Lấy bù', render: (_: unknown, r: any) => (r.picks ?? []).map((p: any) => `${p.locationCode}: ${p.qtyBase}`).join(' · ') || '—' },
            { title: 'Còn thiếu', dataIndex: 'shortfallQtyBase' },
            { title: 'Lý do', dataIndex: 'reason' },
            { title: 'Trạng thái', render: (_: unknown, r: any) => (r.status === 'OPEN' ? 'Chờ sales xử lý' : 'Đã đóng') },
          ]} />
        </>
      )}

      <Modal open={Boolean(line)} width={780} title="Báo cáo hàng thiếu / hỏng" okText="Gửi báo cáo" cancelText="Đóng" confirmLoading={reportState.isLoading} onOk={submitReport} onCancel={() => setLine(null)}>
        {line && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Typography.Text>{line.productNameSnapshot} — vị trí {line.details?.locationCode ?? '—'} — cần lấy {line.qtyBase}</Typography.Text>
            <Radio.Group value={kind} onChange={e => setKind(e.target.value)}>
              <Radio value="SHORTAGE">Thiếu hàng (ghi điều chỉnh tồn)</Radio>
              <Radio value="DAMAGED">Hàng hỏng (chuyển sang tồn hỏng)</Radio>
            </Radio.Group>
            <Space>Số lượng thiếu/hỏng
              <InputNumber stringMode min="0" max={String(line.qtyBase)} value={shortQty} onChange={v => { setShortQty(String(v ?? '')); setPicks({}); }} />
            </Space>
            <Input.TextArea rows={2} placeholder="Lý do (bắt buộc)" value={reason} onChange={e => setReason(e.target.value)} />
            {!qtyValid && <Alert type="error" message={`Số lượng phải lớn hơn 0 và không vượt ${line.qtyBase}`} />}
            {qtyValid && alt.error && <Alert type="error" message={errText(alt.error)} />}
            {qtyValid && alt.data && (
              <>
                <Typography.Text strong>Lấy bù từ vị trí khác trong cùng kho (chọn đủ {shortQty}, hoặc để trống để DO tạm dừng)</Typography.Text>
                <Table size="small" rowKey="balanceId" pagination={false} loading={alt.isFetching} dataSource={alt.data.selectable ?? []} locale={{ emptyText: 'Không còn vị trí trống nào có hàng của lô này' }} columns={[
                  { title: 'Vị trí', dataIndex: 'locationCode' },
                  { title: 'Còn trống', dataIndex: 'availableQtyBase' },
                  { title: 'Nhập từ', render: (_: unknown, r: any) => fmtDate(r.firstReceivedAt) },
                  {
                    title: 'Lấy bù', render: (_: unknown, r: any) => (
                      <InputNumber stringMode min="0" max={String(r.availableQtyBase)} value={picks[r.balanceId]} onChange={v => setPicks({ ...picks, [r.balanceId]: String(v ?? '') })} />
                    ),
                  },
                ]} />
                <Typography.Text>Đã chọn: {trimNum(pickedTotal)} / {shortQty}{pickedTotal === 0 ? ' — không chọn: DO sẽ tạm dừng' : ''}</Typography.Text>
                {(alt.data.held ?? []).length > 0 && (
                  <Card size="small" title="Vị trí có hàng nhưng đang được giữ cho đơn khác (chỉ xem)">
                    {(alt.data.held ?? []).map((h: any) => (
                      <div key={h.balanceId}>{h.locationCode}: giữ {h.heldQtyBase} — {(h.orders ?? []).map((o: any) => `${o.soDocumentNo ?? o.documentType} (${o.qtyBase})`).join(', ')}</div>
                    ))}
                  </Card>
                )}
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
