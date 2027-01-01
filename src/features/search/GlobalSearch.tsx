import { isOperationalShortcutVisible } from '@config/salesVisibility';
import { useAccessibleHref } from '@app/useAccessibleHref';
import { SearchOutlined } from '@ant-design/icons';
import { useEffect, useMemo, useRef, useState, type FC, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { baseApi } from '@shared/lib';
import { Alert, Button, Input, Modal, Spin, type InputRef } from '@shared/ui';

interface SearchItem { id: string; title: string; subtitle: string | null; href: string }
interface SearchGroup { key: string; label: string; items: SearchItem[] }

const searchApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    quickSearch: builder.query<{ data: { q: string; groups: SearchGroup[]; total: number } }, string>({
      query: (q) => ({ url: '/search', params: { q } }),
      keepUnusedDataFor: 30,
    }),
  }),
  overrideExisting: false,
});

function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Header quick search (Ctrl/⌘+K). Results are filtered by the server to what the user may read. */
export const GlobalSearch: FC = () => {
  const navigate = useNavigate();
  const accessibleHref = useAccessibleHref();
  const inputRef = useRef<InputRef>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const q = useDebounced(text.trim());
  const { currentData: data, isFetching, error } = searchApi.useQuickSearchQuery(q, { skip: !open || q.length < 2 });
  const groups = useMemo(() => (q.length >= 2 ? data?.data.groups ?? [] : [])
    .map(group => ({ ...group, items: group.items.flatMap(item => {
      const href = isOperationalShortcutVisible(item.href) && accessibleHref(item.href);
      return href ? [{ ...item, href }] : [];
    }) }))
    .filter(group => group.items.length > 0), [data, q, accessibleHref]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const positions = useMemo(() => new Map(flat.map((item, i) => [item, i])), [flat]);
  const activePosition = Math.min(active, Math.max(0, flat.length - 1));

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const close = () => { setOpen(false); setText(''); };
  const go = (item?: SearchItem) => {
    if (!item) return;
    close();
    navigate(item.href);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((i) => Math.min(Math.max(0, flat.length - 1), i + 1)); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(0, Math.min(i, flat.length - 1) - 1)); }
    if (event.key === 'Enter') { event.preventDefault(); go(flat[activePosition]); }
  };

  return (
    <>
      <Button variant="outline" leftIcon={<SearchOutlined aria-hidden="true" />} onClick={() => setOpen(true)} aria-label="Tìm kiếm nhanh (Ctrl+K)" aria-keyshortcuts="Control+K Meta+K" className="!hidden md:!inline-flex">
        <span className="text-text-secondary">Tìm kiếm…</span>
        <kbd className="ml-4 rounded-sm border border-border-divider px-1 font-sans text-(length:--font-size-sm) text-text-secondary">Ctrl K</kbd>
      </Button>
      <Button variant="ghost" icon={<SearchOutlined />} onClick={() => setOpen(true)} aria-label="Tìm kiếm nhanh" className="!h-11 !w-11 md:!hidden" />
      <Modal open={open} onCancel={close} footer={null} title="Tìm kiếm nhanh" width="var(--size-modal-md)" destroyOnHidden afterOpenChange={(visible) => visible && inputRef.current?.focus()}>
        <div className="space-y-4">
          <Input
            ref={inputRef}
            size="large"
            value={text}
            onChange={(e) => { setText(e.target.value); setActive(0); }}
            onKeyDown={onKeyDown}
            prefix={<SearchOutlined aria-hidden="true" className="text-text-secondary" />}
            placeholder="Mã phiếu, mã/tên sản phẩm, số lô, nhà cung cấp, kho…"
            aria-label="Từ khoá tìm kiếm"
            aria-controls="global-search-results"
            aria-activedescendant={flat[activePosition] ? `search-${activePosition}` : undefined}
            allowClear
          />
          <div id="global-search-results" role="listbox" aria-label="Kết quả tìm kiếm" className="max-h-96 overflow-y-auto">
            {q.length < 2 ? (
              <p className="text-(length:--font-size-sm) text-text-secondary">Nhập ít nhất 2 ký tự. Dùng ↑ ↓ để chọn, Enter để mở.</p>
            ) : error ? (
              <Alert type="error" showIcon message="Không tìm kiếm được. Vui lòng thử lại." />
            ) : isFetching && !groups.length ? (
              <div className="flex justify-center py-6"><Spin /></div>
            ) : !groups.length ? (
              <p className="text-(length:--font-size-sm) text-text-secondary">Không tìm thấy kết quả cho “{q}”.</p>
            ) : (
              <div className="space-y-4">
                {groups.map((group) => (
                  <section key={group.key} aria-label={group.label}>
                    <h3 className="mb-1 text-(length:--font-size-sm) font-semibold text-text-secondary">{group.label}</h3>
                    <ul className="space-y-1">
                      {group.items.map((item) => {
                        const position = positions.get(item) ?? 0;
                        const selected = position === activePosition;
                        return (
                          <li key={item.id} id={`search-${position}`} role="option" aria-selected={selected}>
                            <Button variant="ghost" onClick={() => go(item)} onMouseEnter={() => setActive(position)}
                              className={`!flex !h-auto !w-full !flex-col !items-start !justify-start !rounded-md !px-3 !py-2 !text-left ${selected ? '!bg-bg-brand-soft' : ''}`}>
                              <span className="block font-medium text-text-main">{item.title}</span>
                              {item.subtitle && <span className="block text-(length:--font-size-sm) text-text-secondary">{item.subtitle}</span>}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
};
