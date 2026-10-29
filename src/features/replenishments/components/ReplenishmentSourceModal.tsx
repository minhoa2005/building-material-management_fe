import React from 'react';
import {
  FileTextOutlined,
  LockOutlined,
  ApartmentOutlined,
  CalendarOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Modal, Tag } from '@shared/ui';
import type { ReplenishmentLineDetail } from '@features/replenishments/replenishmentTypes';
import {
  triggerTypeMeta,
  formatDateTime,
  formatDecimalNumber,
} from './replenishmentUtils';

interface ReplenishmentSourceModalProps {
  line: ReplenishmentLineDetail | null;
  open: boolean;
  onClose: () => void;
}

export const ReplenishmentSourceModal: React.FC<ReplenishmentSourceModalProps> = ({
  line,
  open,
  onClose,
}) => {
  if (!line) return null;

  const { product, source, evaluationSnapshot, enteredQty, enteredUom, qtyBase, baseUom } = line;
  const trigger = source?.triggerType ? triggerTypeMeta[source.triggerType] : null;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={720}
      title={
        <div className="flex items-center gap-2">
          <ApartmentOutlined className="text-brand text-lg" />
          <span>
            Chi tiết Nguồn nhu cầu & Đánh giá hệ thống · Dòng #{line.lineNo}
          </span>
        </div>
      }
    >
      <div className="space-y-6 pt-2">
        {/* Product summary banner */}
        <div className="p-3.5 bg-bg-app rounded-lg border border-border-divider flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="font-semibold text-text-main text-base">
              {product.name || 'Sản phẩm không rõ'}
            </div>
            <div className="text-xs text-text-muted font-mono mt-0.5">
              SKU: {product.sku || 'N/A'} {product.isActive === false && '(Ngưng kinh doanh)'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-text-muted">Lượng yêu cầu:</div>
            <div className="font-bold text-brand text-base">
              {formatDecimalNumber(enteredQty)} {enteredUom?.name || enteredUom?.code || ''}
              {qtyBase && baseUom && (
                <span className="text-xs text-text-secondary font-normal ml-1">
                  (= {formatDecimalNumber(qtyBase)} {baseUom.name || baseUom.code})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Source demand section */}
        <div>
          <h4 className="text-sm font-bold text-text-main flex items-center gap-2 mb-3">
            <FileTextOutlined className="text-brand" />
            Nguồn gốc nhu cầu bổ sung
          </h4>

          <div className="bg-white border border-border-divider rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-text-muted">Loại căn cứ:</span>
              {trigger ? (
                <Tag color={trigger.tagColor}>{trigger.label}</Tag>
              ) : (
                <Tag>Chưa xác định</Tag>
              )}
            </div>

            {/* Note & Adjustment reason */}
            {line.reasonNote && (
              <div className="text-xs">
                <span className="font-semibold text-text-muted">Ghi chú nhu cầu: </span>
                <span className="text-text-main">{line.reasonNote}</span>
              </div>
            )}

            {line.quantityAdjustmentReason && (
              <div className="text-xs p-2.5 bg-amber-50 border border-amber-200 rounded text-amber-800">
                <span className="font-semibold">Lý do điều chỉnh số lượng: </span>
                <span>{line.quantityAdjustmentReason}</span>
              </div>
            )}

            {/* References */}
            {source?.references && source.references.length > 0 ? (
              <div className="mt-3 space-y-2">
                <div className="text-xs font-semibold text-text-muted">
                  Chứng từ tham chiếu liên kết:
                </div>
                <div className="space-y-2">
                  {source.references.map((ref, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded border border-border-divider bg-bg-app text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-brand">
                          {ref.documentKind}
                        </span>
                        {ref.access === 'READABLE' && ref.document ? (
                          <>
                            <span className="font-medium text-text-main">
                              {ref.document.documentNo}
                            </span>
                            {ref.document.workflowStatus && (
                              <Tag color="blue">{ref.document.workflowStatus}</Tag>
                            )}
                            <span className="text-text-muted">v{ref.document.version}</span>
                          </>
                        ) : (
                          <span className="text-text-muted italic flex items-center gap-1">
                            <LockOutlined className="text-amber-500" />
                            {ref.lineId || ref.id} (Không đủ quyền xem chi tiết chứng từ)
                          </span>
                        )}
                      </div>
                      <Tag color={ref.access === 'READABLE' ? 'success' : 'default'}>
                        {ref.access === 'READABLE' ? 'Được phép xem' : 'Bị giới hạn'}
                      </Tag>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs text-text-muted italic">
                Không có chứng từ tham chiếu hệ thống (Nhu cầu phát sinh thủ công).
              </div>
            )}
          </div>
        </div>

        {/* Evaluation snapshot section */}
        {evaluationSnapshot && (
          <div>
            <h4 className="text-sm font-bold text-text-main flex items-center gap-2 mb-3">
              <InfoCircleOutlined className="text-brand" />
              Ảnh chụp đánh giá hệ thống tại thời điểm lập
              {evaluationSnapshot.evaluatedAt && (
                <span className="text-xs text-text-muted font-normal flex items-center gap-1">
                  <CalendarOutlined />
                  {formatDateTime(evaluationSnapshot.evaluatedAt)}
                </span>
              )}
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-brand/5 border border-brand/20 rounded-lg">
                <div className="text-[11px] text-text-muted">Lượng hệ thống gợi ý:</div>
                <div className="text-lg font-bold text-brand">
                  {formatDecimalNumber(evaluationSnapshot.suggestedQtyBase)}
                  <span className="text-xs font-normal text-text-muted ml-1">
                    {baseUom?.name || baseUom?.code || 'ĐV chuẩn'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Tồn khả dụng lúc đánh giá:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.availableQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Kho khác có thể chi viện:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.otherWarehouseCoverageQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Nhu cầu còn thiếu:</div>
                <div className="text-base font-semibold text-amber-700">
                  {formatDecimalNumber(evaluationSnapshot.remainingDemandQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Lượng đã giữ chỗ:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.reservedForDemandQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Hàng đang về (Incoming PO):</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.incomingCoverageQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Yêu cầu khác đang chờ duyệt:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.pendingRequestCoverageQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Định mức tồn tối thiểu:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.minimumQtyBase)}
                </div>
              </div>

              <div className="p-3 bg-bg-app border border-border-divider rounded-lg">
                <div className="text-[11px] text-text-muted">Định mức tồn mục tiêu:</div>
                <div className="text-base font-semibold text-text-main">
                  {formatDecimalNumber(evaluationSnapshot.targetQtyBase)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

