import { Link } from 'react-router-dom';
import { Descriptions } from '@shared/ui';
import { stocktakeStatusLabels } from '@features/stocktakes';
import type { ResolutionDetail } from '../../resolutionApi';
import { formatDateTime } from '../../format';
import type { DetailLabels } from '../detailLabels';

type Props = { detail: ResolutionDetail; labels: DetailLabels; canOpenStocktake: boolean };
const descriptionStyles = { label: { color: 'var(--color-text-secondary)' } };

export function AdjustmentSummary({ detail, labels, canOpenStocktake }: Props) {
  const { plan, stocktake } = detail;
  const stocktakeText = `${stocktake.documentNo} · ${stocktakeStatusLabels[stocktake.workflowStatus] ?? stocktake.workflowStatus}`;
  return <section className="min-w-0 !p-6" aria-label="Thông tin phương án">
    <Descriptions size="small" styles={descriptionStyles} column={{ xs: 1, md: 2, xl: 3 }} items={[
      { key: 'stocktake', label: 'Phiếu kiểm kê nguồn', children: canOpenStocktake ? <Link to={`/stocktakes/${stocktake.id}`}>{stocktakeText}</Link> : stocktakeText },
      { key: 'warehouse', label: 'Kho', children: labels.warehouse(stocktake.header.warehouseId) },
      { key: 'version', label: 'Phiên bản phương án', children: `v${plan.planVersion} (phạm vi v${plan.scopeVersion})` },
      { key: 'proposer', label: 'Người đề xuất', children: labels.user(plan.proposedBy ?? plan.createdBy) },
      { key: 'proposedAt', label: 'Gửi lúc (UTC+7)', children: formatDateTime(plan.proposedAt) },
      { key: 'cutoff', label: 'Mốc chốt số sổ (UTC+7)', children: formatDateTime(stocktake.header.cutoffAt) },
      { key: 'reason', label: 'Lý do đề xuất', children: plan.reason || 'Chưa có dữ liệu' },
      ...(plan.note ? [{ key: 'note', label: 'Ghi chú', children: plan.note }] : []),
      ...(plan.closedAt ? [
        { key: 'closedBy', label: 'Người chốt', children: labels.user(plan.closedBy) },
        { key: 'closedAt', label: 'Chốt lúc (UTC+7)', children: formatDateTime(plan.closedAt) },
      ] : []),
    ]}/>
  </section>;
}
