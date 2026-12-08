import React from 'react';
import {
  ApartmentOutlined,
  CalendarOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Modal, Tag } from '@shared/ui';
import { useUnitName } from '@shared/lib/useUnitName';
import type { ReplenishmentLineDetail } from '@shared/types/replenishments/replenishment.types';
import {
  formatDateTime,
  formatDecimalNumber,
  triggerTypeMeta,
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
  const unitName = useUnitName();
  if (!line) return null;

  const { product, source, evaluationSnapshot, enteredQty, enteredUom, qtyBase, baseUom } = line;
  const trigger = source?.triggerType ? triggerTypeMeta[source.triggerType] : null;
  const hasEvaluation = Boolean(
    evaluationSnapshot &&
      (evaluationSnapshot.evaluatedAt ||
        evaluationSnapshot.evaluationKey ||
        evaluationSnapshot.suggestedQtyBase != null ||
        evaluationSnapshot.availableQtyBase != null ||
        evaluationSnapshot.incomingCoverageQtyBase != null ||
        evaluationSnapshot.pendingRequestCoverageQtyBase != null ||
        line.independentNeedConfirmed != null),
  );

  const baseUnitName = unitName(baseUom?.code);
  const baseUnitLabel = baseUnitName || 'ĐV chuẩn';
  const enteredUnitName = unitName(line.enteredUnit || enteredUom?.code);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={760}
      title={
        <div className="flex items-center gap-2">
          <ApartmentOutlined className="text-brand text-lg" />
          <span className="text-base sm:text-lg font-bold text-text-main">
            Chi tiết Nguồn nhu cầu & Đánh giá hệ thống, Dòng #{line.lineNo}
          </span>
        </div>
      }
    >
      <div className="space-y-6 pt-3">
        {/* Product summary banner */}
        <div className="p-4 bg-bg-app rounded-md border border-border-divider flex flex-col sm:flex-row sm:flex-wrap sm:justify-between sm:items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name || 'Sản phẩm'}
                className="w-12 h-12 rounded-md object-cover border border-border-divider shrink-0 bg-bg-card"
              />
            ) : (
              <div className="w-12 h-12 rounded-md border border-border-divider bg-bg-card flex flex-col items-center justify-center text-text-secondary shrink-0 text-xs font-mono font-semibold /* taste-skill-ignore */">
                <span>{product.sku ? product.sku.slice(0, 4) : 'SP'}</span>
              </div>
            )}
            <div className="min-w-0">
              <div className="font-semibold text-text-main text-base leading-snug break-words">
                {product.name || 'Sản phẩm không rõ'}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-xs font-semibold text-brand font-mono bg-bg-brand-soft px-2 py-0.5 rounded-sm border border-border-brand-soft /* taste-skill-ignore */">
                  Mã hàng: {product.sku || 'N/A'}
                </span>
                {product.isActive === false && (
                  <Tag color="error" className="text-xs">
                    Ngừng bán
                  </Tag>
                )}
              </div>
            </div>
          </div>
          <div className="sm:text-right border-t sm:border-t-0 border-border-divider pt-2.5 sm:pt-0">
            <div className="text-xs font-medium text-text-secondary">Lượng yêu cầu</div>
            <div className="font-bold text-brand text-lg mt-0.5 tabular-nums">
              {formatDecimalNumber(enteredQty)} {enteredUnitName}
            </div>
            {qtyBase && baseUom && (
              <div className="text-xs text-text-secondary font-medium tabular-nums">
                (= {formatDecimalNumber(qtyBase)} {baseUnitName})
              </div>
            )}
          </div>
        </div>

        {/* Source demand section */}
        <div>
          <h4 className="text-base font-semibold text-text-main flex items-center gap-2 mb-3">
            <FileTextOutlined className="text-brand" />
            <span>Nguồn gốc nhu cầu bổ sung</span>
          </h4>

          <div className="bg-bg-card border border-border-divider rounded-md p-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-text-secondary">Loại căn cứ:</span>
              {trigger ? (
                <Tag color={trigger.tagColor} className="text-xs font-semibold px-3 py-0.5">
                  {trigger.label}
                </Tag>
              ) : (
                <Tag className="text-xs font-medium">Chưa xác định</Tag>
              )}
            </div>

            {line.reasonNote && (
              <div className="text-sm border-t border-border-divider pt-3">
                <span className="font-medium text-text-secondary">Ghi chú nhu cầu: </span>
                <span className="text-text-main font-medium">{line.reasonNote}</span>
              </div>
            )}

            {line.quantityAdjustmentReason && (
              <div className="text-sm p-3 bg-status-warning-light border border-status-warning-border rounded-md text-text-main">
                <span className="font-semibold text-status-warning">Lý do sửa số lượng: </span>
                <span>{line.quantityAdjustmentReason}</span>
              </div>
            )}

            {(line.independentNeedConfirmed || line.independentNeedReason) && (
              <div className="text-sm p-3 bg-status-info-light border border-status-info-border rounded-md text-text-main space-y-1">
                <div className="font-semibold flex items-center gap-2 text-status-info">
                  <InfoCircleOutlined />
                  <span>
                    Xác nhận nhu cầu độc lập:{' '}
                    {line.independentNeedConfirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}
                  </span>
                </div>
                {line.independentNeedReason && (
                  <div className="text-xs text-text-main">
                    <span className="font-medium">Giải trình:</span> {line.independentNeedReason}
                  </div>
                )}
              </div>
            )}

            {source?.references && source.references.length > 0 ? (
              <div className="mt-3 space-y-2 border-t border-border-divider pt-3">
                <div className="text-xs font-medium text-text-secondary">Phiếu liên kết</div>
                <div className="space-y-2">
                  {source.references.map((ref, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-md border border-border-divider bg-bg-app"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono font-semibold text-brand text-xs px-2 py-0.5 bg-bg-brand-soft rounded-sm /* taste-skill-ignore */">
                          {ref.documentKind || 'PHIẾU'}
                        </span>
                        <span className="font-semibold text-text-main text-sm">
                          {ref.document?.documentNo || ref.lineId || ref.id}
                        </span>
                        {ref.document?.workflowStatus && (
                          <Tag color="blue" className="text-xs font-medium">
                            {ref.document.workflowStatus}
                          </Tag>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs text-text-secondary border-t border-border-divider pt-3">
                Không có chứng từ tham chiếu hệ thống (Nhu cầu phát sinh thủ công).
              </div>
            )}
          </div>
        </div>

        {/* Evaluation snapshot section */}
        <div>
          <h4 className="text-base font-semibold text-text-main flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="flex items-center gap-2">
              <InfoCircleOutlined className="text-brand" />
              <span>Đánh giá khi lập yêu cầu</span>
            </span>
            {evaluationSnapshot?.evaluatedAt && (
              <span className="text-xs text-text-secondary font-normal flex items-center gap-1 tabular-nums">
                <CalendarOutlined />
                {formatDateTime(evaluationSnapshot.evaluatedAt)}
              </span>
            )}
          </h4>

          {hasEvaluation ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {evaluationSnapshot.suggestedQtyBase != null && (
                <div className="p-4 bg-bg-brand-soft border border-border-brand-soft rounded-md">
                  <div className="text-xs font-medium text-text-secondary">
                    Lượng hệ thống gợi ý:
                  </div>
                  <div className="text-lg font-bold text-brand mt-1 tabular-nums">
                    {formatDecimalNumber(evaluationSnapshot.suggestedQtyBase)}
                    <span className="text-xs font-normal text-text-secondary ml-1">
                      {baseUnitLabel}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                <div className="text-xs font-medium text-text-secondary">
                  Tồn khả dụng lúc đánh giá:
                </div>
                <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                  {evaluationSnapshot.availableQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.availableQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-secondary">
                        {baseUnitName}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-secondary">—</span>
                  )}
                </div>
              </div>

              {evaluationSnapshot.otherWarehouseCoverageQtyBase != null && (
                <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                  <div className="text-xs font-medium text-text-secondary">
                    Kho khác có thể chi viện:
                  </div>
                  <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                    {formatDecimalNumber(evaluationSnapshot.otherWarehouseCoverageQtyBase)}{' '}
                    <span className="text-xs font-normal text-text-secondary">
                      {baseUom?.name || baseUom?.code}
                    </span>
                  </div>
                </div>
              )}

              {evaluationSnapshot.remainingDemandQtyBase != null && (
                <div className="p-4 bg-status-warning-light border border-status-warning-border rounded-md">
                  <div className="text-xs font-medium text-text-main">
                    Nhu cầu còn thiếu:
                  </div>
                  <div className="text-base font-bold text-status-warning mt-1 tabular-nums">
                    {formatDecimalNumber(evaluationSnapshot.remainingDemandQtyBase)}{' '}
                    <span className="text-xs font-normal text-text-secondary">
                      {baseUom?.name || baseUom?.code}
                    </span>
                  </div>
                </div>
              )}

              {evaluationSnapshot.reservedForDemandQtyBase != null && (
                <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                  <div className="text-xs font-medium text-text-secondary">
                    Lượng đã giữ chỗ:
                  </div>
                  <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                    {formatDecimalNumber(evaluationSnapshot.reservedForDemandQtyBase)}{' '}
                    <span className="text-xs font-normal text-text-secondary">
                      {baseUom?.name || baseUom?.code}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                <div className="text-xs font-medium text-text-secondary">
                  Hàng đang đặt về kho:
                </div>
                <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                  {evaluationSnapshot.incomingCoverageQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.incomingCoverageQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-secondary">
                        {baseUnitName}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-secondary">—</span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                <div className="text-xs font-medium text-text-secondary">
                  Yêu cầu khác chờ duyệt:
                </div>
                <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                  {evaluationSnapshot.pendingRequestCoverageQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.pendingRequestCoverageQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-secondary">
                        {baseUnitName}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-secondary">—</span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                <div className="text-xs font-medium text-text-secondary">
                  Định mức tồn tối thiểu:
                </div>
                <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                  {evaluationSnapshot.minimumQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.minimumQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-secondary">
                        {baseUnitName}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-secondary">Chưa thiết lập</span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-bg-app border border-border-divider rounded-md">
                <div className="text-xs font-medium text-text-secondary">
                  Định mức tồn mục tiêu:
                </div>
                <div className="text-base font-bold text-text-main mt-1 tabular-nums">
                  {evaluationSnapshot.targetQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.targetQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-secondary">
                        {baseUnitName}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-secondary">Chưa thiết lập</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-bg-app rounded-md border border-border-divider text-text-secondary text-sm">
              Không có ảnh chụp đánh giá hệ thống cho dòng này (Nhu cầu phát sinh thủ công).
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
