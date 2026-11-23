import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Descriptions, Empty, Tag } from '@shared/ui';
import type { Stocktake } from '../api';
import type { Labels } from '../labels';
import { formatQuantity } from '@shared/lib/format';
import { latestEmptyCount, unitOf } from '../model';
import { isZeroDecimal } from '../decimal';
import { periodLabel } from '../plans/labels';

export function stocktakeTime(value?: string | null): string {
  if (!value) return 'Chưa có dữ liệu';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Ngày không hợp lệ' : date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

type Props = { doc: Stocktake; labels: Labels };
const descriptionStyles = { label: { color: 'var(--color-text-secondary)' } };

export function StocktakeOverview({ doc, labels }: Props) {
  const activeLocks = new Set(doc.locks.filter(lock => lock.status === 'LOCKED').map(lock => lock.locationId));
  const snapshotLocations = new Set(doc.snapshots.map(snapshot => snapshot.locationId));
  const correctionByEmptyCount = useMemo(
    () => new Map(doc.counts.flatMap(count => count.correctsEmptyCountId ? [[count.correctsEmptyCountId, count] as const] : [])),
    [doc.counts],
  );
  return <section className="min-w-0 space-y-6 !p-6" aria-label="Thông tin chung và vị trí kiểm kho">
    <Descriptions size="small" styles={descriptionStyles} column={{ xs: 1, md: 2, xl: 3 }} items={[
      { key: 'warehouse', label: 'Kho', children: labels.warehouse(doc.header.warehouseId) },
      ...(doc.header.planId ? [{ key: 'plan', label: 'Thuộc kế hoạch', children: <Link to={`/stocktake-plans/${doc.header.planId}`}>{doc.header.planId}{doc.header.planPeriodNo != null ? ` · kỳ ${doc.header.planPeriodNo + 1}` : ''}{doc.header.planPeriodDueAt ? ` · ${periodLabel(doc.header.planPeriodDueAt)}` : ''}</Link> }] : []),
      { key: 'plannedAt', label: 'Thời điểm dự kiến', children: stocktakeTime(doc.header.plannedAt) },
      { key: 'cutoff', label: 'Mốc chốt số sổ (UTC+7)', children: doc.header.cutoffAt ? stocktakeTime(doc.header.cutoffAt) : doc.workflowStatus === 'PLANNED' ? 'Chưa kích hoạt' : 'Chưa có dữ liệu' },
      { key: 'scope', label: 'Vị trí', children: `${doc.header.scopeLocationIds.length} vị trí · ${activeLocks.size} đang khóa` },
      { key: 'reason', label: 'Lý do', children: doc.header.reason || 'Chưa có dữ liệu' },
      ...(doc.header.completedAt ? [{ key: 'completed', label: 'Hoàn tất (UTC+7)', children: stocktakeTime(doc.header.completedAt) }] : []),
    ]}/>
    <div className="space-y-4">
      <h2 className="!text-lg font-semibold">Vị trí kiểm kho</h2>
      <p className="text-sm leading-normal text-text-secondary">Vị trí được chọn một lần ở đây; bảng đếm bên dưới chỉ nhóm dòng hàng theo các vị trí này. Số sổ và đơn vị được giữ theo snapshot của phiếu.</p>
      {doc.header.scopeLocationIds.length ? <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {doc.header.scopeLocationIds.map(locationId => {
          const emptyCount = latestEmptyCount(doc.counts, locationId);
          const emptyAttempts = doc.counts.filter(count => count.targetType === 'EMPTY_LOCATION' && count.locationId === locationId).sort((a, b) => a.attemptNo - b.attemptNo);
          return <li key={locationId} className="min-w-0 space-y-2 rounded-lg bg-bg-app p-6">
            <div className="break-words font-medium">{labels.location(locationId)}</div>
            <Tag>{activeLocks.has(locationId) ? 'Đang khóa' : 'Không có khóa đang hiệu lực'}</Tag>
            {!snapshotLocations.has(locationId) && <p className="text-sm leading-normal">
              {doc.workflowStatus === 'PLANNED' ? 'Chưa kích hoạt: chưa có số sổ' : emptyCount && isZeroDecimal(emptyCount.countedQtyBase) ? `Đã xác nhận trống, không có hàng (lần ${emptyCount.attemptNo})` : 'Không có dòng snapshot · chưa xác nhận trống hợp lệ'}
            </p>}
            {emptyAttempts.length > 0 && <details>
              <summary className="cursor-pointer rounded text-sm leading-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Lịch sử xác nhận trống ({emptyAttempts.length})</summary>
              <ol className="space-y-2 pt-2 text-sm leading-normal">
                {emptyAttempts.map(count => {
                  const correction = correctionByEmptyCount.get(count.id);
                  return <li key={count.id} className="break-words">
                    Lần {count.attemptNo}: {isZeroDecimal(count.countedQtyBase) ? 'xác nhận trống' : formatQuantity(count.countedQtyBase, unitOf(count))} · {stocktakeTime(count.countedAt)}
                    {correction && <Tag className="ml-2">Đã sửa bằng hàng phát hiện ({formatQuantity(correction.countedQtyBase, unitOf(correction))})</Tag>}
                    {correction?.correctionReason && <p>Lý do sửa: {correction.correctionReason}</p>}
                    {count.recountReason && <p>Lý do đếm lại: {count.recountReason}</p>}
                    {count.conditionNote && <p>Hiện trạng: {count.conditionNote}</p>}
                  </li>;
                })}
              </ol>
            </details>}
          </li>;
        })}
      </ul> : <Empty description="Chưa có vị trí kiểm kho"/>}
    </div>
  </section>;
}
