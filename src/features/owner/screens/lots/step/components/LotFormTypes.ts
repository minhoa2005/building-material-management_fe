import type { TileLot } from '@features/owner/ownerTypes';

export interface LotFormInitialValues {
  productId?: string;
  productSku?: string;
  productName?: string;
  lotNumber?: string;
  colorTone?: string;
  calibre?: string;
  manufactureDate?: string; // DD/MM/YYYY
  supplierName?: string;
  importDocNumber?: string;
  warehouseName?: string;
  notes?: string;
  grade?: 'A1' | 'A2' | 'B';
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4';
  factoryBatchCode?: string;
  initialBoxes?: number;
}

export interface LotFormProps {
  initialValues?: LotFormInitialValues;
  onSuccess: (newLot: TileLot) => void;
  onCancel: () => void;
  isModal?: boolean;
}
