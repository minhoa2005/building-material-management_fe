import React, { useState } from 'react';
import { Button, Dialog, Form, Input, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { PurchaseOrder, PurchaseOrderItem } from '@features/purchase-orders/purchaseOrderTypes';

export interface EditPurchaseOrderModalProps {
  open: boolean;
  order: PurchaseOrder;
  onClose: () => void;
  onSave: (updates: Partial<PurchaseOrder>) => void;
}

export const EditPurchaseOrderModal: React.FC<EditPurchaseOrderModalProps> = ({
  open,
  order,
  onClose,
  onSave,
}) => {
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(order.expectedDeliveryDate);
  const [paymentTerms, setPaymentTerms] = useState(order.paymentTerms);
  const [items, setItems] = useState<PurchaseOrderItem[]>(() => structuredClone(order.items));
  const [notes, setNotes] = useState(order.notes || '');
  const [errors, setErrors] = useState<{ expectedDeliveryDate?: string; paymentTerms?: string }>({});

  const handleQtyChange = (itemId: string, val: string) => {
    const num = Number(val);
    if (isNaN(num) || num < 1) return;
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, qtyBoxes: Math.floor(num) } : i)),
    );
  };

  const handlePriceChange = (itemId: string, val: string) => {
    const num = Number(val);
    if (isNaN(num) || num <= 0) return;
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, unitPrice: num } : i)),
    );
  };

  const handleSave = () => {
    const newErrors: { expectedDeliveryDate?: string; paymentTerms?: string } = {};
    if (!expectedDeliveryDate || expectedDeliveryDate < order.orderedAt) {
      newErrors.expectedDeliveryDate = 'Ngày giao dự kiến phải sau ngày đặt hàng.';
    }
    if (!paymentTerms.trim()) {
      newErrors.paymentTerms = 'Vui lòng chọn hoặc nhập điều khoản thanh toán.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      onSave({
        expectedDeliveryDate,
        paymentTerms: paymentTerms.trim(),
        items,
        notes: notes.trim(),
      });
      setErrors({});
      onClose();
    } catch (err) {
      setErrors({ expectedDeliveryDate: err instanceof Error ? err.message : 'Có lỗi khi lưu đơn mua hàng.' });
    }
  };

  const columns: ColumnsType<PurchaseOrderItem> = [
    {
      title: 'Sản Phẩm',
      key: 'product',
      render: (_, i) => (
        <div>
          <div className="font-bold text-xs text-text-main">{i.productName}</div>
          <div className="text-[11px] font-mono text-text-muted">{i.productSku}</div>
        </div>
      ),
    },
    {
      title: 'SL Đặt (Hộp)',
      key: 'qty',
      width: 140,
      render: (_, i) => (
        <Input
          type="number"
          min={1}
          step={1}
          value={i.qtyBoxes}
          onChange={(e) => handleQtyChange(i.id, e.target.value)}
          className="w-24 text-right"
        />
      ),
    },
    {
      title: 'Đơn Giá / m²',
      key: 'price',
      width: 160,
      render: (_, i) => (
        <Input
          type="number"
          min={1000}
          step={1000}
          value={i.unitPrice}
          onChange={(e) => handlePriceChange(i.id, e.target.value)}
          className="w-32 text-right font-mono"
        />
      ),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Chỉnh sửa đơn mua hàng nháp"
      width={680}
      footer={
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-divider">
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="primary" onClick={handleSave}>
            Lưu thay đổi
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-xs">
        <Form layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Form.Item
              label="Ngày giao dự kiến"
              required
              validateStatus={errors.expectedDeliveryDate ? 'error' : undefined}
              help={errors.expectedDeliveryDate}
            >
              <Input
                type="date"
                value={expectedDeliveryDate}
                min={order.orderedAt}
                onChange={(e) => {
                  setExpectedDeliveryDate(e.target.value);
                  if (errors.expectedDeliveryDate) {
                    setErrors((prev) => ({ ...prev, expectedDeliveryDate: undefined }));
                  }
                }}
              />
            </Form.Item>

            <Form.Item
              label="Điều khoản thanh toán"
              required
              validateStatus={errors.paymentTerms ? 'error' : undefined}
              help={errors.paymentTerms}
            >
              <Input
                value={paymentTerms}
                placeholder="Ví dụ: Net 15, Net 30, Trả ngay..."
                onChange={(e) => {
                  setPaymentTerms(e.target.value);
                  if (errors.paymentTerms) {
                    setErrors((prev) => ({ ...prev, paymentTerms: undefined }));
                  }
                }}
              />
            </Form.Item>
          </div>

          <div className="mt-2">
            <label className="block mb-1.5 font-bold text-text-main text-xs">
              Điều chỉnh số lượng và đơn giá từng mặt hàng:
            </label>
            <div className="border border-border-divider rounded-lg overflow-hidden">
              <Table<PurchaseOrderItem>
                columns={columns}
                dataSource={items}
                rowKey="id"
                pagination={false}
                size="small"
              />
            </div>
          </div>

          <Form.Item label="Ghi chú đơn hàng" className="mt-3 mb-0!">
            <Input
              value={notes}
              placeholder="Ghi chú thêm cho đơn mua hàng..."
              onChange={(e) => setNotes(e.target.value)}
            />
          </Form.Item>
        </Form>
      </div>
    </Dialog>
  );
};

