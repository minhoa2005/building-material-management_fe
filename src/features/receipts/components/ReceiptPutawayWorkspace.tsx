import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Button, Input, Select, Table, Tag } from '@shared/ui';
import { getCurrentUser, type CurrentUser } from '@shared/hooks';
import {
  usePutawayContextQuery,
  usePutawayTaskQuery,
  useReceivingCommandMutation,
  type PutawayContextLine,
  type PutawayTaskLine,
  type PutawayTaskSummary,
} from '@features/purchase-orders/api/receivingApi';

export interface ReceiptPutawayWorkspaceProps {
  receiptId: string;
  receiptNo?: string;
  canManage?: boolean;
  onChanged?: () => void;
}

interface DraftAllocationRow {
  rowKey: string;
  receiptLineId: string;
  toLocationId: string;
  qtyBase: string;
}

interface RootStateWithOptionalAuth {
  auth?: {
    user?: CurrentUser | null;
  };
}

function getLinePutawayStatus(line: PutawayContextLine): {
  label: string;
  color: 'success' | 'processing' | 'warning' | 'default' | 'error';
} {
  if (line.quantityState === 'INCOMPLETE') {
    return { label: 'Thiếu dữ liệu tồn', color: 'error' };
  }
  const received = Number(line.receivedQtyBase ?? line.qtyBase ?? 0);
  const placed = Number(line.placedQtyBase ?? 0);
  const claimed = Number(line.claimedQtyBase ?? 0);
  const unplaced = Number(line.unplacedQtyBase ?? Math.max(0, received - placed));
  const unplanned = Number(line.unplannedQtyBase ?? Math.max(0, unplaced - claimed));

  if (received > 0 && unplaced <= 0) {
    return { label: 'Đã xếp xong', color: 'success' };
  }
  if (unplanned <= 0 && claimed > 0) {
    return { label: 'Đang chờ cất hàng', color: 'processing' };
  }
  if (placed > 0 || claimed > 0) {
    return { label: 'Đang phân bổ', color: 'warning' };
  }
  return { label: 'Chưa phân bổ', color: 'default' };
}

function getTaskStatusTag(status: string): {
  label: string;
  color: 'success' | 'processing' | 'warning' | 'default' | 'error';
} {
  switch (status) {
    case 'OPEN':
      return { label: 'Chờ xếp kệ', color: 'processing' };
    case 'PARTIAL':
      return { label: 'Đang xếp dở', color: 'warning' };
    case 'CONFIRMED':
      return { label: 'Hoàn tất xếp kệ', color: 'success' };
    case 'CANCELLED':
      return { label: 'Đã hủy', color: 'error' };
    default:
      return { label: status, color: 'default' };
  }
}

