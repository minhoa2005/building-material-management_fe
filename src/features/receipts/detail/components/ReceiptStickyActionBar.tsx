import React from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  PlayCircleOutlined,
  PrinterOutlined,
  SaveOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Card, Tag, Tooltip } from '@shared/ui';
import type { GoodsReceipt } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptStickyActionBarProps {
  receipt: GoodsReceipt;
  isReadOnly: boolean;
  isAccountant: boolean;
  completionValidation: {
    canComplete: boolean;
    errors: string[];
  };
  onSaveDraft: () => void;
  onStartInspection: () => void;
  onRequestComplete: () => void;
  onRequestCancel: () => void;
  onRequestPrint: () => void;
}

export const ReceiptStickyActionBar: React.FC<ReceiptStickyActionBarProps> = ({
  receipt,
  isReadOnly,
  completionValidation,
  onSaveDraft,
  onStartInspection,
  onRequestComplete,
  onRequestCancel,
  onRequestPrint,
}) => {
  const isDraft = receipt.status === 'draft';
  const isCompleted = receipt.status === 'completed';
  const isCancelled = receipt.status === 'cancelled';
  const isInspectingOrPending =
    receipt.status === 'inspecting' || receipt.status === 'discrepancy_pending';

  return (
    <div className='sticky bottom-0 z-10 w-full pt-4 pb-2 bg-linear-to-t from-white via-white to-transparent'>
      <Card
        size='small'
        className='w-full shadow-lg border border-slate-300 bg-white/95 backdrop-blur-md rounded-xl'
      >
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            {isCompleted && (
              <Tag color='success' className='text-xs font-semibold py-1 px-2.5'>
                <CheckCircleOutlined className='mr-1' /> Phiếu đã hoàn tất & khoá dữ liệu
              </Tag>
            )}
            {isCancelled && (
              <Tag color='error' className='text-xs font-semibold py-1 px-2.5'>
                <CloseCircleOutlined className='mr-1' /> Phiếu đã huỷ
              </Tag>
            )}
            {!isReadOnly && isInspectingOrPending && !completionValidation.canComplete && (
              <Tooltip
                title={
                  <div className='space-y-1 text-xs'>
                    <div className='font-bold text-amber-200'>Điều kiện để hoàn tất:</div>
                    {completionValidation.errors.map((err, i) => (
                      <div key={i} className='text-white flex items-start gap-1'>
                        <span>•</span>
                        <span>{err}</span>
                      </div>
                    ))}
                  </div>
                }
              >
                <Tag color='warning' className='cursor-pointer text-xs font-medium py-1 px-2'>
                  <WarningOutlined className='mr-1' /> Còn {completionValidation.errors.length} điều kiện chưa đạt
                </Tag>
              </Tooltip>
            )}
          </div>

          <div className='flex items-center gap-2 flex-wrap justify-end'>
            {/* In phiếu luôn mở */}
            <Button
              icon={<PrinterOutlined />}
              onClick={onRequestPrint}
            >
              In phiếu / PDF
            </Button>

            {!isReadOnly && (
              <>
                {/* Huỷ phiếu */}
                {!isCompleted && !isCancelled && (
                  <Button
                    danger
                    onClick={onRequestCancel}
                  >
                    Huỷ phiếu
                  </Button>
                )}

                {/* Lưu nháp */}
                {!isCompleted && !isCancelled && (
                  <Button
                    icon={<SaveOutlined />}
                    onClick={onSaveDraft}
                  >
                    Lưu nháp
                  </Button>
                )}

                {/* Bắt đầu kiểm hàng */}
                {isDraft && (
                  <Button
                    type='primary'
                    icon={<PlayCircleOutlined />}
                    onClick={onStartInspection}
                    className='bg-brand hover:bg-brand/90 border-brand'
                  >
                    Bắt đầu kiểm hàng
                  </Button>
                )}

                {/* Hoàn tất phiếu nhập */}
                {isInspectingOrPending && (
                  <Button
                    type='primary'
                    icon={<CheckCircleOutlined />}
                    disabled={!completionValidation.canComplete}
                    onClick={onRequestComplete}
                    className={
                      completionValidation.canComplete
                        ? 'bg-emerald-700 hover:bg-emerald-800 border-emerald-700'
                        : ''
                    }
                  >
                    Hoàn tất phiếu nhập
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};

