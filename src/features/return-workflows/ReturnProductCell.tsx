import type { Line } from './api';

export function ReturnProductCell({ line }: { line: Line }) {
  return <div className="flex min-w-0 items-center gap-3 py-1">
    {line.productImageUrl
      ? <img src={line.productImageUrl} alt="" className="h-10 w-10 shrink-0 rounded-md border border-border-divider object-cover" />
      : <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border-divider bg-bg-app text-sm">{line.productSku?.slice(0, 3) || 'SP'}</span>}
    <span className="break-words font-medium">{line.productSku && line.productSku + ' - '}{line.productNameSnapshot || '—'}</span>
  </div>;
}
