import React, { useState } from 'react';
import { ExportOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, Select } from '@shared/ui';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';
import type { WarehouseLocation } from '@features/warehouses/types';

export interface SupplierReturnShipmentModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: {
    shippedBy: string;
    shipmentDocCode?: string;
    shipmentNotes: string;
    shippedQtys: Record<string, number>;
    shipLocations: Record<string, string>;
  }) => void;
  order: SupplierReturnOrder;
  locations: WarehouseLocation[];
  isSubmitting?: boolean;
}

export const SupplierReturnShipmentModal: React.FC<SupplierReturnShipmentModalProps> = ({
  open,
  onClose,
  onConfirm,
  order,
  locations,
  isSubmitting = false,
}) => {
  const [shippedBy, setShippedBy] = useState('Thủ kho Vũ Quốc Dũng');
  const [shipmentNotes, setShipmentNotes] = useState('');
  const [shippedQtys, setShippedQtys] = useState<Record<string, number>>(() => {
    const qMap: Record<string, number> = {};
    order.items.forEach((item) => {
      qMap[item.id] = item.approvedQty ?? item.requestedQty;
    });
    return qMap;
  });
  const [shipLocations, setShipLocations] = useState<Record<string, string>>(() => {
    const lMap: Record<string, string> = {};
    order.items.forEach((item) => {
      lMap[item.id] = item.locationName || 'Khu Hàng Lỗi K2';
    });
    return lMap;
  });
  const [showSummaryConfirm, setShowSummaryConfirm] = useState(false);

  const totalShippedBoxes = order.items.reduce(
    (sum, item) => sum + (shippedQtys[item.id] ?? item.approvedQty ?? item.requestedQty),
    0,
  );
  const totalShippedSqm = order.items.reduce(
    (sum, item) =>
      sum +
      (shippedQtys[item.id] ?? item.approvedQty ?? item.requestedQty) *
        (item.sqmPerBox || 1.44),
    0,
  );

  const handleProceedToSummary = () => {
    setShowSummaryConfirm(true);
  };

  const handleFinalSubmit = () => {
    onConfirm({
      shippedBy,
      shipmentNotes,
      shippedQtys,
      shipLocations,
    });
  };

  return (
    <>
      <Dialog
        open={open && !showSummaryConfirm}
        onClose={onClose}
        title="Xuất hàng trả nhà cung cấp (M-N28)"
        icon={<ExportOutlined className="text-brand" />}
        width={700}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Huỷ bỏ
            </Button>
            <Button variant="primary" onClick={handleProceedToSummary} leftIcon={<ExportOutlined />}>
              Tiếp tục xác nhận
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          <p className="text-text-secondary m-0">
            Kiểm tra vị trí lấy hàng và xác nhận số lượng thực xuất trả cho phiếu{' '}
            <strong className="text-brand font-mono">{order.code}</strong>.
          </p>

          <div className="border border-border-divider rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-bg-neutral/60 border-b border-border-divider text-text-secondary">
                <tr>
                  <th className="py-2 px-3 text-left">Sản phẩm</th>
                  <th className="py-2 px-3 text-left">Lô hàng</th>
                  <th className="py-2 px-3 text-left">Vị trí lấy hàng</th>
                  <th className="py-2 px-3 text-right">SL Duyệt</th>
                  <th className="py-2 px-3 text-right">SL Thực xuất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider/40">
                {order.items.map((item) => {
                  const maxAllowed = item.approvedQty ?? item.requestedQty;
                  const currentQty = shippedQtys[item.id] ?? maxAllowed;
                  const currentLoc = shipLocations[item.id] ?? item.locationName;
                  return (
                    <tr key={item.id} className="hover:bg-bg-neutral/30">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-text-main block">
                          {item.productName}
                        </span>
                        <span className="font-mono text-[10px] text-text-secondary">
                          {item.productSku}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-text-secondary">
                        {item.lotNumber}
                      </td>
                      <td className="py-2.5 px-3 w-48">
                        <Select
                          value={currentLoc}
                          onChange={(val) =>
                            setShipLocations((prev) => ({ ...prev, [item.id]: String(val) }))
                          }
                          className="w-full text-xs"
                          options={locations.map((loc) => ({
                            label: `${loc.code} (${loc.zone})`,
                            value: `${loc.code} (${loc.zone})`,
                          }))}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {maxAllowed} hộp
                      </td>
                      <td className="py-2.5 px-3 text-right w-28">
                        <Input
                          type="number"
                          min={1}
                          max={maxAllowed}
                          value={currentQty}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            const clamped = isNaN(val)
                              ? 0
                              : Math.min(maxAllowed, Math.max(1, val));
                            setShippedQtys((prev) => ({ ...prev, [item.id]: clamped }));
                          }}
                          className="w-20 text-right font-mono font-bold text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Thủ kho thực hiện xuất:
              </label>
              <Input
                value={shippedBy}
                onChange={(e) => setShippedBy(e.target.value)}
                className="w-full text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Ghi chú bàn giao xe tải / biên bản:
              </label>
              <Input
                value={shipmentNotes}
                onChange={(e) => setShipmentNotes(e.target.value)}
                placeholder="VD: Đã bốc xếp lên xe tải BKS 29C-12345..."
                className="w-full text-xs"
              />
            </div>
          </div>
        </div>
      </Dialog>

      {/* Summary Confirmation Dialog */}
      <Dialog
        open={open && showSummaryConfirm}
        onClose={() => setShowSummaryConfirm(false)}
        title="Xác nhận tóm tắt xuất hàng trả NCC"
        icon={<ExportOutlined className="text-brand" />}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider/50">
            <Button
              variant="outline"
              onClick={() => setShowSummaryConfirm(false)}
              disabled={isSubmitting}
            >
              Quay lại chỉnh sửa
            </Button>
            <Button
              variant="primary"
              onClick={handleFinalSubmit}
              loading={isSubmitting}
              leftIcon={<ExportOutlined />}
            >
              Xác nhận xuất kho & trừ tồn
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary m-0">
            Vui lòng kiểm tra lại tóm tắt trước khi hệ thống thực hiện trừ tồn kho và hoàn tất hồ
            sơ:
          </p>

          <div className="bg-bg-neutral/70 border border-border-divider rounded-xl p-3.5 space-y-2">
            <div className="flex justify-between">
              <span className="text-text-secondary">Nhà cung cấp:</span>
              <span className="font-semibold text-text-main">{order.supplierName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Mã yêu cầu trả:</span>
              <span className="font-mono font-bold text-brand">{order.code}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Thủ kho thực hiện:</span>
              <span className="font-semibold text-text-main">{shippedBy}</span>
            </div>
            <div className="border-t border-border-divider/50 pt-2 flex justify-between items-center">
              <span className="text-text-secondary font-semibold">Tổng lượng thực xuất:</span>
              <span className="font-mono font-bold text-sm text-brand">
                {totalShippedBoxes} hộp ({totalShippedSqm.toFixed(2)} m²)
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-status-warning/10 border border-status-warning/30 text-status-warning text-[11px]">
            Lưu ý: Thao tác này sẽ cập nhật số lượng tồn kho của các lô tương ứng và ghi nhận biến
            động xuất hàng trả NCC.
          </div>
        </div>
      </Dialog>
    </>
  );
};

