import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface StatusTabDefinition<TStatus extends string = string> {
  key: string;
  label: string;
  status?: TStatus;
  aliases?: readonly string[];
}

export interface UseStatusTabParamOptions<TStatus extends string = string> {
  tabs: readonly StatusTabDefinition<TStatus>[];
  defaultKey?: string;
  paramName?: string;
  onChangeTab?: (key: string) => void;
}

function matchTab<TStatus extends string>(
  tabs: readonly StatusTabDefinition<TStatus>[],
  rawValue: string | null,
): StatusTabDefinition<TStatus> | undefined {
  const normalized = rawValue?.trim().toLowerCase();
  if (!normalized) return undefined;

  return tabs.find(
    (tab) =>
      tab.key.toLowerCase() === normalized ||
      tab.status?.toLowerCase() === normalized ||
      tab.aliases?.some((alias) => alias.toLowerCase() === normalized),
  );
}

/**
 * Syncs a table's workflow-status Tabs selection with the URL `?status=` query parameter
 * while preserving unrelated query parameters (such as `?kind=`).
 */
export function useStatusTabParam<TStatus extends string = string>({
  tabs,
  defaultKey = 'all',
  paramName = 'status',
  onChangeTab,
}: UseStatusTabParamOptions<TStatus>) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawParam = searchParams.get(paramName);

  const fallbackTab = useMemo(
    () => tabs.find((tab) => tab.key === defaultKey) ?? tabs[0],
    [tabs, defaultKey],
  );

  const activeTab = useMemo(
    () => matchTab(tabs, rawParam) ?? fallbackTab,
    [tabs, rawParam, fallbackTab],
  );

  const activeKey = activeTab?.key ?? defaultKey;
  const statusParam = activeTab?.status;

  const tabItems = useMemo(
    () => tabs.map(({ key, label }) => ({ key, label })),
    [tabs],
  );

  const handleTabChange = useCallback(
    (nextKey: string) => {
      onChangeTab?.(nextKey);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (nextKey === 'all' && defaultKey === 'all') {
          next.delete(paramName);
        } else {
          next.set(paramName, nextKey);
        }
        return next;
      });
    },
    [defaultKey, onChangeTab, paramName, setSearchParams],
  );

  return {
    activeKey,
    statusParam,
    tabItems,
    handleTabChange,
  };
}
