import {
  customerRequestStatusLabel, requestId, requestPath, storeDay, useCustomerRequestsQuery,
  type CustomerRequestSummary,
} from '@features/customer-requests';
import { issuePath, issueStatuses, useGoodsIssuesQuery, type GoodsIssue } from '@features/goods-issues';
import { purchaseOrderStatus, useGetPurchaseOrdersQuery } from '@features/purchase-orders';
import {
  customerLinePlannedDate, returnPaths, returnStatus, returnStatusColor, useWorkflowListQuery, type WorkflowDocument,
} from '@features/return-workflows';
import type { PurchaseOrderListItem } from '@shared/types/purchase-orders/purchase-order.types';
import { isGoodsIssueKindVisible } from '@config/salesVisibility';

export const calendarSources = {
  requests: {
    label: 'Yêu cầu khách hàng', path: '/orders', action: 'Xem yêu cầu',
    open: ['CONFIRMED', 'PARTIAL'], done: ['COMPLETED', 'CLOSED'],
  },
  issues: {
    label: 'Phiếu cần xuất', path: '/goods-issues', action: 'Xem phiếu xuất',
    open: ['RELEASED', 'IN_PROGRESS'], done: ['POSTED'],
  },
  'customer-returns': {
    label: 'Nhận hàng khách trả', path: returnPaths['customer-returns'], action: 'Xem đề nghị',
    open: ['PENDING_APPROVAL', 'OPEN', 'ACCEPTED', 'PARTIAL'], done: ['COMPLETED', 'CLOSED'],
  },
  'supplier-returns': {
    label: 'Trả hàng NCC', path: returnPaths['supplier-returns'], action: 'Xem đề nghị',
    open: ['PENDING_APPROVAL', 'AGREEMENT_PENDING', 'READY', 'ISSUE_DRAFT', 'PICKED', 'PACKED', 'PARTIAL'],
    done: ['COMPLETED', 'CLOSED'],
  },
  purchases: {
    label: 'Nhập hàng NCC', path: '/purchase-orders', action: 'Xem đơn mua',
    open: ['OPEN', 'PARTIAL'], done: ['COMPLETED', 'CLOSED'],
  },
};

export type CalendarCategory = keyof typeof calendarSources;
export const calendarCategories = Object.keys(calendarSources) as CalendarCategory[];
export const CALENDAR_LIMIT = 100;

export interface CalendarTask {
  category: CalendarCategory;
  id: string;
  documentNo: string;
  day: string;
  statusLabel: string;
  statusColor: string;
  counterparty: string;
  detail?: string;
  path: string;
  open: boolean;
}

function requestTask(row: CustomerRequestSummary): CalendarTask {
  const id = requestId(row);
  return {
    category: 'requests', id, documentNo: row.documentNo, day: storeDay(row.header?.neededOn),
    statusLabel: customerRequestStatusLabel(row.workflowStatus),
    statusColor: row.workflowStatus === 'PARTIAL' ? 'processing' : 'success',
    counterparty: [row.header?.customerName, row.header?.customerPhone].filter(Boolean).join(' · '),
    detail: row.workflowStatus === 'PARTIAL' ? 'Còn hàng chưa giao' : undefined,
    path: requestPath(id), open: calendarSources.requests.open.includes(row.workflowStatus),
  };
}

function issueTask(row: GoodsIssue): CalendarTask {
  const activeLabels: Record<string, string> = { RELEASED: 'Chờ xuất', IN_PROGRESS: 'Đang xuất' };
  const open = calendarSources.issues.open.includes(row.workflowStatus);
  return {
    category: 'issues', id: row.id, documentNo: row.documentNo, day: storeDay(row.header?.plannedDeliveryOn ?? ''),
    statusLabel: activeLabels[row.workflowStatus] ?? issueStatuses[row.workflowStatus] ?? row.workflowStatus,
    statusColor: open ? 'processing' : 'success',
    counterparty: row.header?.customerName || row.customerRequest?.customerName || row.header?.issuedToName || '',
    detail: row.customerRequest ? `Yêu cầu ${row.customerRequest.documentNo}` : undefined,
    path: issuePath(row.id, row.header?.issueKind), open,
  };
}

