import { useId, type ReactNode } from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { Button, Tooltip } from '@shared/ui';

type ErrorProps = {
  'aria-invalid'?: true;
  'aria-describedby'?: string;
};

export function FieldError({ error, compact, children }: {
  error?: string;
  compact?: boolean;
  children?: (props: ErrorProps) => ReactNode;
}) {
  const id = useId();
  const field = children?.(error ? { 'aria-invalid': true, 'aria-describedby': id } : {});
  if (!error && !children) return null;

  if (compact) return (
    <div className="flex items-start gap-1" data-invalid-field={error ? "" : undefined}>
      <div className="min-w-0 flex-1">{field}</div>
      {error && <span id={id} className="sr-only" role="alert">{error}</span>}
      {error && <Tooltip title={error} trigger={['hover', 'focus', 'click']}>
        <Button type="text" size="small" aria-label="Giá trị không hợp lệ" aria-describedby={id}
          icon={<ExclamationCircleOutlined className="text-status-danger" />} />
      </Tooltip>}
    </div>
  );

  return <div data-invalid-field={error ? "" : undefined} tabIndex={children ? undefined : -1}>
    {field}
    {error && <p id={id} className="mt-1 text-sm text-status-danger" role="alert">{error}</p>}
  </div>;
}

export function focusFirstFieldError(scope?: HTMLElement | null) {
  requestAnimationFrame(() => {
    const root = scope ?? document.activeElement?.closest('[role="dialog"]') ?? document;
    const fields = root.querySelectorAll<HTMLElement>('[data-invalid-field]');
    const selector = 'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), button:not([disabled]), [role="combobox"]:not([aria-disabled="true"])';
    for (const field of fields) {
      if (!field.getClientRects().length) continue;
      const control = field.querySelector<HTMLElement>('[aria-invalid="true"]:is(' + selector + ')') ?? field.querySelector<HTMLElement>(selector) ?? field;
      control.focus({ preventScroll: true });
      control.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      return;
    }
  });
}
