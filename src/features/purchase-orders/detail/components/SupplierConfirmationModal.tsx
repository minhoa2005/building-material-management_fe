import React, { useState, useMemo } from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Dialog, Form, Input, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { PurchaseOrder, PurchaseOrderItem } from '@features/purchase-orders/purchaseOrderTypes';

export interface SupplierConfirmationModalProps {
  open: boolean;
  order: PurchaseOrder;
  onClose: () => void;
  onConfirm: (data: {
    confirmedAt: string;
    confirmedDeliveryDate: string;
    confirmedQuantities: Record<string, number>;
    notes?: string;
    discrepancyReason?: string;
  }) => void;
}

export const SupplierConfirmationModal: React.FC<SupplierConfirmationModalProps> = ({
  open,
  order,
  onClose,
  onConfirm,
}) => {
  const today = new Date().toLocaleDateString('sv-SE');
  const [confirmedAt, setConfirmedAt] = useState(today);
  const [confirmedDeliveryDate, setConfirmedDeliveryDate] = useState(order.expectedDeliveryDate);
  const [confirmedQtys, setConfirmedQtys] = useState<Record<string, number>>(() => {
    return Object.fromEntries(order.items.map((i) => [i.id, i.qtyBoxes]));
  });
  const [notes, setNotes] = useState('');
  const [discrepancyReason, setDiscrepancyReason] = useState('');
  const [errors, setErrors] = useState<{ confirmedAt?: string; confirmedDeliveryDate?: string; discrepancyReason?: string }>({});

  // Check if any line has confirmed < ordered
  const hasDiscrepancy = useMemo(() => {
    return order.items.some((item) => {
      const confirmed = confirmedQtys[item.id] ?? item.qtyBoxes;
      return confirmed < item.qtyBoxes;
    });
  }, [order.items, confirmedQtys]);

  const totalDiscrepancyBoxes = useMemo(() => {
    return order.items.reduce((sum, item) => {
      const confirmed = confirmedQtys[item.id] ?? item.qtyBoxes;
      return sum + Math.max(0, item.qtyBoxes - confirmed);
    }, 0);
  }, [order.items, confirmedQtys]);

  const handleQtyChange = (itemId: string, maxQty: number, val: string) => {
    const num = Number(val);
    if (isNaN(num)) return;
    const clamped = Math.max(0, Math.min(maxQty, Math.floor(num)));
    setConfirmedQtys((prev) => ({ ...prev, [itemId]: clamped }));
  };

  const handleSubmit = () => {
    const newErrors: typeof errors = {};
    if (!confirmedAt || confirmedAt > today) {
      newErrors.confirmedAt = 'Ngày xác nhận phải hợp lệ và không được sau ngày hôm nay.';
    }
    if (!confirmedDeliveryDate || confirmedDeliveryDate < confirmedAt) {
      newErrors.confirmedDeliveryDate = 'Ngày giao cam kết phải từ ngày xác nhận trở đi.';
    }
    if (hasDiscrepancy && !discrepancyReason.trim()) {
      newErrors.discrepancyReason = 'Bắt buộc nhập lý do khi số lượng NCC xác nhận ít hơn số lượng đặt.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      onConfirm({
        confirmedAt,
        confirmedDeliveryDate,
        confirmedQuantities: confirmedQtys,
        notes: notes.trim(),
        discrepancyReason: hasDiscrepancy ? discrepancyReason.trim() : undefined,
      });
      setErrors({});
      onClose();
    } catch (err) {
      setErrors({ confirmedAt: err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu xác nhận.' });
    }
  };

  const columns: ColumnsType<PurchaseOrderItem> = [
    {
      title: 'Sản Phẩm',
      key: 'product',
      render: (_, item) => (
        <div>
          <div className="font-bold text-xs text-text-main">{item.productName}</div>
          <div className="text-[11px] font-mono text-text-muted">{item.productSku}</div>
        </div>
      ),
    },
    {
      title: 'SL Đặt (Hộp)',
      dataIndex: 'qtyBoxes',
      key: 'qtyBoxes',
      width: 120,
      align: 'right',
      render: (v) => <span className="font-semibold text-text-main text-xs">{v}</span>,
    },
    {
      title: 'SL Xác Nhận (Hộp)',
      key: 'confirmed',
      width: 170,
      align: 'right',
      render: (_, item) => {
        const val = confirmedQtys[item.id] ?? item.qtyBoxes;
        const isLess = val < item.qtyBoxes;
        return (
          <div className="flex flex-col items-end gap-1">
            <Input
              type="number"
              min={0}
              max={item.qtyBoxes}
              step={1}
              value={val}
              onChange={(e) => handleQtyChange(item.id, item.qtyBoxes, e.target.value)}
              className={`w-28 text-right font-bold text-xs ${isLess ? '!border-status-error text-status-error' : ''}`}
            />
            {isLess && (
              <span className="text-[10px] text-status-error font-medium">
                Giảm {item.qtyBoxes - val} hộp
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ghi nhận xác nhận từ Nhà cung cấp"
      width={720}
      footer={
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            Lưu xác nhận từ NCC
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-xs">
        <Form layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item
              label="Ngày NCC xác nhận"
              required
              validateStatus={errors.confirmedAt ? 'error' : undefined}
              help={errors.confirmedAt}
            >
              <Input
                type="date"
                value={confirmedAt}
                max={today}
                onChange={(e) => {
                  setConfirmedAt(e.target.value);
                  if (errors.confirmedAt) setErrors((prev) => ({ ...prev, confirmedAt: undefined }));
                }}
              />
            </Form.Item>

            <Form.Item
              label="Ngày giao cam kết của nhà máy"
              required
              validateStatus={errors.confirmedDeliveryDate ? 'error' : undefined}
              help={errors.confirmedDeliveryDate}
            >
              <Input
                type="date"
                value={confirmedDeliveryDate}
                min={confirmedAt}
                onChange={(e) => {
                  setConfirmedDeliveryDate(e.target.value);
                  if (errors.confirmedDeliveryDate) setErrors((prev) => ({ ...prev, confirmedDeliveryDate: undefined }));
                }}
              />
            </Form.Item>
          </div>

          <div className="mt-2">
            <label className="block mb-1.5 font-bold text-text-main text-xs">
              Số lượng nhà máy xác nhận từng mặt hàng:
            </label>
            <div className="border border-border-divider rounded-lg overflow-hidden">
              <Table<PurchaseOrderItem>
                columns={columns}
                dataSource={order.items}
                rowKey="id"
                pagination={false}
                size="small"
              />
            </div>
          </div>

          {/* Discrepancy warning & reason */}
          {hasDiscrepancy && (
            <div className="p-3 mt-3 rounded-lg border border-status-error/30 bg-status-error/5 space-y-2">
              <div className="flex items-center gap-2 text-status-error font-bold text-xs">
                <ExclamationCircleOutlined />
                Cảnh báo: Nhà máy xác nhận thiếu {totalDiscrepancyBoxes} hộp so với đơn đặt!
              </div>
              <Form.Item
                label="Lý do NCC giảm số lượng"
                required
                className="mb-0!"
                validateStatus={errors.discrepancyReason ? 'error' : undefined}
                help={errors.discrepancyReason}
              >
                <Input
                  placeholder="Ví dụ: Lò nung số 2 đang bảo trì, mẻ gạch tone A1 không đủ số lượng..."
                  value={discrepancyReason}
                  onChange={(e) => {
                    setDiscrepancyReason(e.target.value);
                    if (errors.discrepancyReason) setErrors((prev) => ({ ...prev, discrepancyReason: undefined }));
                  }}
                />
              </Form.Item>
            </div>
          )}

          <Form.Item label="Ghi chú thêm từ nhà cung cấp" className="mt-3 mb-0!">
            <Input
              placeholder="Ghi chú thêm về điều kiện vận chuyển, người phụ trách giao hàng..."
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Form.Item>
        </Form>
      </div>
    </Dialog>
  );
};

