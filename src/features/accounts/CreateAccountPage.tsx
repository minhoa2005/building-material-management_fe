import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckOutlined,
  KeyOutlined,
  PlusCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';


import { PageHeader } from '@shared/components/PageHeader';
import { Button, Card, Dialog, Input, message } from '@shared/ui';
import {
  CERATILE_FACILITIES,
  getStoredAccounts,
  saveAccount,
} from './mockData';
import type { AccountStatus, StaffAccount, StaffRole } from './types';

const ROLE_OPTIONS: Array<{ value: StaffRole; label: string; desc: string }> = [
  { value: 'admin', label: 'Quản trị viên (Admin)', desc: 'Toàn quyền tài khoản, phân quyền' },
  { value: 'owner', label: 'Chủ cửa hàng (Store Owner)', desc: 'Phê duyệt chính sách, nhập hàng' },
  { value: 'accountant', label: 'Kế toán (Accountant)', desc: 'Công nợ, hóa đơn, đối chiếu' },
  { value: 'warehouse', label: 'Thủ kho (Inventory Staff)', desc: 'Quản lý lô gạch, nhập xuất kho' },
  { value: 'sales', label: 'Bán hàng (Sales Staff)', desc: 'Báo giá thương lượng, đơn hàng' },
];

export const CreateAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  // Group 1: Thông tin cá nhân
  const [staffCode, setStaffCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');

  // Group 2: Tài khoản & phân quyền
  const [username, setUsername] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [mustChangePassword, setMustChangePassword] = useState(true);
  const [selectedRoles, setSelectedRoles] = useState<StaffRole[]>(['sales']);
  const [assignedWarehouses, setAssignedWarehouses] = useState<string[]>(['Kho Tổng Long Biên']);
  const [initialStatus, setInitialStatus] = useState<AccountStatus>('active');

  // Form dirty flag
  const isDirty = Boolean(
    staffCode || fullName || email || phone || dob || address || username || tempPassword,
  );

  // Calculate 18 years ago for date of birth limit
  const maxDobDate = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().split('T')[0];
  })();

  const generateStaffCode = () => {
    const existing = getStoredAccounts();
    let code = '';
    let exists = true;
    while (exists) {
      const num = Math.floor(1000 + Math.random() * 9000);
      code = `NV${num}`;
      exists = existing.some((a) => a.id.toUpperCase() === code);
    }
    setStaffCode(code);
  };

  const generatePassword = () => {
    const charsUpper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const charsLower = 'abcdefghijkmnpqrstuvwxyz';
    const charsDigits = '23456789';
    const charsSpecial = '@#$%&*';
    let res = '';
    res += charsUpper[Math.floor(Math.random() * charsUpper.length)];
    res += charsUpper[Math.floor(Math.random() * charsUpper.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsLower[Math.floor(Math.random() * charsLower.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];
    res += charsSpecial[Math.floor(Math.random() * charsSpecial.length)];
    res += charsDigits[Math.floor(Math.random() * charsDigits.length)];
    setTempPassword(res);
  };

  const toggleRole = (r: StaffRole) => {
    if (selectedRoles.includes(r)) {
      if (selectedRoles.length === 1) {
        message.warning('Tài khoản phải có ít nhất 1 vai trò.');
        return;
      }
      setSelectedRoles(selectedRoles.filter((item) => item !== r));
    } else {
      setSelectedRoles([...selectedRoles, r]);
    }
  };

  const toggleWarehouse = (w: string) => {
    if (assignedWarehouses.includes(w)) {
      setAssignedWarehouses(assignedWarehouses.filter((item) => item !== w));
    } else {
      setAssignedWarehouses([...assignedWarehouses, w]);
    }
  };

  const validateForm = (): boolean => {
    const existing = getStoredAccounts();

    // Mã nhân viên
    const trimmedCode = staffCode.trim().toUpperCase();
    if (!trimmedCode) {
      message.error('Vui lòng nhập hoặc tự sinh Mã nhân viên.');
      return false;
    }
    if (!/^[A-Za-z0-9]{3,20}$/.test(trimmedCode)) {
      message.error('Mã nhân viên chỉ gồm chữ và số, độ dài 3–20 ký tự.');
      return false;
    }
    if (existing.some((a) => a.id.toUpperCase() === trimmedCode)) {
      message.error(`Mã nhân viên ${trimmedCode} đã tồn tại trong hệ thống.`);
      return false;
    }

    // Họ và tên
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      message.error('Họ và tên bắt buộc từ 2 đến 100 ký tự.');
      return false;
    }

    // Email
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      message.error('Vui lòng nhập Email công vụ.');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      message.error('Định dạng email không hợp lệ.');
      return false;
    }
    if (existing.some((a) => a.email.toLowerCase() === trimmedEmail)) {
      message.error(`Email ${trimmedEmail} đã được sử dụng.`);
      return false;
    }

    // Số điện thoại
    if (phone.trim()) {
      const phoneClean = phone.replace(/\s+/g, '');
      if (!/^0\d{9}$/.test(phoneClean)) {
        message.error('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0.');
        return false;
      }
    }

    // Ngày sinh
    if (dob && dob > maxDobDate) {
      message.error('Nhân viên phải từ đủ 18 tuổi trở lên.');
      return false;
    }

    // Địa chỉ
    if (address.length > 255) {
      message.error('Địa chỉ không được vượt quá 255 ký tự.');
      return false;
    }

    // Tên đăng nhập
    const trimmedUser = username.trim().toLowerCase();
    if (!trimmedUser) {
      message.error('Vui lòng nhập Tên đăng nhập.');
      return false;
    }
    if (!/^[a-z0-9._-]+$/.test(trimmedUser)) {
      message.error('Tên đăng nhập không dấu, không chứa khoảng trắng.');
      return false;
    }
    if (existing.some((a) => a.username.toLowerCase() === trimmedUser)) {
      message.error(`Tên đăng nhập @${trimmedUser} đã tồn tại.`);
      return false;
    }

    // Mật khẩu tạm
    if (!tempPassword || tempPassword.length < 8) {
      message.error('Mật khẩu tạm phải từ 8 ký tự trở lên.');
      return false;
    }
    if (!/[A-Z]/.test(tempPassword) || !/[0-9]/.test(tempPassword)) {
      message.error('Mật khẩu tạm phải chứa ít nhất 1 chữ hoa và 1 chữ số.');
      return false;
    }

    // Vai trò
    if (selectedRoles.length === 0) {
      message.error('Vui lòng chọn ít nhất 1 vai trò.');
      return false;
    }

    // Kho phụ trách nếu có vai trò warehouse
    if (selectedRoles.includes('warehouse') && assignedWarehouses.length === 0) {
      message.error('Vai trò Thủ kho (Inventory Staff) bắt buộc phải chọn ít nhất 1 kho phụ trách.');
      return false;
    }

    return true;
  };

  const handleSave = (continueCreate = false) => {
    if (!validateForm()) return;

    setLoading(true);

    const code = staffCode.trim().toUpperCase();
    const cleanUser = username.trim().toLowerCase();
    const cleanPhone = phone.replace(/\s+/g, '');

    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timestampStr = `${dateStr} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

    const newAccount: StaffAccount = {
      id: code,
      username: cleanUser,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: cleanPhone || 'Chưa cập nhật',
      dob: dob || undefined,
      address: address.trim() || undefined,
      role: selectedRoles[0],
      roles: selectedRoles,
      facility: assignedWarehouses[0] || 'Văn Phòng Điều Hành',
      assignedWarehouses: selectedRoles.includes('warehouse') ? assignedWarehouses : undefined,
      department: assignedWarehouses[0] || 'Văn Phòng Điều Hành',
      status: initialStatus,
      mustChangePasswordOnFirstLogin: mustChangePassword,
      createdAt: dateStr,
      lastLogin: 'Chưa đăng nhập',
      activityLogs: [
        {
          id: `LOG-${Date.now()}`,
          timestamp: timestampStr,
          action: 'Khởi tạo tài khoản',
          performedBy: 'admin',
          ipAddress: '14.232.18.99',
          device: 'Chrome 124 (macOS)',
          details: `Tạo tài khoản ${code} (${cleanUser}) với vai trò [${selectedRoles.join(', ')}]`,
        },
      ],
    };

    saveAccount(newAccount);

    setTimeout(() => {
      setLoading(false);
      message.success(`Tạo thành công tài khoản nhân viên ${code} (@${cleanUser})!`);

      if (continueCreate) {
        // Reset form
        setStaffCode('');
        setFullName('');
        setEmail('');
        setPhone('');
        setDob('');
        setAddress('');
        setUsername('');
        setTempPassword('');
        setMustChangePassword(true);
        setSelectedRoles(['sales']);
        setAssignedWarehouses(['Kho Tổng Long Biên']);
        setInitialStatus('active');
      } else {
        navigate(`/accounts/${code}`);
      }
    }, 350);
  };

  const handleCancel = () => {
    if (isDirty) {
      setIsCancelConfirmOpen(true);
    } else {
      navigate('/accounts');
    }
  };

  return (
    <div className="p-6 space-y-6 w-full">
      <PageHeader
        title="Tạo Tài Khoản Nhân Viên"
        subtitle="Khởi tạo nhân viên mới, thiết lập quyền hạn và cấp thông tin đăng nhập"
        extra={
          <Button variant="outline" icon={<ArrowLeftOutlined />} onClick={handleCancel}>
            Quay Lại Danh Sách
          </Button>
        }
      />

      <div className="space-y-6">
        {/* GROUP 1: Thông tin cá nhân */}
        <Card className="border border-border-divider shadow-xs p-6 bg-white">
          <div className="border-b border-border-divider pb-3 mb-5">
            <h3 className="text-base font-bold text-brand flex items-center gap-2">
              <UserOutlined />
              1. Thông Tin Cá Nhân
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Hồ sơ lý lịch cá nhân của nhân sự tham gia vận hành hệ thống.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Mã nhân viên */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-text-main">
                  Mã nhân viên <span className="text-status-error">*</span>
                </label>
                <button
                  type="button"
                  onClick={generateStaffCode}
                  className="text-xs text-brand font-medium hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ReloadOutlined className="text-[10px]" /> Tự sinh mã
                </button>
              </div>
              <Input
                placeholder="Ví dụ: NV007 (3–20 ký tự chữ và số)"
                value={staffCode}
                onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
                className="!h-10 uppercase"
              />
            </div>

            {/* Họ và tên */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Họ và tên <span className="text-status-error">*</span>
              </label>
              <Input
                placeholder="Ví dụ: Nguyễn Văn Hùng (2–100 ký tự)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="!h-10"
              />
            </div>

            {/* Email */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Email công vụ <span className="text-status-error">*</span>
              </label>
              <Input
                placeholder="Ví dụ: hung.nguyen@ceratile.vn"
                type="email"
                value={email}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmail(val);
                  // Auto-suggest username if empty
                  if (!username && val.includes('@')) {
                    setUsername(val.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, ''));
                  }
                }}
                className="!h-10"
              />
            </div>

            {/* Số điện thoại */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Số điện thoại liên hệ
              </label>
              <Input
                placeholder="10 số, bắt đầu bằng 0 (Ví dụ: 0988123456)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="!h-10"
              />
            </div>

            {/* Ngày sinh */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Ngày sinh (≥ 18 tuổi)
              </label>
              <input
                type="date"
                max={maxDobDate}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-border-divider bg-white text-sm text-text-main focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
              />
            </div>

            {/* Địa chỉ */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Địa chỉ thường trú / tạm trú
              </label>
              <Input
                placeholder="Tối đa 255 ký tự (Ví dụ: Số 24 Long Biên, Hà Nội)"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="!h-10"
              />
            </div>
          </div>
        </Card>

        {/* GROUP 2: Tài khoản & phân quyền */}
        <Card className="border border-border-divider shadow-xs p-6 bg-white">
          <div className="border-b border-border-divider pb-3 mb-5">
            <h3 className="text-base font-bold text-brand flex items-center gap-2">
              <SafetyCertificateOutlined />
              2. Tài Khoản &amp; Phân Quyền
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Thông tin đăng nhập hệ thống và cấp phát vai trò phân quyền.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Tên đăng nhập */}
            <div>
              <label className="text-xs font-semibold text-text-main mb-1.5 block">
                Tên đăng nhập (Username) <span className="text-status-error">*</span>
              </label>
              <Input
                prefix={<span className="text-text-muted text-xs">@</span>}
                placeholder="Không dấu, không khoảng trắng (Ví dụ: hung.nguyen)"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                className="!h-10"
              />
            </div>

            {/* Mật khẩu tạm */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-text-main">
                  Mật khẩu tạm <span className="text-status-error">*</span>
                </label>
                <button
                  type="button"
                  onClick={generatePassword}
                  className="text-xs text-brand font-medium hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <KeyOutlined className="text-[10px]" /> Tạo ngẫu nhiên
                </button>
              </div>
              <Input
                type="text"
                placeholder="≥ 8 ký tự, gồm chữ hoa và số"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                className="!h-10"
              />
            </div>
          </div>

          {/* Bắt buộc đổi mật khẩu lần đầu */}
          <div className="mt-4 flex items-center justify-between rounded-lg border border-border-divider bg-bg-app/50 p-3">
            <div>
              <div className="text-xs font-semibold text-text-main">
                Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên
              </div>
              <div className="text-[11px] text-text-muted">
                Nhân viên sẽ được yêu cầu đổi mật khẩu bảo mật trước khi thao tác các tính năng ERP.
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={mustChangePassword}
                onChange={(e) => setMustChangePassword(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand" />
            </label>
          </div>

          {/* Vai trò nghiệp vụ (Multi-select) */}
          <div className="mt-5">
            <label className="text-xs font-semibold text-text-main mb-2 block">
              Vai trò phân quyền <span className="text-status-error">*</span> (Chọn 1 hoặc nhiều vai trò):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
              {ROLE_OPTIONS.map((opt) => {
                const isChecked = selectedRoles.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => toggleRole(opt.value)}
                    className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                      isChecked
                        ? 'border-brand bg-brand-light/40 text-brand'
                        : 'border-border-divider bg-white text-text-main hover:bg-bg-app'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // handled by div click
                        className="rounded text-brand focus:ring-brand"
                      />
                      <span className="text-xs font-bold">{opt.label}</span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1 pl-5">{opt.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kho phụ trách (Bắt buộc nếu có vai trò warehouse) */}
          <div className="mt-5">
            <label className="text-xs font-semibold text-text-main mb-2 block">
              Kho phụ trách{' '}
              {selectedRoles.includes('warehouse') && (
                <span className="text-status-error">* (Bắt buộc khi có vai trò Thủ kho)</span>
              )}
              :
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {CERATILE_FACILITIES.filter((f) => f.type === 'warehouse' || f.type === 'showroom').map(
                (f) => {
                  const isChecked = assignedWarehouses.includes(f.value);
                  return (
                    <div
                      key={f.value}
                      onClick={() => toggleWarehouse(f.value)}
                      className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                        isChecked
                          ? 'border-brand bg-brand-light/40 text-brand'
                          : 'border-border-divider bg-white text-text-main hover:bg-bg-app'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="rounded text-brand focus:ring-brand"
                        />
                        <span className="text-xs font-semibold">{f.label}</span>
                      </div>
                      <p className="text-[11px] text-text-muted mt-0.5 pl-5">{f.typeLabel}</p>
                    </div>
                  );
                },
              )}
            </div>
          </div>

          {/* Trạng thái ban đầu */}
          <div className="mt-5 pt-4 border-t border-border-divider">
            <label className="text-xs font-semibold text-text-main mb-2 block">
              Trạng thái ban đầu <span className="text-status-error">*</span>:
            </label>
            <div className="flex items-center gap-6">
              <label className="inline-flex items-center gap-2 text-xs text-text-main cursor-pointer">
                <input
                  type="radio"
                  name="initialStatus"
                  value="active"
                  checked={initialStatus === 'active'}
                  onChange={() => setInitialStatus('active')}
                  className="text-brand focus:ring-brand"
                />
                <span className="font-medium text-brand">Đang hoạt động (Mặc định)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-text-main cursor-pointer">
                <input
                  type="radio"
                  name="initialStatus"
                  value="inactive"
                  checked={initialStatus === 'inactive'}
                  onChange={() => setInitialStatus('inactive')}
                  className="text-status-error focus:ring-status-error"
                />
                <span className="font-medium text-status-error">Đã khoá</span>
              </label>
            </div>
          </div>
        </Card>

        {/* Nút hành động */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={handleCancel}>
            Hủy Bỏ
          </Button>
          <Button
            variant="outline"
            icon={<PlusCircleOutlined />}
            loading={loading}
            onClick={() => handleSave(true)}
          >
            Lưu và Tạo Tiếp
          </Button>
          <Button
            variant="primary"
            icon={<CheckOutlined />}
            loading={loading}
            onClick={() => handleSave(false)}
          >
            Lưu Tài Khoản
          </Button>
        </div>
      </div>

      {/* Dialog xác nhận hủy khi form dirty */}
      <Dialog
        open={isCancelConfirmOpen}
        onClose={() => setIsCancelConfirmOpen(false)}
        title="Xác nhận rời khỏi trang"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-main">
            Dữ liệu tạo tài khoản chưa được lưu. Bạn có chắc chắn muốn rời khỏi trang này?
          </p>
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" onClick={() => setIsCancelConfirmOpen(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setIsCancelConfirmOpen(false);
                navigate('/accounts');
              }}
            >
              Rời khỏi trang
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
