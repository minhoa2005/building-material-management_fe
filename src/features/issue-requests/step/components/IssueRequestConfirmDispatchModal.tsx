import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Table, Tag } from '@shared/ui';
import type { IssueRequest, IssueRequestLineItem } from '@features/issue-requests/issueRequestTypes';

interface IssueRequestConfirmDispatchModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  request: IssueRequest;
  lines: IssueRequestLineItem[];
  totalPickedBoxes: number;
  totalBreakageBoxes: number;
}

export const IssueRequestConfirmDispatchModal: React.FC<IssueRequestConfirmDispatchModalProps> = React.memo(({
  open,
  onClose,
  onConfirm,
  request,
  lines,
  totalPickedBoxes,
  totalBreakageBoxes,
}) => {
  const isPickup = request.deliveryMethod === 'pickup';

  const summaryData = lines.flatMap((line) => {
    return (line.allocatedLots || []).map((lot) => ({
      key: `${line.id}-${lot.lotNumber}`,
      productName: line.productName,
      sku: line.productSku,
      lotNumber: lot.lotNumber,
      tone: lot.tone,
      locationCode: lot.locationCode || 'Kho',
      allocatedBoxes: lot.boxes,
      actualPickedBoxes: lot.actualPickedBoxes ?? lot.boxes,
      discrepancyReason: lot.discrepancyReason,
    }));
  });

  const columns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      render: (_: unknown, r: (typeof summaryData)[0]) => (
        <div>
          <div className="font-semibold text-text-primary text-xs truncate max-w-[200px]">
            {r.productName}
          </div>
          <div className="text-(length:--font-size-sm) text-text-muted font-mono">{r.sku}</div>
        </div>
      ),
    },
    {
      title: 'Lô / Tone / Vị trí',
      key: 'lot',
      render: (_: unknown, r: (typeof summaryData)[0]) => (
        <div className="text-xs">
          <span className="font-mono font-medium">{r.lotNumber}</span>
          <span className="text-text-muted text-(length:--font-size-sm)"> ({r.tone})</span>
          <div className="text-(length:--font-size-sm) text-brand-primary font-mono">{r.locationCode}</div>
        </div>
      ),
    },
    {
      title: 'SL Gán',
      dataIndex: 'allocatedBoxes',
      key: 'allocatedBoxes',
      align: 'right' as const,
      render: (val: number) => <span className="font-semibold">{val} hộp</span>,
    },
    {
      title: 'Thực xuất',
      dataIndex: 'actualPickedBoxes',
      key: 'actualPickedBoxes',
      align: 'right' as const,
      render: (val: number, r: (typeof summaryData)[0]) => (
        <div>
          <span
            className={`font-bold ${
              val < r.allocatedBoxes ? 'text-color-error' : 'text-color-success'
            }`}
          >
            {val} hộp
          </span>
          {val < r.allocatedBoxes && (
            <div className="text-(length:--font-size-sm) text-color-error font-medium">
              Thiếu {r.allocatedBoxes - val} ({r.discrepancyReason})
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Xác nhận xuất kho & Hoàn tất bàn giao"
      icon={<SendOutlined />}
      width={680}
      footer={
        <div className="flex items-center justify-between pt-3">
          <div className="text-xs text-text-muted">
            Tổng số lượng thực xuất: <strong className="text-text-primary">{totalPickedBoxes} hộp</strong>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={onClose}>Huỷ bỏ</Button>
            <Button type="primary" onClick={onConfirm}>
              Xác nhận xuất kho ngay
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {/* Banner trạng thái */}
        <div className="p-3 bg-fill-quaternary border border-border-default rounded-md text-xs space-y-1">
          <div className="flex items-center justify-between font-semibold text-text-primary">
            <span>Phiếu: {request.code}, Kho xuất: {request.warehouseName}</span>
            <Tag color={isPickup ? 'success' : 'blue'}>
              {isPickup ? 'Khách tự lấy tại kho' : 'Giao hàng tận nơi'}
            </Tag>
          </div>
          <p className="text-text-secondary leading-relaxed">
            Hệ thống sẽ trừ số lượng <strong>Giữ chỗ</strong> theo số lượng thực xuất. Phần giữ chỗ dư
            thừa (nếu có) sẽ được tự động hoàn trả về <strong>Khả dụng</strong>. Đồng thời sinh biến động kho loại <strong>Xuất</strong>.
          </p>
        </div>

        {/* Cảnh báo bể vỡ */}
        {totalBreakageBoxes > 0 && (
          <div className="p-3 bg-status-warning-light border border-status-warning-border rounded-md text-xs text-text-main space-y-1">
            <div className="font-bold flex items-center gap-2 text-text-main">
              <AlertOutlined /> Phát hiện {totalBreakageBoxes} hộp vỡ khi bốc xếp:
            </div>
            <p className="leading-relaxed">
              Số lượng vỡ này sẽ được chuyển sang trạng thái <strong>Hư hỏng</strong> và tự động
              tạo một bản ghi kiểm định hàng lỗi vào hệ thống (M-N11, nguồn: <em>Xuất kho</em>).
            </p>
          </div>
        )}

        {/* Bảng tóm tắt */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-text-muted block">
            Bảng tóm tắt hàng xuất
          </label>
          <Table
            dataSource={summaryData}
            columns={columns}
            pagination={false}
            size="small"
            className="border border-border-default rounded-md overflow-hidden"
          />
        </div>

        {isPickup ? (
          <div className="p-3 rounded-sm bg-status-success-light border border-status-success-border text-xs text-status-success flex items-center gap-2">
            <CheckCircleOutlined />
            <span>
              Hình thức giao là <strong>Khách tự lấy</strong>: Phiếu sẽ chuyển thẳng sang trạng thái{' '}
              <strong>Đã giao hàng</strong>.
            </span>
          </div>
        ) : (
          <div className="p-3 rounded-sm bg-status-info-light border border-status-info-border text-xs text-text-main flex items-center gap-2">
            <SendOutlined />
            <span>
              Hình thức giao là <strong>Vận chuyển tận nơi</strong>: Phiếu sẽ chuyển sang trạng thái{' '}
              <strong>Đã xuất kho</strong> chờ bàn giao thực tế.
            </span>
          </div>
        )}
      </div>
    </Dialog>
  );
});

IssueRequestConfirmDispatchModal.displayName = 'IssueRequestConfirmDispatchModal';

