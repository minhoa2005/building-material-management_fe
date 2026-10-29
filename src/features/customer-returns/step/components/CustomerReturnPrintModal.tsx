import React from 'react';
import { Modal, Button } from '@shared/ui';
import { PrinterOutlined, CloseOutlined } from '@ant-design/icons';
import type { CustomerReturn } from '@features/customer-returns/customerReturnTypes';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_CONDITION_LABELS,
  PROPOSED_HANDLING_LABELS,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

const formatNumber = (val: number | undefined | null) =>
  (val ?? 0).toLocaleString('vi-VN');

interface CustomerReturnPrintModalProps {
  open: boolean;
  onClose: () => void;
  customerReturn: CustomerReturn | null;
}

export const CustomerReturnPrintModal: React.FC<CustomerReturnPrintModalProps> = React.memo(({
  open,
  onClose,
  customerReturn,
}) => {
  if (!customerReturn) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={780}
      title={null}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} className="text-xs">
            <CloseOutlined className="text-xs" />
            Đóng
          </Button>
          <Button
            type="primary"
            variant="primary"
            onClick={handlePrint}
            className="flex items-center gap-1.5 text-xs font-semibold"
          >
            <PrinterOutlined className="text-xs" />
            In biên bản
          </Button>
        </div>
      }
    >
      <div className="p-4 space-y-6 text-text-main text-xs print:p-0">
        {/* Document Header */}
        <div className="flex items-start justify-between border-b-2 border-brand pb-4">
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-brand uppercase">
              CÔNG TY TNHH CERATILE VIỆT NAM
            </h1>
            <p className="text-[11px] text-text-secondary">
              Hệ Thống Phân Phối & Quản Lý Kho Gạch Ốp Lát Cao Cấp
            </p>
            <p className="text-[11px] text-text-muted">
              Kho tiếp nhận: {customerReturn.warehouseName}
            </p>
          </div>
          <div className="text-right space-y-1">
            <span className="inline-block rounded border border-brand bg-brand/5 px-2.5 py-0.5 font-mono text-xs font-bold text-brand">
              {customerReturn.code}
            </span>
            <p className="text-[11px] text-text-muted">
              Ngày lập: {customerReturn.createdAt}
            </p>
          </div>
        </div>

        {/* Title */}
        <div className="text-center space-y-1">
          <h2 className="text-lg font-bold uppercase tracking-wider text-text-main">
            BIÊN BẢN GHI NHẬN HÀNG KHÁCH TRẢ
          </h2>
          <p className="text-xs italic text-text-muted">
            (Căn cứ theo đơn xuất kho số {customerReturn.sourceIssueRequestCode} ngày{' '}
            {customerReturn.sourceIssueDate})
          </p>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-4 rounded-lg border border-border-divider bg-slate-50/60 p-3.5 leading-relaxed">
          <div>
            <p>
              Khách hàng: <strong>{customerReturn.customerName}</strong>
            </p>
            <p>
              Số điện thoại: <strong>{customerReturn.customerPhone}</strong>
            </p>
            <p>
              Địa chỉ: {customerReturn.customerAddress}
            </p>
          </div>
          <div>
            <p>
              Yêu cầu xuất gốc: <strong>{customerReturn.sourceIssueRequestCode}</strong>
            </p>
            <p>
              Lý do trả chính:{' '}
              <strong className="text-brand">
                {CUSTOMER_RETURN_REASON_LABELS[customerReturn.mainReason]}
              </strong>
            </p>
            <p>
              Kho nhận lại: <strong>{customerReturn.warehouseName}</strong>
            </p>
            {customerReturn.notes && <p>Ghi chú: {customerReturn.notes}</p>}
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-hidden rounded border border-border-divider">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-[11px] font-bold text-text-main border-b border-border-divider">
              <tr>
                <th className="py-2 px-2.5 w-8 text-center">STT</th>
                <th className="py-2 px-2.5">Sản phẩm & Lô gạch</th>
                <th className="py-2 px-2.5 text-right w-20">SL Trả</th>
                <th className="py-2 px-2.5 text-right w-20">Diện tích</th>
                <th className="py-2 px-2.5 text-right w-24">Đơn giá</th>
                <th className="py-2 px-2.5 text-right w-28">Thành tiền</th>
                <th className="py-2 px-2.5">Tình trạng</th>
                <th className="py-2 px-2.5">Đề xuất xử lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {customerReturn.items.map((it, idx) => (
                <tr key={it.id}>
                  <td className="py-2 px-2.5 text-center">{idx + 1}</td>
                  <td className="py-2 px-2.5">
                    <div className="font-semibold">{it.productName}</div>
                    <div className="text-[11px] text-text-muted">
                      SKU: {it.productSku} • Lô: {it.lotNumber || 'N/A'}{' '}
                      {it.lotTone && `(${it.lotTone})`}
                    </div>
                  </td>
                  <td className="py-2 px-2.5 text-right font-medium">
                    {formatNumber(it.returnBoxes)} hộp
                    {it.returnLoosePieces > 0 && ` + ${it.returnLoosePieces} viên`}
                  </td>
                  <td className="py-2 px-2.5 text-right">{formatNumber(it.totalReturnSqm)} m²</td>
                  <td className="py-2 px-2.5 text-right">{formatCurrency(it.unitPrice)}</td>
                  <td className="py-2 px-2.5 text-right font-semibold">
                    {formatCurrency(it.totalAmount)}
                  </td>
                  <td className="py-2 px-2.5">
                    {CUSTOMER_RETURN_CONDITION_LABELS[it.condition]}
                  </td>
                  <td className="py-2 px-2.5 font-medium text-brand">
                    {PROPOSED_HANDLING_LABELS[it.proposedHandling]}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-border-divider bg-slate-50 font-bold">
              <tr>
                <td colSpan={2} className="py-2 px-2.5 text-right">
                  Tổng cộng:
                </td>
                <td className="py-2 px-2.5 text-right">
                  {formatNumber(customerReturn.totalBoxes)} hộp
                  {customerReturn.totalLoosePieces > 0 &&
                    ` + ${customerReturn.totalLoosePieces} viên`}
                </td>
                <td className="py-2 px-2.5 text-right">
                  {formatNumber(customerReturn.totalSqm)} m²
                </td>
                <td className="py-2 px-2.5"></td>
                <td className="py-2 px-2.5 text-right text-brand">
                  {formatCurrency(customerReturn.totalAmount)}
                </td>
                <td colSpan={2}></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Signature Blocks */}
        <div className="grid grid-cols-4 gap-2 pt-6 text-center text-xs">
          <div className="space-y-12">
            <p className="font-bold">Khách hàng bàn giao</p>
            <p className="text-text-muted italic">(Ký, họ tên)</p>
          </div>
          <div className="space-y-12">
            <p className="font-bold">Nhân viên bán hàng</p>
            <p className="font-medium text-text-main">{customerReturn.createdBy}</p>
          </div>
          <div className="space-y-12">
            <p className="font-bold">Thủ kho tiếp nhận</p>
            <p className="text-text-muted italic">
              {customerReturn.confirmedBy || '(Ký, ghi rõ họ tên)'}
            </p>
          </div>
          <div className="space-y-12">
            <p className="font-bold">Kế toán đối soát</p>
            <p className="text-text-muted italic">(Ký, họ tên)</p>
          </div>
        </div>
      </div>
    </Modal>
  );
});

CustomerReturnPrintModal.displayName = 'CustomerReturnPrintModal';

