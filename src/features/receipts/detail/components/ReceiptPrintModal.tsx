import React from 'react';
import { PrinterOutlined } from '@ant-design/icons';
import { Button, Dialog, Typography } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

const { Title } = Typography;

export interface ReceiptPrintModalProps {
  open: boolean;
  receipt: GoodsReceipt;
  onClose: () => void;
}

export const ReceiptPrintModal: React.FC<ReceiptPrintModalProps> = ({
  open,
  receipt,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  const totalValue = receipt.items.reduce(
    (sum, i) => sum + (i.receivedBoxes || 0) * (i.sqmPerBox || 1) * (i.unitPrice || 0),
    0,
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      footer={[
        <Button key='close' onClick={onClose}>
          Đóng
        </Button>,
        <Button
          key='print'
          type='primary'
          icon={<PrinterOutlined />}
          onClick={handlePrint}
          className='bg-brand'
        >
          In phiếu
        </Button>,
      ]}
      title='Mẫu In Phiếu Nhập Kho KCS'
      width={850}
    >
      <div className='p-6 bg-white text-slate-800 space-y-4 print:p-0'>
        {/* Header */}
        <div className='flex justify-between items-start border-b border-slate-300 pb-3'>
          <div>
            <div className='font-bold text-base uppercase text-brand tracking-wider'>
              CÔNG TY CỔ PHẦN GẠCH MEN CERATILE
            </div>
            <div className='text-xs text-slate-500'>
              Hệ thống Kho vận & Phân phối VLXD Toàn quốc
            </div>
          </div>
          <div className='text-right'>
            <div className='text-xs text-slate-500 font-mono'>Mẫu số: 01-VT</div>
            <div className='text-xs font-semibold text-slate-700'>
              Mã phiếu: {receipt.code}
            </div>
          </div>
        </div>

        {/* Title */}
        <div className='text-center my-4'>
          <Title level={4} className='mb-0! uppercase tracking-wide font-bold'>
            PHIẾU NHẬP KHO VẬT TƯ & KIỂM HÀNG
          </Title>
          <div className='text-xs text-slate-500 italic mt-1'>
            Ngày nhận: {receipt.receivedAt} · Số CT NCC: {receipt.supplierDocumentNumber || '—'}
          </div>
        </div>

        {/* Info */}
        <div className='grid grid-cols-2 gap-2 text-xs border border-slate-200 p-3 rounded bg-slate-50'>
          <div>
            <strong>Nhà cung cấp:</strong> {receipt.supplierName}
          </div>
          <div>
            <strong>Đơn mua PO:</strong> {receipt.purchaseOrderCode}
          </div>
          <div>
            <strong>Kho nhập hàng:</strong> {receipt.warehouseName}
          </div>
          <div>
            <strong>Người giao hàng:</strong> {receipt.deliveredBy || 'Bên vận chuyển'}
          </div>
          <div>
            <strong>Người tiếp nhận:</strong> {receipt.createdBy}
          </div>
          <div>
            <strong>Trạng thái:</strong> {receipt.status}
          </div>
        </div>

        {/* Table */}
        <table className='w-full text-xs border-collapse border border-slate-300'>
          <thead>
            <tr className='bg-slate-100 font-semibold text-slate-700'>
              <th className='border border-slate-300 p-1.5 text-center w-8'>STT</th>
              <th className='border border-slate-300 p-1.5 text-left'>Sản phẩm</th>
              <th className='border border-slate-300 p-1.5 text-left w-24'>Lô / Tone / Cỡ</th>
              <th className='border border-slate-300 p-1.5 text-right w-16'>Đặt PO</th>
              <th className='border border-slate-300 p-1.5 text-right w-16'>Thực nhận</th>
              <th className='border border-slate-300 p-1.5 text-right w-16'>Đạt KCS</th>
              <th className='border border-slate-300 p-1.5 text-right w-14'>Lỗi</th>
              <th className='border border-slate-300 p-1.5 text-center w-20'>Vị trí</th>
              <th className='border border-slate-300 p-1.5 text-right w-24'>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {receipt.items.map((item, idx) => {
              const lineVal = (item.receivedBoxes || 0) * (item.sqmPerBox || 1) * (item.unitPrice || 0);
              return (
                <tr key={item.id || idx}>
                  <td className='border border-slate-300 p-1.5 text-center'>{idx + 1}</td>
                  <td className='border border-slate-300 p-1.5'>
                    <div className='font-semibold'>{item.productName}</div>
                    <div className='text-[10px] text-slate-500 font-mono'>{item.productSku}</div>
                  </td>
                  <td className='border border-slate-300 p-1.5'>
                    <div>{item.lotNumber}</div>
                    <div className='text-[10px] text-slate-500'>
                      {item.colorTone} / {item.calibre}
                    </div>
                  </td>
                  <td className='border border-slate-300 p-1.5 text-right'>{item.expectedBoxes}</td>
                  <td className='border border-slate-300 p-1.5 text-right font-bold'>
                    {item.receivedBoxes}
                  </td>
                  <td className='border border-slate-300 p-1.5 text-right text-emerald-700 font-semibold'>
                    {item.passedBoxes}
                  </td>
                  <td className='border border-slate-300 p-1.5 text-right text-rose-700'>
                    {item.defectBoxes}
                  </td>
                  <td className='border border-slate-300 p-1.5 text-center'>
                    {item.storageLocationCode || '—'}
                  </td>
                  <td className='border border-slate-300 p-1.5 text-right'>
                    {lineVal.toLocaleString('vi-VN')} đ
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className='bg-slate-50 font-bold'>
              <td colSpan={8} className='border border-slate-300 p-1.5 text-right'>
                Tổng giá trị hàng nhập:
              </td>
              <td className='border border-slate-300 p-1.5 text-right text-brand'>
                {totalValue.toLocaleString('vi-VN')} đ
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Signatures */}
        <div className='grid grid-cols-4 gap-4 text-center text-xs pt-6 mt-6'>
          <div>
            <div className='font-bold'>Người giao hàng</div>
            <div className='italic text-slate-400 mt-1'>(Ký, ghi rõ họ tên)</div>
          </div>
          <div>
            <div className='font-bold'>Thủ kho tiếp nhận</div>
            <div className='italic text-slate-400 mt-1'>(Ký, ghi rõ họ tên)</div>
          </div>
          <div>
            <div className='font-bold'>KCS kiểm định</div>
            <div className='italic text-slate-400 mt-1'>(Ký, ghi rõ họ tên)</div>
          </div>
          <div>
            <div className='font-bold'>Kế toán trưởng</div>
            <div className='italic text-slate-400 mt-1'>(Ký, ghi rõ họ tên)</div>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

