import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CrownOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  LockOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  ShoppingOutlined,
  UnlockOutlined,
} from '@ant-design/icons';

import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Dialog,
  Input,
  PageHeader,
  SearchFilterInput,
  Select,
  Table,
  Tag,
  message,
  type ColumnsType,
} from '@shared/ui';
import {
  addAccountActivityLog,
  getStoredAccounts,
  saveAccount,
} from '@features/accounts/mockData';
import type { StaffAccount, StaffRole } from '@features/accounts/types';


const ROLE_META: Record<
  StaffRole,
  { label: string; icon: React.ReactNode }
> = {
  admin: { label: 'Admin', icon: <SafetyCertificateOutlined /> },
  owner: { label: 'Store Owner', icon: <CrownOutlined /> },
  accountant: { label: 'Accountant', icon: <SafetyCertificateOutlined /> },
  warehouse: { label: 'Inventory Staff', icon: <InboxOutlined /> },
  sales: { label: 'Sales Staff', icon: <ShoppingOutlined /> },
};

export const AccountListPage: React.FC = () => {
  const navigate = useNavigate();

  // Load accounts from storage
  const [accounts, setAccounts] = useState<StaffAccount[]>(() => getStoredAccounts());

  useEffect(() => {
    const handleUpdate = () => setAccounts(getStoredAccounts());
    window.addEventListener('wmsd:accounts-changed', handleUpdate);
    return () => window.removeEventListener('wmsd:accounts-changed', handleUpdate);
  }, []);

  // Filter & Search states
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftRoleFilter, setDraftRoleFilter] = useState<string>('all');
  const [draftStatusFilter, setDraftStatusFilter] = useState<string>('all');
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (roleFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    if (dateFrom || dateTo) count++;
    return count;
  }, [roleFilter, statusFilter, dateFrom, dateTo]);

  const handleOpenAdvancedSearch = () => {
    setDraftRoleFilter(roleFilter);
    setDraftStatusFilter(statusFilter);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setRoleFilter(draftRoleFilter);
    setStatusFilter(draftStatusFilter);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setCurrentPage(1);
    setAdvancedSearchOpen(false);
  };

  const handleClearAdvancedFilters = () => {
    setRoleFilter('all');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setDraftRoleFilter('all');
    setDraftStatusFilter('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setCurrentPage(1);
  };

  const handleResetAllFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    handleClearAdvancedFilters();
  };

  // Sorting: code | createdAt, dir: asc | desc (default: createdAt desc)
  const [sortField, setSortField] = useState<'id' | 'createdAt'>('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Pagination: 10 / 20 / 50
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Quick Lock / Unlock dialog state
  const [lockTargetAccount, setLockTargetAccount] = useState<StaffAccount | null>(null);
  const [lockReasonInput, setLockReasonInput] = useState('');
  const [unlockTargetAccount, setUnlockTargetAccount] = useState<StaffAccount | null>(null);

  // Debounce search 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Current logged in user
  const currentLoggedInUser = (() => {
    try {
      const raw = localStorage.getItem('tile_erp_user');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { email: 'admin@ceratile.vn', role: 'admin' };
  })();

  // Filter accounts
  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      // 1. Search text (Mã NV, họ tên, email, sđt)
      if (debouncedSearch) {
        const matchesCode = acc.id.toLowerCase().includes(debouncedSearch);
        const matchesName = acc.fullName.toLowerCase().includes(debouncedSearch);
        const matchesEmail = acc.email.toLowerCase().includes(debouncedSearch);
        const matchesPhone = acc.phone.includes(debouncedSearch);
        const matchesUser = acc.username.toLowerCase().includes(debouncedSearch);
        if (!matchesCode && !matchesName && !matchesEmail && !matchesPhone && !matchesUser) {
          return false;
        }
      }

      // 2. Role filter
      if (roleFilter !== 'all') {
        const accRoles = acc.roles || [acc.role];
        if (!accRoles.includes(roleFilter as StaffRole)) {
          return false;
        }
      }

      // 3. Status filter
      if (statusFilter !== 'all') {
        if (acc.status !== statusFilter) {
          return false;
        }
      }

      // 4. Date range filter
      if (dateFrom && acc.createdAt < dateFrom) {
        return false;
      }
      if (dateTo && acc.createdAt > dateTo) {
        return false;
      }

      return true;
    });
  }, [accounts, debouncedSearch, roleFilter, statusFilter, dateFrom, dateTo]);

  // Sorted accounts
  const sortedAccounts = useMemo(() => {
    return [...filteredAccounts].sort((a, b) => {
      const comparison =
        sortField === 'id'
          ? a.id.localeCompare(b.id)
          : a.createdAt.localeCompare(b.createdAt);
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredAccounts, sortField, sortDirection]);


  // Paginated accounts
  const totalRecords = sortedAccounts.length;
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;
  const paginatedAccounts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedAccounts.slice(start, start + pageSize);
  }, [sortedAccounts, currentPage, pageSize]);

  // Reset all filters
  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  // Toggle sort
  const handleToggleSort = (field: 'id' | 'createdAt') => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Lock account action
  const handleConfirmLock = () => {
    if (!lockTargetAccount) return;

    if (
      lockTargetAccount.username === 'admin' ||
      lockTargetAccount.email === currentLoggedInUser.email
    ) {
      message.error('Không được phép tự khoá tài khoản của chính mình.');
      setLockTargetAccount(null);
      return;
    }

    if (!lockReasonInput.trim()) {
      message.error('Vui lòng nhập lý do khoá tài khoản.');
      return;
    }

    const updated: StaffAccount = {
      ...lockTargetAccount,
      status: 'inactive',
      lockReason: lockReasonInput.trim(),
    };

    saveAccount(updated);
    addAccountActivityLog(lockTargetAccount.id, {
      action: 'Khoá tài khoản',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: `Lý do: ${lockReasonInput.trim()}`,
    });

    setAccounts(getStoredAccounts());
    setLockTargetAccount(null);
    setLockReasonInput('');
    message.success(`Đã khoá tài khoản ${lockTargetAccount.id} (${lockTargetAccount.fullName}) thành công.`);
  };

  // Unlock account action
  const handleConfirmUnlock = () => {
    if (!unlockTargetAccount) return;

    const updated: StaffAccount = {
      ...unlockTargetAccount,
      status: 'active',
      lockReason: undefined,
    };

    saveAccount(updated);
    addAccountActivityLog(unlockTargetAccount.id, {
      action: 'Mở khoá tài khoản',
      performedBy: 'admin',
      ipAddress: '14.232.18.99',
      device: 'Chrome 124 (macOS)',
      details: 'Khôi phục trạng thái hoạt động bình thường',
    });

    setAccounts(getStoredAccounts());
    setUnlockTargetAccount(null);
    message.success(`Đã mở khoá tài khoản ${unlockTargetAccount.id} (${unlockTargetAccount.fullName}) thành công.`);
  };

  const columns: ColumnsType<StaffAccount> = [
    {
      key: 'column-0',
      title: <><div className="flex items-center gap-1">
                    <span>Mã NV</span>
                    {sortField === 'id' && (
                      <span className="text-brand">
                        {sortDirection === 'asc' ? <ArrowUpOutlined className="text-[10px]" /> : <ArrowDownOutlined className="text-[10px]" />}
                      </span>
                    )}
                  </div></>,
      align: 'left',
      fixed: 'left',
      onHeaderCell: () => ({ onClick: () => handleToggleSort('id'), className: 'cursor-pointer' }),
      render: (_, acc) => (<div className="font-mono font-bold text-brand">{acc.id}</div>),
    },
    {
      key: 'column-1',
      title: <>Họ và Tên</>,
      align: 'left',
      render: (_, acc) => (<div className=""><div className="font-semibold text-text-main hover:underline text-brand">
                          {acc.fullName}
                        </div>
                        <div className="text-[11px] text-text-muted font-mono">@{acc.username}</div></div>),
    },
    {
      key: 'column-2',
      title: <>Email</>,
      align: 'left',
      render: (_, acc) => (<div className="text-text-secondary">{acc.email}</div>),
    },
    {
      key: 'column-3',
      title: <>Số Điện Thoại</>,
      align: 'left',
      render: (_, acc) => (<div className="text-text-secondary font-mono">{acc.phone || '—'}</div>),
    },
    {
      key: 'column-4',
      title: <>Vai Trò</>,
      align: 'left',
      render: (_, acc) => {
const accRoles = acc.roles || [acc.role];
const firstRole = accRoles[0];
const extraRolesCount = accRoles.length - 1;
return (<div className=""><div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light/60 text-brand border border-brand/20">
                            {ROLE_META[firstRole]?.icon}
                            {ROLE_META[firstRole]?.label || firstRole}
                          </span>
                          {extraRolesCount > 0 && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-bg-app text-text-secondary border border-border-divider"
                              title={accRoles.slice(1).map((r) => ROLE_META[r]?.label || r).join(', ')}
                            >
                              +{extraRolesCount}
                            </span>
                          )}
                        </div></div>);
      },
    },
    {
      key: 'column-5',
      title: <>Trạng Thái</>,
      align: 'left',
      render: (_, acc) => (
        <div>
          {acc.status === 'active' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
              <CheckCircleOutlined className="text-[10px]" /> Hoạt động
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined className="text-[10px]" /> Đã khoá
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'column-6',
      title: <><div className="flex items-center gap-1">
                    <span>Ngày Tạo</span>
                    {sortField === 'createdAt' && (
                      <span className="text-brand">
                        {sortDirection === 'asc' ? <ArrowUpOutlined className="text-[10px]" /> : <ArrowDownOutlined className="text-[10px]" />}
                      </span>
                    )}
                  </div></>,
      align: 'left',
      onHeaderCell: () => ({ onClick: () => handleToggleSort('createdAt'), className: 'cursor-pointer' }),
      render: (_, acc) => (<div className="font-mono text-text-secondary">{acc.createdAt}</div>),
    },
    {
      key: 'column-7',
      title: <>Thao Tác</>,
      align: 'right',
      onCell: () => ({ onClick: (e) => e.stopPropagation() }),
      render: (_, acc) => (<div className="text-right"><div className="flex items-center justify-end gap-1.5">
                          {/* Xem chi tiết */}
                          <Button
                            variant="outline"
                            className="!h-7 px-2 text-xs"
                            icon={<EyeOutlined />}
                            onClick={() => navigate(`/accounts/${acc.id}`)}
                            title="Xem chi tiết"
                          >
                            Xem
                          </Button>

                          {/* Sửa thông tin */}
                          <Button
                            variant="outline"
                            className="!h-7 px-2 text-xs"
                            icon={<EditOutlined />}
                            onClick={() => navigate(`/accounts/${acc.id}?edit=1`)}
                            title="Sửa thông tin"
                          >
                            Sửa
                          </Button>

                          {/* Khoá / Mở khoá */}
                          {acc.status === 'active' ? (
                            <Button
                              variant="outline"
                              className="!h-7 px-2 text-xs text-status-error hover:bg-red-50 border-red-200"
                              icon={<LockOutlined />}
                              onClick={() => {
                                if (
                                  acc.username === 'admin' ||
                                  acc.email === currentLoggedInUser.email
                                ) {
                                  message.error('Không được phép tự khoá tài khoản của chính mình.');
                                  return;
                                }
                                setLockTargetAccount(acc);
                              }}
                              title="Khoá tài khoản"
                            >
                              Khoá
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              className="!h-7 px-2 text-xs text-brand hover:bg-brand-light"
                              icon={<UnlockOutlined />}
                              onClick={() => setUnlockTargetAccount(acc)}
                              title="Mở khoá tài khoản"
                            >
                              Mở
                            </Button>
                          )}
                        </div></div>),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <PageHeader
        title="Danh Sách Tài Khoản"
        subtitle="Quản lý nhân sự, phân bổ quyền truy cập và kiểm soát trạng thái tài khoản hệ thống"
        extra={

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              icon={<SafetyCertificateOutlined />}
              onClick={() => navigate('/accounts/roles')}
            >
              Phân Quyền &amp; Vai Trò
            </Button>
            <Button
              variant="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/accounts/create')}
            >
              + Tạo Tài Khoản
            </Button>
          </div>
        }
      />

      {/* FILTER & SEARCH TOOLBAR */}
      <Card className="border-border-divider p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-muted">
              Tìm thấy <strong className="text-brand">{filteredAccounts.length}</strong> / {accounts.length} tài khoản
            </span>
            {(searchInput || activeAdvancedCount > 0) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetAllFilters}
                className="text-status-error hover:bg-status-error/10 !h-7 !px-2 text-xs"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="w-full sm:w-[380px]">
            <SearchFilterInput
              placeholder="Tìm theo mã NV, họ tên, email, SĐT..."
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onOpenFilter={handleOpenAdvancedSearch}
              hasActiveFilter={activeAdvancedCount > 0}
              width="100%"
            />
          </div>
        </div>

        {/* Active Filter Tags */}
        {activeAdvancedCount > 0 && (
          <div className="mt-3 pt-3 border-t border-border-divider/60 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-text-muted mr-1 font-medium">Đang lọc theo:</span>
            {roleFilter !== 'all' && (
              <Tag
                closable
                onClose={() => {
                  setRoleFilter('all');
                  setCurrentPage(1);
                }}
                className="rounded-full bg-brand-light border-border-brand/30 text-brand text-xs px-2.5 py-0.5"
              >
                Vai trò: {ROLE_META[roleFilter as StaffRole]?.label || roleFilter}
              </Tag>
            )}
            {statusFilter !== 'all' && (
              <Tag
                closable
                onClose={() => {
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className={`rounded-full text-xs px-2.5 py-0.5 ${
                  statusFilter === 'active'
                    ? 'bg-brand-light border-border-brand/30 text-brand'
                    : 'bg-status-error/10 border-status-error/30 text-status-error'
                }`}
              >
                Trạng thái: {statusFilter === 'active' ? 'Đang hoạt động' : 'Đã khoá'}
              </Tag>
            )}
            {(dateFrom || dateTo) && (
              <Tag
                closable
                onClose={() => {
                  setDateFrom('');
                  setDateTo('');
                  setCurrentPage(1);
                }}
                className="rounded-full bg-bg-neutral border-border-divider text-text-secondary text-xs px-2.5 py-0.5"
              >
                Ngày tạo: {dateFrom || '...'} ~ {dateTo || '...'}
              </Tag>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAdvancedFilters}
              className="text-xs text-text-muted hover:text-status-error !h-6 !px-1.5"
            >
              Đặt lại
            </Button>
          </div>
        )}
      </Card>

      {/* TABLE */}
      <Card className="border border-border-divider bg-white overflow-hidden">
        {/* Table summary bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border-divider text-xs text-text-muted bg-bg-app/40">
          <div>
            Hiển thị <strong>{paginatedAccounts.length}</strong> / <strong>{totalRecords}</strong> tài khoản
            {totalRecords !== accounts.length && ` (Lọc từ tổng số ${accounts.length} tài khoản)`}
          </div>
          <div className="flex items-center gap-3">
            <span>Dòng mỗi trang:</span>
            <Select
              value={pageSize}
              onChange={(val) => {
                setPageSize(Number(val));
                setCurrentPage(1);
              }}
              className="!h-7 !text-xs w-28"
              options={[
                { value: 10, label: '10 dòng' },
                { value: 20, label: '20 dòng' },
                { value: 50, label: '50 dòng' },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table<StaffAccount>
            rowKey="id"
            columns={columns}
            dataSource={paginatedAccounts}
            pagination={false}
            scroll={{ x: 1100 }}
            locale={{ emptyText: <>{accounts.length === 0 ? (
                      <div className="space-y-3">
                        <p className="text-sm text-text-muted">Chưa có tài khoản nào trong hệ thống.</p>
                        <Button
                          variant="primary"
                          icon={<PlusOutlined />}
                          onClick={() => navigate('/accounts/create')}
                        >
                          Tạo Tài Khoản Ngay
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-sm text-text-muted">
                          Không tìm thấy tài khoản phù hợp với điều kiện tìm kiếm và bộ lọc.
                        </p>
                        <Button variant="outline" onClick={handleResetFilters}>
                          Xoá Bộ Lọc Tìm Kiếm
                        </Button>
                      </div>
                    )}</> }}
            onRow={(acc) => ({ onClick: () => navigate(`/accounts/${acc.id}`), className: 'cursor-pointer' })}
          />
        </div>

        {/* PAGINATION FOOTER */}
        {totalRecords > 0 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border-divider bg-bg-app/40 text-xs">
            <span className="text-text-muted">
              Trang <strong>{currentPage}</strong> / <strong>{totalPages}</strong>
            </span>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                className="!h-7 px-2 text-xs"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => {
                // Show at most 5 page numbers
                if (
                  pg === 1 ||
                  pg === totalPages ||
                  (pg >= currentPage - 1 && pg <= currentPage + 1)
                ) {
                  return (
                    <Button
                      key={pg}
                      variant={pg === currentPage ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setCurrentPage(pg)}
                      className="!w-7 !h-7 !min-h-0 !p-0 !text-xs font-semibold"
                    >
                      {pg}
                    </Button>
                  );
                }
                return null;
              })}

              <Button
                variant="outline"
                className="!h-7 px-2 text-xs"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* DIALOG KHOÁ TÀI KHOẢN (Yêu cầu nhập lý do) */}
      <Dialog
        open={Boolean(lockTargetAccount)}
        onClose={() => setLockTargetAccount(null)}
        title="Xác nhận khoá tài khoản nhân viên"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Bạn có chắc muốn khoá tài khoản <strong>{lockTargetAccount?.fullName}</strong> ({lockTargetAccount?.id})?
          </p>

          <div>
            <label className="text-xs font-semibold text-text-main block mb-1.5">
              Lý do khoá <span className="text-status-error">*</span>:
            </label>
            <Input
              placeholder="Nhập lý do khoá (Ví dụ: Chuyển địa bàn, kỷ luật...)"
              value={lockReasonInput}
              onChange={(e) => setLockReasonInput(e.target.value)}
              className="!h-10"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" onClick={() => setLockTargetAccount(null)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              className="bg-status-error hover:bg-status-error/90 border-transparent text-white"
              onClick={handleConfirmLock}
            >
              Xác Nhận Khoá
            </Button>
          </div>
        </div>
      </Dialog>

      {/* DIALOG MỞ KHOÁ TÀI KHOẢN */}
      <Dialog
        open={Boolean(unlockTargetAccount)}
        onClose={() => setUnlockTargetAccount(null)}
        title="Xác nhận mở khoá tài khoản"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Mở khoá tài khoản <strong>{unlockTargetAccount?.fullName}</strong> ({unlockTargetAccount?.id})?
            Tài khoản sẽ được chuyển lại sang trạng thái <strong>Đang hoạt động</strong>.
          </p>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" onClick={() => setUnlockTargetAccount(null)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleConfirmUnlock}>
              Mở Khoá
            </Button>
          </div>
        </div>
      </Dialog>
      {/* ADVANCED SEARCH DRAWER */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        title="Tìm Kiếm Nâng Cao - Tài Khoản"
        onApply={handleApplyAdvancedSearch}
        onReset={() => {
          setDraftRoleFilter('all');
          setDraftStatusFilter('all');
          setDraftDateFrom('');
          setDraftDateTo('');
        }}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Phân Quyền / Vai Trò:
            </label>
            <Select
              value={draftRoleFilter}
              onChange={(val) => setDraftRoleFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả vai trò' },
                { value: 'admin', label: 'Admin' },
                { value: 'owner', label: 'Store Owner' },
                { value: 'accountant', label: 'Accountant' },
                { value: 'warehouse', label: 'Inventory Staff' },
                { value: 'sales', label: 'Sales Staff' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Trạng Thái Tài Khoản:
            </label>
            <Select
              value={draftStatusFilter}
              onChange={(val) => setDraftStatusFilter(val as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'active', label: 'Đang hoạt động' },
                { value: 'inactive', label: 'Đã khoá' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Khoảng Ngày Tạo Tài Khoản:
            </label>
            <div className="space-y-2">
              <div>
                <span className="text-[11px] text-text-muted block mb-0.5">Từ ngày:</span>
                <Input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="w-full"
                />
              </div>
              <div>
                <span className="text-[11px] text-text-muted block mb-0.5">Đến ngày:</span>
                <Input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
