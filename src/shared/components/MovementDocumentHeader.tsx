import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  HomeOutlined,
  SyncOutlined, CarOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Descriptions, Tag } from '@shared/ui';
import { SectionCard } from './SectionCard';
import { movementStatuses } from './MovementList';

const STATUS_STYLE: Record<string, { color: string; icon: ReactNode }> = {
  OPEN: { color: 'processing', icon: <ClockCircleOutlined /> },
  PENDING_APPROVAL: { color: 'warning', icon: <ClockCircleOutlined /> },
  REVISION_REQUIRED: { color: 'orange', icon: <ExclamationCircleOutlined /> },
  APPROVED: { color: 'blue', icon: <SyncOutlined /> },
  IN_TRANSIT: { color: 'processing', icon: <CarOutlined /> },
  RECEIVED: { color: 'success', icon: <CheckCircleOutlined /> },
  DRAFT: { color: 'default', icon: <ClockCircleOutlined /> },
  PARTIAL: { color: 'processing', icon: <SyncOutlined /> },
  POSTED: { color: 'success', icon: <CheckCircleOutlined /> },
  CONFIRMED: { color: 'success', icon: <CheckCircleOutlined /> },
  COMPLETED: { color: 'success', icon: <CheckCircleOutlined /> },
  CANCELLED: { color: 'default', icon: <CloseCircleOutlined /> },
  REJECTED: { color: 'error', icon: <CloseCircleOutlined /> },
};

export function MovementStatus({ status }: { status: string }) {
  const meta = STATUS_STYLE[status] ?? { color: 'default', icon: undefined };
  return (
    <Tag color={meta.color} icon={meta.icon} className="m-0 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-semibold">
      {movementStatuses[status] ?? status}
    </Tag>
  );
}

const stageNotes: Record<string, { boxClass: string; labelClass: string; text: string }> = {
  OPEN: {
    boxClass: 'border-status-info-border bg-status-info-light',
    labelClass: 'text-status-info',
    text: 'Chờ thực chuyển, Đối chiếu hàng hóa và vị trí trước khi xác nhận.',
  },
  PENDING_APPROVAL: {
    boxClass: 'border-status-warning-border bg-status-warning-light',
    labelClass: 'text-status-warning',
    text: 'Chờ duyệt, Yêu cầu chưa được phép xuất hàng.',
  },
  REVISION_REQUIRED: {
    boxClass: 'border-status-warning-border bg-status-warning-light',
    labelClass: 'text-status-warning',
    text: 'Cần chỉnh sửa, Người lập kiểm tra và cập nhật lại yêu cầu.',
  },
  APPROVED: {
    boxClass: 'border-status-info-border bg-status-info-light',
    labelClass: 'text-status-info',
    text: 'Đang thực hiện, Theo dõi xuất, nhận và cất hàng trước khi hoàn tất đơn.',
  },
  RECEIVED: {
    boxClass: 'border-status-success-border bg-status-success-light',
    labelClass: 'text-status-success',
    text: 'Đã nhập kho, Hàng đã nhận tại kho đích, chờ cất vào vị trí lưu trữ.',
  },
  IN_TRANSIT: {
    boxClass: 'border-status-info-border bg-status-info-light',
    labelClass: 'text-status-info',
    text: 'Đang vận chuyển, Hàng đã bàn giao rời kho nguồn, chờ kho đích nhận và cất hàng.',
  },
  // 30/11/2026: a finished document (CONFIRMED, COMPLETED) shows no "Bước hiện tại" box.
  CANCELLED: {
    boxClass: 'border-border-divider bg-bg-surface',
    labelClass: 'text-text-secondary',
    text: 'Đã hủy, Hồ sơ được giữ lại để tra cứu.',
  },
  REJECTED: {
    boxClass: 'border-status-danger-border bg-status-danger-light',
    labelClass: 'text-text-danger',
    text: 'Đã từ chối, Xem thông tin yêu cầu và các chứng từ liên quan.',
  },
};

export function MovementDocumentHeader({
  kind,
  title,
  subtitle,
  backTo,
  backLabel,
  status,
  actions,
}: {
  kind: 'move' | 'transfer';
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  status?: string;
  actions?: ReactNode;
}) {
  const listPath = kind === 'move' ? '/location-moves' : '/transfers';
  const listLabel = kind === 'move' ? 'Chuyển vị trí' : 'Chuyển kho';
  const stage = status ? stageNotes[status] : undefined;

  return (
    <header className="space-y-4 border-b border-border-divider pb-5">
      <Breadcrumb
        aria-label="Đường dẫn trang"
        items={[
          {
            title: (
              <Link to="/" className="inline-flex items-center gap-1">
                <HomeOutlined /> Trang chủ
              </Link>
            ),
          },
          { title: <Link to={listPath}>{listLabel}</Link> },
          { title },
        ]}
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 text-2xl font-bold text-text-main">{title}</h1>
            {status && <MovementStatus status={status} />}
          </div>
          {subtitle && <p className="m-0 text-sm text-text-secondary">{subtitle}</p>}
        </div>

        {((backTo && backLabel) || actions) && (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center md:shrink-0">
            {backTo && backLabel && (
              <Button to={backTo} variant="outline" leftIcon={<ArrowLeftOutlined aria-hidden="true" />} className="w-full sm:w-auto">
                {backLabel}
              </Button>
            )}
            {actions}
          </div>
        )}
      </div>

      {stage && (
        <div role="status" className={`flex flex-col gap-1 rounded-md border px-4 py-3 sm:flex-row sm:items-baseline sm:gap-3 ${stage.boxClass}`}>
          <span className={`shrink-0 text-xs font-semibold ${stage.labelClass}`}>
            Bước hiện tại:
          </span>
          <p className="m-0 text-sm font-medium text-text-main">{stage.text}</p>
        </div>
      )}
    </header>
  );
}

export function MovementFacts({ items, children }: { items: { label: string; value: ReactNode }[]; children?: ReactNode }) {
  return (
    <SectionCard title={<h2 className="m-0 text-base font-semibold text-text-main">Thông tin chung</h2>} className="mb-0!">
      <Descriptions
        column={{ xs: 1, sm: 2, lg: 3 }}
        size="small"
        layout="vertical"
        items={items.map((item, idx) => ({
          key: `${item.label}-${idx}`,
          label: <span className="text-xs font-medium text-text-secondary">{item.label}</span>,
          children: <span className="text-sm font-medium text-text-main">{item.value ?? '—'}</span>,
        }))}
      />
      {children}
    </SectionCard>
  );
}
