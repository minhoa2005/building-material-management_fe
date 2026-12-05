import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState } from "react";
import { BarcodeOutlined } from "@ant-design/icons";
import { Alert, Button, Dialog, Input } from "@shared/ui";
import { LotFormFields } from "@features/lots";
import type { LotListItem } from "@features/lots/api/lotsApi";
import type { InspectionContextResponse } from "@shared/types/inspections/inspection.types";

type Batch = NonNullable<InspectionContextResponse["batches"]>[number];

// Same matching as the server: trimmed, inner spaces collapsed, any letter case.
const printedKey = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");

export interface LotPickerModalProps {
  product: { id: string; label: string };
  /** Verified lots of this product only, oldest first. */
  batches: Batch[];
  canCreate: boolean;
  onSelect: (lotId: string) => void;
  onCreated: (lot: LotListItem) => Promise<unknown> | void;
  onClose: () => void;
}

/** QĐ-01: the worker types the lot number printed on the carton, then picks the match or registers the lot. */
export const LotPickerModal: React.FC<LotPickerModalProps> = ({ product, batches, canCreate, onSelect, onCreated, onClose }) => {
  const {name: packagingName} = usePackagingUnit();

  const [printed, setPrinted] = useState("");
  const [saving, setSaving] = useState(false);
  const key = printedKey(printed);
  const matches = key ? batches.filter((batch) => printedKey(batch.manufacturerLot) === key) : [];

  return (
    <Dialog
      open
      onClose={saving ? () => undefined : onClose}
      title="Chọn số lô"
      icon={<BarcodeOutlined />}
      width={640} // --size-modal-md; Dialog only accepts a number.
    >
      <div className="space-y-4 pt-2">
        <div>
          <div className="text-xs font-medium text-text-secondary">Sản phẩm</div>
          <div className="text-sm font-semibold text-text-main">{product.label}</div>
        </div>
        <div>
          <label htmlFor="printed-lot" className="mb-1 block text-sm">Số lô in trên {packagingName.toLocaleLowerCase('vi')}</label>
          <Input id="printed-lot" autoFocus maxLength={100} className="font-mono" placeholder="Ví dụ: L2611-A01"
            value={printed} disabled={saving} onChange={(event) => setPrinted(event.target.value)} />
        </div>
        {matches.map((batch) => (
          <div key={batch.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-divider p-3">
            <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              {([
                ["Số lô", batch.manufacturerLot],
                ["Tông màu", batch.tone || "—"],
                ["Cỡ gạch", batch.calibre || "—"],
                [`Viên / ${packagingName.toLocaleLowerCase('vi')}`, batch.piecesPerCarton],
              ] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-text-secondary">{label}</dt>
                  <dd className="m-0 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <Button type="primary" onClick={() => onSelect(batch.id)}>Chọn lô này</Button>
          </div>
        ))}
        {key && !matches.length && (canCreate ? (
          <>
            <Alert type="info" showIcon message="Chưa có lô này. Nhập thông tin trên bao bì để tạo lô mới." />
            <LotFormFields productId={product.id} manufacturerLot={printed.trim().replace(/\s+/g, " ")}
              defaults={batches.at(-1)} saving={saving} onSavingChange={setSaving} onCreated={onCreated} />
          </>
        ) : (
          <Alert type="warning" showIcon message="Chưa có lô này và bạn không có quyền tạo lô." />
        ))}
      </div>
    </Dialog>
  );
};
