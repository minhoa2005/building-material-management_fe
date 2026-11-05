import React from 'react';
import { Steps } from '@shared/ui';

interface TripStepperBarProps {
  inspectionStatus?: string;
  hasGoodsReceipt?: boolean;
  receiptStatus?: string;
  currentStep?: number;
  onStepClick?: (step: number) => void;
}

export const TripStepperBar: React.FC<TripStepperBarProps> = ({
  inspectionStatus = 'DRAFT',
  hasGoodsReceipt = false,
  receiptStatus,
  currentStep,
  onStepClick,
}) => {
  // Compute default active step based on business status
  let calculatedStep = 1;
  let step1Status: 'wait' | 'process' | 'finish' | 'error' = 'process';
  let step2Status: 'wait' | 'process' | 'finish' | 'error' = 'wait';
  let step3Status: 'wait' | 'process' | 'finish' | 'error' = 'wait';

  if (inspectionStatus === 'CANCELLED') {
    calculatedStep = 1;
    step1Status = 'error';
  } else if (inspectionStatus === 'CONFIRMED') {
    step1Status = 'finish';
    if (!hasGoodsReceipt) {
      calculatedStep = 2;
      step2Status = 'finish';
    } else if (receiptStatus === 'DRAFT') {
      calculatedStep = 2;
      step2Status = 'process';
    } else if (receiptStatus === 'POSTED') {
      calculatedStep = 3;
      step2Status = 'finish';
      step3Status = 'process';
    } else if (receiptStatus === 'CANCELLED') {
      calculatedStep = 2;
      step2Status = 'error';
    } else {
      calculatedStep = 2;
      step2Status = 'process';
    }
  }

  const activeStep = currentStep ?? calculatedStep;

  const items = [
    {
      title: '1. Tiếp nhận',
      status: 'finish' as const,
    },
    {
      title: '2. Kiểm hàng & Lô',
      status: step1Status,
    },
    {
      title: '3. Nhập kho',
      status: step2Status,
    },
    {
      title: '4. Xếp kệ',
      status: step3Status,
    },
  ];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
      <Steps
        current={activeStep}
        items={items}
        onChange={onStepClick}
        className="w-full"
      />
    </div>
  );
};
