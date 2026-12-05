import { SearchOutlined, SlidersOutlined } from '@ant-design/icons';
import clsx from 'clsx';
import type { ChangeEvent, FC } from 'react';

import { Button } from './Button';
import { Input } from './Input';
import { Tooltip } from './Tooltip';

/**
 * Props của component SearchFilterInput.
 * - onOpenFilter: Callback khi người dùng click vào icon bộ lọc nâng cao ở góc phải ô tìm kiếm.
 * - hasActiveFilter: Bật chấm xanh báo hiệu đang có bộ lọc nâng cao được áp dụng.
 */
export interface SearchFilterInputProps {
  value?: string;
  onChange?: (val: string) => void;
  onSearch?: () => void;
  onPressEnter?: () => void;
  onOpenFilter?: () => void;
  placeholder?: string;
  allowClear?: boolean;
  hasActiveFilter?: boolean;
  className?: string;
  width?: number | string;
}

const SEARCH_PREFIX_ICON = <SearchOutlined className="mr-1 text-(length:--font-size-md) text-text-muted" />;

/**
 * Ô tìm kiếm kết hợp nút mở bộ lọc nâng cao (SearchFilterInput):
 * Tích hợp kính lúp tìm kiếm ở đầu và icon thanh trượt lọc ở cuối.
 * Khi có bộ lọc đang hoạt động (`hasActiveFilter = true`), icon lọc sẽ hiển thị chấm màu báo hiệu.
 */
export const SearchFilterInput: FC<SearchFilterInputProps> = ({
  value = '',
  onChange,
  onSearch,
  onPressEnter,
  onOpenFilter,
  placeholder = 'Tìm kiếm',
  allowClear = true,
  hasActiveFilter = false,
  className,
  width = 300,
}) => {
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    onChange?.(event.target.value);
  };

  const handlePressEnter = (): void => {
    if (onPressEnter) {
      onPressEnter();
    } else if (onSearch) {
      onSearch();
    }
  };

  return (
    <div
      style={{ width: typeof width === 'number' ? `${width}px` : width, maxWidth: '100%' }}
      className={clsx('relative inline-flex max-w-full items-center', className)}
    >
      <Input
        value={value}
        onChange={handleChange}
        onPressEnter={handlePressEnter}
        placeholder={placeholder}
        allowClear={allowClear}
        prefix={SEARCH_PREFIX_ICON}
        suffix={
          onOpenFilter ? (
            <div className="ml-1 flex items-center border-l border-border-divider py-0.5 pl-2">
              <Tooltip title="Tìm kiếm nâng cao">
                <Button
                  type="ghost"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenFilter}
                  aria-label="Tìm kiếm nâng cao"
                  className="relative h-7! w-7! min-w-0! p-0! flex items-center justify-center border-0 text-brand shadow-none hover:bg-bg-brand-soft! hover:text-brand-dark! cursor-pointer"
                >
                  <SlidersOutlined className="text-(length:--font-size-md) text-brand" />
                  {hasActiveFilter ? (
                    <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-status-danger ring-2 ring-bg-card" />
                  ) : null}
                </Button>
              </Tooltip>
            </div>
          ) : null
        }
        className="h-10! rounded-md border-input-border text-xs shadow-none transition-colors hover:border-input-border-hover! focus:border-input-border-focus!"
      />
    </div>
  );
};
