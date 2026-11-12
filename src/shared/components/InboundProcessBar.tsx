import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AuditOutlined,
  FieldTimeOutlined,
  FileDoneOutlined,
  InboxOutlined,
  ShoppingOutlined,
} from '@ant-design/icons';
import clsx from 'clsx';
import { COLORS } from '@config/colors';
import { useSessionPermissions } from '@shared/hooks';
import { useListCustodyReceiptsQuery } from '@features/custody/api/custodyApi';
import { receiptReadPermissions } from '@features/receipts/api/receiptPermissions';

export interface InboundProcessStep {
  key: string;
  label: string;
  path: string;
  icon: React.ReactNode;
  matchPrefixes: string[];
}

const INBOUND_STEPS: InboundProcessStep[] = [
  {
    key: 'po',
    label: 'Đơn mua hàng',
    path: '/purchase-orders',
    icon: <ShoppingOutlined />,
    matchPrefixes: ['/purchase-orders'],
  },
  {
    key: 'inspections',
    label: 'Tiếp nhận & kiểm hàng',
    path: '/inspections',
    icon: <AuditOutlined />,
    matchPrefixes: ['/inspections'],
  },
  {
    key: 'receipts',
    label: 'Phiếu nhập kho',
    path: '/receipts',
    icon: <InboxOutlined />,
    matchPrefixes: ['/receipts', '/receipt'],
  },
  {
    key: 'putaway',
    label: 'Lệnh cất hàng',
    path: '/putaway-tasks',
    icon: <FileDoneOutlined />,
    matchPrefixes: ['/putaway-tasks'],
  },
  {
    key: 'custody',
    label: 'Hàng tạm giữ',
    path: '/custody-receipts',
    icon: <FieldTimeOutlined />,
    matchPrefixes: ['/custody-receipts', '/custody-releases'],
  },
];

export interface InboundProcessBarProps {
  className?: string;
  activeKeyOverride?: string;
}

export const InboundProcessBar: React.FC<InboundProcessBarProps> = ({
  className,
  activeKeyOverride,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  const permissions = useSessionPermissions();
  const canReadInspection = permissions.includes('goods_receipt_inspection:read');
  const { data: custody } = useListCustodyReceiptsQuery({ page: 1, limit: 1, status: 'DRAFT' }, { skip: !canReadInspection });
  const visible: Record<string, boolean> = {
    po: permissions.includes('purchase_order:read'), inspections: canReadInspection,
    receipts: receiptReadPermissions.some(permission => permissions.includes(permission)),
    putaway: permissions.includes('putaway_task:read'), custody: canReadInspection,
  };

  const currentPath = location.pathname;

  const activeStep =
    activeKeyOverride ||
    INBOUND_STEPS.find((step) =>
      step.matchPrefixes.some((prefix) => currentPath.startsWith(prefix))
    )?.key ||
    'receipts';

  return (
    <div
      className={clsx(
        'w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs mb-4',
        className
      )}
    >
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {INBOUND_STEPS.filter(step => visible[step.key]).map((step) => {
          const isActive = step.key === activeStep;
          return (
            <button
              key={step.key}
              type="button"
              onClick={() => navigate(step.path)}
              aria-current={isActive ? 'page' : undefined}
              style={isActive ? { backgroundColor: COLORS.brand.primary } : undefined}
              className={clsx(
                'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap cursor-pointer select-none',
                isActive
                  ? 'text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              )}
            >
              <span className={clsx('text-sm', isActive ? 'text-white' : 'text-slate-500')}>
                {step.icon}
              </span>
              <span>{step.label}</span>
              {step.key === 'custody' && (custody?.data.total ?? 0) > 0 &&
                <span className={clsx('rounded-full px-1.5 tabular-nums', isActive ? 'bg-white/20' : 'bg-amber-100 text-amber-800')}
                  aria-label="Số phiếu chờ đưa vào khu">{custody?.data.total}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};
