import React, { useState } from 'react';
import {
  DollarOutlined,
  PlusOutlined,
  ShoppingOutlined,
  TruckOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, message } from '@shared/ui';
import type { Order } from '@features/orders/types';

export interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (order: Partial<Order>) => Promise<void>;
  loading?: boolean;
}

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  open,
  onClose,
  onSubmit,
  loading = false,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [productName, setProductName] = useState('Gạch lát nền Prime 80x80 Khắc Kim');
  const [itemsCount, setItemsCount] = useState<number>(150);
  const [batchAllocated, setBatchAllocated] = useState('Lô B08 (Kho Tổng)');
  const [totalAmount, setTotalAmount] = useState<number>(36750000);
  const [depositAmount, setDepositAmount] = useState<number>(15000000);
  const [driverName, setDriverName] = useState('Nguyễn Văn Dũng');
  const [truckPlate, setTruckPlate] = useState('29C-882.14');
  const [deliveryPhases, setDeliveryPhases] = useState('Đợt 1 / 2');
  const [notes, setNotes] = useState('Giao tận chân công trình. Kiểm tra lô hàng trước khi bốc dỡ.');
  const [errors, setErrors] = useState<{
    customerName?: string;
    phone?: string;
    productName?: string;
    itemsCount?: string;
    totalAmount?: string;
  }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: {
      customerName?: string;
      phone?: string;
      productName?: string;
      itemsCount?: string;
      totalAmount?: string;
    } = {};

    if (!customerName.trim()) {
      newErrors.customerName = 'Vui lòng nhập họ tên khách hàng';
    }
    const phoneRegex = /^[0-9]{10,11}$/;
    if (!phone.trim()) {
      newErrors.phone = 'Vui lòng nhập số điện thoại khách hàng';
    } else if (!phoneRegex.test(phone.trim().replace(/\s/g, ''))) {
      newErrors.phone = 'Số điện thoại phải từ 10 đến 11 chữ số';
    }
    if (!productName.trim()) {
      newErrors.productName = 'Vui lòng nhập tên mặt hàng gạch';
    }
    if (!itemsCount || itemsCount <= 0) {
      newErrors.itemsCount = 'Khối lượng phải lớn hơn 0';
    }
    if (!totalAmount || totalAmount <= 0) {
      newErrors.totalAmount = 'Tổng giá trị đơn hàng phải lớn hơn 0';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      message.error('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ bên dưới.');
      return;
    }

    setErrors({});

    try {
      await onSubmit({
        customerName: customerName.trim(),
        phone: phone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        productName: productName.trim(),
        itemsCount: Number(itemsCount) || 100,
        batchAllocated: batchAllocated.trim(),
        totalAmount: Number(totalAmount),
        depositAmount: Number(depositAmount) || 0,
        driverName: driverName.trim() || undefined,
        truckPlate: truckPlate.trim() || undefined,
        deliveryPhases: deliveryPhases.trim(),
        notes: notes.trim() || undefined,
        status: 'pending',
      });
      message.success('Tạo mới đơn đặt hàng thành công!');
      onClose();
      // Reset form
      setCustomerName('');
      setPhone('');
      setCustomerEmail('');
    } catch {
      message.error('Có lỗi xảy ra khi tạo đơn hàng!');
    }
  };

  return (
    <Dialog
      title={
        <div className="flex items-center gap-2 text-base font-bold text-text-main">
          <PlusOutlined className="text-brand" />
          <span>Tạo Mới Đơn Đặt Hàng &amp; Giao Nhận</span>
        </div>
      }
      open={open}
      onClose={onClose}
      width={720}
      footer={[
        <Button key="cancel" variant="secondary" onClick={onClose} disabled={loading}>
          Hủy bỏ
        </Button>,
        <Button
          key="submit"
          variant="primary"
          loading={loading}
          onClick={handleSubmit}
        >
          Lưu &amp; Tiếp Nhận Đơn
        </Button>,
      ]}
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1 text-xs">
        {/* Section 1: Khách hàng */}
        <div className="rounded-xl border border-border-divider p-3.5 bg-bg-app/40 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-text-main">
            <UserOutlined className="text-brand" />
            <span>Thông Tin Khách Hàng / Công Trình</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Tên khách hàng / Đơn vị <span className="text-status-danger">*</span>
              </label>
              <Input
                placeholder="VD: Cty Xây Dựng Nam Thành"
                value={customerName}
                status={errors.customerName ? 'error' : undefined}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  if (errors.customerName) setErrors((prev) => ({ ...prev, customerName: undefined }));
                }}
                className="h-9!"
              />
              {errors.customerName && (
                <span className="text-status-danger text-xs mt-1 block">
                  {errors.customerName}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Số điện thoại liên hệ <span className="text-status-danger">*</span>
              </label>
              <Input
                placeholder="VD: 0912 888 999"
                value={phone}
                status={errors.phone ? 'error' : undefined}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                className="h-9!"
              />
              {errors.phone && (
                <span className="text-status-danger text-xs mt-1 block">
                  {errors.phone}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Email nhận hóa đơn (nếu có)
              </label>
              <Input
                placeholder="VD: namthanh@gmail.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="h-9!"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Mặt hàng & Lô gạch */}
        <div className="rounded-xl border border-border-divider p-3.5 bg-bg-app/40 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-text-main">
            <ShoppingOutlined className="text-brand" />
            <span>Sản Phẩm &amp; Lô Hàng Xuất Kho</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Mặt hàng gạch ốp lát <span className="text-status-danger">*</span>
              </label>
              <Input
                placeholder="Tên sản phẩm"
                value={productName}
                status={errors.productName ? 'error' : undefined}
                onChange={(e) => {
                  setProductName(e.target.value);
                  if (errors.productName) setErrors((prev) => ({ ...prev, productName: undefined }));
                }}
                className="h-9!"
              />
              {errors.productName && (
                <span className="text-status-danger text-xs mt-1 block">
                  {errors.productName}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Khối lượng (m²) <span className="text-status-danger">*</span>
              </label>
              <Input
                type="number"
                placeholder="Khối lượng m²"
                value={itemsCount || ''}
                status={errors.itemsCount ? 'error' : undefined}
                onChange={(e) => {
                  setItemsCount(Number(e.target.value));
                  if (errors.itemsCount) setErrors((prev) => ({ ...prev, itemsCount: undefined }));
                }}
                className="h-9!"
              />
              {errors.itemsCount && (
                <span className="text-status-danger text-xs mt-1 block">
                  {errors.itemsCount}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Lô gạch phân bổ
              </label>
              <Input
                placeholder="VD: Lô B08 (Kho Tổng)"
                value={batchAllocated}
                onChange={(e) => setBatchAllocated(e.target.value)}
                className="h-9!"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Kế hoạch giao hàng
              </label>
              <Input
                placeholder="VD: Đợt 1 / 2"
                value={deliveryPhases}
                onChange={(e) => setDeliveryPhases(e.target.value)}
                className="h-9!"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Tài chính & Cọc */}
        <div className="rounded-xl border border-border-divider p-3.5 bg-bg-app/40 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-text-main">
            <DollarOutlined className="text-brand" />
            <span>Tổng Giá Trị &amp; Tiền Đặt Cọc (VNĐ)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Tổng giá trị đơn hàng (VNĐ) <span className="text-status-danger">*</span>
              </label>
              <Input
                type="number"
                placeholder="VD: 35000000"
                value={totalAmount || ''}
                status={errors.totalAmount ? 'error' : undefined}
                onChange={(e) => {
                  setTotalAmount(Number(e.target.value));
                  if (errors.totalAmount) setErrors((prev) => ({ ...prev, totalAmount: undefined }));
                }}
                className="h-9! font-mono"
              />
              {errors.totalAmount && (
                <span className="text-status-danger text-xs mt-1 block">
                  {errors.totalAmount}
                </span>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Tiền khách đã cọc trước (VNĐ)
              </label>
              <Input
                type="number"
                placeholder="VD: 10000000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(Number(e.target.value))}
                className="h-9! font-mono"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Vận tải */}
        <div className="rounded-xl border border-border-divider p-3.5 bg-bg-app/40 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-text-main">
            <TruckOutlined className="text-brand" />
            <span>Điều Phối Vận Tải (Tài xế &amp; Xe tải)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Lái xe phụ trách giao
              </label>
              <Input
                placeholder="Tên lái xe"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="h-9!"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-text-secondary mb-1">
                Biển số xe tải
              </label>
              <Input
                placeholder="VD: 29C-882.14"
                value={truckPlate}
                onChange={(e) => setTruckPlate(e.target.value)}
                className="h-9! font-mono"
              />
            </div>
          </div>
        </div>

        {/* Section 5: Ghi chú */}
        <div>
          <label className="block text-[11px] font-semibold text-text-secondary mb-1">
            Ghi chú đơn hàng &amp; yêu cầu bốc xếp
          </label>
          <Input.TextArea
            rows={2}
            placeholder="Ghi chú điều kiện giao hàng..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="text-xs"
          />
        </div>
      </form>
    </Dialog>
  );
};
