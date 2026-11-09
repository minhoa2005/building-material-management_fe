import React, { useState } from 'react';
import { ExclamationCircleOutlined, StopOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Input, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { formatCurrency } from '@shared/lib/format';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import type { SupplierPartner } from '@features/suppliers/types';

export interface SupplierDeactivateModalProps {
  open: boolean;
  onClose: () => void;
  supplier: SupplierPartner;
  blockingOrders: PurchaseOrder[];
  onConfirmDeactivate: (reason: string) => void;
  onConfirmReactivate: () => void;
}

export const SupplierDeactivateModal: React.FC<SupplierDeactivateModalProps> = ({
  open,
  onClose,
  supplier,
  blockingOrders,
  onConfirmDeactivate,
  onConfirmReactivate,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const isSuspended = supplier.status === 'suspended';
  const hasBlockingOrders = blockingOrders.length > 0;

  const handleDeactivate = () => {
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do tạm dừng hợp tác với nhà cung cấp');
      return;
    }
    setError('');
    onConfirmDeactivate(reason.trim());
    setReason('');
  };

  const handleReactivate = () => {
    onConfirmReactivate();
  };

  const columns: ColumnsType<PurchaseOrder> = [
    {
      title: 'Mã Đơn PO',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Ngày Đặt',
      dataIndex: 'orderedAt',
      key: 'orderedAt',
      width: 120,
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (st: PurchaseOrder['status']) => (
        <Tag className="rounded-full bg-status-warning/10 text-status-warning border-status-warning/30 text-xs">
          {st === 'sent' ? 'Đã gửi NCC' : 'NCC đã xác nhận'}
        </Tag>
      ),
    },
    {
      title: 'Tổng Giá Trị',
      key: 'total',
      align: 'right',
      render: (_, r) => {
        const total = r.items.reduce(
          (sum, i) => sum + i.qtyBoxes * i.sqmPerBox * i.unitPrice,
          0,
        );
        return <span className="font-mono font-semibold">{formatCurrency(total)}</span>;
      },
    },
  ];

  // 1. Case Reactivate: When supplier is currently suspended
  if (isSuspended) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Kích hoạt lại quan hệ hợp tác"
        icon={<ExclamationCircleOutlined className="text-status-success" />}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button variant="primary" onClick={handleReactivate}>
              Xác nhận kích hoạt
            </Button>
          </div>
        }
      >
        <p className="text-xs text-text-secondary py-2">
          Bạn có chắc chắn muốn kích hoạt lại hợp tác với nhà cung cấp{' '}
          <strong className="text-text-main">{supplier.name}</strong> ({supplier.code})? Nhà cung
          cấp này sẽ có thể tiếp tục nhận đơn mua hàng (PO).
        </p>
      </Dialog>
    );
  }

  // 2. Case Blocked by Active POs (UC-22 Rule)
  if (hasBlockingOrders) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Không thể ngừng hợp tác với nhà cung cấp"
        icon={<StopOutlined className="text-status-error" />}
        width={580}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button variant="primary" onClick={onClose}>
              Đã hiểu
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Alert
            type="error"
            message="Không thể tạm dừng hợp tác"
            description={
              <span>
                Nhà cung cấp <strong>{supplier.name}</strong> hiện còn{' '}
                <strong>{blockingOrders.length} đơn mua hàng</strong> đang trong trạng thái xử lý (
                <em>Đã gửi NCC</em> hoặc <em>NCC đã xác nhận</em>). Không thể tạm dừng hợp tác cho
                đến khi các đơn hàng này hoàn tất nhập kho hoặc bị huỷ bỏ.
              </span>
            }
          />

          <div>
            <span className="text-xs font-semibold text-text-main block mb-2">
              Danh sách đơn mua hàng đang vướng:
            </span>
            <Table<PurchaseOrder>
              columns={columns}
              dataSource={blockingOrders}
              rowKey="id"
              pagination={false}
              size="small"
              className="border border-border-divider rounded-lg"
            />
          </div>
        </div>
      </Dialog>
    );
  }

  // 3. Case Safe to Deactivate with Reason Prompt
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tạm dừng hợp tác với nhà cung cấp"
      icon={<ExclamationCircleOutlined className="text-status-warning" />}
      footer={
        <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
          <Button variant="outline" onClick={onClose}>
            Huỷ bỏ
          </Button>
          <Button variant="danger" onClick={handleDeactivate}>
            Xác nhận tạm dừng
          </Button>
        </div>
      }
    >
      <div className="space-y-3 py-2">
        <p className="text-xs text-text-secondary">
          Bạn đang tạm dừng hợp tác với nhà cung cấp{' '}
          <strong className="text-text-main">{supplier.name}</strong> ({supplier.code}). Vui lòng
          nhập lý do tạm dừng để lưu trữ hồ sơ đối tác.
        </p>

        <div>
          <label className="block text-xs font-semibold text-text-main mb-1">
            Lý do tạm dừng hợp tác <span className="text-status-error">*</span>
          </label>
          <Input.TextArea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            status={error ? 'error' : undefined}
            placeholder="VD: Tỉ lệ mẻ cạnh khi giao hàng cao, tạm dừng nhập tháng 10 để đánh giá lại chất lượng..."
            className="w-full text-xs"
          />
          {error && <span className="text-xs text-status-error block mt-1">{error}</span>}
        </div>
      </div>
    </Dialog>
  );
};


