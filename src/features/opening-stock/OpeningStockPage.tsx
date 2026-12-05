import { acknowledgeRackFit } from '@shared/lib/rackFit';
import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  PlusOutlined,
  SaveOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  DetailPageSkeleton,
  Input,
  Modal,
  PageContainer,
  PageHeader,
  SectionCard,
  Select,
  Table,
  Tag,
  Tooltip,
  Upload,
} from '@shared/ui';
import {
  ImportPreviewTable,
  type ImportColumn,
  type ImportTableChangeMeta,
  type RowResult,
} from '@shared/components';
import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { getCurrentUser, useCurrentRole, useHasPermission } from '@shared/hooks';
import { errorText } from '@shared/lib/documentError';
import { checkImportBodySize, type ImportRow } from '@shared/lib/excelImport';
import { formatDateTimeVi } from '@shared/lib/format';
import { openingApi, type Preview, type WarehouseOption } from './api';
import { openingColumns, openingTemplate, parseOpeningFile, type OpeningCol } from './file';

const statuses: Record<string, string> = { DRAFT: 'Nháp', POSTED: 'Đã ghi tồn', CANCELLED: 'Đã hủy' };

function toLocalDatetimeInput(dateOrIso?: string | Date): string {
  const d = dateOrIso ? new Date(dateOrIso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function useOpeningCommand() {
  const [send, result] = openingApi.useOpeningCommandMutation();
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<{ path: string; body: unknown } | null>(null);
  const run = async (path: string, body: Record<string, unknown>) => {
    pending.current ??= { path, body: { ...body, idempotencyKey: crypto.randomUUID() } };
    try {
      const receipt = await send(pending.current).unwrap();
      pending.current = null;
      setUncertain(false);
      return receipt;
    } catch (error) {
      if (typeof (error as { status?: unknown }).status === 'number') {
        pending.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }
      throw error;
    }
  };
  return { run, isLoading: result.isLoading, uncertain };
}

export function OpeningStockPage() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const role = useCurrentRole();
  if (role !== 'owner') {
    return (
      <PageContainer>
        <Alert type="error" message="Chỉ Chủ cửa hàng được sử dụng chức năng tồn đầu kỳ." />
      </PageContainer>
    );
  }
  if (pathname.endsWith('/new')) return <OpeningNew />;
  return id ? <OpeningDetail id={id} /> : <OpeningList />;
}

function OpeningList() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('opening_stock:create');
  const canPost = useHasPermission('opening_stock:post');
  const options = openingApi.useOpeningOptionsQuery();
  const list = openingApi.useOpeningListQuery();
  const [closeWarehouse, closeState] = openingApi.useOpeningCloseMutation();

  const [closingTarget, setClosingTarget] = useState<WarehouseOption | null>(null);
  const [closeReason, setCloseReason] = useState('');
  const [closeError, setCloseError] = useState('');

  const warehouses = options.data?.warehouses ?? [];
  const allClosed = options.isSuccess && warehouses.length > 0 && warehouses.every((w) => w.closed);
  const canImport = canCreate && options.isSuccess && !allClosed;

  const handleCloseConfirm = async () => {
    if (!closingTarget || !closeReason.trim()) return;
    setCloseError('');
    try {
      await closeWarehouse({ warehouseId: closingTarget.id, reason: closeReason.trim() }).unwrap();
      setClosingTarget(null);
      setCloseReason('');
    } catch (err) {
      setCloseError(errorText(err));
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Tồn đầu kỳ"
        subtitle="Nhập số đếm thực tế tại mốc khởi tạo theo từng phần cho đến khi chốt kho."
        extra={
          canImport && (
            <Button
              type="primary"
              leftIcon={<PlusOutlined aria-hidden="true" />}
              onClick={() => navigate('/settings/opening-stocks/new')}
            >
              Nhập tồn đầu
            </Button>
          )
        }
      />

      <Alert
        type="info"
        showIcon
        message="Chỉ Chủ cửa hàng được nhập, ghi tồn và chốt tồn đầu kỳ. Sản phẩm và lô cần được tạo trước ở Nhập danh mục."
      />

      {(options.error || list.error) && (
        <Alert
          type="error"
          message={errorText(options.error || list.error)}
          action={
            <Button
              onClick={() => {
                void options.refetch();
                void list.refetch();
              }}
            >
              Thử lại
            </Button>
          }
        />
      )}

      {allClosed && (
        <Alert
          type="info"
          message="Tất cả kho đã chốt tồn đầu kỳ. Sai lệch phát sinh sau mốc xử lý bằng kiểm kê."
        />
      )}

      <SectionCard title="Trạng thái khởi tạo theo kho">
        <Table<WarehouseOption>
          rowKey="id"
          loading={options.isLoading}
          dataSource={warehouses}
          pagination={false}
          locale={{ emptyText: 'Chưa có kho hoạt động.' }}
          columns={[
            { title: 'Mã kho', dataIndex: 'code', width: 120 },
            { title: 'Tên kho', dataIndex: 'name' },
            {
              title: 'Phiếu nháp',
              dataIndex: 'draftCount',
              align: 'right',
              width: 110,
              render: (v: number) => <span className="tabular-nums">{v}</span>,
            },
            {
              title: 'Phiếu đã ghi',
              dataIndex: 'postedCount',
              align: 'right',
              width: 120,
              render: (v: number) => <span className="tabular-nums">{v}</span>,
            },
            {
              title: 'Mốc tồn đầu',
              width: 170,
              render: (_, w) => (w.cutoffAt ? formatDateTimeVi(w.cutoffAt) : '—'),
            },
            {
              title: 'Trạng thái',
              width: 150,
              render: (_, w) =>
                w.closed ? (
                  <Tag color="success" icon={<CheckCircleOutlined aria-hidden="true" />}>
                    Đã chốt
                  </Tag>
                ) : (
                  <Tag color="processing">Đang khởi tạo</Tag>
                ),
            },
            {
              title: 'Thao tác',
              key: 'actions',
              width: 160,
              render: (_, w) => {
                if (w.closed || !canPost) return '—';
                const blockedByDrafts = w.draftCount > 0;
                const btn = (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<LockOutlined aria-hidden="true" />}
                    disabled={blockedByDrafts}
                    onClick={() => {
                      setCloseError('');
                      setCloseReason('');
                      setClosingTarget(w);
                    }}
                  >
                    Chốt tồn đầu
                  </Button>
                );
                return blockedByDrafts ? (
                  <Tooltip title={`Còn ${w.draftCount} phiếu nháp chưa ghi tồn hoặc hủy`}>
                    <span>{btn}</span>
                  </Tooltip>
                ) : (
                  btn
                );
              },
            },
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Phiếu tồn đầu kỳ"
        extra={
          <ExcelExportButton
            url="/opening-stocks"
            title="Ton dau ky"
            rows={list.data?.items as unknown as Record<string, unknown>[] | undefined}
            disabled={list.isFetching || !!list.error}
          />
        }
      >
        <Table
          rowKey="id"
          loading={list.isLoading}
          dataSource={list.data?.items ?? []}
          locale={{ emptyText: 'Chưa có phiếu tồn đầu kỳ.' }}
          columns={[
            {
              title: 'Mã phiếu',
              render: (_, r) => (
                <Link to={'/settings/opening-stocks/' + encodeURIComponent(r.id)}>
                  {r.documentNo}
                </Link>
              ),
            },
            {
              title: 'Kho',
              render: (_, r) =>
                warehouses.find((w) => w.id === r.header.warehouseId)?.name || '—',
            },
            { title: 'Mốc tồn đầu', render: (_, r) => formatDateTimeVi(r.header.openingAt) },
            {
              title: 'Trạng thái',
              render: (_, r) => statuses[r.workflowStatus] || r.workflowStatus,
            },
          ]}
        />
      </SectionCard>

      <Modal
        open={!!closingTarget}
        title={`Chốt tồn đầu kho ${closingTarget?.code ?? ''}`}
        onCancel={() => {
          if (!closeState.isLoading) setClosingTarget(null);
        }}
        confirmLoading={closeState.isLoading}
        okText="Xác nhận chốt kho"
        okButtonProps={{ disabled: !closeReason.trim() }}
        onOk={() => void handleCloseConfirm()}
      >
        <div className="space-y-4">
          <Alert
            type="warning"
            showIcon
            message="Sau khi chốt, kho sẽ không nhập tồn đầu được nữa. Sai lệch phát sinh sau đó xử lý bằng kiểm kê."
          />
          <label className="block space-y-2">
            <span className="block text-sm font-medium">Lý do chốt tồn đầu *</span>
            <Input
              aria-label="Lý do chốt tồn đầu"
              value={closeReason}
              disabled={closeState.isLoading}
              placeholder="Ví dụ: Đã hoàn tất nhập toàn bộ các khu vực của kho"
              onChange={(e) => setCloseReason(e.target.value)}
            />
          </label>
          {closeError && <Alert type="error" message={closeError} />}
        </div>
      </Modal>
    </PageContainer>
  );
}

type OpeningTableCol = Exclude<OpeningCol, 'rowNo'>;

function clearOpeningCellError(
  prev: Record<string, RowResult>,
  meta: ImportTableChangeMeta<OpeningTableCol>,
): Record<string, RowResult> {
  if (meta.type === 'delete') {
    const next = { ...prev };
    delete next[meta.key];
    return next;
  }
  if (meta.type === 'edit' && prev[meta.key]) {
    const cur = prev[meta.key];
    return {
      ...prev,
      [meta.key]: {
        ...cur,
        errors: cur.errors.filter((e) => e.field !== meta.field),
      },
    };
  }
  return prev;
}

function OpeningNew() {
  const navigate = useNavigate();
  const options = openingApi.useOpeningOptionsQuery();
  const [runPreview, previewState] = openingApi.useOpeningPreviewMutation();
  const command = useOpeningCommand();

  const [warehouseId, setWarehouseId] = useState('');
  const [openingAtLocal, setOpeningAtLocal] = useState(() => toLocalDatetimeInput());
  const [sourceDescription, setSourceDescription] = useState('Nhập thủ công');
  const [importSource, setImportSource] = useState<'FILE' | 'MANUAL'>('MANUAL');
  const [filename, setFilename] = useState('');
  const [rows, setRows] = useState<ImportRow<OpeningTableCol>[]>([]);
  const [resultsByKey, setResultsByKey] = useState<Record<string, RowResult>>({});
  const [previewResult, setPreviewResult] = useState<Preview>();
  const [dirty, setDirty] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmWarnOpen, setConfirmWarnOpen] = useState(false);

  const warehouses = options.data?.warehouses ?? [];
  const selectedWarehouse = warehouses.find((w) => w.id === warehouseId);
  const fixedCutoff = Boolean(selectedWarehouse?.cutoffAt);
  const effectiveOpeningAtIso = selectedWarehouse?.cutoffAt
    ? selectedWarehouse.cutoffAt
    : openingAtLocal
      ? new Date(openingAtLocal).toISOString()
      : new Date().toISOString();

  const warehouseLocations = useMemo(
    () => (options.data?.locations ?? []).filter((l) => l.warehouseId === warehouseId),
    [options.data?.locations, warehouseId],
  );

  const columns = useMemo<ImportColumn<OpeningTableCol>[]>(() => {
    const units = options.data?.units ?? [];
    return [
      { key: 'sku', title: openingColumns.sku, required: true, width: 140 },
      { key: 'manufacturerCode', title: openingColumns.manufacturerCode, width: 120 },
      { key: 'color', title: openingColumns.color, width: 130 },
      { key: 'manufacturerLot', title: openingColumns.manufacturerLot, width: 140 },
      {
        key: 'locationCode',
        title: openingColumns.locationCode,
        required: true,
        width: 170,
        input: {
          options: warehouseLocations.map((l) => ({
            value: l.code,
            label: l.name ? `${l.code} - ${l.name}` : l.code,
          })),
        },
      },
      { key: 'warehouseCode', title: openingColumns.warehouseCode, width: 110 },
      ...(['loadLengthMm','loadWidthMm','loadHeightMm'] as const).map(key=>({key,title:openingColumns[key],width:145,input:'number' as const})),
      {
        key: 'enteredQty',
        title: openingColumns.enteredQty,
        required: true,
        width: 120,
        input: 'number',
      },
      {
        key: 'enteredUnit',
        title: openingColumns.enteredUnit,
        required: true,
        width: 150,
        input: {
          options: units.map((u) => ({ value: u.code, label: `${u.code} - ${u.name}` })),
        },
      },
    ];
  }, [warehouseLocations, options.data?.units]);

  const busy = fileBusy || previewState.isLoading || command.isLoading;
  const locked = busy || command.uncertain;

  const invalidate = () => {
    setPreviewResult(undefined);
    setResultsByKey({});
    setDirty(true);
    setError('');
  };

  const buildPayloadRows = () =>
    rows.map((r) => ({
      rowNo: r.rowNo,
      ...r.values,
    }));

  const handleCheck = async () => {
    setError('');
    const body = {
      warehouseId,
      openingAt: effectiveOpeningAtIso,
      rows: buildPayloadRows(),
    };
    const sizeErr = checkImportBodySize(body);
    if (sizeErr) {
      setError(sizeErr);
      return;
    }
    try {
      const res = await runPreview(body).unwrap();
      const next: Record<string, RowResult> = {};
      res.rows.forEach((item) => {
        const row = rows[item.index];
        if (row) {
          next[row._key] = {
            status: item.status,
            errors: item.errors,
            warnings: item.warnings,
          };
        }
      });
      setResultsByKey(next);
      setPreviewResult(res);
      setDirty(false);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const warningCount = useMemo(
    () => (previewResult ? previewResult.rows.filter((r) => r.status === 'WARNING').length : 0),
    [previewResult],
  );

  const doSave = async () => {
    setError('');
    setConfirmWarnOpen(false);
    const body = {
      warehouseId,
      openingAt: effectiveOpeningAtIso,
      sourceDescription: sourceDescription.trim() || (filename ? `File ${filename}` : 'Nhập thủ công'),
      openingImportSource: importSource,
      rows: buildPayloadRows(),
    };
    const sizeErr = checkImportBodySize(body);
    if (sizeErr) {
      setError(sizeErr);
      return;
    }
    try {
      const receipt = await command.run('', body);
      navigate('/settings/opening-stocks/' + encodeURIComponent(receipt.id));
    } catch (err) {
      setError(errorText(err));
    }
  };

  const handleSaveClick = () => {
    if (warningCount > 0 && !command.uncertain) {
      setConfirmWarnOpen(true);
      return;
    }
    void doSave();
  };

  const canSave = Boolean(
    (command.uncertain || (previewResult?.valid && !dirty)) &&
      warehouseId &&
      !selectedWarehouse?.closed &&
      rows.length > 0 &&
      sourceDescription.trim() &&
      !busy,
  );

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          leftIcon={<ArrowLeftOutlined aria-hidden="true" />}
          disabled={locked}
          onClick={() => navigate('/settings/opening-stocks')}
        >
          Tồn đầu kỳ
        </Button>
      </div>

      <PageHeader
        title="Nhập tồn đầu kỳ"
        subtitle="Nhập số đếm thực tế tại mốc tồn đầu. Hàng nhập hoặc xuất trên WMS sau mốc đã được hệ thống tính, không cộng hoặc trừ lại."
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<DownloadOutlined aria-hidden="true" />}
              disabled={!selectedWarehouse || locked}
              onClick={() => {
                if (!selectedWarehouse || !options.data) return;
                void openingTemplate(
                  selectedWarehouse,
                  warehouseLocations,
                  options.data.units,
                ).catch((e) => setError(errorText(e)));
              }}
            >
              Tải file mẫu
            </Button>
            <Upload
              accept=".xlsx"
              showUploadList={false}
              disabled={!selectedWarehouse || selectedWarehouse.closed || locked}
              beforeUpload={(file) => {
                setFileBusy(true);
                invalidate();
                void parseOpeningFile(file)
                  .then((parsed) => {
                    const mapped: ImportRow<OpeningTableCol>[] = parsed.map((r) => {
                      const rest = { ...r.values };
                      delete rest.rowNo;
                      return { _key: r._key, rowNo: r.rowNo, values: rest };
                    });
                    setRows(mapped);
                    setFilename(file.name);
                    setImportSource('FILE');
                    setSourceDescription(`File ${file.name}`);
                  })
                  .catch((e: Error) => setError(e.message))
                  .finally(() => setFileBusy(false));
                return false;
              }}
            >
              <Button
                type="primary"
                leftIcon={<UploadOutlined aria-hidden="true" />}
                loading={fileBusy}
                disabled={!selectedWarehouse || selectedWarehouse.closed || locked}
              >
                Chọn file Excel
              </Button>
            </Upload>
          </div>
        }
      />

      {options.error && <Alert type="error" showIcon message={errorText(options.error)} />}
      {error && <Alert type="error" showIcon message={error} />}

      <SectionCard title="Thông tin chung">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="block space-y-1">
            <span className="block text-sm font-medium">Kho *</span>
            <Select
              aria-label="Kho tồn đầu"
              className="w-full"
              showSearch
              optionFilterProp="label"
              loading={options.isLoading}
              disabled={locked}
              value={warehouseId || undefined}
              placeholder="Chọn kho chưa chốt"
              options={warehouses.map((w) => ({
                value: w.id,
                label: `${w.code} - ${w.name}${w.closed ? ' (Đã chốt)' : ''}`,
                disabled: w.closed,
              }))}
              onChange={(val) => {
                const nextId = typeof val === 'string' ? val : '';
                setWarehouseId(nextId);
                const nextWh = warehouses.find((w) => w.id === nextId);
                if (nextWh?.cutoffAt) {
                  setOpeningAtLocal(toLocalDatetimeInput(nextWh.cutoffAt));
                }
                invalidate();
              }}
            />
          </label>

          <div className="space-y-1">
            <label className="block space-y-1">
              <span className="block text-sm font-medium">Mốc tồn đầu *</span>
              <Input
                aria-label="Mốc tồn đầu"
                type="datetime-local"
                disabled={locked || fixedCutoff || !warehouseId}
                max={toLocalDatetimeInput()}
                value={
                  fixedCutoff && selectedWarehouse?.cutoffAt
                    ? toLocalDatetimeInput(selectedWarehouse.cutoffAt)
                    : openingAtLocal
                }
                onChange={(e) => {
                  setOpeningAtLocal(e.target.value);
                  invalidate();
                }}
              />
            </label>
            {fixedCutoff && (
              <span className="block text-sm text-slate-600">
                Mốc đã chốt từ phiếu đầu tiên của kho
              </span>
            )}
          </div>

          <label className="block space-y-1">
            <span className="block text-sm font-medium">Nguồn / ghi chú *</span>
            <Input
              aria-label="Nguồn / ghi chú"
              disabled={locked || !warehouseId}
              value={sourceDescription}
              onChange={(e) => setSourceDescription(e.target.value)}
            />
          </label>
        </div>
      </SectionCard>

      {previewResult?.fileErrors && previewResult.fileErrors.length > 0 && (
        <Alert
          type="error"
          showIcon
          message="Lỗi cấp file"
          description={
            <ul className="list-disc pl-5">
              {previewResult.fileErrors.map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          }
        />
      )}

      {previewResult && !dirty && (
        <Alert
          type={previewResult.valid ? (warningCount > 0 ? 'warning' : 'success') : 'error'}
          showIcon
          message={
            previewResult.valid
              ? warningCount > 0
                ? `${rows.length} dòng hợp lệ, trong đó có ${warningCount} dòng có cảnh báo trùng lô/vị trí.`
                : `${rows.length} dòng hợp lệ. Kiểm tra lại trước khi lưu nháp.`
              : `Còn dòng lỗi. Sửa trực tiếp trên bảng rồi bấm Kiểm tra dữ liệu.`
          }
        />
      )}

      <SectionCard title="Chi tiết dòng hàng">
        <ImportPreviewTable
          columns={columns}
          rows={rows}
          resultsByKey={resultsByKey}
          disabled={!warehouseId || Boolean(selectedWarehouse?.closed) || locked}
          addLabel="Thêm dòng"
          emptyText={
            warehouseId
              ? 'Chưa có dòng dữ liệu. Chọn file Excel hoặc bấm Thêm dòng để nhập tay.'
              : 'Hãy chọn kho ở trên trước khi tải mẫu, chọn file hoặc thêm dòng.'
          }
          onChange={(next, meta) => {
            setRows(next);
            setResultsByKey((prev) => clearOpeningCellError(prev, meta));
            setDirty(true);
            if (!filename && meta.type === 'add') {
              setImportSource('MANUAL');
            }
          }}
        />

        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          <Button
            variant="outline"
            leftIcon={<CheckOutlined aria-hidden="true" />}
            loading={previewState.isLoading}
            disabled={!warehouseId || rows.length === 0 || locked}
            onClick={() => void handleCheck()}
          >
            Kiểm tra dữ liệu
          </Button>
          <Button
            type="primary"
            leftIcon={<SaveOutlined aria-hidden="true" />}
            loading={command.isLoading}
            disabled={!canSave}
            onClick={handleSaveClick}
          >
            {command.uncertain ? 'Thử lại cùng yêu cầu lưu' : 'Lưu nháp'}
          </Button>
        </div>
      </SectionCard>

      <Modal
        open={confirmWarnOpen}
        title="Xác nhận lưu phiếu có cảnh báo"
        onCancel={() => setConfirmWarnOpen(false)}
        okText="Vẫn lưu"
        onOk={() => void doSave()}
      >
        <div className="flex items-start gap-2">
          <ExclamationCircleOutlined aria-hidden="true" className="mt-1 text-amber-600" />
          <p>Có {warningCount} dòng trùng lô và vị trí với phiếu khác hoặc dòng khác. Vẫn lưu?</p>
        </div>
      </Modal>
    </PageContainer>
  );
}

function OpeningDetail({ id }: { id: string }) {
  const query = openingApi.useOpeningDocumentQuery(id);
  const command = useOpeningCommand();
  const canPost = useHasPermission('opening_stock:post');
  const canCreate = useHasPermission('opening_stock:create');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [action, setAction] = useState<'post' | 'cancel'>();
  const document = query.data;
  const own = document?.createdBy === getCurrentUser()?.id;

  const execute = async () => {
    if (!document || !action) return;
    try {
      const path = '/' + encodeURIComponent(id) + '/' + action;
      const body = {expectedVersion: document.version, reason};
      try {
        await command.run(path, body);
      } catch (cause) {
        await command.run(path, {...body, acceptedRackFit: await acknowledgeRackFit(cause)});
      }
      setAction(undefined);
      setReason('');
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button to="/settings/opening-stocks">Tồn đầu kỳ</Button>
        {document && <ExcelDocumentExportButton document={document} title={document.documentNo} />}
      </div>

      <PageHeader title={document?.documentNo || 'Phiếu tồn đầu kỳ'} />
      {query.isLoading && <DetailPageSkeleton compact ariaLabel="Đang tải phiếu tồn đầu kỳ…" />}
      {query.error && <Alert type="error" message={errorText(query.error)} />}

      {document && (
        <>
          <p>
            {statuses[document.workflowStatus]}, Kho {document.header.warehouseName}, Mốc{' '}
            {formatDateTimeVi(document.header.openingAt)}
          </p>
          <p>Nguồn: {document.header.sourceDescription}</p>
          {document.workflowStatus === 'DRAFT' && (
            <div className="flex flex-wrap gap-2">
              {canPost && (
                <Button
                  type="primary"
                  onClick={() => {
                    setError('');
                    setAction('post');
                  }}
                >
                  Xác nhận và ghi tồn
                </Button>
              )}
              {canCreate && own && (
                <Button
                  onClick={() => {
                    setError('');
                    setAction('cancel');
                  }}
                >
                  Hủy nháp
                </Button>
              )}
            </div>
          )}

          <Table
            rowKey="_id"
            dataSource={document.items}
            locale={{ emptyText: 'Phiếu chưa có dòng hàng.' }}
            columns={[
              {
                title: 'SKU / Sản phẩm',
                render: (_, r) => (
                  <>
                    {String(r.sku ?? '')}
                    <br />
                    {String(r.productNameSnapshot)}
                  </>
                ),
              },
              {
                title: 'Lô / Tone / Calibre',
                render: (_, r) => (
                  <>
                    {String(r.manufacturerLot ?? '')}
                    <br />
                    {String(r.tone || '—')} / {String(r.calibre || '—')}
                  </>
                ),
              },
              { title: 'Vị trí', dataIndex: 'locationCode' },
              {
                title: 'Số lượng',
                align: 'right',
                render: (_, r) => (
                  <span className="tabular-nums">
                    {String(r.enteredQty)} {String(r.enteredUnit)}
                    <br />
                    {String(r.qtyBase)} {String(r.baseUnitSnapshot)}
                  </span>
                ),
              },
              {
                title: 'Chất lượng / Bao bì',
                render: (_, r) => (
                  <>
                    {String(r.qualityStatus)} / {String(r.packagingState)}
                  </>
                ),
              },
            ]}
          />
          {document.header.verificationNote && <p>Xác nhận: {document.header.verificationNote}</p>}
        </>
      )}

      <Modal
        open={!!action}
        title={action === 'post' ? 'Xác nhận và ghi tồn đầu kỳ' : 'Hủy phiếu nháp'}
        onCancel={() => {
          if (!command.uncertain) setAction(undefined);
        }}
        confirmLoading={command.isLoading}
        okText={command.uncertain ? 'Thử lại cùng yêu cầu' : 'Xác nhận'}
        okButtonProps={{ disabled: !reason.trim() }}
        onOk={() => void execute()}
      >
        <div className="space-y-4">
          <p>
            {action === 'post'
              ? `Phiếu ${document?.documentNo}: ghi các dòng trong phiếu này vào kho. Sau khi ghi không thể sửa phiếu.`
              : 'Hủy phiếu nháp chưa ghi tồn. Nếu đây là phiếu cuối cùng của kho, mốc tồn đầu của kho sẽ được mở lại.'}
          </p>
          <label className="block space-y-2">
            <span>Ghi chú xác nhận / lý do *</span>
            <Input
              value={reason}
              disabled={command.isLoading || command.uncertain}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {error && <Alert type="error" message={error} />}
        </div>
      </Modal>
    </PageContainer>
  );
}
