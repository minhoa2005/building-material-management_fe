import React from 'react';
import { PrinterOutlined } from '@ant-design/icons';
import { Button, Dialog } from '@shared/ui';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';
import { formatCurrency } from '@shared/lib/format';
import { ISSUE_REQUEST_CURRENCY } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestPrintModalProps {
  open: boolean;
  request: IssueRequest;
  onClose: () => void;
}

export const IssueRequestPrintModal: React.FC<IssueRequestPrintModalProps> = React.memo(
  ({ open, request, onClose }) => {
    const formatVND = (num: number) => formatCurrency(num, ISSUE_REQUEST_CURRENCY);

    const handlePrint = () => {
      window.print();
    };

    return (
      <Dialog
        open={open}
        onClose={onClose}
        title="Xem trước & In phiếu yêu cầu xuất kho"
        width={850}
        footer={
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handlePrint}
              leftIcon={<PrinterOutlined />}
            >
              In phiếu ngay
            </Button>
          </div>
        }
      >
        <div className="rounded-md border border-border-divider/80 bg-white p-6 text-black print:p-0 print:border-none space-y-6 text-xs">
          {/* Header */}
          <div className="flex items-start justify-between border-b pb-4">
            <div>
              <h2 className="text-base font-bold text-brand">
                Hệ Thống Phân Phối Gạch Men & Gạch Ốp Lát Toàn Quốc
              </h2>
              <p className="text-(length:--font-size-sm) text-text-secondary mt-0.5">
                Kho xuất: {request.warehouseName}
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono text-sm font-bold text-brand block">
                {request.code}
              </span>
              <span className="text-(length:--font-size-sm) text-text-secondary">
                Ngày tạo: {request.createdAt}
              </span>
            </div>
          </div>

          {/* Title */}
          <div className="text-center py-1">
            <h1 className="text-lg font-bold">
              Phiếu Yêu Cầu Xuất Kho Gạch Ốp Lát
            </h1>
            <p className="text-xs text-text-secondary italic">
              (Dùng cho bộ phận Bán Hàng & Điều Phối Kho Vận)
            </p>
          </div>

          {/* Customer & Delivery Information */}
          <div className="grid grid-cols-2 gap-4 rounded-sm border border-border-divider p-3 bg-bg-surface/50">
            <div className="space-y-1">
              <div>
                <strong>Khách hàng:</strong> {request.customerName}
              </div>
              <div>
                <strong>Điện thoại:</strong> {request.customerPhone}
              </div>
              <div>
                <strong>Địa chỉ giao:</strong> {request.deliveryAddress || 'Nhận tại kho'}
              </div>
            </div>
            <div className="space-y-1">
              <div>
                <strong>Ngày giao mong muốn:</strong>{' '}
                <span className="font-bold">{request.deliveryDate}</span>
              </div>
              <div>
                <strong>Hình thức nhận:</strong>{' '}
                {request.deliveryMethod === 'delivery' ? 'Giao tận nơi' : 'Khách tự lấy'}
              </div>
              <div>
                <strong>Người lập yêu cầu:</strong> {request.createdBy}
              </div>
              {request.notes && (
                <div>
                  <strong>Ghi chú:</strong> {request.notes}
                </div>
              )}
            </div>
          </div>

          {/* Lines Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse border border-border-standard text-(length:--font-size-sm)">
              <thead>
                <tr className="bg-bg-surface font-bold border-b border-border-standard">
                  <th className="p-2 border-r border-border-standard text-center w-8">STT</th>
                  <th className="p-2 border-r border-border-standard">Mã SKU & Tên Gạch</th>
                  <th className="p-2 border-r border-border-standard text-right">SL Cần</th>
                  <th className="p-2 border-r border-border-standard text-right">SL Xuất (Hộp)</th>
                  <th className="p-2 border-r border-border-standard text-right">m² Thực</th>
                  <th className="p-2 border-r border-border-standard">Lô Chỉ Định / Gán</th>
                  <th className="p-2 border-r border-border-standard text-right">Đơn Giá</th>
                  <th className="p-2 text-right">Thành Tiền</th>
                </tr>
              </thead>
              <tbody>
                {request.items.map((it, idx) => (
                  <tr key={it.id} className="border-b border-border-divider">
                    <td className="p-2 border-r border-border-divider text-center">{idx + 1}</td>
                    <td className="p-2 border-r border-border-divider font-medium">
                      <span className="font-mono font-bold text-brand">{it.productSku}</span>
                      <div>{it.productName}</div>
                    </td>
                    <td className="p-2 border-r border-border-divider text-right">
                      {it.requiredQty} {it.unit}
                    </td>
                    <td className="p-2 border-r border-border-divider text-right font-bold">
                      {it.issueQtyBoxes} hộp
                    </td>
                    <td className="p-2 border-r border-border-divider text-right">
                      {it.actualSqm} m²
                    </td>
                    <td className="p-2 border-r border-border-divider font-mono text-(length:--font-size-sm)">
                      {it.assignedLotNumber || 'Kho tự gán'}
                    </td>
                    <td className="p-2 border-r border-border-divider text-right font-mono">
                      {formatVND(it.unitPrice)}
                    </td>
                    <td className="p-2 text-right font-bold font-mono">
                      {formatVND(it.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-bg-surface font-bold border-t border-border-standard">
                  <td colSpan={3} className="p-2 border-r border-border-standard text-right">
                    Tổng cộng:
                  </td>
                  <td className="p-2 border-r border-border-standard text-right">
                    {request.totalBoxes} hộp
                  </td>
                  <td className="p-2 border-r border-border-standard text-right">
                    {request.totalSqm} m²
                  </td>
                  <td className="p-2 border-r border-border-standard text-right" colSpan={2}>
                    Tải trọng: {request.totalWeightKg} kg
                  </td>
                  <td className="p-2 text-right font-mono text-brand font-bold">
                    {formatVND(request.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-4 gap-4 pt-8 text-center text-xs">
            <div className="space-y-12">
              <span className="font-bold block">Người Lập Phiếu</span>
              <span className="block text-text-secondary italic">(Ký, họ tên)</span>
            </div>
            <div className="space-y-12">
              <span className="font-bold block">Khách Hàng / Nhận</span>
              <span className="block text-text-secondary italic">(Ký, họ tên)</span>
            </div>
            <div className="space-y-12">
              <span className="font-bold block">Thủ Kho Soạn Hàng</span>
              <span className="block text-text-secondary italic">(Ký, họ tên)</span>
            </div>
            <div className="space-y-12">
              <span className="font-bold block">Kế Toán / Duyệt</span>
              <span className="block text-text-secondary italic">(Ký, họ tên)</span>
            </div>
          </div>
        </div>
      </Dialog>
    );
  },
);

IssueRequestPrintModal.displayName = 'IssueRequestPrintModal';

