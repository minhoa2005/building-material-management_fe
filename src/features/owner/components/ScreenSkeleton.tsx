import type { FC, ReactNode } from 'react';

import { Card, EmptyState, PageContainer, PageHeader, Tag } from '@shared/ui';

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
  <PageContainer>
    <PageHeader
      title={title}
      icon={icon}
      breadcrumbItems={breadcrumbItems}
      extra={<Tag>{screenId}</Tag>}
    />
    <Card>
      <EmptyState description={`Màn hình đang được xây dựng — workflow: .agents/workflows/${workflow}.md`} />
    </Card>
  </PageContainer>
);
