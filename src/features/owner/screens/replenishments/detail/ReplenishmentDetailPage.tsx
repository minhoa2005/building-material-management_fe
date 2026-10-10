import React, { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Table, message } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type { ReplenishmentItem, ReplenishmentOrder } from '@features/owner/ownerTypes';

export const ReplenishmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<ReplenishmentOrder | undefined>(() => {
    return id ? ownerStore.getReplenishmentById(id) : undefined;
  });

  // Approved quantities state: item.id -> number
  const [approvedQtys, setApprovedQtys] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    if (order) {
      order.items.forEach((item) => {
        initial[item.id] = item.approvedQty ?? item.requestedQty;
      });
    }
    return initial;
  });

  const [notes, setNotes] = useState('');
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Total financial outlay estimate
  const estimatedCost = useMemo(() => {
    if (!order) return 0;
    const avgCostPerBox = 175000 * 1.44; // ~ 252,000 VND/hộp
    return order.items.reduce((acc, item) => {
      const qty = approvedQtys[item.id] ?? item.requestedQty;
      return acc + qty * avgCostPerBox;
    }, 0);
  }, [order, approvedQtys]);

  const isPending = order?.status === 'pending';

  const handleFillAllSuggested = useCallback(() => {
    if (!order) return;
    const filled: Record<string, number> = {};
    order.items.forEach((item) => {
      filled[item.id] = item.requestedQty;
    });
    setApprovedQtys(filled);
    message.success('Đã áp dụng số lượng đề xuất cho tất cả các dòng hàng!');
  }, [order]);

  const handleConfirmApprove = useCallback(() => {
    if (!id || !order) return;
    ownerStore.approveReplenishment(id, notes.trim(), approvedQtys);
    const updated = ownerStore.getReplenishmentById(id);
    setOrder(updated ? { ...updated } : undefined);
    setApproveModalOpen(false);
    message.success(`Đã phê duyệt thành công yêu cầu ${order.code}!`);
  }, [id, order, notes, approvedQtys]);

  const handleConfirmReject = useCallback(() => {
    if (!id || !order) return;
    if (!rejectionReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu bổ sung hàng!');
      return;
    }
    ownerStore.rejectReplenishment(id, rejectionReason.trim());
    const updated = ownerStore.getReplenishmentById(id);
    setOrder(updated ? { ...updated } : undefined);
    setRejectModalOpen(false);
    message.warning(`Đã từ chối yêu cầu ${order.code}`);
  }, [id, order, rejectionReason]);

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

  const columns: ColumnsType<ReplenishmentItem> = useMemo(() => [
    {
      title: 'Mã SP (SKU)',
      dataIndex: 'productSku',
      key: 'productSku',
      width: 150,
      render: (sku: string) => <span className="font-mono font-bold text-brand">{sku}</span>,
    },
    {
      title: 'Tên Mặt Hàng',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string, r) => (
        <div>
          <span className="font-semibold text-text-main">{name}</span>
          <span className="block text-[11px] text-text-muted">Đơn vị quản lý: {r.unit} (Xuất nguyên hộp)</span>
        </div>
      ),
    },
    {
      title: 'Tồn Kho An Toàn',
      key: 'stockBuffer',
      width: 220,
      render: (_, r) => {
        const isCritical = r.currentStockSqm < r.minStockSqm * 0.5;
        const isLow = r.currentStockSqm < r.minStockSqm;
        const totalAfter = r.currentStockSqm + (approvedQtys[r.id] || r.requestedQty) * 1.44;

        return (
          <div className="space-y-1 text-xs">
            <div className="flex justify-between items-center">
              <span className={isCritical ? 'font-bold text-status-error' : isLow ? 'font-semibold text-text-main' : 'text-text-muted'}>
                Tồn: <strong>{r.currentStockSqm} m²</strong> / Min: {r.minStockSqm} m²
              </span>
              {isCritical && (
                <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-status-error/10 text-status-error">
                  Báo động
                </span>
              )}
            </div>

            {/* Visual Buffer Bar */}
            <div className="h-2 w-full rounded-full bg-border-divider overflow-hidden flex">
              <div
                className={`h-full ${isCritical ? 'bg-status-error' : 'bg-brand'}`}
                style={{ width: `${Math.min(100, Math.round((r.currentStockSqm / r.minStockSqm) * 100))}%` }}
                title="Tồn hiện tại"
              />
              <div
                className="h-full bg-brand-light"
                style={{ width: `${Math.min(100, Math.round(((totalAfter - r.currentStockSqm) / r.minStockSqm) * 100))}%` }}
                title="Bổ sung sau khi duyệt"
              />
            </div>
            <div className="text-[10px] text-text-muted">
              Đang về: {r.incomingPOQty} hộp &bull; Sau nhập: ≈ {Math.round(totalAfter)} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Bán TB 30 Ngày',
      dataIndex: 'avgSale30Days',
      key: 'avgSale30Days',
      width: 140,
      render: (val: number) => (
        <div>
          <span className="font-semibold text-text-main">{val} m²/tháng</span>
          <span className="block text-[10px] text-text-muted">Tốc độ xuất đều</span>
        </div>
      ),
    },
    {
      title: 'SL Đề Xuất (Kho)',
      dataIndex: 'requestedQty',
      key: 'requestedQty',
      width: 130,
      render: (val: number, r) => (
        <div>
          <span className="font-bold text-text-main text-sm">{val}</span> {r.unit}
          <span className="block text-[10px] text-text-muted">≈ {Math.round(val * 1.44)} m²</span>
        </div>
      ),
    },
    {
      title: 'SL Duyệt (Store Owner)',
      key: 'approvedQty',
      width: 160,
      render: (_, record) => {
        if (!isPending) {
          return (
            <div>
              <span className="font-bold text-brand font-mono text-base">
                {record.approvedQty ?? record.requestedQty}
              </span>{' '}
              <span className="text-xs text-text-muted">{record.unit}</span>
            </div>
          );
        }
        return (
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              value={approvedQtys[record.id] ?? record.requestedQty}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (val < 0) return;
                if (val > record.requestedQty * 1.5) {
                  message.warning('Số lượng duyệt cao hơn 150% đề xuất!');
                }
                setApprovedQtys((prev) => ({ ...prev, [record.id]: val }));
              }}
              className="w-24 font-mono font-bold"
            />
            <span className="text-xs text-text-muted">{record.unit}</span>
          </div>
        );
      },
    },
  ], [approvedQtys, isPending]);

  if (!order) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy yêu cầu bổ sung</h2>
        <Button variant="primary" onClick={() => navigate('/replenishments')}>
          Về danh sách yêu cầu
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/replenishments')}
          leftIcon={<ArrowLeftOutlined />}
        >
          Quay lại danh sách bổ sung
        </Button>
        <span className="text-xs text-text-muted">Phê duyệt bổ sung hàng</span>
      </div>

      {/* Header Info Card */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-extrabold text-brand bg-brand-light px-2.5 py-0.5 rounded">
                {order.code}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-semibold rounded ${
                  order.status === 'pending'
                    ? 'bg-brand-light text-brand'
                    : order.status === 'approved'
                    ? 'bg-status-success/10 text-status-success'
                    : 'bg-status-error/10 text-status-error'
                }`}
              >
                {order.status === 'pending'
                  ? 'Chờ Chủ cửa hàng duyệt'
                  : order.status === 'approved'
                  ? 'Đã duyệt'
                  : 'Từ chối'}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-black text-text-main">
              Chi Tiết Yêu Cầu Bổ Sung Hàng &bull; {order.warehouseName}
            </h1>
            <p className="text-xs text-text-muted">
              Tạo lúc: {order.createdAt} &bull; Người tạo: <strong>{order.createdBy}</strong> &bull; Chờ duyệt:{' '}
              <strong className={order.daysPending > 2 ? 'text-status-error' : 'text-text-main'}>
                {order.daysPending} ngày
              </strong>
            </p>
          </div>

          {/* Quyền phê duyệt độc quyền */}
          {isPending && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ThunderboltOutlined />}
                onClick={handleFillAllSuggested}
                title="Điền nhanh toàn bộ số lượng theo đề xuất của thủ kho"
              >
                Duyệt toàn bộ đề xuất
              </Button>
              <Button
                variant="danger-outline"
                size="sm"
                leftIcon={<CloseCircleOutlined />}
                onClick={() => setRejectModalOpen(true)}
              >
                Từ chối
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<CheckCircleOutlined />}
                onClick={() => setApproveModalOpen(true)}
              >
                Phê duyệt
              </Button>
            </div>
          )}
        </div>

        {/* 4 Thẻ chỉ số tổng hợp */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3">
            <span className="text-[11px] font-semibold uppercase text-text-muted">Tổng danh mục SKU</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-brand font-mono">{order.items.length}</span>
              <span className="text-xs text-text-muted">mã gạch</span>
            </div>
            <span className="text-[11px] text-text-secondary block mt-0.5">Xuất nguyên hộp tiêu chuẩn</span>
          </div>

          <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3">
            <span className="text-[11px] font-semibold uppercase text-text-muted">Tổng số hộp đề xuất</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-text-main font-mono">
                {order.items.reduce((acc, i) => acc + (approvedQtys[i.id] ?? i.requestedQty), 0)}
              </span>
              <span className="text-xs text-text-muted">hộp</span>
            </div>
            <span className="text-[11px] text-text-secondary block mt-0.5">Khối lượng vận chuyển xe tải</span>
          </div>

          <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3">
            <span className="text-[11px] font-semibold uppercase text-text-muted">Diện tích quy đổi</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-brand font-mono">
                {Number(
                  order.items
                    .reduce((acc, i) => acc + (approvedQtys[i.id] ?? i.requestedQty) * (i.sqmPerBox || 1.44), 0)
                    .toFixed(1),
                )}
              </span>
              <span className="text-xs text-text-muted">m²</span>
            </div>
            <span className="text-[11px] text-text-secondary block mt-0.5">Tiêu chuẩn lát nền công trình</span>
          </div>

          <div className="rounded-xl border border-border-divider bg-bg-neutral/40 p-3">
            <span className="text-[11px] font-semibold uppercase text-text-muted">Dự toán ngân sách chi</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-brand font-mono truncate">{formatVND(estimatedCost)}</span>
            </div>
            <span className="text-[11px] text-text-secondary block mt-0.5">Chuyển Kế toán lập PO nhà máy</span>
          </div>
        </div>

        {order.notes && (
          <div className="mt-3 bg-white p-3 rounded-lg border border-border-divider text-xs">
            <span className="font-semibold text-text-main block">Ghi chú từ kho:</span>
            <span className="text-text-secondary">{order.notes}</span>
          </div>
        )}

        {order.rejectionReason && (
          <div className="mt-3 bg-status-error/10 p-3 rounded-lg border border-status-error/20 text-xs">
            <span className="font-semibold text-status-error block">Lý do từ chối:</span>
            <span className="text-status-error">{order.rejectionReason}</span>
          </div>
        )}
      </Card>

      {/* Dòng hàng tham chiếu */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-4 border-b border-border-divider flex justify-between items-center">
          <div>
            <h2 className="text-sm font-bold uppercase text-text-main">
              Bảng Tham Chiếu &amp; Quyết Định Số Lượng Duyệt
            </h2>
            <p className="text-[11px] text-text-muted">
              Chủ cửa hàng có thể chỉnh sửa số lượng duyệt trên từng dòng (nhập 0 nghĩa là loại bỏ dòng khỏi đơn PO).
            </p>
          </div>
          <span className="text-xs font-semibold text-brand">{order.items.length} SKU gạch</span>
        </div>

        <Table<ReplenishmentItem>
          columns={columns}
          dataSource={order.items}
          rowKey="id"
          pagination={false}
        />
      </Card>

      {/* Modal Approve */}
      <Dialog
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Xác nhận phê duyệt yêu cầu bổ sung hàng"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmApprove}>
              Xác nhận duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Sau khi duyệt, phiếu yêu cầu sẽ chuyển sang trạng thái <strong>Đã duyệt</strong> và bàn giao cho Kế toán lập PO đặt hàng nhà cung cấp.
          </p>
          <div className="p-2.5 rounded bg-bg-neutral-pill border border-border-divider flex justify-between items-center">
            <span>Ngân sách dự chi:</span>
            <strong className="text-brand font-mono text-sm">{formatVND(estimatedCost)}</strong>
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú phê duyệt (tuỳ chọn):</label>
            <Input.TextArea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Đã duyệt số lượng tối thiểu để đón lô gạch mới từ Prime..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal Reject */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối yêu cầu bổ sung hàng"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để thông báo lại cho thủ kho yêu cầu.
          </p>
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="VD: Kho phụ vẫn còn tồn đủ để điều chuyển; hoặc đang chuẩn bị chốt hợp đồng giá mới..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};
