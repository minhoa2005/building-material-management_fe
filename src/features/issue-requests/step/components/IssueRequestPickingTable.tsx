import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Card, EmptyState, Input, Select, Tag } from '@shared/ui';
import { inventoryStore } from '@features/inventory/inventoryStore';
import type {
  AllocatedLotItem,
  IssueRequest,
  IssueRequestLineItem,
} from '@features/issue-requests/issueRequestTypes';

interface IssueRequestPickingTableProps {
  request: IssueRequest;
  lines: IssueRequestLineItem[];
  isEditable: boolean;
  onAutoSuggestLine: (lineId: string) => void;
  onAddAllocationRow: (lineId: string) => void;
  onRemoveAllocationRow: (lineId: string, lotIndex: number) => void;
  onUpdateAllocationField: (
    lineId: string,
    lotIndex: number,
    field: keyof AllocatedLotItem,
    value: unknown,
  ) => void;
}

const DISCREPANCY_REASONS: Array<{
  value: AllocatedLotItem['discrepancyReason'];
  label: string;
}> = [
  { value: 'Vỡ khi bốc xếp', label: 'Vỡ khi bốc xếp (Tự động ghi nhận hàng lỗi M-N11)' },
  { value: 'Thiếu hàng tại vị trí', label: 'Thiếu hàng tại vị trí (Số lượng thực tế ít hơn số liệu)' },
  { value: 'Khác', label: 'Lý do khác' },
];

