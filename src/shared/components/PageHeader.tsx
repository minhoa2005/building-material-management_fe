import { HomeOutlined } from '@ant-design/icons';
import clsx from 'clsx';
import { useMemo, type FC, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Breadcrumb, type BreadcrumbItemType, Typography } from '@shared/ui';

const { Title, Text } = Typography;

export interface PageHeaderProps {
  title: ReactNode;
  icon?: ReactNode;
  breadcrumbs?: BreadcrumbItemType[];
  breadcrumbItems?: (string | { title: ReactNode; path?: string })[];
  subtitle?: ReactNode;
  extra?: ReactNode;
  className?: string;
}

export const PageHeader: FC<PageHeaderProps> = ({
  title,
  icon,
  breadcrumbs,
  breadcrumbItems,
  subtitle,
  extra,
  className,
}) => {
  const computedBreadcrumbs = useMemo<BreadcrumbItemType[]>(() => {
    if (breadcrumbs) return breadcrumbs;

    const homeItem: BreadcrumbItemType = {
      title: (
        <Link to="/" className="flex items-center gap-1">
          <HomeOutlined /> Trang chủ
        </Link>
      ),
    };

    if (breadcrumbItems && breadcrumbItems.length > 0) {
      return [
        homeItem,
        ...breadcrumbItems.map((item) =>
          typeof item === 'string'
            ? { title: item }
            : { title: item.path ? <Link to={item.path}>{item.title}</Link> : item.title },
        ),
      ];
    }

    return [homeItem, { title: typeof title === 'string' ? title : '' }];
  }, [breadcrumbs, breadcrumbItems, title]);

  return (
    <div
      className={clsx(
        'page-heading flex flex-wrap items-center justify-between gap-4 border-b border-border-divider pb-5',
        className,
      )}
    >
      <div className="min-w-0 flex-1 flex flex-col gap-2">
        <Title
          level={2}
          className="mb-0! flex flex-wrap items-center gap-x-3 gap-y-1 text-(length:--font-size-xl) sm:text-(length:--font-size-2xl) font-bold! text-text-main text-balance"
        >
          {icon ? <span className="shrink-0 text-brand">{icon}</span> : null}
          <span className="min-w-0 break-words">{title}</span>
        </Title>
        {subtitle ? <Text className="text-(length:--font-size-md) text-text-muted break-words">{subtitle}</Text> : null}
        {computedBreadcrumbs.length > 0 ? (
          <Breadcrumb
            items={computedBreadcrumbs}
            className="mt-0.5 text-(length:--font-size-sm) sm:text-(length:--font-size-md) font-medium text-text-muted"
          />
        ) : null}
      </div>
      {extra ? <div className="page-heading-actions flex w-full flex-wrap items-center gap-2 sm:gap-3 md:w-auto">{extra}</div> : null}
    </div>
  );
};