export function ReceiptPutawayWorkspace({
  receiptId,
  receiptNo,
  canManage,
  onChanged,
}: ReceiptPutawayWorkspaceProps) {
  const reduxUser = useSelector((state: RootStateWithOptionalAuth) => state.auth?.user);
  const currentUser = reduxUser ?? getCurrentUser();

  const canViewPutaway =
    canManage !== undefined
      ? true
      : !currentUser || currentUser.role === 'warehouse' || currentUser.role === 'owner';

  const effectiveCanManage =
    canManage !== undefined ? canManage : currentUser?.role === 'warehouse';

  const {
    data: contextRes,
    isLoading: isLoadingContext,
    error: contextError,
    refetch: refetchContext,
  } = usePutawayContextQuery(receiptId, {
    skip: !receiptId || !canViewPutaway,
  });

  const context = contextRes?.data;

  const storageLocations = useMemo(() => {
    const all = context?.locations ?? [];
    const activeStorage = all.filter(
      (loc) => loc.kind === 'STORAGE' && loc.isActive !== false && loc.allocatable !== false
    );
    if (activeStorage.length > 0) return activeStorage;
    const anyStorage = all.filter((loc) => loc.kind === 'STORAGE');
    return anyStorage.length > 0 ? anyStorage : all;
  }, [context?.locations]);

  const locationLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of context?.locations ?? []) {
      map.set(loc._id, loc.name ? `${loc.code} - ${loc.name}` : loc.code);
    }
    return map;
  }, [context?.locations]);

  const plannableLines = useMemo(() => {
    return (context?.lines ?? []).filter(
      (line) =>
        line.quantityState !== 'INCOMPLETE' &&
        line.sourceBalanceVersion !== null &&
        line.sourceBalanceVersion !== undefined &&
        Number(line.unplannedQtyBase ?? 0) > 0
    );
  }, [context?.lines]);

  const plannableLineMap = useMemo(() => {
    const map = new Map<string, PutawayContextLine>();
    for (const line of plannableLines) {
      map.set(line._id, line);
    }
    return map;
  }, [plannableLines]);

  const defaultLocationId = storageLocations[0]?._id ?? '';

  const [draftRows, setDraftRows] = useState<DraftAllocationRow[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [actualQtyByLine, setActualQtyByLine] = useState<Record<string, string>>({});
  const [cancelReason, setCancelReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [taskActionError, setTaskActionError] = useState<string | null>(null);
  const [uncertainCreate, setUncertainCreate] = useState(false);
  const [uncertainTaskAction, setUncertainTaskAction] = useState<'confirm' | 'cancel' | null>(null);
  const [activeMutation, setActiveMutation] = useState<'create' | 'confirm' | 'cancel' | null>(
    null
  );

  const creationKeyRef = useRef<string | null>(null);
  const taskOpKeyRef = useRef<{ action: 'confirm' | 'cancel'; key: string } | null>(null);

  const [executeCommand, { isLoading: isMutating }] = useReceivingCommandMutation();

  // Keep draft rows synchronized when plannable lines change
  useEffect(() => {
    if (plannableLines.length === 0) {
      setDraftRows([]);
      return;
    }
    setDraftRows((prev) => {
      const validPrev = prev.filter((row) => plannableLineMap.has(row.receiptLineId));
      if (validPrev.length > 0) {
        return validPrev.map((row) => ({
          ...row,
          toLocationId: row.toLocationId || defaultLocationId,
        }));
      }
      return plannableLines.map((line) => ({
        rowKey: `${line._id}-0`,
        receiptLineId: line._id,
        toLocationId: defaultLocationId,
        qtyBase: String(line.unplannedQtyBase ?? line.qtyBase ?? '0'),
      }));
    });
  }, [plannableLines, plannableLineMap, defaultLocationId]);

  const effectiveTaskId = useMemo(() => {
    const tasks = context?.tasks ?? [];
    if (selectedTaskId && tasks.some((t) => t._id === selectedTaskId)) {
      return selectedTaskId;
    }
    const activeTask =
      tasks.find((t) => t.workflowStatus === 'OPEN' || t.workflowStatus === 'PARTIAL') ?? tasks[0];
    return activeTask?._id ?? selectedTaskId;
  }, [context?.tasks, selectedTaskId]);

  const {
    data: taskRes,
    isFetching: isFetchingTask,
    refetch: refetchTask,
  } = usePutawayTaskQuery(effectiveTaskId, {
    skip: !effectiveTaskId || !canViewPutaway,
  });

  const selectedTask = taskRes?.data;

  // Initialize actual quantity inputs for selected task lines
  useEffect(() => {
    if (!selectedTask?.lines) return;
    const next: Record<string, string> = {};
    for (const line of selectedTask.lines) {
      const rem = Number(line.remainingQtyBase ?? 0);
      next[line._id] = rem > 0 ? String(line.remainingQtyBase) : '0';
    }
    setActualQtyByLine(next);
    setTaskActionError(null);
    setUncertainTaskAction(null);
    taskOpKeyRef.current = null;
  }, [selectedTask?._id, selectedTask?.version]);

  if (!canViewPutaway) {
    return null;
  }

  if (isLoadingContext) {
    return (
      <div className="border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Đang tải dữ liệu phân bổ vị trí kệ...
      </div>
    );
  }

  if (contextError || !context) {
    return (
      <Alert
        type="error"
        title="Không tải được dữ liệu xếp kệ của phiếu nhập kho."
        action={
          <Button size="small" onClick={() => void refetchContext()}>
            Thử lại
          </Button>
        }
      />
    );
  }

  const handleUpdateDraftRow = (
    rowKey: string,
    field: 'receiptLineId' | 'toLocationId' | 'qtyBase',
    value: string
  ) => {
    if (uncertainCreate) return;
    creationKeyRef.current = null;
    setFormError(null);
    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        if (field === 'receiptLineId') {
          const targetLine = plannableLineMap.get(value);
          return {
            ...row,
            receiptLineId: value,
            qtyBase: String(targetLine?.unplannedQtyBase ?? '0'),
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSplitRow = (row: DraftAllocationRow) => {
    if (uncertainCreate) return;
    creationKeyRef.current = null;
    setFormError(null);
    const secondLocation =
      storageLocations.find((loc) => loc._id !== row.toLocationId)?._id ?? row.toLocationId;
    setDraftRows((prev) => [
      ...prev,
      {
        rowKey: `${row.receiptLineId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        receiptLineId: row.receiptLineId,
        toLocationId: secondLocation,
        qtyBase: '1',
      },
    ]);
  };

  const handleRemoveRow = (rowKey: string) => {
    if (uncertainCreate) return;
    creationKeyRef.current = null;
    setFormError(null);
    setDraftRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const handleResetDraftRows = () => {
    if (uncertainCreate) return;
    creationKeyRef.current = null;
    setFormError(null);
    setDraftRows(
      plannableLines.map((line) => ({
        rowKey: `${line._id}-0`,
        receiptLineId: line._id,
        toLocationId: defaultLocationId,
        qtyBase: String(line.unplannedQtyBase ?? line.qtyBase ?? '0'),
      }))
    );
  };

  const handleCreatePutawayTask = async () => {
    setFormError(null);
    if (draftRows.length === 0) {
      setFormError('Vui lòng chọn ít nhất một dòng hàng cần xếp kệ.');
      return;
    }

    const sumByLine = new Map<string, number>();
    for (const row of draftRows) {
      if (!row.toLocationId) {
        setFormError('Vui lòng chọn vị trí kệ đích cho tất cả các dòng phân bổ.');
        return;
      }
      const qty = Number(row.qtyBase);
      if (!Number.isFinite(qty) || qty <= 0) {
        setFormError('Số lượng phân bổ lên kệ phải lớn hơn 0.');
        return;
      }
      sumByLine.set(row.receiptLineId, (sumByLine.get(row.receiptLineId) ?? 0) + qty);
    }

    for (const [lineId, totalAllocated] of sumByLine.entries()) {
      const srcLine = plannableLineMap.get(lineId);
      if (!srcLine) {
        setFormError('Dòng hàng phân bổ không còn hợp lệ. Vui lòng làm mới dữ liệu.');
        return;
      }
      const maxUnplanned = Number(srcLine.unplannedQtyBase ?? 0);
      if (totalAllocated > maxUnplanned) {
        setFormError(
          `Tổng lượng phân bổ cho "${srcLine.productNameSnapshot || srcLine._id}" (${totalAllocated}) vượt quá số lượng chưa phân bổ (${maxUnplanned}).`
        );
        return;
      }
    }

    if (!creationKeyRef.current) {
      creationKeyRef.current = crypto.randomUUID();
    }

    setActiveMutation('create');
    try {
      const response = await executeCommand({
        url: `/purchase-receipts/${receiptId}/putaway-tasks`,
        method: 'POST',
        body: {
          expectedVersion: context.receiptVersion,
          creationKey: creationKeyRef.current,
          lines: draftRows.map((row) => {
            const srcLine = plannableLineMap.get(row.receiptLineId)!;
            return {
              receiptLineId: row.receiptLineId,
              expectedPlacementVersion: srcLine.placementVersion ?? 0,
              expectedSourceVersion: srcLine.sourceBalanceVersion ?? 0,
              qtyBase: row.qtyBase.trim(),
              toLocationId: row.toLocationId,
            };
          }),
        },
      }).unwrap();

      creationKeyRef.current = null;
      setUncertainCreate(false);
      setDraftRows([]);
      if (response?.data?.id) {
        setSelectedTaskId(response.data.id);
      }
      void refetchContext();
      onChanged?.();
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : undefined;
      const errMsg =
        err &&
        typeof err === 'object' &&
        'data' in err &&
        err.data &&
        typeof err.data === 'object' &&
        'message' in err.data &&
        typeof err.data.message === 'string'
          ? err.data.message
          : 'Không thể tạo phiếu xếp kệ. Vui lòng kiểm tra lại tồn kho hoặc tải lại dữ liệu.';

      if (status && status < 500) {
        creationKeyRef.current = null;
        setUncertainCreate(false);
        setFormError(errMsg);
      } else {
        setUncertainCreate(true);
        setFormError(
          'Chưa xác định được kết quả tạo phiếu xếp kệ do gián đoạn kết nối. Bấm "Thử lại tạo phiếu" để gửi lại đúng lệnh.'
        );
      }
    } finally {
      setActiveMutation(null);
    }
  };

  const handleConfirmPutawayTask = async () => {
    if (!selectedTask) return;
    setTaskActionError(null);

    const linesToConfirm: Array<{ taskLineId: string; actualQtyBase: string }> = [];
    for (const line of selectedTask.lines) {
      const remaining = Number(line.remainingQtyBase ?? 0);
      if (remaining <= 0) continue;
      const rawVal = (actualQtyByLine[line._id] ?? String(line.remainingQtyBase ?? '')).trim();
      if (!rawVal || Number(rawVal) === 0) continue;
      const numVal = Number(rawVal);
      if (!Number.isFinite(numVal) || numVal < 0 || numVal > remaining) {
        setTaskActionError(
          `Số lượng thực cất của "${line.productNameSnapshot || line.productId}" phải lớn hơn 0 và không vượt quá ${remaining}.`
        );
        return;
      }
      linesToConfirm.push({
        taskLineId: line._id,
        actualQtyBase: rawVal,
      });
    }

    if (linesToConfirm.length === 0) {
      setTaskActionError('Vui lòng nhập số lượng thực cất lớn hơn 0 cho ít nhất một dòng kệ.');
      return;
    }

    if (!taskOpKeyRef.current || taskOpKeyRef.current.action !== 'confirm') {
      taskOpKeyRef.current = { action: 'confirm', key: crypto.randomUUID() };
    }

    setActiveMutation('confirm');
    try {
      await executeCommand({
        url: `/putaway-tasks/${selectedTask._id}/confirm`,
        method: 'POST',
        body: {
          expectedVersion: selectedTask.version,
          operationKey: taskOpKeyRef.current.key,
          lines: linesToConfirm,
        },
      }).unwrap();

      taskOpKeyRef.current = null;
      setUncertainTaskAction(null);
      void refetchContext();
      void refetchTask();
      onChanged?.();
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : undefined;
      if (status && status < 500) {
        taskOpKeyRef.current = null;
        setUncertainTaskAction(null);
        setTaskActionError('Xác nhận cất hàng không thành công. Vui lòng tải lại phiếu xếp kệ.');
      } else {
        setUncertainTaskAction('confirm');
        setTaskActionError(
          'Chưa xác định kết quả xác nhận cất hàng. Vui lòng bấm "Thử lại xác nhận" để gửi lại đúng lệnh.'
        );
      }
    } finally {
      setActiveMutation(null);
    }
  };

  const handleCancelRemainder = async () => {
    if (!selectedTask) return;
    if (!cancelReason.trim()) {
      setTaskActionError('Vui lòng nhập lý do hủy phần chưa xếp.');
      return;
    }
    setTaskActionError(null);

    if (!taskOpKeyRef.current || taskOpKeyRef.current.action !== 'cancel') {
      taskOpKeyRef.current = { action: 'cancel', key: crypto.randomUUID() };
    }

    setActiveMutation('cancel');
    try {
      await executeCommand({
        url: `/putaway-tasks/${selectedTask._id}/cancel-remainder`,
        method: 'POST',
        body: {
          expectedVersion: selectedTask.version,
          operationKey: taskOpKeyRef.current.key,
          reason: cancelReason.trim(),
        },
      }).unwrap();

      taskOpKeyRef.current = null;
      setUncertainTaskAction(null);
      setCancelReason('');
      void refetchContext();
      void refetchTask();
      onChanged?.();
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
          ? err.status
          : undefined;
      if (status && status < 500) {
        taskOpKeyRef.current = null;
        setUncertainTaskAction(null);
        setTaskActionError('Không thể hủy phần chưa xếp. Vui lòng làm mới dữ liệu.');
      } else {
        setUncertainTaskAction('cancel');
        setTaskActionError(
          'Chưa xác định kết quả hủy phần chưa xếp. Vui lòng bấm "Thử lại hủy" để gửi lại đúng lệnh.'
        );
      }
    } finally {
      setActiveMutation(null);
    }
  };

  const lineProgressColumns = [
    {
      title: 'Mặt hàng',
      key: 'product',
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="font-medium text-slate-900">
          {record.productNameSnapshot || record.productId || record._id}
        </span>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lot',
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="font-mono text-slate-700">
          {record.lotLabelSnapshot || record.lotId || '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng nhập',
      key: 'receivedQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="tabular-nums font-medium text-slate-800">
          {record.receivedQtyBase ?? record.qtyBase}
        </span>
      ),
    },
    {
      title: 'Đã xếp lên kệ',
      key: 'placedQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="tabular-nums font-semibold text-emerald-700">
          {record.placedQtyBase ?? '0'}
        </span>
      ),
    },
    {
      title: 'Đang chờ cất',
      key: 'claimedQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="tabular-nums text-blue-700">{record.claimedQtyBase ?? '0'}</span>
      ),
    },
    {
      title: 'Chưa phân bổ',
      key: 'unplannedQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayContextLine) => (
        <span className="tabular-nums font-semibold text-amber-700">
          {record.unplannedQtyBase ?? '0'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      render: (_: unknown, record: PutawayContextLine) => {
        const st = getLinePutawayStatus(record);
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
  ];

  const taskSummaryColumns = [
    {
      title: 'Mã phiếu xếp kệ',
      key: 'documentNo',
      render: (_: unknown, record: PutawayTaskSummary) => (
        <span className="font-mono font-semibold text-slate-900">{record.documentNo}</span>
      ),
    },
    {
      title: 'Phiên bản',
      key: 'version',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskSummary) => (
        <span className="tabular-nums text-slate-700">{record.version}</span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'workflowStatus',
      render: (_: unknown, record: PutawayTaskSummary) => {
        const st = getTaskStatusTag(record.workflowStatus);
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskSummary) => {
        const isSelected = record._id === effectiveTaskId;
        return (
          <Button
            size="small"
            type={isSelected ? 'primary' : 'default'}
            onClick={() => setSelectedTaskId(record._id)}
          >
            {isSelected ? 'Đang mở' : 'Xem phiếu xếp kệ'}
          </Button>
        );
      },
    },
  ];

  const isSelectedTaskEditable =
    effectiveCanManage &&
    (selectedTask?.workflowStatus === 'OPEN' || selectedTask?.workflowStatus === 'PARTIAL');

  const taskDetailColumns = [
    {
      title: 'Mặt hàng',
      key: 'productNameSnapshot',
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="font-medium text-slate-900">
          {record.productNameSnapshot || record.productId}
        </span>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lotId',
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="font-mono text-slate-700">{record.lotId || '—'}</span>
      ),
    },
    {
      title: 'Vị trí kệ đích',
      key: 'toLocationId',
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="font-medium text-slate-900">
          {locationLabelMap.get(record.details.toLocationId) || record.details.toLocationId}
        </span>
      ),
    },
    {
      title: 'Kế hoạch xếp',
      key: 'qtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="tabular-nums text-slate-800">{record.qtyBase}</span>
      ),
    },
    {
      title: 'Đã cất',
      key: 'actualQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="tabular-nums font-semibold text-emerald-700">{record.actualQtyBase}</span>
      ),
    },
    {
      title: 'Còn lại',
      key: 'remainingQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="tabular-nums font-semibold text-amber-700">
          {record.remainingQtyBase}
        </span>
      ),
    },
    ...(isSelectedTaskEditable
      ? [
          {
            title: 'Số lượng thực cất',
            key: 'inputActualQty',
            align: 'right' as const,
            render: (_: unknown, record: PutawayTaskLine, index: number) => {
              const rem = Number(record.remainingQtyBase ?? 0);
              if (rem <= 0) {
                return <Tag color="success">Đã đủ</Tag>;
              }
              return (
                <div className="ml-auto w-28">
                  <Input
                    aria-label={`Thực cất dòng ${index + 1}`}
                    value={actualQtyByLine[record._id] ?? String(record.remainingQtyBase ?? '')}
                    disabled={isMutating || uncertainTaskAction !== null}
                    onChange={(e) => {
                      taskOpKeyRef.current = null;
                      setTaskActionError(null);
                      setActualQtyByLine((prev) => ({
                        ...prev,
                        [record._id]: e.target.value,
                      }));
                    }}
                  />
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Section 1: Tiến độ phân bổ vị trí kệ theo dòng hàng */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-slate-900">
              Tiến độ xếp kệ theo dòng hàng
            </h3>
            {receiptNo && <Tag color="blue">{receiptNo}</Tag>}
          </div>
          <Button
            size="small"
            onClick={() => {
              void refetchContext();
              if (effectiveTaskId) void refetchTask();
            }}
          >
            Làm mới dữ liệu kệ
          </Button>
        </div>

        <Table
          dataSource={context.lines}
          columns={lineProgressColumns}
          rowKey="_id"
          pagination={false}
          size="middle"
        />
      </div>

      {/* Section 2: Lập phiếu xếp kệ cho lượng hàng chưa phân bổ */}
      {effectiveCanManage && plannableLines.length > 0 && (
        <div className="border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-base font-semibold text-slate-900">Lập phiếu xếp kệ</h3>
            <div className="flex items-center gap-2">
              {draftRows.length === 0 && (
                <Button size="small" onClick={handleResetDraftRows}>
                  Điền toàn bộ hàng chờ phân bổ
                </Button>
              )}
              <Button
                type="primary"
                loading={isMutating && activeMutation === 'create'}
                disabled={isMutating || draftRows.length === 0 || storageLocations.length === 0}
                onClick={() => void handleCreatePutawayTask()}
              >
                Tạo phiếu xếp kệ
              </Button>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {storageLocations.length === 0 && (
              <Alert
                type="warning"
                title="Kho hiện tại chưa có vị trí kệ lưu trữ khả dụng. Vui lòng cấu hình vị trí kệ trước khi lập phiếu xếp kệ."
              />
            )}

            {formError && (
              <Alert
                type={uncertainCreate ? 'warning' : 'error'}
                title={formError}
                action={
                  uncertainCreate ? (
                    <Button
                      size="small"
                      disabled={isMutating}
                      onClick={() => void handleCreatePutawayTask()}
                    >
                      Thử lại tạo phiếu
                    </Button>
                  ) : undefined
                }
              />
            )}

            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                    <th className="px-4 py-2.5">Mặt hàng</th>
                    <th className="px-4 py-2.5">Mã lô</th>
                    <th className="px-4 py-2.5 text-right">Chưa phân bổ</th>
                    <th className="px-4 py-2.5">Vị trí kệ đích</th>
                    <th className="px-4 py-2.5 text-right">Số lượng xếp</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {draftRows.map((row, idx) => {
                    const srcLine = plannableLineMap.get(row.receiptLineId);
                    return (
                      <tr key={row.rowKey} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <Select
                            aria-label={`Mặt hàng phân bổ ${idx + 1}`}
                            value={row.receiptLineId}
                            disabled={isMutating || uncertainCreate}
                            onChange={(val) =>
                              handleUpdateDraftRow(row.rowKey, 'receiptLineId', String(val))
                            }
                            options={plannableLines.map((line) => ({
                              value: line._id,
                              label: line.productNameSnapshot || line.productId || line._id,
                            }))}
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-700">
                          {srcLine?.lotLabelSnapshot || srcLine?.lotId || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium text-slate-700">
                          {srcLine?.unplannedQtyBase ?? '0'}
                        </td>
                        <td className="px-4 py-2.5">
                          <Select
                            aria-label={`Vị trí kệ đích ${idx + 1}`}
                            value={row.toLocationId}
                            disabled={isMutating || uncertainCreate}
                            onChange={(val) =>
                              handleUpdateDraftRow(row.rowKey, 'toLocationId', String(val))
                            }
                            options={storageLocations.map((loc) => ({
                              value: loc._id,
                              label: loc.name ? `${loc.code} - ${loc.name}` : loc.code,
                            }))}
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="ml-auto w-28">
                            <Input
                              aria-label={`Số lượng xếp ${idx + 1}`}
                              value={row.qtyBase}
                              disabled={isMutating || uncertainCreate}
                              onChange={(e) =>
                                handleUpdateDraftRow(row.rowKey, 'qtyBase', e.target.value)
                              }
                            />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="small"
                              disabled={isMutating || uncertainCreate}
                              onClick={() => handleSplitRow(row)}
                            >
                              Tách kệ
                            </Button>
                            {draftRows.length > 1 && (
                              <Button
                                size="small"
                                danger
                                disabled={isMutating || uncertainCreate}
                                onClick={() => handleRemoveRow(row.rowKey)}
                              >
                                Xóa
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Danh sách phiếu xếp kệ & Xác nhận thực cất */}
      <div className="border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-base font-semibold text-slate-900">Danh sách phiếu xếp kệ</h3>
          <span className="text-sm font-medium text-slate-600 tabular-nums">
            Tổng số: {context.tasks.length} phiếu
          </span>
        </div>

        {context.tasks.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Chưa có phiếu xếp kệ nào được lập cho phiếu nhập kho này.
          </div>
        ) : (
          <Table
            dataSource={context.tasks}
            columns={taskSummaryColumns}
            rowKey="_id"
            pagination={false}
            size="middle"
          />
        )}

        {effectiveTaskId && (
          <div className="border-t border-slate-200 bg-slate-50/50 p-5 space-y-4">
            {isFetchingTask && !selectedTask ? (
              <div className="text-sm text-slate-600">Đang tải chi tiết phiếu xếp kệ...</div>
            ) : selectedTask ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Chi tiết phiếu xếp kệ: {selectedTask.documentNo}
                    </h4>
                    <Tag color={getTaskStatusTag(selectedTask.workflowStatus).color}>
                      {getTaskStatusTag(selectedTask.workflowStatus).label}
                    </Tag>
                  </div>

                  {isSelectedTaskEditable && (
                    <Button
                      type="primary"
                      loading={isMutating && activeMutation === 'confirm'}
                      disabled={isMutating && activeMutation !== 'confirm'}
                      onClick={() => void handleConfirmPutawayTask()}
                    >
                      Xác nhận cất hàng
                    </Button>
                  )}
                </div>

                {taskActionError && (
                  <Alert
                    type={uncertainTaskAction ? 'warning' : 'error'}
                    title={taskActionError}
                    action={
                      uncertainTaskAction === 'confirm' ? (
                        <Button
                          size="small"
                          disabled={isMutating}
                          onClick={() => void handleConfirmPutawayTask()}
                        >
                          Thử lại xác nhận
                        </Button>
                      ) : uncertainTaskAction === 'cancel' ? (
                        <Button
                          size="small"
                          disabled={isMutating}
                          onClick={() => void handleCancelRemainder()}
                        >
                          Thử lại hủy
                        </Button>
                      ) : undefined
                    }
                  />
                )}

                <div className="border border-slate-200 bg-white">
                  <Table
                    dataSource={selectedTask.lines}
                    columns={taskDetailColumns}
                    rowKey="_id"
                    pagination={false}
                    size="middle"
                  />
                </div>

                {isSelectedTaskEditable && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
                    <div className="w-64">
                      <Input
                        placeholder="Lý do hủy phần chưa xếp..."
                        value={cancelReason}
                        disabled={isMutating || uncertainTaskAction !== null}
                        onChange={(e) => {
                          taskOpKeyRef.current = null;
                          setTaskActionError(null);
                          setCancelReason(e.target.value);
                        }}
                      />
                    </div>
                    <Button
                      danger
                      disabled={isMutating}
                      onClick={() => void handleCancelRemainder()}
                    >
                      Hủy phần chưa xếp
                    </Button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
