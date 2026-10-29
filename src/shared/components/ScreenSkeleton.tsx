import type { FC, ReactNode } from 'react';
import { Card, EmptyState, PageHeader, Tag } from '@shared/ui';

export interface ScreenSkeletonProps {
  /** Screen code(s) from docs/actors, e.g. 'M-N15 · M-K14 · M-S04'. */
  screenId: string;
  title: string;
  icon?: ReactNode;
  breadcrumbItems?: (string | { title: ReactNode; path?: string })[];
  /** Workflow file name in .agents/workflows/ that implements this screen. */
  workflow: string;
}

/**
 * Placeholder for screens that are routed but not implemented yet.
 * Replace the page body when running the screen's workflow.
 */
export const ScreenSkeleton: FC<ScreenSkeletonProps> = ({
  screenId,
  title,
  icon,
  breadcrumbItems,
  workflow,
}) => (
  <div className="w-full min-w-0 flex-1 space-y-6 p-6">
    <PageHeader
      title={title}
      icon={icon}
      breadcrumbItems={breadcrumbItems}
      extra={<Tag>{screenId}</Tag>}
    />
    <Card className="flex flex-1 min-h-[480px] items-center justify-center border-border-divider shadow-xs">
      <EmptyState description={`Màn hình đang được xây dựng — workflow: .agents/workflows/${workflow}.md`} />
    </Card>
  </div>
);
