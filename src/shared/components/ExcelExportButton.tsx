import { useState } from 'react';
import { DownloadOutlined } from '@ant-design/icons';
import { baseApi } from '@shared/lib';
import { Button, Tooltip, message } from '@shared/ui';
import { downloadWorkbook, type ExportRow } from '@shared/lib/excel';
import { useUnitName } from '@shared/lib/useUnitName';

type Args = { url: string; params?: Record<string, unknown> };
export function exportPayload(response: unknown): { rows: ExportRow[]; total?: number } {
  const meta = (response as { meta?: { total?: number } })?.meta;
  let value = response as Record<string, unknown>;
  if (value && 'data' in value) value = value.data as Record<string, unknown>;
  if (Array.isArray(value)) return { rows: value as ExportRow[], total: meta?.total };
  const rows = value?.items ?? value?.rows;
  if (!Array.isArray(rows)) throw new Error('Dữ liệu xuất không đúng định dạng.');
  return { rows: rows as ExportRow[], total: typeof value.total === 'number' ? value.total : meta?.total };
}
const api = baseApi.injectEndpoints({ endpoints: b => ({
  excelExportRows: b.mutation<ExportRow[], Args>({ async queryFn({ url, params = {} }, _api, _options, query) {
    const rows: ExportRow[] = [], seen = new Set<string>();
    for (let page = 1; ; page++) {
      const result = await query({ url, params: { ...params, page, limit: params.limit || 20 } });
      if (result.error) return { error: result.error };
      const data = exportPayload(result.data);
      for (const row of data.rows) {
        const id = String(row.id ?? row._id ?? '');
        if (id && seen.has(id)) return { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu thay đổi khi xuất. Hãy tải lại và thử lại.' } };
        if (id) seen.add(id);
        rows.push(row);
      }
      if (rows.length > 100000) return { error: { status: 'CUSTOM_ERROR', error: 'Kết quả vượt 100.000 bản ghi. Hãy thu hẹp bộ lọc.' } };
      if (data.total === undefined ? data.rows.length < Number(params.limit || 20) : rows.length >= data.total) return { data: rows };
      if (!data.rows.length) return { error: { status: 'CUSTOM_ERROR', error: 'Danh sách đã thay đổi. Hãy xuất lại.' } };
    }
  } }),
}) });
// A disabled export always says why (25/11/2026: the button was greyed out on many pages without explanation).
const DEFAULT_DISABLED_REASON = 'Chưa xuất được: danh sách đang tải, tải bị lỗi hoặc bộ lọc chưa hợp lệ.';
export function ExcelExportButton({ url, params, title, rows, disabled, filterRows, disabledReason = DEFAULT_DISABLED_REASON }: Args & { title: string; rows?: ExportRow[]; disabled?: boolean; filterRows?: (rows: ExportRow[]) => ExportRow[]; disabledReason?: string }) {
  const unitName = useUnitName();
  const [load] = api.useExcelExportRowsMutation();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const fetched = rows ?? await load({ url, params }).unwrap();
      const data = filterRows ? filterRows(fetched) : fetched;
      if (!data.length) { message.warning('Không có dữ liệu phù hợp để xuất.'); return; }
      await downloadWorkbook(title, data, params, { unitName });
    } catch (error) {
      // Rejected RTK Query payloads (`status` present) are already toasted by the global errorMiddleware.
      const failure = error as { status?: unknown; message?: string };
      if (failure.status === undefined) message.error(failure.message || 'Không thể xuất Excel. Hãy thử lại.');
    } finally { setBusy(false); }
  };
  return <div className="ml-auto flex w-fit max-w-full flex-col items-end gap-2"><Tooltip title={disabled ? disabledReason : undefined}><span className="inline-flex"><Button className="w-auto shrink-0" variant="outline" aria-label={disabled ? `Xuất Excel, ${disabledReason}` : 'Xuất Excel'} leftIcon={<DownloadOutlined aria-hidden="true" />} loading={busy} disabled={disabled} onClick={() => void run()}>Xuất Excel</Button></span></Tooltip></div>;
}

export function ExcelDocumentExportButton<T extends object>({ document, title }: { document: T; title: string }) {
  return <ExcelExportButton url="" title={title} rows={[document as ExportRow]} />;
}
