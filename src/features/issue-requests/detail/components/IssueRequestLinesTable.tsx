import React from 'react';
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { IssueRequest, IssueRequestLineItem } from '@features/issue-requests/issueRequestTypes';
import type { LineStockCheck } from '../hooks/useIssueRequestDetail';
import { formatCurrency } from '@shared/lib/format';
import { ISSUE_REQUEST_CURRENCY } from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestLinesTableProps {
  request: IssueRequest;
  getLineAvailableStock: (line: IssueRequestLineItem) => LineStockCheck;
}

export const IssueRequestLinesTable: React.FC<IssueRequestLinesTableProps> = React.memo(
  ({ request, getLineAvailableStock }) => {
    const isPastPicking =
      request.status === 'dispatched' || request.status === 'delivered';

    const formatVND = (num: number) => formatCurrency(num, ISSUE_REQUEST_CURRENCY);

    const columns: ColumnsType<IssueRequestLineItem> = [
      {
        title: 'STT',
        key: 'index',
        width: 50,
        align: 'center',
        render: (_, __, idx) => (
          <span className="text-xs text-text-muted">{idx + 1}</span>
        ),
      },
      {
        title: 'Sản Phẩm & Quy Cách',
        key: 'product',
        width: 250,
        render: (_, line) => (
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-xs text-brand">
                {line.productSku}
              </span>
              <span className="text-(length:--font-size-sm) text-text-muted">{line.brand}</span>
            </div>
            <strong className="block text-xs text-text-main line-clamp-1">
              {line.productName}
            </strong>
          </div>
        ),
      },
      {
        title: 'SL Khách Cần',
        key: 'requiredQty',
        width: 140,
        render: (_, line) => (
          <div className="space-y-0.5 text-xs">
            <span className="font-bold text-text-main">
              {line.requiredQty.toLocaleString()}{' '}
              <span className="font-normal text-text-muted">
                {line.unit === 'sqm' ? 'm²' : 'hộp'}
              </span>
            </span>
            {line.unit === 'sqm' && (
              <div className="text-(length:--font-size-sm) text-text-muted">
                Hao hụt: <span className="font-medium">{line.lossRate}%</span>
              </div>
            )}
          </div>
        ),
      },
      {
        title: 'SL Xuất (Hộp)',
        key: 'computed',
        width: 150,
        render: (_, line) => (
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-text-main">
              {line.issueQtyBoxes}{' '}
              <span className="font-normal text-text-muted">hộp</span>
            </div>
            <div className="text-(length:--font-size-sm) text-brand font-semibold">
              ≈ {line.actualSqm.toLocaleString()}{' '}
              <span className="font-normal text-text-muted">m² thực</span>
            </div>
          </div>
        ),
      },
      // 5. Tồn khả dụng hiện tại (ẩn sau khi đã qua Đang soạn hàng)
      ...(!isPastPicking
        ? [
            {
              title: 'Tồn Khả Dụng',
              key: 'stock',
              width: 160,
              render: (_: unknown, line: IssueRequestLineItem) => {
                const stock = getLineAvailableStock(line);
                return (
                  <div className="space-y-1 text-xs">
                    <span className="font-mono font-medium text-text-main">
                      {stock.totalAvailSqm.toLocaleString()} m²
                    </span>
                    {stock.isShort && (
                      <div className="flex items-center gap-1 text-(length:--font-size-sm) text-status-warning font-semibold">
                        <ExclamationCircleOutlined />
                        <span>Thiếu {stock.shortDiff} m²</span>
                      </div>
                    )}
                  </div>
                );
              },
            },
          ]
        : []),
      {
        title: 'Lô Chỉ Định & Gán',
        key: 'lots',
        width: 250,
        render: (_, line) => {
          const isMultipleLots = (line.allocatedLots?.length ?? 0) > 1;

          return (
            <div className="space-y-1 text-xs">
              {/* Lô chỉ định bởi Sales */}
              <div className="text-(length:--font-size-sm)">
                <span className="text-text-muted">Chỉ định: </span>
                {line.assignedLotNumber ? (
                  <strong className="text-text-main font-mono">
                    {line.assignedLotNumber}
                    {line.assignedLotTone && ` (${line.assignedLotTone})`}
                  </strong>
                ) : (
                  <span className="italic text-text-muted">Để kho tự gán</span>
                )}
              </div>

              {/* Lô do kho gán */}
              {line.allocatedLots && line.allocatedLots.length > 0 ? (
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-(length:--font-size-sm) text-text-muted">Kho gán: </span>
                    {line.allocatedLots.map((al) => (
                      <span
                        key={al.lotId}
                        className="font-mono text-(length:--font-size-sm) bg-bg-light px-2 py-0.5 rounded-sm border border-border-divider/50"
                      >
                        {al.lotNumber} ({al.boxes} h)
                      </span>
                    ))}
                    {isMultipleLots && (
                      <Tag color="warning" className="text-(length:--font-size-sm) px-1 py-0">
                        Khác tone ({line.allocatedLots.length} lô)
                      </Tag>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-(length:--font-size-sm) text-text-muted italic">
                  Chưa gán lô soạn
                </div>
              )}
            </div>
          );
        },
      },
      {
        title: 'Thực Xuất & Lệch',
        key: 'picked',
        width: 150,
        render: (_, line) => {
          if (line.actualPickedBoxes === undefined) {
            return (
              <span className="text-xs text-text-muted italic">—</span>
            );
          }

          const diff =
            line.differenceBoxes !== undefined
              ? line.differenceBoxes
              : line.actualPickedBoxes - line.issueQtyBoxes;

          return (
            <div className="space-y-0.5 text-xs">
              <strong className="text-text-main font-bold">
                {line.actualPickedBoxes}{' '}
                <span className="font-normal text-text-muted">hộp</span>
              </strong>
              {diff !== 0 ? (
                <div
                  className={`text-(length:--font-size-sm) font-semibold ${
                    diff > 0 ? 'text-brand' : 'text-status-warning'
                  }`}
                >
                  {diff > 0 ? `+${diff}` : `${diff}`} hộp lệch
                </div>
              ) : (
                <div className="text-(length:--font-size-sm) text-status-success flex items-center gap-0.5">
                  <CheckCircleOutlined className="text-(length:--font-size-sm)" /> Khớp lệnh
                </div>
              )}
            </div>
          );
        },
      },
    ];

    return (
      <Card className="border-border-divider bg-bg-main shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-text-main">
              Danh Sách Gạch Ốp Lát Yêu Cầu Xuất ({request.items.length} dòng)
            </h2>
            <span className="text-xs text-text-muted">
              (Nhấn biểu tượng [+] để xem chi tiết đơn giá, thành tiền & mẻ lô)
            </span>
          </div>
        </div>

        <Table<IssueRequestLineItem>
          rowKey="id"
          columns={columns}
          dataSource={request.items}
          pagination={false}
          size="middle"
          expandable={{
            expandedRowRender: (line) => (
              <div className="rounded-md bg-bg-light p-4 space-y-3 text-xs border border-border-divider/50">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <span className="text-text-muted block text-(length:--font-size-sm)">Đơn giá niêm yết:</span>
                    <strong className="text-text-main font-mono">
                      {formatVND(line.unitPrice)} / m²
                    </strong>
                  </div>
                  <div>
                    <span className="text-text-muted block text-(length:--font-size-sm)">Tổng thành tiền:</span>
                    <strong className="text-brand font-mono text-sm font-bold">
                      {formatVND(line.totalAmount)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-text-muted block text-(length:--font-size-sm)">Tổng tải trọng dòng:</span>
                    <span className="text-text-main font-medium">
                      {line.weightKg.toLocaleString()} kg (≈ {(line.weightKg / 1000).toFixed(2)} tấn)
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block text-(length:--font-size-sm)">Chấp nhận ghép nhiều lô:</span>
                    <span className="text-text-main font-medium">
                      {line.acceptMultiLot ? 'Khách đồng ý nhận khác lô' : 'Yêu cầu cùng lô/tone'}
                    </span>
                  </div>
                </div>

                {line.allocatedLots && line.allocatedLots.length > 0 && (
                  <div className="pt-2 border-t border-border-divider/40">
                    <span className="text-(length:--font-size-sm) font-semibold text-text-muted block mb-1">
                      Chi tiết phân bổ mẻ lô kho:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {line.allocatedLots.map((al, idx) => (
                        <div
                          key={idx}
                          className="rounded-sm border border-border-divider bg-bg-main px-3 py-1 text-xs"
                        >
                          <span className="font-mono font-bold text-brand">{al.lotNumber}</span>
                          <span className="text-text-muted">, Tone: {al.tone}, </span>
                          <strong className="text-text-main">{al.boxes} hộp</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {line.notes && (
                  <div className="pt-2 border-t border-border-divider/40 text-(length:--font-size-sm) text-text-muted flex items-start gap-1">
                    <InfoCircleOutlined className="mt-0.5" />
                    <span>Ghi chú dòng: {line.notes}</span>
                  </div>
                )}
              </div>
            ),
          }}
        />

        {/* Footer KPI Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border-divider/60 text-xs bg-bg-light/60 p-3 rounded-md">
          <div className="flex flex-wrap items-center gap-6 divide-x divide-border-divider/60">
            <div>
              <span className="text-text-muted block text-(length:--font-size-sm)">Tổng số dòng</span>
              <strong className="text-sm font-bold text-text-main">
                {request.totalBoxes !== undefined ? request.items.length : 0} dòng
              </strong>
            </div>
            <div className="pl-6">
              <span className="text-text-muted block text-(length:--font-size-sm)">Tổng số hộp</span>
              <strong className="text-sm font-bold text-text-main">
                {request.totalBoxes.toLocaleString()} hộp
              </strong>
            </div>
            <div className="pl-6">
              <span className="text-text-muted block text-(length:--font-size-sm)">Tổng diện tích thực</span>
              <strong className="text-sm font-bold text-brand">
                {request.totalSqm.toLocaleString()} m²
              </strong>
            </div>
            <div className="pl-6">
              <span className="text-text-muted block text-(length:--font-size-sm)">Tổng tải trọng</span>
              <strong className="text-sm font-bold text-text-main">
                {request.totalWeightKg.toLocaleString()} kg (≈ {(request.totalWeightKg / 1000).toFixed(2)} tấn)
              </strong>
            </div>
          </div>

          <div className="text-right">
            <span className="text-text-muted block text-(length:--font-size-sm)">Tổng giá trị đơn hàng dự kiến</span>
            <strong className="text-lg font-bold text-brand font-mono">
              {formatVND(request.totalAmount)}
            </strong>
          </div>
        </div>
      </Card>
    );
  },
);

IssueRequestLinesTable.displayName = 'IssueRequestLinesTable';