function purchaseTask(row: PurchaseOrderListItem): CalendarTask {
  const status = purchaseOrderStatus(row.workflowStatus);
  return {
    category: 'purchases', id: row.id, documentNo: row.documentNo, day: storeDay(row.expectedOn ?? ''),
    statusLabel: status.label, statusColor: status.color, counterparty: row.supplier?.name ?? '',
    path: '/purchase-orders/' + encodeURIComponent(row.id),
    open: calendarSources.purchases.open.includes(row.workflowStatus),
  };
}

function returnTasks(row: WorkflowDocument, category: 'customer-returns' | 'supplier-returns'): CalendarTask[] {
  const planned = row.header?.plannedDate;
  const lines = row.items ?? row.lines;
  const dates = category === 'customer-returns' && lines?.length
    ? lines.map(line => customerLinePlannedDate(line, planned))
    : [planned];
  return [...new Set(dates.flatMap(day => day ? [day] : []))].map(day => ({
    category, id: row._id, documentNo: row.documentNo, day,
    statusLabel: returnStatus(row.workflowStatus), statusColor: returnStatusColor(row.workflowStatus),
    counterparty: row.counterpartyName || row.header?.customerName || '',
    path: returnPaths[category] + '/' + encodeURIComponent(row._id),
    open: calendarSources[category].open.includes(row.workflowStatus),
  }));
}

export function sortCalendarTasks(rows: CalendarTask[]) {
  return [...rows].sort((a, b) => Number(b.open) - Number(a.open)
    || calendarCategories.indexOf(a.category) - calendarCategories.indexOf(b.category)
    || a.day.localeCompare(b.day));
}

export function useCalendarTasks(active: CalendarCategory[], from: string, to: string, showDone: boolean) {
  const options = (category: CalendarCategory) => ({
    skip: !active.includes(category),
    refetchOnMountOrArgChange: true,
  });
  const states = (category: CalendarCategory) => {
    const { open, done } = calendarSources[category];
    return (showDone ? [...open, ...done] : open).join(',');
  };
  const page = { page: 1, limit: CALENDAR_LIMIT };
  const requests = useCustomerRequestsQuery({
    ...page, neededFrom: from, neededTo: to, status: states('requests'),
  }, options('requests'));
  const issues = useGoodsIssuesQuery({
    ...page, deliveryFrom: from, deliveryTo: to, status: states('issues'),
  }, options('issues'));
  const purchases = useGetPurchaseOrdersQuery({
    ...page, expectedFrom: from, expectedTo: to, status: states('purchases'),
  }, options('purchases'));
  // The compact list and its date filter only cover header dates. Customer arrivals can be scheduled per line.
  const incoming = useWorkflowListQuery({
    ...page, resource: 'customer-returns', filters: { status: states('customer-returns') },
  }, options('customer-returns'));
  const outgoing = useWorkflowListQuery({
    ...page, resource: 'supplier-returns', filters: {
      compact: 'true', plannedFrom: from, plannedTo: to, status: states('supplier-returns'),
    },
  }, options('supplier-returns'));
  const sources = { requests, issues, purchases, 'customer-returns': incoming, 'supplier-returns': outgoing };
  const byDay = new Map<string, CalendarTask[]>();
  const truncated: CalendarCategory[] = [];
  function collect<T>(category: CalendarCategory, data: { items: T[]; total: number } | undefined, convert: (row: T) => CalendarTask[]) {
    if (!active.includes(category) || !data) return;
    if (data.total > data.items.length) truncated.push(category);
    for (const row of data.items) {
      for (const task of convert(row)) {
        if (!task.day || task.day < from || task.day > to) continue;
        const sameDay = byDay.get(task.day) ?? [];
        sameDay.push(task);
        byDay.set(task.day, sameDay);
      }
    }
  }
  collect('requests', requests.currentData, row => [requestTask(row)]);
  collect('issues', issues.currentData, row =>
    isGoodsIssueKindVisible(row.header?.issueKind, row.header?.fulfillmentMode) ? [issueTask(row)] : [],
  );
  collect('purchases', purchases.currentData?.data, row => [purchaseTask(row)]);
  collect('customer-returns', incoming.currentData, row => returnTasks(row, 'customer-returns'));
  collect('supplier-returns', outgoing.currentData, row => returnTasks(row, 'supplier-returns'));
  return { byDay, sources, truncated };
}
