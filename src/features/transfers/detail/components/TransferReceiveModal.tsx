import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  ImportOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input, Select } from '@shared/ui';
import type { StockTransfer } from '@features/transfers/types';
import type { ReceiveLineInput, DiscrepancyInput } from './types';

interface TransferReceiveModalProps {
  open: boolean;
  onClose: () => void;
  transfer: StockTransfer;
  onConfirm: (
    lines: ReceiveLineInput[],
    discrepancyInfo?: DiscrepancyInput,
    receiverName?: string,
  ) => void;
  formatVND: (num: number) => string;
}

export const TransferReceiveModal: React.FC<TransferReceiveModalProps> = React.memo(({
  open,
  onClose,
  transfer,
  onConfirm,
  formatVND: _formatVND,
}) => {
  const [receiverName, setReceiverName] = useState('Phạm Quốc Hưng (Thủ kho nhận)');
  const [receiverNameError, setReceiverNameError] = useState('');
  const [lines, setLines] = useState<ReceiveLineInput[]>([]);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [proposal, setProposal] = useState('Đề xuất ghi nhận vỡ do vận chuyển chuyển sang kho hàng hỏng');
  const [faultParty, setFaultParty] = useState<'transporter' | 'source_warehouse' | 'dest_warehouse'>('transporter');

  useEffect(() => {
    if (open && transfer.items) {
      setLines(
        transfer.items.map((it) => ({
          itemId: it.id,
          importBoxes: it.importBoxes > 0 ? it.importBoxes : it.exportBoxes,
          destLocation: it.destLocation || 'K2-A-01-01',
          note: it.note || '',
        })),
      );
      if (transfer.discrepancy) {
        setReason(transfer.discrepancy.reason || '');
        setProposal(transfer.discrepancy.proposal || '');
      }
      setReceiverNameError('');
      setReasonError('');
    }
  }, [open, transfer]);

  const updateLine = (itemId: string, updates: Partial<ReceiveLineInput>) => {
    setLines((prev) =>
      prev.map((l) => (l.itemId === itemId ? { ...l, ...updates } : l)),
    );
  };

  const hasDiscrepancy = useMemo(() => {
    return lines.some((l) => {
      const orig = transfer.items?.find((it) => it.id === l.itemId);
      return orig && l.importBoxes !== orig.exportBoxes;
    });
  }, [lines, transfer.items]);

  const totalDiffBoxes = useMemo(() => {
    return lines.reduce((acc, l) => {
      const orig = transfer.items?.find((it) => it.id === l.itemId);
      return acc + (l.importBoxes - (orig?.exportBoxes || 0));
    }, 0);
  }, [lines, transfer.items]);

  const handleSave = () => {
    let hasErr = false;
    if (!receiverName.trim()) {
      setReceiverNameError('Vui lòng nhập tên người kiểm nhận');
      hasErr = true;
    }
    if (hasDiscrepancy && !reason.trim()) {
      setReasonError('Vui lòng nhập nguyên nhân chênh lệch để Store Owner phê duyệt');
      hasErr = true;
    }

    if (hasErr) return;

    setReceiverNameError('');
    setReasonError('');

    const discrepancyInfo: DiscrepancyInput | undefined = hasDiscrepancy
      ? { reason: reason.trim(), proposal: proposal.trim(), faultParty }
      : undefined;

    onConfirm(lines, discrepancyInfo, receiverName.trim());
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ghi nhận nhận hàng chuyển kho thực tế"
      width={720}
      footer={
        <div className="flex items-center justify-between pt-2 border-t border-border-divider">
          <div className="text-xs text-text-muted">
            {hasDiscrepancy ? (
              <span className="text-status-error font-bold flex items-center gap-1">
                <WarningOutlined /> Chênh lệch {Math.abs(totalDiffBoxes)} hộp gạch → Chuyển Store Owner duyệt
              </span>
            ) : (
              <span className="text-brand font-semibold flex items-center gap-1">
                <CheckCircleOutlined /> Khớp 100% số lượng xuất
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              leftIcon={<ImportOutlined />}
              onClick={handleSave}
              className="font-bold shadow-sm"
            >
              Xác nhận nhận hàng
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-2 text-xs">
        <div className="p-3 bg-bg-neutral/40 rounded-xl border border-border-divider flex items-center justify-between">
          <div>
            <span className="text-text-muted text-[11px] block">Mã phiếu điều chuyển:</span>
            <span className="font-mono font-bold text-brand text-sm">{transfer.code}</span>
          </div>
          <div>
            <span className="text-text-muted text-[11px] block">Tuyến giao nhận:</span>
            <span className="font-semibold text-text-main">
              {transfer.fromWarehouse} ➔ {transfer.toWarehouse}
            </span>
          </div>
          <div>
            <span className="text-text-muted text-[11px] block">Lái xe giao hàng:</span>
            <span className="font-semibold text-text-main">{transfer.driverName || 'N/A'}</span>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-text-main mb-1">
            Người kiểm nhận (Thủ kho nhận) <span className="text-status-error">*</span>:
          </label>
          <Input
            value={receiverName}
            status={receiverNameError ? 'error' : undefined}
            onChange={(e) => {
              setReceiverName(e.target.value);
              if (receiverNameError) setReceiverNameError('');
            }}
            placeholder="Nhập tên người nhận..."
          />
          {receiverNameError && (
            <span className="text-status-error text-xs mt-1 block">
              {receiverNameError}
            </span>
          )}
        </div>

        {/* Lines */}
        <div>
          <label className="block font-bold text-text-main mb-2">
            Danh sách dòng hàng nhận thực tế:
          </label>
          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {transfer.items?.map((it) => {
              const line = lines.find((l) => l.itemId === it.id);
              const currentBoxes = line?.importBoxes ?? it.exportBoxes;
              const diff = currentBoxes - it.exportBoxes;

              return (
                <div
                  key={it.id}
                  className="p-3 rounded-lg border border-border-divider bg-white space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-text-main">{it.productName}</span>
                      <span className="font-mono text-text-muted text-[11px] ml-2">
                        Lô: {it.lotNumber} ({it.colorTone || 'B01'} - {it.calibre || 'C1'})
                      </span>
                    </div>
                    <span className="text-text-muted">
                      Xuất: <strong className="text-text-main font-mono">{it.exportBoxes} hộp</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                    <div>
                      <span className="text-[11px] text-text-muted block mb-0.5">SL nhận (hộp):</span>
                      <Input
                        type="number"
                        min={0}
                        value={currentBoxes}
                        onChange={(e) =>
                          updateLine(it.id, { importBoxes: Number(e.target.value) })
                        }
                        className="w-full font-mono font-bold"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-text-muted block mb-0.5">Vị trí nhập kho:</span>
                      <Input
                        value={line?.destLocation || ''}
                        onChange={(e) => updateLine(it.id, { destLocation: e.target.value })}
                        placeholder="VD: K2-B-01-01"
                        className="w-full font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-text-muted block mb-0.5">Chênh lệch:</span>
                      <div className="p-1.5 rounded bg-bg-neutral text-center font-mono font-bold">
                        {diff === 0 ? (
                          <span className="text-brand">Khớp</span>
                        ) : (
                          <span className="text-status-error">
                            {diff < 0 ? `Thiếu ${Math.abs(diff)}` : `Thừa ${diff}`} hộp
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Discrepancy section */}
        {hasDiscrepancy && (
          <div className="p-3.5 rounded-xl border border-status-error/30 bg-status-error/5 space-y-3">
            <div className="font-bold text-status-error flex items-center gap-1.5">
              <AlertOutlined /> Phát hiện chênh lệch hàng giao nhận
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Nguyên nhân chênh lệch <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={reason}
                status={reasonError ? 'error' : undefined}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError('');
                }}
                placeholder="VD: Xe tải phanh gấp làm đổ vỡ 4 hộp tại sàn xe..."
                rows={2}
              />
              {reasonError && (
                <span className="text-status-error text-xs mt-1 block">
                  {reasonError}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-text-main mb-1">
                  Đề xuất xử lý từ thủ kho:
                </label>
                <Input
                  value={proposal}
                  onChange={(e) => setProposal(e.target.value)}
                  placeholder="VD: Chuyển hàng vỡ sang kho hư hỏng..."
                />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">
                  Phía chịu trách nhiệm:
                </label>
                <Select
                  value={faultParty}
                  onChange={(v) =>
                    setFaultParty(v as 'transporter' | 'source_warehouse' | 'dest_warehouse')
                  }
                  options={[
                    { value: 'transporter', label: 'Tài xế / Nhà xe vận chuyển' },
                    { value: 'source_warehouse', label: 'Kho xuất (bốc thiếu / nhầm)' },
                    { value: 'dest_warehouse', label: 'Kho nhận kiểm đếm' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
});

TransferReceiveModal.displayName = 'TransferReceiveModal';

