import React from 'react';
import { PlusSquareOutlined } from '@ant-design/icons';
import { Dialog } from '@shared/ui';
import type { TileLot } from '@features/owner/ownerTypes';
import { LotForm, type LotFormInitialValues } from './LotForm';

export interface CreateLotModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (newLot: TileLot) => void;
  initialValues?: LotFormInitialValues;
}

export const CreateLotModal: React.FC<CreateLotModalProps> = ({
  open,
  onClose,
  onSuccess,
  initialValues,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        <div className='flex items-center gap-2'>
          <PlusSquareOutlined className='text-indigo-700' />
          <span className='font-bold text-gray-900'>
            Khai Báo Lô Hàng Mới (UC-16)
          </span>
        </div>
      }
      footer={null}
      className='max-w-[680px]'
    >
      {open ? (
        <div className='pt-2'>
          <LotForm
            initialValues={initialValues}
            onSuccess={(newLot) => {
              onSuccess(newLot);
              onClose();
            }}
            onCancel={onClose}
            isModal={true}
          />
        </div>
      ) : null}
    </Dialog>
  );
};
