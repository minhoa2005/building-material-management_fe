import { HomeOutlined } from '@ant-design/icons';
import { Breadcrumb } from 'antd';
import type { BreadcrumbItemType } from 'antd/es/breadcrumb/Breadcrumb';
import clsx from 'clsx';
import { useMemo, type FC, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Typography } from '@shared/ui';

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
        'flex flex-wrap items-center justify-between gap-3 border-b border-border-divider pb-2',
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        <Title
          level={2}
          className="!mb-0 flex items-center gap-2.5 !text-[25px] !font-bold tracking-tight text-text-main"
        >
          {icon ? <span className="flex-shrink-0 text-brand">{icon}</span> : null}
          <span>{title}</span>
        </Title>
        {subtitle ? <Text className="text-[13px] text-text-muted">{subtitle}</Text> : null}
        {computedBreadcrumbs.length > 0 ? (
          <Breadcrumb
            items={computedBreadcrumbs}
            className="mt-0.5 text-[13px] font-medium text-text-muted"
          />
        ) : null}
      </div>
      {extra ? <div className="flex items-center gap-2.5">{extra}</div> : null}
    </div>
  );
};
