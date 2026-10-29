import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Dialog, Form, Input, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { receiptDraftStore } from '@features/receipts/receiptDraftStore';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import type { ReceiptDraftInput, ReceiptDraftPreview } from '@features/receipts/receiptDraftTypes';

export interface CreateReceiptModalProps {
  open: boolean;
  order: PurchaseOrder;
  warehouseName: string;
  availableItems: Array<{
    id: string;
    productSku: string;
    productName: string;
    sqmPerBox: number;
    remainingBoxes: number;
  }>;
  onClose: () => void;
}

const formatQuantity = (boxes: number, sqm: number) =>
  `${boxes.toLocaleString('vi-VN')} hộp · ${sqm.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;

export const CreateReceiptModal: React.FC<CreateReceiptModalProps> = ({
  open,
  order,
  warehouseName,
  availableItems,
  onClose,
}) => {
  const navigate = useNavigate();
  const today = new Date().toLocaleDateString('sv-SE');
  const [receivedAt, setReceivedAt] = useState(today);
  const [supplierDocumentNumber, setSupplierDocumentNumber] = useState('');
  const [deliveredBy, setDeliveredBy] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    return Object.fromEntries(availableItems.map((i) => [i.id, i.remainingBoxes]));
  });
  const [preview, setPreview] = useState<ReceiptDraftPreview | null>(null);
  const [receiptError, setReceiptError] = useState('');

  const receiptInput: ReceiptDraftInput = {
    purchaseOrderId: order.id,
    receivedAt,
    supplierDocumentNumber,
    deliveredBy,
    quantities: Object.fromEntries(
      availableItems.map((item) => [item.id, quantities[item.id] ?? item.remainingBoxes]),
    ),
  };

  const handleQtyChange = (itemId: string, maxQty: number, val: string) => {
    const num = Number(val);
    if (isNaN(num)) return;
    const clamped = Math.max(0, Math.min(maxQty, Math.floor(num)));
    setQuantities((prev) => ({ ...prev, [itemId]: clamped }));
  };

  const handleReview = () => {
    try {
      setPreview(receiptDraftStore.previewDraft(receiptInput));
      setReceiptError('');
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Không thể tạo phiếu nhập.');
    }
  };

  const handleSave = () => {
    try {
      const draft = receiptDraftStore.createDraft(receiptInput);
      onClose();
      navigate(`/receipts/${draft.id}`);
    } catch (error) {
      setReceiptError(error instanceof Error ? error.message : 'Không thể lưu phiếu nhập.');
    }
  };

  const columns: ColumnsType<typeof availableItems[number]> = [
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
      title: 'Còn Được Lập Phiếu',
      key: 'remaining',
      width: 170,
      align: 'right',
      render: (_, item) => (
        <span className="font-semibold text-text-main text-xs">
          {formatQuantity(item.remainingBoxes, item.remainingBoxes * item.sqmPerBox)}
        </span>
      ),
    },
    {
      title: 'SL Thực Nhận (Hộp)',
      key: 'quantity',
      width: 160,
      align: 'right',
      render: (_, item) => (
        <Input
          type="number"
          min={0}
          max={item.remainingBoxes}
          step={1}
          value={quantities[item.id] ?? item.remainingBoxes}
          aria-label={`Số hộp nhận ${item.productSku}`}
          onChange={(e) => handleQtyChange(item.id, item.remainingBoxes, e.target.value)}
          className="w-28 text-right font-bold"
        />
      ),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={preview ? 'Xác Nhận Tạo Phiếu Nhập Nháp (UC-35)' : 'Tạo Phiếu Nhập Từ PO (UC-35)'}
      width={760}
      footer={
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-divider">
          <Button
            variant="outline"
            onClick={preview ? () => { setPreview(null); setReceiptError(''); } : onClose}
          >
            {preview ? 'Quay lại' : 'Huỷ'}
          </Button>
          <Button
            variant="primary"
            onClick={preview ? handleSave : handleReview}
          >
            {preview ? 'Xác nhận tạo phiếu' : 'Xem lại phiếu'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1 text-xs">
        {receiptError && <Alert type="error" message={receiptError} showIcon />}

        {preview ? (
          <div className="space-y-4 p-4 rounded-lg bg-bg-neutral/40 border border-border-divider">
            <div className="grid grid-cols-2 gap-3 text-xs border-b border-border-divider/50 pb-3">
              <div>
                <span className="text-text-muted">Đơn mua hàng:</span>{' '}
                <strong className="text-brand font-mono">{preview.purchaseOrderCode}</strong>
              </div>
              <div>
                <span className="text-text-muted">Nhà cung cấp:</span>{' '}
                <strong className="text-text-main">{preview.supplierName}</strong>
              </div>
              <div>
                <span className="text-text-muted">Kho nhận hàng:</span>{' '}
                <strong className="text-text-main">{preview.warehouseName}</strong>
              </div>
              <div>
                <span className="text-text-muted">Ngày nhận:</span>{' '}
                <strong className="text-text-main">{preview.receivedAt.split('-').reverse().join('/')}</strong>
              </div>
              <div>
                <span className="text-text-muted">Số chứng từ NCC:</span>{' '}
                <span className="text-text-main font-medium">{preview.supplierDocumentNumber || '—'}</span>
              </div>
              <div>
                <span className="text-text-muted">Người giao hàng:</span>{' '}
                <span className="text-text-main font-medium">{preview.deliveredBy || '—'}</span>
              </div>
            </div>

            <div>
              <div className="font-bold text-text-main mb-2">Chi tiết số lượng gạch nhận trong đợt này:</div>
              <div className="space-y-2">
                {preview.items.map((item) => (
                  <div
                    key={item.purchaseOrderItemId}
                    className="flex justify-between items-center py-1.5 px-3 rounded bg-white border border-border-divider"
                  >
                    <span className="text-text-main font-medium">{item.productName}</span>
                    <strong className="text-brand font-mono">
                      {formatQuantity(item.qtyBoxes, item.qtyBoxes * item.sqmPerBox)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <Form layout="vertical">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Form.Item label="Kho nhận hàng" required>
                <Input value={warehouseName} readOnly aria-label="Kho nhận" className="bg-bg-neutral/50" />
              </Form.Item>
              <Form.Item label="Ngày nhận hàng" required>
                <Input
                  type="date"
                  value={receivedAt}
                  max={today}
                  aria-label="Ngày nhận"
                  onChange={(e) => setReceivedAt(e.target.value)}
                />
              </Form.Item>
              <Form.Item label="Số chứng từ NCC (Hóa đơn / Phiếu xuất)">
                <Input
                  placeholder="Ví dụ: HĐ-PRI-9901"
                  value={supplierDocumentNumber}
                  onChange={(e) => setSupplierDocumentNumber(e.target.value)}
                />
              </Form.Item>
              <Form.Item label="Người / Đơn vị vận chuyển giao hàng">
                <Input
                  placeholder="Ví dụ: Tài xế xe tải 29C-881.23"
                  value={deliveredBy}
                  onChange={(e) => setDeliveredBy(e.target.value)}
                />
              </Form.Item>
            </div>

            <div className="mt-2">
              <label className="block mb-1.5 font-bold text-text-main text-xs">
                Danh sách mặt hàng gạch còn lại cần nhập kho:
              </label>
              <div className="border border-border-divider rounded-lg overflow-hidden">
                <Table
                  dataSource={availableItems}
                  rowKey="id"
                  pagination={false}
                  size="small"
                  columns={columns}
                />
              </div>
            </div>
          </Form>
        )}
      </div>
    </Dialog>
  );
};

