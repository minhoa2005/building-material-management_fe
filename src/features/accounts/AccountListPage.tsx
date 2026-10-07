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
  SearchOutlined,
  ShoppingOutlined,
  UnlockOutlined,
} from '@ant-design/icons';

import { PageHeader } from '@shared/components/PageHeader';
import { Button, Card, Dialog, Input, Select, message } from '@shared/ui';
import {
  addAccountActivityLog,
  getStoredAccounts,
  saveAccount,
} from './mockData';
import type { StaffAccount, StaffRole } from './types';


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

  return (
    <div className="p-6 space-y-6 w-full">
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

      {/* FILTER & SEARCH BAR */}
      <Card className="p-4 border border-border-divider bg-white">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Ô tìm kiếm debounce 300ms (Mã NV, Họ tên, Email, SĐT) */}
          <div className="md:col-span-4">
            <Input
              prefix={<SearchOutlined className="text-text-muted" />}
              placeholder="Tìm theo mã NV, họ tên, email, SĐT..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="!h-9"
            />
          </div>

          {/* Lọc vai trò */}
          <div className="md:col-span-2">
            <Select
              value={roleFilter}
              onChange={(v) => {
                setRoleFilter(v);
                setCurrentPage(1);
              }}
              className="w-full !h-9"
              options={[
                { value: 'all', label: 'Tất cả vai trò' },
                { value: 'admin', label: 'Admin' },
                { value: 'owner', label: 'Store Owner' },
                { value: 'accountant', label: 'Accountant' },
                { value: 'warehouse', label: 'Inventory Staff' },
                { value: 'sales', label: 'Sales Staff' },
              ]}
            />
          </div>

          {/* Lọc trạng thái */}
          <div className="md:col-span-2">
            <Select
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setCurrentPage(1);
              }}
              className="w-full !h-9"
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'active', label: 'Đang hoạt động' },
                { value: 'inactive', label: 'Đã khoá' },
              ]}
            />
          </div>

          {/* Lọc khoảng ngày tạo */}
          <div className="md:col-span-3 flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full px-2 rounded border border-border-divider text-xs bg-white text-text-main"
              title="Từ ngày"
            />
            <span className="text-xs text-text-muted">-</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full px-2 rounded border border-border-divider text-xs bg-white text-text-main"
              title="Đến ngày"
            />
          </div>

          {/* Xoá bộ lọc nếu đang active */}
          <div className="md:col-span-1 flex justify-end">
            {(searchInput || roleFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo) && (
              <Button
                variant="outline"
                onClick={handleResetFilters}
                className="text-xs px-2 !h-9"
                title="Xoá tất cả bộ lọc"
              >
                Xoá lọc
              </Button>
            )}
          </div>
        </div>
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
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-7 px-2 rounded border border-border-divider bg-white text-xs text-text-main"
            >
              <option value={10}>10 dòng</option>
              <option value={20}>20 dòng</option>
              <option value={50}>50 dòng</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg-app border-b border-border-divider text-text-secondary">
              <tr>
                {/* Mã NV (Cố định, sortable) */}
                <th
                  onClick={() => handleToggleSort('id')}
                  className="p-3 font-bold text-text-main cursor-pointer hover:bg-bg-app/80 w-28 select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Mã NV</span>
                    {sortField === 'id' && (
                      <span className="text-brand">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </div>
                </th>

                {/* Họ và tên */}
                <th className="p-3 font-bold text-text-main">Họ và Tên</th>

                {/* Email */}
                <th className="p-3 font-bold text-text-main">Email</th>

                {/* Số điện thoại */}
                <th className="p-3 font-bold text-text-main">Số Điện Thoại</th>

                {/* Vai trò */}
                <th className="p-3 font-bold text-text-main">Vai Trò</th>

                {/* Trạng thái */}
                <th className="p-3 font-bold text-text-main w-32">Trạng Thái</th>

                {/* Ngày tạo (sortable) */}
                <th
                  onClick={() => handleToggleSort('createdAt')}
                  className="p-3 font-bold text-text-main cursor-pointer hover:bg-bg-app/80 w-32 select-none"
                >
                  <div className="flex items-center gap-1">
                    <span>Ngày Tạo</span>
                    {sortField === 'createdAt' && (
                      <span className="text-brand">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </div>
                </th>

                {/* Thao tác */}
                <th className="p-3 font-bold text-text-main text-right w-44">Thao Tác</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border-divider">
              {paginatedAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center">
                    {accounts.length === 0 ? (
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
                    )}
                  </td>
                </tr>
              ) : (
                paginatedAccounts.map((acc) => {
                  const accRoles = acc.roles || [acc.role];
                  const firstRole = accRoles[0];
                  const extraRolesCount = accRoles.length - 1;

                  return (
                    <tr
                      key={acc.id}
                      onClick={() => navigate(`/accounts/${acc.id}`)}
                      className="hover:bg-bg-app/50 transition-colors cursor-pointer"
                    >
                      {/* Cột Mã NV */}
                      <td className="p-3 font-mono font-bold text-brand">{acc.id}</td>

                      {/* Cột Họ và tên (Click navigate M-A04) */}
                      <td className="p-3">
                        <div className="font-semibold text-text-main hover:underline text-brand">
                          {acc.fullName}
                        </div>
                        <div className="text-[11px] text-text-muted font-mono">@{acc.username}</div>
                      </td>

                      {/* Cột Email */}
                      <td className="p-3 text-text-secondary">{acc.email}</td>

                      {/* Cột SĐT */}
                      <td className="p-3 text-text-secondary font-mono">{acc.phone || '—'}</td>

                      {/* Cột Vai trò: Hiển thị 1 tag + "+N" nếu nhiều */}
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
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
                        </div>
                      </td>

                      {/* Cột Trạng thái */}
                      <td className="p-3">
                        {acc.status === 'active' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircleOutlined className="text-[10px]" /> Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-status-error border border-red-200">
                            <CloseCircleOutlined className="text-[10px]" /> Đã khoá
                          </span>
                        )}
                      </td>

                      {/* Cột Ngày tạo */}
                      <td className="p-3 font-mono text-text-secondary">{acc.createdAt}</td>

                      {/* Cột Thao tác */}
                      <td
                        className="p-3 text-right"
                        onClick={(e) => e.stopPropagation()} // Stop row click
                      >
                        <div className="flex items-center justify-end gap-1.5">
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
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
                    <button
                      key={pg}
                      type="button"
                      onClick={() => setCurrentPage(pg)}
                      className={`w-7 h-7 rounded text-xs font-semibold cursor-pointer ${
                        pg === currentPage
                          ? 'bg-brand text-white'
                          : 'bg-white border border-border-divider text-text-main hover:bg-bg-app'
                      }`}
                    >
                      {pg}
                    </button>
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
    </div>
  );
};