export const IssueRequestPickingTable: React.FC<IssueRequestPickingTableProps> = React.memo(({
  request,
  lines,
  isEditable,
  onAutoSuggestLine,
  onAddAllocationRow,
  onRemoveAllocationRow,
  onUpdateAllocationField,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
          <span>Chi tiết phân bổ lô & Bốc hàng thực xuất</span>
          <span className="text-xs font-normal text-text-muted">
            ({lines.length} dòng sản phẩm)
          </span>
        </h3>
        <span className="text-xs text-text-muted">
          * Tổng SL gán phải bằng SL xuất. Nếu có chênh lệch thực tế, vui lòng chọn lý do.
        </span>
      </div>

      {lines.length === 0 ? (
        <Card className="rounded-xl border border-border-default p-8 text-center bg-white">
          <EmptyState description="Không có dòng sản phẩm nào trong yêu cầu xuất kho này." />
        </Card>
      ) : (
        lines.map((line, lineIndex) => {
          const allocatedLots = line.allocatedLots || [];
          const totalAssigned = allocatedLots.reduce((sum, l) => sum + l.boxes, 0);
          const totalPicked = allocatedLots.reduce(
            (sum, l) => sum + (l.actualPickedBoxes ?? l.boxes),
            0,
          );
          const isLineEnough = totalAssigned === line.issueQtyBoxes;
          const isLineOver = totalAssigned > line.issueQtyBoxes;

          // Available lots in warehouse for this product
          const availableLots = inventoryStore.getAvailableLotsForProduct(
            line.productSku,
            request.warehouseName,
          );

          // Check if no single lot is enough and mixing is not allowed
          const hasSingleLotEnough = availableLots.some((l) => l.boxes >= line.issueQtyBoxes);
          const cannotFulfillDueToSingleLotRule =
            !hasSingleLotEnough && !line.acceptMultiLot && !line.assignedLotNumber;

          return (
            <Card
              key={line.id}
              className={`rounded-xl border transition-shadow bg-white p-0 shadow-xs overflow-hidden ${
                cannotFulfillDueToSingleLotRule
                  ? 'border-color-error/60'
                  : isLineEnough
                    ? 'border-border-default'
                    : 'border-status-warning-border'
              }`}
            >
              {/* Header của dòng yêu cầu */}
              <div className="p-4 bg-fill-quaternary border-b border-border-default flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-text-primary text-sm">
                      #{lineIndex + 1}. {line.productName}
                    </span>
                    <span className="font-mono text-xs font-semibold text-brand-primary">
                      {line.productSku}
                    </span>
                    <Tag color="default">{line.brand}</Tag>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                    <span>
                      SL yêu cầu: <strong className="text-text-primary">{line.issueQtyBoxes} hộp</strong> ({line.actualSqm} m²)
                    </span>
                    {line.assignedLotNumber ? (
                      <Tag color="purple" className="font-semibold">
                        Lô chỉ định Sales: {line.assignedLotNumber}{' '}
                        {line.assignedLotTone ? `(${line.assignedLotTone})` : ''}
                      </Tag>
                    ) : (
                      <span className="text-text-muted">Không chỉ định lô</span>
                    )}
                    {line.acceptMultiLot ? (
                      <Tag color="cyan">Khách nhận nhiều lô</Tag>
                    ) : (
                      <Tag color="orange">Chỉ nhận 1 lô duy nhất</Tag>
                    )}
                  </div>
                </div>

                {/* Status & actions */}
                <div className="flex items-center gap-2 self-start md:self-auto">
                  <div className="text-right mr-2">
                    <div className="text-xs font-bold">
                      {isLineEnough ? (
                        <span className="text-color-success flex items-center gap-1">
                          <CheckCircleOutlined /> Đã gán {totalAssigned}/{line.issueQtyBoxes} hộp
                        </span>
                      ) : isLineOver ? (
                        <span className="text-color-error font-semibold">
                          Gán dư: {totalAssigned}/{line.issueQtyBoxes} hộp
                        </span>
                      ) : (
                        <span className="text-status-warning font-semibold">
                          Chưa đủ: {totalAssigned}/{line.issueQtyBoxes} hộp
                        </span>
                      )}
                    </div>
                    {totalPicked !== totalAssigned && (
                      <div className="text-(length:--font-size-sm) text-text-muted">
                        Thực xuất: <strong>{totalPicked}</strong> hộp (lệch {totalPicked - totalAssigned})
                      </div>
                    )}
                  </div>

                  {isEditable && (
                    <>
                      <Button
                        size="small"
                        variant="outline"
                        onClick={() => onAutoSuggestLine(line.id)}
                        className="text-xs"
                      >
                        <ThunderboltOutlined className="mr-1 text-brand-primary" />
                        Gợi ý lô
                      </Button>
                      {line.acceptMultiLot && (
                        <Button
                          size="small"
                          onClick={() => onAddAllocationRow(line.id)}
                          className="text-xs"
                        >
                          <PlusOutlined className="mr-1" />
                          Thêm lô
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Cảnh báo vi phạm quy tắc 1 lô */}
              {cannotFulfillDueToSingleLotRule && (
                <div className="p-3 bg-status-danger-light border-b border-status-danger-border text-color-error text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertOutlined className="text-sm" />
                    <span>
                      <strong>Quy tắc chặn gán:</strong> Trong kho không có lô nào đủ một mình{' '}
                      {line.issueQtyBoxes} hộp, và khách hàng <strong>KHÔNG</strong> chấp nhận khác lô.
                    </span>
                  </div>
                  <Tag color="error" className="font-semibold">
                    Cần Trả về Sales
                  </Tag>
                </div>
              )}

              {/* Danh sách các lô được phân bổ */}
              <div className="p-4 space-y-3">
                {allocatedLots.length === 0 ? (
                  <div className="py-6 text-center text-xs text-text-muted bg-fill-quaternary rounded-md border border-dashed border-border-default">
                    Chưa gán lô nào cho sản phẩm này. Nhấn &quot;Gợi ý lô&quot; hoặc chọn lô bên dưới.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border-default text-text-muted font-semibold">
                          <th className="pb-2 pl-2">Lô gán xuất</th>
                          <th className="pb-2">Vị trí lấy</th>
                          <th className="pb-2">Tone / Cỡ</th>
                          <th className="pb-2 text-right">Tồn khả dụng</th>
                          <th className="pb-2 text-right w-28">SL gán (hộp)</th>
                          <th className="pb-2 text-right w-28">SL thực xuất</th>
                          <th className="pb-2 w-48">Lý do chênh lệch</th>
                          {isEditable && <th className="pb-2 w-10 text-center">Xoá</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {allocatedLots.map((lot, lotIndex) => {
                          const lotOptions = availableLots.map((avail) => ({
                            value: avail.lotNumber,
                            label: `${avail.lotNumber} (${avail.boxes} hộp khả dụng - Ô ${avail.locationCode})`,
                          }));

                          // If current lot is not in options, add it
                          if (!lotOptions.some((o) => o.value === lot.lotNumber)) {
                            lotOptions.unshift({
                              value: lot.lotNumber,
                              label: `${lot.lotNumber} (Đang chọn)`,
                            });
                          }

                          const actualPicked = lot.actualPickedBoxes ?? lot.boxes;
                          const hasDifference = actualPicked < lot.boxes;

                          return (
                            <tr key={lotIndex} className="hover:bg-fill-quaternary/40 transition-colors">
                              {/* 1. Lô gán */}
                              <td className="py-3 pl-2 font-mono font-medium text-text-primary">
                                {isEditable ? (
                                  <Select
                                    value={lot.lotNumber}
                                    onChange={(val) =>
                                      onUpdateAllocationField(
                                        line.id,
                                        lotIndex,
                                        'lotNumber',
                                        val,
                                      )
                                    }
                                    options={lotOptions}
                                    className="w-full min-w-[180px]"
                                  />
                                ) : (
                                  <span className="font-semibold text-text-primary">
                                    {lot.lotNumber}
                                  </span>
                                )}
                              </td>

                              {/* 2. Vị trí */}
                              <td className="py-3 text-brand-primary font-mono font-bold">
                                {lot.locationCode || 'K1-A-01'}
                              </td>

                              {/* 3. Tone & Cỡ */}
                              <td className="py-3 text-text-secondary">
                                <div>Tone {lot.tone || 'Chuẩn'}</div>
                                {lot.calibre && (
                                  <div className="text-(length:--font-size-sm) text-text-muted">
                                    Cal {lot.calibre}, {lot.nominalSize || 'Tiêu chuẩn'}
                                  </div>
                                )}
                              </td>

                              {/* 4. Tồn khả dụng */}
                              <td className="py-3 text-right font-semibold text-text-secondary">
                                {lot.availableBoxes !== undefined ? (
                                  `${lot.availableBoxes.toLocaleString()} hộp`
                                ) : (
                                  '-'
                                )}
                              </td>

                              {/* 5. SL gán (hộp) */}
                              <td className="py-3 text-right">
                                {isEditable ? (
                                  <Input
                                    type="number"
                                    min={1}
                                    value={lot.boxes || ''}
                                    onChange={(e) =>
                                      onUpdateAllocationField(
                                        line.id,
                                        lotIndex,
                                        'boxes',
                                        parseInt(e.target.value, 10) || 0,
                                      )
                                    }
                                    className="text-right font-bold w-24"
                                  />
                                ) : (
                                  <span className="font-bold text-text-primary">
                                    {lot.boxes} hộp
                                  </span>
                                )}
                              </td>

                              {/* 6. SL thực xuất */}
                              <td className="py-3 text-right">
                                {isEditable ? (
                                  <Input
                                    type="number"
                                    min={0}
                                    max={lot.boxes}
                                    value={actualPicked ?? ''}
                                    onChange={(e) =>
                                      onUpdateAllocationField(
                                        line.id,
                                        lotIndex,
                                        'actualPickedBoxes',
                                        parseInt(e.target.value, 10) || 0,
                                      )
                                    }
                                    className={`text-right font-bold w-24 ${
                                      hasDifference ? 'text-color-error' : 'text-color-success'
                                    }`}
                                  />
                                ) : (
                                  <span
                                    className={`font-bold ${
                                      hasDifference ? 'text-color-error' : 'text-text-primary'
                                    }`}
                                  >
                                    {actualPicked} hộp
                                  </span>
                                )}
                              </td>

                              {/* 7. Lý do chênh lệch */}
                              <td className="py-3">
                                {hasDifference ? (
                                  isEditable ? (
                                    <div className="space-y-1">
                                      <Select
                                        value={lot.discrepancyReason}
                                        onChange={(val) =>
                                          onUpdateAllocationField(
                                            line.id,
                                            lotIndex,
                                            'discrepancyReason',
                                            val,
                                          )
                                        }
                                        placeholder="Chọn lý do chênh..."
                                        options={DISCREPANCY_REASONS}
                                        className="w-full"
                                      />
                                      {lot.discrepancyReason === 'Vỡ khi bốc xếp' && (
                                        <span className="text-(length:--font-size-sm) text-color-error flex items-center gap-1">
                                          <InfoCircleOutlined /> Sẽ tạo biên bản hàng lỗi {lot.boxes - actualPicked} hộp
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <Tag color={lot.discrepancyReason === 'Vỡ khi bốc xếp' ? 'error' : 'warning'}>
                                      {lot.discrepancyReason || 'Thiếu hàng'}
                                    </Tag>
                                  )
                                ) : (
                                  <span className="text-text-muted italic">Đủ số lượng</span>
                                )}
                              </td>

                              {/* 8. Nút xoá */}
                              {isEditable && (
                                <td className="py-3 text-center">
                                  {allocatedLots.length > 1 && (
                                    <Button
                                      size="small"
                                      variant="ghost"
                                      danger
                                      icon={<DeleteOutlined />}
                                      onClick={() => onRemoveAllocationRow(line.id, lotIndex)}
                                      className="h-7! w-7! p-0!"
                                    />
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
});

IssueRequestPickingTable.displayName = 'IssueRequestPickingTable';


