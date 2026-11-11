import React from 'react';
import {
  FileTextOutlined,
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
  const hasEvaluation = Boolean(
    evaluationSnapshot && (
      evaluationSnapshot.evaluatedAt ||
      evaluationSnapshot.evaluationKey ||
      evaluationSnapshot.suggestedQtyBase != null ||
      evaluationSnapshot.availableQtyBase != null ||
      evaluationSnapshot.incomingCoverageQtyBase != null ||
      evaluationSnapshot.pendingRequestCoverageQtyBase != null ||
      line.independentNeedConfirmed != null
    )
  );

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
            Chi tiết Nguồn nhu cầu & Đánh giá hệ thống · Dòng #{line.lineNo}
          </span>
        </div>
      }
    >
      <div className="space-y-6 pt-3">
        {/* Product summary banner */}
        <div className="p-4 bg-bg-app rounded-xl border border-border-divider flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3.5">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name || 'Sản phẩm'}
                className="w-14 h-14 rounded-xl object-cover border border-border-divider shrink-0 bg-white shadow-2xs"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl border border-border-divider bg-white flex flex-col items-center justify-center text-text-muted shrink-0 text-xs font-mono font-bold shadow-2xs">
                <ApartmentOutlined className="text-base text-brand/60 mb-0.5" />
                <span>{product.sku ? product.sku.slice(0, 4) : 'SP'}</span>
              </div>
            )}
            <div>
              <div className="font-bold text-text-main text-lg leading-tight">
                {product.name || 'Sản phẩm không rõ'}
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-sm font-bold text-brand font-mono bg-brand/5 px-2 py-0.5 rounded border border-brand/15">
                  SKU: {product.sku || 'N/A'}
                </span>
                {product.isActive === false && (
                  <Tag color="error" className="text-xs">
                    Ngưng kinh doanh
                  </Tag>
                )}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
              Lượng yêu cầu:
            </div>
            <div className="font-black text-brand text-xl mt-0.5">
              {formatDecimalNumber(enteredQty)} {enteredUom?.name || enteredUom?.code || ''}
            </div>
            {qtyBase && baseUom && (
              <div className="text-xs text-text-secondary font-medium">
                (= {formatDecimalNumber(qtyBase)} {baseUom.name || baseUom.code})
              </div>
            )}
          </div>
        </div>

        {/* Source demand section */}
        <div>
          <h4 className="text-base font-bold text-text-main flex items-center gap-2 mb-3">
            <FileTextOutlined className="text-brand" />
            Nguồn gốc nhu cầu bổ sung
          </h4>

          <div className="bg-white border border-border-divider rounded-xl p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Loại căn cứ:
              </span>
              {trigger ? (
                <Tag color={trigger.tagColor} className="text-xs font-bold px-2.5 py-0.5">
                  {trigger.label}
                </Tag>
              ) : (
                <Tag className="text-xs font-medium">Chưa xác định</Tag>
              )}
            </div>

            {/* Note & Adjustment reason */}
            {line.reasonNote && (
              <div className="text-sm border-t border-border-divider/50 pt-2.5">
                <span className="font-semibold text-text-muted">Ghi chú nhu cầu: </span>
                <span className="text-text-main font-medium">{line.reasonNote}</span>
              </div>
            )}

            {line.quantityAdjustmentReason && (
              <div className="text-sm p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800">
                <span className="font-semibold">Lý do điều chỉnh số lượng (RR cũ): </span>
                <span>{line.quantityAdjustmentReason}</span>
              </div>
            )}

            {(line.independentNeedConfirmed || line.independentNeedReason) && (
              <div className="text-sm p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <InfoCircleOutlined className="text-blue-600" />
                  <span>Xác nhận nhu cầu độc lập: {line.independentNeedConfirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}</span>
                </div>
                {line.independentNeedReason && (
                  <div className="text-xs text-blue-800">
                    <span className="font-medium">Giải trình:</span> {line.independentNeedReason}
                  </div>
                )}
              </div>
            )}

            {/* References */}
            {source?.references && source.references.length > 0 ? (
              <div className="mt-3.5 space-y-2 border-t border-border-divider/50 pt-3">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Chứng từ tham chiếu liên kết:
                </div>
                <div className="space-y-2">
                  {source.references.map((ref, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-lg border border-border-divider bg-bg-app hover:border-brand/30 transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono font-bold text-brand text-xs px-2.5 py-0.5 bg-brand/10 rounded-md">
                          {ref.documentKind || 'CHỨNG TỪ'}
                        </span>
                        <span className="font-semibold text-text-main text-sm">
                          {ref.document?.documentNo || ref.lineId || ref.id}
                        </span>
                        {ref.document?.workflowStatus && (
                          <Tag color="blue" className="text-xs font-medium">
                            {ref.document.workflowStatus}
                          </Tag>
                        )}
                        {ref.document?.version && (
                          <span className="text-xs text-text-muted">v{ref.document.version}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs text-text-muted italic border-t border-border-divider/50 pt-2.5">
                Không có chứng từ tham chiếu hệ thống (Nhu cầu phát sinh thủ công).
              </div>
            )}
          </div>
        </div>

        {/* Evaluation snapshot section */}
        <div>
          <h4 className="text-base font-bold text-text-main flex items-center justify-between mb-3">
            <span className="flex items-center gap-2">
              <InfoCircleOutlined className="text-brand" />
              Ảnh chụp đánh giá hệ thống tại thời điểm lập
            </span>
            {evaluationSnapshot?.evaluatedAt && (
              <span className="text-xs text-text-muted font-normal flex items-center gap-1">
                <CalendarOutlined />
                {formatDateTime(evaluationSnapshot.evaluatedAt)}
              </span>
            )}
          </h4>

          {hasEvaluation ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {evaluationSnapshot.suggestedQtyBase != null && (
                <div className="p-3.5 bg-brand/5 border border-brand/20 rounded-xl">
                  <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Lượng hệ thống gợi ý:
                  </div>
                  <div className="text-xl font-black text-brand mt-1">
                    {formatDecimalNumber(evaluationSnapshot.suggestedQtyBase)}
                    <span className="text-xs font-normal text-text-muted ml-1">
                      {baseUom?.name || baseUom?.code || 'ĐV chuẩn'}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Tồn khả dụng lúc đánh giá:
                </div>
                <div className="text-base font-bold text-text-main mt-1">
                  {evaluationSnapshot.availableQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.availableQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-muted italic">—</span>
                  )}
                </div>
              </div>

              {evaluationSnapshot.otherWarehouseCoverageQtyBase != null && (
                <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                  <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Kho khác có thể chi viện:
                  </div>
                  <div className="text-base font-bold text-text-main mt-1">
                    {formatDecimalNumber(evaluationSnapshot.otherWarehouseCoverageQtyBase)}{' '}
                    <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                  </div>
                </div>
              )}

              {evaluationSnapshot.remainingDemandQtyBase != null && (
                <div className="p-3.5 bg-amber-50/50 border border-amber-200/80 rounded-xl">
                  <div className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
                    Nhu cầu còn thiếu:
                  </div>
                  <div className="text-base font-bold text-amber-700 mt-1">
                    {formatDecimalNumber(evaluationSnapshot.remainingDemandQtyBase)}{' '}
                    <span className="text-xs font-normal text-amber-600">{baseUom?.name || baseUom?.code}</span>
                  </div>
                </div>
              )}

              {evaluationSnapshot.reservedForDemandQtyBase != null && (
                <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                  <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Lượng đã giữ chỗ:
                  </div>
                  <div className="text-base font-bold text-text-main mt-1">
                    {formatDecimalNumber(evaluationSnapshot.reservedForDemandQtyBase)}{' '}
                    <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                  </div>
                </div>
              )}

              <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Hàng đang về (Incoming PO):
                </div>
                <div className="text-base font-bold text-text-main mt-1">
                  {evaluationSnapshot.incomingCoverageQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.incomingCoverageQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-muted italic">—</span>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Yêu cầu khác chờ duyệt:
                </div>
                <div className="text-base font-bold text-text-main mt-1">
                  {evaluationSnapshot.pendingRequestCoverageQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.pendingRequestCoverageQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-muted italic">—</span>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Định mức tồn tối thiểu:
                </div>
                <div className="text-base font-bold text-text-main mt-1">
                  {evaluationSnapshot.minimumQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.minimumQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-muted italic">Chưa thiết lập</span>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-bg-app border border-border-divider rounded-xl">
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Định mức tồn mục tiêu:
                </div>
                <div className="text-base font-bold text-text-main mt-1">
                  {evaluationSnapshot.targetQtyBase != null ? (
                    <>
                      {formatDecimalNumber(evaluationSnapshot.targetQtyBase)}{' '}
                      <span className="text-xs font-normal text-text-muted">{baseUom?.name || baseUom?.code}</span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-text-muted italic">Chưa thiết lập</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-bg-app rounded-xl border border-border-divider text-text-muted text-sm italic">
              Không có ảnh chụp đánh giá hệ thống cho dòng này (Nhu cầu phát sinh thủ công).
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
