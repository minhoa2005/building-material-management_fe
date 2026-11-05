import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import clsx from 'clsx';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Alert, Button, Input, Select, Table, Tag } from '@shared/ui';
import { getCurrentUser, type CurrentUser } from '@shared/hooks';
import {
  usePutawayContextQuery,
  usePutawayTaskQuery,
  useReceivingCommandMutation,
  type PutawayContextLine,
  type PutawayTaskLine,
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
  icon: React.ReactNode;
} {
  switch (status) {
    case 'OPEN':
      return { label: 'Chờ xếp kệ', color: 'processing', icon: <ClockCircleOutlined /> };
    case 'PARTIAL':
      return { label: 'Đang xếp dở', color: 'warning', icon: <ClockCircleOutlined /> };
    case 'CONFIRMED':
      return { label: 'Hoàn tất xếp kệ', color: 'success', icon: <CheckCircleOutlined /> };
    case 'CANCELLED':
      return { label: 'Đã hủy', color: 'error', icon: <CloseCircleOutlined /> };
    default:
      return { label: status, color: 'default', icon: null };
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
      : !currentUser || ['warehouse', 'owner', 'accountant'].includes(currentUser.role);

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
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActualQtyByLine(next);
    setTaskActionError(null);
    setUncertainTaskAction(null);
    taskOpKeyRef.current = null;
  }, [selectedTask?._id, selectedTask?.version, selectedTask?.lines]);

  // Compute summary metrics for the selected task directly
  const selectedTaskSummary = (() => {
    if (!selectedTask?.lines) return { totalQty: 0, actualQty: 0, remainingQty: 0, percent: 0 };
    let total = 0;
    let actual = 0;
    let remaining = 0;
    for (const line of selectedTask.lines) {
      total += Number(line.qtyBase ?? 0);
      actual += Number(line.actualQtyBase ?? 0);
      remaining += Number(line.remainingQtyBase ?? 0);
    }
    const percent = total > 0 ? Math.min(100, Math.round((actual / total) * 100)) : 0;
    return { totalQty: total, actualQty: actual, remainingQty: remaining, percent };
  })();

  const handleFillAllRemaining = () => {
    if (!selectedTask?.lines) return;
    const next: Record<string, string> = { ...actualQtyByLine };
    for (const line of selectedTask.lines) {
      const rem = Number(line.remainingQtyBase ?? 0);
      if (rem > 0) {
        next[line._id] = String(rem);
      }
    }
    setActualQtyByLine(next);
    setTaskActionError(null);
  };

  if (!canViewPutaway) {
    return null;
  }

  if (isLoadingContext) {
    return (
      <div className="border border-border-divider bg-white p-6 text-sm text-text-secondary">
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
        <div>
          <span className="font-semibold text-text-main">
            {record.productNameSnapshot || record.productId || record._id}
          </span>
          {record.productNameSnapshot && record.productId && (
            <div className="text-[11px] font-mono text-text-muted">{record.productId}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lot',
      render: (_: unknown, record: PutawayContextLine) => (
        <span
          className="inline-flex items-center font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200"
          title={record.lotId}
        >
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
      title: 'Tiến độ cất kệ',
      key: 'putawayProgress',
      align: 'center' as const,
      render: (_: unknown, record: PutawayContextLine) => {
        const received = Number(record.receivedQtyBase ?? record.qtyBase ?? 0);
        const placed = Number(record.placedQtyBase ?? 0);
        const pct = received > 0 ? Math.min(100, Math.round((placed / received) * 100)) : 0;
        return (
          <div className="w-36 mx-auto space-y-1">
            <div className="flex items-center justify-between text-[11px] text-text-secondary">
              <span className="font-semibold text-emerald-700 tabular-nums">{placed}</span>
              <span className="text-text-muted">/</span>
              <span className="tabular-nums">{received}</span>
              <span className="font-medium text-slate-600">({pct}%)</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
              <div
                className={clsx(
                  'h-full transition-all duration-300 rounded-full',
                  pct === 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-brand' : 'bg-transparent'
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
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

  const isSelectedTaskEditable =
    effectiveCanManage &&
    (selectedTask?.workflowStatus === 'OPEN' || selectedTask?.workflowStatus === 'PARTIAL');

  const taskDetailColumns = [
    {
      title: 'Mặt hàng',
      key: 'productNameSnapshot',
      render: (_: unknown, record: PutawayTaskLine) => (
        <div>
          <div className="font-medium text-text-main">
            {record.productNameSnapshot || record.productId}
          </div>
          {record.productNameSnapshot && record.productId && (
            <div className="text-[11px] font-mono text-text-muted">{record.productId}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Mã lô',
      key: 'lotId',
      render: (_: unknown, record: PutawayTaskLine) => (
        <span
          className="inline-flex items-center font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200"
          title={record.lotId}
        >
          {record.lotId || '—'}
        </span>
      ),
    },
    {
      title: 'Vị trí kệ đích',
      key: 'toLocationId',
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50/80 border border-amber-200 px-2 py-1 rounded">
          <EnvironmentOutlined className="text-amber-600" />
          {locationLabelMap.get(record.details.toLocationId) || record.details.toLocationId}
        </span>
      ),
    },
    {
      title: 'Kế hoạch xếp',
      key: 'qtyBase',
      align: 'right' as const,
      render: (_: unknown, record: PutawayTaskLine) => (
        <span className="tabular-nums font-medium text-text-main">{record.qtyBase}</span>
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
      render: (_: unknown, record: PutawayTaskLine) => {
        const rem = Number(record.remainingQtyBase ?? 0);
        return (
          <span
            className={clsx(
              'tabular-nums font-semibold',
              rem > 0 ? 'text-amber-700' : 'text-slate-400'
            )}
          >
            {record.remainingQtyBase}
          </span>
        );
      },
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
                <div className="ml-auto flex items-center justify-end gap-1.5 w-32">
                  <Input
                    className="text-right"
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
                  <Button
                    size="small"
                    title="Điền số lượng còn lại"
                    disabled={isMutating || uncertainTaskAction !== null}
                    onClick={() => {
                      taskOpKeyRef.current = null;
                      setTaskActionError(null);
                      setActualQtyByLine((prev) => ({
                        ...prev,
                        [record._id]: String(record.remainingQtyBase ?? '0'),
                      }));
                    }}
                  >
                    Đủ
                  </Button>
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
      <div className="border border-border-divider bg-bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-divider px-5 py-3.5 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-semibold text-text-main">
              Tiến độ xếp kệ theo dòng hàng
            </h3>
            {receiptNo && <Tag color="blue">{receiptNo}</Tag>}
          </div>
          <Button
            size="small"
            icon={<ReloadOutlined />}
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
        <div className="border border-border-divider bg-bg-card shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-divider px-5 py-3.5 bg-slate-50/50">
            <div>
              <h3 className="text-base font-semibold text-text-main">Lập phiếu xếp kệ</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Phân bổ {plannableLines.length} mặt hàng còn tại khu tiếp nhận lên các ô kệ lưu kho
              </p>
            </div>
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

            <div className="overflow-x-auto border border-border-divider rounded-sm">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-divider bg-slate-50 text-xs font-semibold uppercase text-text-secondary">
                    <th className="px-4 py-2.5">Mặt hàng</th>
                    <th className="px-4 py-2.5">Mã lô</th>
                    <th className="px-4 py-2.5 text-right">Chưa phân bổ</th>
                    <th className="px-4 py-2.5">Vị trí kệ đích</th>
                    <th className="px-4 py-2.5 text-right">Số lượng xếp</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {draftRows.map((row, idx) => {
                    const srcLine = plannableLineMap.get(row.receiptLineId);
                    return (
                      <tr key={row.rowKey} className="hover:bg-slate-50/70 transition-colors">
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
                        <td className="px-4 py-2.5 font-mono text-xs text-text-secondary">
                          <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                            {srcLine?.lotLabelSnapshot || srcLine?.lotId || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-text-main">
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

      {/* Section 3: Danh sách phiếu xếp kệ & Chi tiết thực cất (Master-Detail Workspace) */}
      <div className="border border-border-divider bg-bg-card shadow-xs">
        {/* Workspace Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-divider px-5 py-3.5 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand">
              <FileTextOutlined className="text-base" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-text-main">
                  Danh sách phiếu xếp kệ
                </h3>
                <Tag color="blue" className="font-medium">
                  Tổng số: {context.tasks.length} phiếu
                </Tag>
              </div>
              <p className="text-xs text-text-secondary mt-0.5">
                Quản lý các đợt cất hàng lên kệ lưu trữ và cập nhật số lượng thực tế
              </p>
            </div>
          </div>
          <span className="text-xs text-text-muted">
            Chọn phiếu ở danh sách bên dưới để xem chi tiết và xác nhận cất hàng
          </span>
        </div>

        {context.tasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-text-muted">
            Chưa có phiếu xếp kệ nào được lập cho phiếu nhập kho này.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-divider">
            {/* Cột trái: Master Task Queue (5 / 12) */}
            <div className="lg:col-span-5 p-4 space-y-2.5 bg-slate-50/40">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Hàng đợi phiếu ({context.tasks.length})
                </span>
                <span className="text-xs text-text-muted">Bấm thẻ để mở chi tiết</span>
              </div>

              <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
                {context.tasks.map((task) => {
                  const isSelected = task._id === effectiveTaskId;
                  const st = getTaskStatusTag(task.workflowStatus);

                  return (
                    <div
                      key={task._id}
                      onClick={() => setSelectedTaskId(task._id)}
                      className={clsx(
                        'cursor-pointer rounded-md border p-3.5 transition-all text-left',
                        isSelected
                          ? 'border-brand bg-white shadow-xs border-l-4'
                          : 'border-border-divider bg-white hover:border-slate-300 hover:bg-slate-50/80'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono text-sm font-bold text-text-main truncate"
                              title={task.documentNo}
                            >
                              {task.documentNo}
                            </span>
                            <span className="text-[10px] text-text-muted bg-slate-100 px-1 rounded border border-slate-200">
                              v{task.version}
                            </span>
                          </div>
                        </div>
                        <Tag color={st.color} icon={st.icon} className="mr-0 text-xs shrink-0">
                          {st.label}
                        </Tag>
                      </div>

                      <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-slate-100">
                        <span className="text-xs text-text-muted">
                          {isSelected ? (
                            <span className="font-medium text-brand flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-brand inline-block" />
                              Đang mở chi tiết
                            </span>
                          ) : (
                            'Bấm để xem'
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cột phải: Detail Work Area (7 / 12) */}
            <div className="lg:col-span-7 p-5 bg-white">
              {isFetchingTask && !selectedTask ? (
                <div className="flex items-center justify-center p-12 text-sm text-text-secondary">
                  Đang tải chi tiết phiếu xếp kệ...
                </div>
              ) : selectedTask ? (
                <div className="space-y-4">
                  {/* Task Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-divider">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-semibold text-text-main">
                          Chi tiết phiếu xếp kệ: {selectedTask.documentNo}
                        </h4>
                        <Tag
                          color={getTaskStatusTag(selectedTask.workflowStatus).color}
                          icon={getTaskStatusTag(selectedTask.workflowStatus).icon}
                        >
                          {getTaskStatusTag(selectedTask.workflowStatus).label}
                        </Tag>
                        <span className="text-xs text-text-muted font-mono bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                          v{selectedTask.version}
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary">
                        Đích lưu kho:{' '}
                        {Array.from(
                          new Set(
                            selectedTask.lines.map(
                              (l) =>
                                locationLabelMap.get(l.details.toLocationId) ||
                                l.details.toLocationId
                            )
                          )
                        ).join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isSelectedTaskEditable && (
                        <>
                          {selectedTaskSummary.remainingQty > 0 && (
                            <Button
                              size="small"
                              icon={<ThunderboltOutlined />}
                              onClick={handleFillAllRemaining}
                              title="Điền tự động số lượng còn lại vào tất cả các dòng"
                            >
                              Điền đủ tất cả
                            </Button>
                          )}
                          <Button
                            type="primary"
                            loading={isMutating && activeMutation === 'confirm'}
                            disabled={isMutating && activeMutation !== 'confirm'}
                            onClick={() => void handleConfirmPutawayTask()}
                          >
                            Xác nhận cất hàng
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Task KPI Mini Strip */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-md border border-border-divider bg-slate-50/70 p-3">
                      <div className="text-xs text-text-secondary font-medium">Kế hoạch xếp</div>
                      <div className="mt-1 text-lg font-bold text-text-main tabular-nums">
                        {selectedTaskSummary.totalQty}{' '}
                        <span className="text-xs font-normal text-text-muted">sp</span>
                      </div>
                    </div>
                    <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3">
                      <div className="text-xs text-emerald-800 font-medium">Đã cất lên kệ</div>
                      <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                        {selectedTaskSummary.actualQty}{' '}
                        <span className="text-xs font-normal text-emerald-600">sp</span>
                      </div>
                    </div>
                    <div
                      className={clsx(
                        'rounded-md border p-3',
                        selectedTaskSummary.remainingQty > 0
                          ? 'border-amber-200 bg-amber-50/60'
                          : 'border-slate-200 bg-slate-50/40'
                      )}
                    >
                      <div
                        className={clsx(
                          'text-xs font-medium',
                          selectedTaskSummary.remainingQty > 0
                            ? 'text-amber-800'
                            : 'text-text-muted'
                        )}
                      >
                        Còn lại cần cất
                      </div>
                      <div
                        className={clsx(
                          'mt-1 text-lg font-bold tabular-nums',
                          selectedTaskSummary.remainingQty > 0
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        )}
                      >
                        {selectedTaskSummary.remainingQty}{' '}
                        <span className="text-xs font-normal">sp</span>
                      </div>
                    </div>
                  </div>

                  {/* Errors */}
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

                  {/* Task Lines Table */}
                  <div className="border border-border-divider bg-white rounded-sm overflow-hidden">
                    <Table
                      dataSource={selectedTask.lines}
                      columns={taskDetailColumns}
                      rowKey="_id"
                      pagination={false}
                      size="middle"
                    />
                  </div>

                  {/* Cancel Remainder Section */}
                  {isSelectedTaskEditable && selectedTaskSummary.remainingQty > 0 && (
                    <div className="rounded-md border border-rose-100 bg-rose-50/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-rose-900 block">
                          Hủy phần chưa xếp ({selectedTaskSummary.remainingQty} sp)
                        </span>
                        <span className="text-[11px] text-rose-700">
                          Nếu hàng thực tế thiếu hụt hoặc hư hỏng không thể xếp tiếp lên kệ
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-56">
                          <Input
                            placeholder="Lý do hủy phần chưa xếp..."
                            size="small"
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
                          size="small"
                          danger
                          disabled={isMutating || !cancelReason.trim()}
                          onClick={() => void handleCancelRemainder()}
                        >
                          Hủy phần chưa xếp
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-text-muted">
                  Vui lòng chọn một phiếu xếp kệ từ danh sách bên trái để xem chi tiết.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
