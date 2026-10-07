import type {
  ActivityLogItem,
  ModulePermissionSpec,
  RolePermissionConfig,
  RolePermissionMatrix,
  StaffAccount,
  StaffRole,
} from './types';

export interface FacilityOption {
  value: string;
  label: string;
  type: 'warehouse' | 'showroom' | 'office';
  typeLabel: string;
}

export const CERATILE_FACILITIES: FacilityOption[] = [
  {
    value: 'Kho Tổng Long Biên',
    label: 'Kho Tổng Long Biên (Kho trung tâm)',
    type: 'warehouse',
    typeLabel: 'Kho tổng phân phối',
  },
  {
    value: 'Kho Phụ Tây Mỗ',
    label: 'Kho Phụ Tây Mỗ (Kho vệ tinh)',
    type: 'warehouse',
    typeLabel: 'Kho vệ tinh trung chuyển',
  },
  {
    value: 'Showroom Trưng Bày Ceratile',
    label: 'Showroom Trưng Bày Ceratile (Showroom & Bán hàng)',
    type: 'showroom',
    typeLabel: 'Showroom & Bán lẻ',
  },
  {
    value: 'Văn Phòng Điều Hành',
    label: 'Văn Phòng Điều Hành (Trụ sở chính)',
    type: 'office',
    typeLabel: 'Trụ sở quản trị',
  },
];

export const INITIAL_STAFF_ACCOUNTS: StaffAccount[] = [
  {
    id: 'NV000',
    username: 'owner',
    fullName: 'Bùi Minh Bách (Chủ Cửa Hàng)',
    email: 'owner@ceratile.vn',
    phone: '0901888999',
    dob: '1985-06-12',
    address: 'Số 12 Vạn Hạnh, Q. Long Biên, Hà Nội',
    role: 'owner',
    roles: ['owner'],
    facility: 'Văn Phòng Điều Hành',
    department: 'Ban Giám Đốc',
    status: 'active',
    createdAt: '2025-01-01',
    lastLogin: 'Hôm nay, 16:00',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Chủ sở hữu hệ thống WMSD, phê duyệt chính sách & nhập hàng',
    activityLogs: [
      {
        id: 'LOG-001',
        timestamp: '2025-05-10 14:20:00',
        action: 'Đăng nhập hệ thống',
        performedBy: 'owner',
        ipAddress: '113.190.234.12',
        device: 'Chrome 124 (macOS)',
        details: 'Đăng nhập thành công từ IP văn phòng',
      },
    ],
  },
  {
    id: 'NV001',
    username: 'admin',
    fullName: 'Nguyễn Thế Hiếu (Admin)',
    email: 'admin@ceratile.vn',
    phone: '0988123456',
    dob: '1990-03-22',
    address: 'Tòa Roman Plaza, Tố Hữu, Nam Từ Liêm, Hà Nội',
    role: 'admin',
    roles: ['admin'],
    facility: 'Văn Phòng Điều Hành',
    department: 'Khối Quản Trị Hệ Thống',
    status: 'active',
    createdAt: '2025-01-10',
    lastLogin: 'Hôm nay, 15:30',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Quản trị viên toàn quyền hệ thống WMSD',
    activityLogs: [
      {
        id: 'LOG-002',
        timestamp: '2025-05-10 15:30:12',
        action: 'Cập nhật phân quyền vai trò',
        performedBy: 'admin',
        ipAddress: '14.232.18.99',
        device: 'Chrome 124 (Windows)',
        details: 'Thay đổi quyền module Kho & Vị trí cho vai trò warehouse',
      },
      {
        id: 'LOG-003',
        timestamp: '2025-05-09 10:15:00',
        action: 'Khởi tạo tài khoản nhân viên',
        performedBy: 'admin',
        ipAddress: '14.232.18.99',
        device: 'Chrome 124 (Windows)',
        details: 'Khởi tạo tài khoản NV006 (Phạm Phương Lan)',
      },
    ],
  },
  {
    id: 'NV002',
    username: 'sales.mai',
    fullName: 'Trần Thị Mai',
    email: 'sales@ceratile.vn',
    phone: '0912345678',
    dob: '1995-11-04',
    address: '158 Nguyễn Văn Cừ, Long Biên, Hà Nội',
    role: 'sales',
    roles: ['sales'],
    facility: 'Showroom Trưng Bày Ceratile',
    department: 'Phòng Kinh Doanh Showroom',
    status: 'active',
    createdAt: '2025-02-15',
    lastLogin: 'Hôm nay, 11:20',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Phụ trách đơn hàng đại lý & dự án gạch',
    activityLogs: [
      {
        id: 'LOG-004',
        timestamp: '2025-05-10 11:20:00',
        action: 'Lập báo giá thương lượng',
        performedBy: 'sales.mai',
        ipAddress: '118.70.124.6',
        device: 'Edge 123 (Windows)',
        details: 'Tạo báo giá dự án Khách sạn Grand Heritage',
      },
    ],
  },
  {
    id: 'NV003',
    username: 'sales.tuan',
    fullName: 'Lê Anh Tuấn',
    email: 'tuan.le@ceratile.vn',
    phone: '0934567890',
    dob: '1996-08-19',
    address: 'Khu Đô Thị Ecopark, Văn Giang, Hưng Yên',
    role: 'sales',
    roles: ['sales'],
    facility: 'Showroom Trưng Bày Ceratile',
    department: 'Phòng Kinh Doanh Bán Lẻ',
    status: 'active',
    createdAt: '2025-03-01',
    lastLogin: 'Hôm qua, 17:45',
    mustChangePasswordOnFirstLogin: true,
    notes: 'Nhân viên tư vấn bán lẻ tại showroom',
    activityLogs: [
      {
        id: 'LOG-005',
        timestamp: '2025-05-09 17:45:00',
        action: 'Đăng nhập hệ thống',
        performedBy: 'sales.tuan',
        ipAddress: '118.70.124.6',
        device: 'Chrome 124 (macOS)',
        details: 'Đăng nhập thành công',
      },
    ],
  },
  {
    id: 'NV004',
    username: 'kho.dung',
    fullName: 'Vũ Quốc Dũng',
    email: 'warehouse@ceratile.vn',
    phone: '0977888999',
    dob: '1988-02-14',
    address: 'Ngõ 68 Ngọc Thụy, Long Biên, Hà Nội',
    role: 'warehouse',
    roles: ['warehouse'],
    facility: 'Kho Tổng Long Biên',
    assignedWarehouses: ['Kho Tổng Long Biên'],
    department: 'Tổ Quản Lý Kho & Lô Gạch',
    status: 'active',
    createdAt: '2025-01-20',
    lastLogin: 'Hôm nay, 14:10',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Thủ kho trưởng, phụ trách kiểm đếm lô & mã màu',
    activityLogs: [
      {
        id: 'LOG-006',
        timestamp: '2025-05-10 14:10:00',
        action: 'Kiểm tra tone màu lô gạch',
        performedBy: 'kho.dung',
        ipAddress: '113.190.234.12',
        device: 'Safari 17 (iPadOS)',
        details: 'Kiểm tra lô gạch bóng kiếng Viglacera 60x60 #T02',
      },
    ],
  },
  {
    id: 'NV005',
    username: 'kho.hung',
    fullName: 'Đỗ Hùng Cường',
    email: 'cuong.do@ceratile.vn',
    phone: '0966222333',
    dob: '1992-09-28',
    address: 'Đại Mỗ, Nam Từ Liêm, Hà Nội',
    role: 'warehouse',
    roles: ['warehouse'],
    facility: 'Kho Phụ Tây Mỗ',
    assignedWarehouses: ['Kho Phụ Tây Mỗ'],
    department: 'Tổ Kho Vận Tây Mỗ',
    status: 'inactive',
    lockReason: 'Tạm khóa do chuyển địa bàn công tác và chờ bàn giao công việc',
    createdAt: '2025-04-12',
    lastLogin: '10 ngày trước',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Tạm khóa do chuyển địa bàn công tác',
    activityLogs: [
      {
        id: 'LOG-007',
        timestamp: '2025-04-30 09:00:00',
        action: 'Khóa tài khoản nhân viên',
        performedBy: 'admin',
        ipAddress: '14.232.18.99',
        device: 'Chrome 124 (Windows)',
        details: 'Lý do: Tạm khóa do chuyển địa bàn công tác và chờ bàn giao công việc',
      },
    ],
  },
  {
    id: 'NV006',
    username: 'ketoan.lan',
    fullName: 'Phạm Phương Lan',
    email: 'accountant@ceratile.vn',
    phone: '0903444555',
    dob: '1993-12-05',
    address: 'Khu Biệt Thự Vinhome Riverside, Long Biên, Hà Nội',
    role: 'accountant',
    roles: ['accountant'],
    facility: 'Văn Phòng Điều Hành',
    department: 'Phòng Kế Toán & Tài Chính',
    status: 'active',
    createdAt: '2025-01-15',
    lastLogin: 'Hôm nay, 09:15',
    mustChangePasswordOnFirstLogin: false,
    notes: 'Phụ trách công nợ đối tác và hóa đơn MISA',
    activityLogs: [
      {
        id: 'LOG-008',
        timestamp: '2025-05-10 09:15:00',
        action: 'Đối soát công nợ nhà cung cấp',
        performedBy: 'ketoan.lan',
        ipAddress: '113.190.234.12',
        device: 'Chrome 124 (Windows)',
        details: 'Đối chiếu công nợ tháng 4 nhà máy Viglacera Hà Nội',
      },
    ],
  },
];

// Specification of 14 modules from docs/actors/admin.md M-A05
export const ADMIN_MODULE_SPECS: ModulePermissionSpec[] = [
  {
    moduleId: 'product_lot',
    moduleName: 'Sản phẩm & Lô',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'supplier',
    moduleName: 'Nhà cung cấp',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'replenishment_request',
    moduleName: 'Yêu cầu bổ sung',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'purchase_order',
    moduleName: 'Đơn mua hàng',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'inbound_inspection',
    moduleName: 'Phiếu nhập & Kiểm hàng',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'warehouse_location',
    moduleName: 'Kho & Vị trí',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'stock_movement',
    moduleName: 'Tồn kho & Biến động',
    supportedActions: ['view', 'edit'],
  },
  {
    moduleId: 'relocation_transfer',
    moduleName: 'Chuyển vị trí / Chuyển kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'stocktake',
    moduleName: 'Kiểm kê',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'stock_adjustment',
    moduleName: 'Điều chỉnh tồn',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'outbound_return',
    moduleName: 'Xuất kho & Trả hàng',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'supplier_return',
    moduleName: 'Trả hàng NCC',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'report',
    moduleName: 'Báo cáo',
    supportedActions: ['view'],
  },
  {
    moduleId: 'account_permissions',
    moduleName: 'Tài khoản & Phân quyền',
    supportedActions: ['view', 'create', 'edit'],
  },
];

export const INITIAL_ROLE_MATRICES: Record<StaffRole, RolePermissionMatrix> = {
  admin: {
    role: 'admin',
    roleName: 'Quản trị viên (Admin)',
    roleTitle: 'Quản Trị Hệ Thống & Phân Quyền',
    description: 'Toàn quyền cấu hình tài khoản, phân bổ vai trò và giám sát các luồng dữ liệu.',
    isSystem: true,
    actions: {
      product_lot: { view: true, create: false, edit: false },
      supplier: { view: true, create: false, edit: false },
      replenishment_request: { view: true, create: false, edit: false, approve: false },
      purchase_order: { view: true, create: false, edit: false },
      inbound_inspection: { view: true, create: false, edit: false },
      warehouse_location: { view: true, create: false, edit: false },
      stock_movement: { view: true, edit: false },
      relocation_transfer: { view: true, create: false, edit: false, approve: false },
      stocktake: { view: true, create: false, edit: false, approve: false },
      stock_adjustment: { view: true, create: false, edit: false, approve: false },
      outbound_return: { view: true, create: false, edit: false },
      supplier_return: { view: true, create: false, edit: false, approve: false },
      report: { view: true },
      account_permissions: { view: true, create: true, edit: true },
    },
  },
  owner: {
    role: 'owner',
    roleName: 'Chủ cửa hàng (Store Owner)',
    roleTitle: 'Chủ Sở Hữu & Điều Hành Doanh Nghiệp',
    description: 'Quản lý chính sách mua bán, phê duyệt nhập hàng bổ sung và giám sát báo cáo kiểm toán WMSD.',
    isSystem: true,
    actions: {
      product_lot: { view: true, create: true, edit: true },
      supplier: { view: true, create: true, edit: true },
      replenishment_request: { view: true, create: true, edit: true, approve: true },
      purchase_order: { view: true, create: true, edit: true },
      inbound_inspection: { view: true, create: false, edit: false },
      warehouse_location: { view: true, create: true, edit: true },
      stock_movement: { view: true, edit: true },
      relocation_transfer: { view: true, create: false, edit: false, approve: true },
      stocktake: { view: true, create: false, edit: false, approve: true },
      stock_adjustment: { view: true, create: false, edit: false, approve: true },
      outbound_return: { view: true, create: false, edit: false },
      supplier_return: { view: true, create: false, edit: false, approve: true },
      report: { view: true },
      account_permissions: { view: true, create: false, edit: false },
    },
  },
  sales: {
    role: 'sales',
    roleName: 'Nhân viên Bán hàng (Sales Staff)',
    roleTitle: 'Kinh Doanh & Chăm Sóc Khách',
    description: 'Lập báo giá thương lượng, tạo đơn bán hàng nhiều đợt và theo dõi tiền cọc.',
    isSystem: true,
    actions: {
      product_lot: { view: true, create: false, edit: false },
      supplier: { view: false, create: false, edit: false },
      replenishment_request: { view: true, create: true, edit: false, approve: false },
      purchase_order: { view: false, create: false, edit: false },
      inbound_inspection: { view: false, create: false, edit: false },
      warehouse_location: { view: false, create: false, edit: false },
      stock_movement: { view: true, edit: false },
      relocation_transfer: { view: false, create: false, edit: false, approve: false },
      stocktake: { view: false, create: false, edit: false, approve: false },
      stock_adjustment: { view: false, create: false, edit: false, approve: false },
      outbound_return: { view: true, create: true, edit: true },
      supplier_return: { view: false, create: false, edit: false, approve: false },
      report: { view: false },
      account_permissions: { view: false, create: false, edit: false },
    },
  },
  warehouse: {
    role: 'warehouse',
    roleName: 'Thủ kho & Vận hành (Inventory Staff)',
    roleTitle: 'Kho Vận & Quản Lý Lô Gạch',
    description: 'Kiểm đếm hàng nhập từ nhà máy, kiểm tra số lô & mã màu, điều phối xuất xe.',
    isSystem: true,
    actions: {
      product_lot: { view: true, create: false, edit: false },
      supplier: { view: true, create: false, edit: false },
      replenishment_request: { view: true, create: false, edit: false, approve: false },
      purchase_order: { view: true, create: false, edit: false },
      inbound_inspection: { view: true, create: true, edit: true },
      warehouse_location: { view: true, create: true, edit: true },
      stock_movement: { view: true, edit: true },
      relocation_transfer: { view: true, create: true, edit: true, approve: false },
      stocktake: { view: true, create: true, edit: true, approve: false },
      stock_adjustment: { view: true, create: true, edit: true, approve: false },
      outbound_return: { view: true, create: true, edit: true },
      supplier_return: { view: true, create: true, edit: true, approve: false },
      report: { view: false },
      account_permissions: { view: false, create: false, edit: false },
    },
  },
  accountant: {
    role: 'accountant',
    roleName: 'Kế toán công nợ (Accountant)',
    roleTitle: 'Kế Toán & Đối Chiếu Tài Chính',
    description: 'Đối chiếu công nợ 2 chiều, ghi nhận tiền tài xế thu nộp và xuất hóa đơn MISA.',
    isSystem: true,
    actions: {
      product_lot: { view: true, create: false, edit: false },
      supplier: { view: true, create: false, edit: false },
      replenishment_request: { view: true, create: false, edit: false, approve: false },
      purchase_order: { view: true, create: false, edit: false },
      inbound_inspection: { view: true, create: false, edit: false },
      warehouse_location: { view: false, create: false, edit: false },
      stock_movement: { view: true, edit: false },
      relocation_transfer: { view: false, create: false, edit: false, approve: false },
      stocktake: { view: true, create: false, edit: false, approve: false },
      stock_adjustment: { view: true, create: false, edit: false, approve: false },
      outbound_return: { view: true, create: false, edit: false },
      supplier_return: { view: true, create: false, edit: false, approve: true },
      report: { view: true },
      account_permissions: { view: false, create: false, edit: false },
    },
  },
};

const STORAGE_KEY_ACCOUNTS = 'wmsd_accounts_data_v2';
const STORAGE_KEY_ROLES = 'wmsd_role_matrices_v2';

export function getStoredAccounts(): StaffAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACCOUNTS);
    if (raw) {
      const parsed = JSON.parse(raw) as StaffAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => ({
          ...item,
          roles: Array.isArray(item.roles) && item.roles.length > 0 ? item.roles : [item.role],
        }));
      }
    }
  } catch {
    // fallback
  }
  return INITIAL_STAFF_ACCOUNTS;
}

export function saveStoredAccounts(accounts: StaffAccount[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts));
    window.dispatchEvent(new CustomEvent('wmsd:accounts-changed', { detail: accounts }));
  } catch {
    // ignore
  }
}

export function getAccountById(id: string): StaffAccount | undefined {
  const accounts = getStoredAccounts();
  return accounts.find((a) => a.id === id || a.username === id);
}

export function saveAccount(updated: StaffAccount): void {
  const accounts = getStoredAccounts();
  const exists = accounts.some((a) => a.id === updated.id);
  const next = exists
    ? accounts.map((a) => (a.id === updated.id ? updated : a))
    : [updated, ...accounts];
  saveStoredAccounts(next);
}

export function getStoredRoleMatrices(): Record<StaffRole, RolePermissionMatrix> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ROLES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return INITIAL_ROLE_MATRICES;
}

export function saveStoredRoleMatrices(matrices: Record<StaffRole, RolePermissionMatrix>): void {
  try {
    localStorage.setItem(STORAGE_KEY_ROLES, JSON.stringify(matrices));
    window.dispatchEvent(new CustomEvent('wmsd:roles-changed', { detail: matrices }));
  } catch {
    // ignore
  }
}

export function addAccountActivityLog(
  accountId: string,
  log: Omit<ActivityLogItem, 'id' | 'timestamp'>,
): void {
  const accounts = getStoredAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) return;

  const now = new Date();
  const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  const newLog: ActivityLogItem = {
    id: `LOG-${Date.now()}`,
    timestamp,
    ...log,
  };

  const updatedTarget: StaffAccount = {
    ...target,
    activityLogs: [newLog, ...(target.activityLogs || [])],
  };

  saveAccount(updatedTarget);
}

// Retain backward compatibility with previous structures
export const ROLE_PERMISSION_CONFIGS: RolePermissionConfig[] = [
  {
    role: 'owner',
    roleName: 'Chủ cửa hàng (Store Owner)',
    roleTitle: 'Chủ Sở Hữu & Điều Hành Doanh Nghiệp',
    description: 'Quản lý chính sách mua bán, phê duyệt nhập hàng bổ sung và giám sát báo cáo kiểm toán WMSD.',
    badgeColor: '#11025e',
    permissions: [
      {
        category: 'Chính Sách & Phê Duyệt Điều Hành',
        items: [
          { key: 'policy.manage', label: 'Quản lý chính sách mua bán & giá bán', enabled: true },
          { key: 'replenishment.approve', label: 'Phê duyệt đề xuất nhập hàng bổ sung', enabled: true },
          { key: 'product.lot_config', label: 'Cấu hình thông số sản phẩm & quy chuẩn lô gạch', enabled: true },
          { key: 'report.audit_view', label: 'Xem báo cáo kho & thông tin kiểm toán WMSD', enabled: true },
          { key: 'inventory.exception_view', label: 'Giám sát cảnh báo & ngoại lệ tồn kho', enabled: true },
        ],
      },
    ],
  },
  {
    role: 'admin',
    roleName: 'Quản trị viên (Admin)',
    roleTitle: 'Quản Trị Hệ Thống & Phân Quyền',
    description: 'Toàn quyền cấu hình tài khoản, phân bổ vai trò và giám sát các luồng dữ liệu.',
    badgeColor: '#11025e',
    permissions: [
      {
        category: 'Quản Trị Người Dùng & Tài Khoản',
        items: [
          { key: 'account.view', label: 'Xem danh sách tài khoản', enabled: true },
          { key: 'account.detail', label: 'Xem chi tiết tài khoản', enabled: true },
          { key: 'account.create', label: 'Tạo tài khoản nhân viên', enabled: true },
          { key: 'account.update', label: 'Cập nhật tài khoản', enabled: true },
          { key: 'account.status', label: 'Khóa / Kích hoạt tài khoản', enabled: true },
          { key: 'role.assign', label: 'Phân quyền & vai trò', enabled: true },
        ],
      },
      {
        category: 'Báo Cáo & Tổng Quan Doanh Nghiệp',
        items: [
          { key: 'dashboard.view', label: 'Bảng điều hành tổng quan', enabled: true },
          { key: 'report.financial', label: 'Báo cáo doanh thu & lợi nhuận gộp', enabled: true },
          { key: 'audit.log', label: 'Nhật ký truy vết thao tác hệ thống', enabled: true },
        ],
      },
    ],
  },
  {
    role: 'sales',
    roleName: 'Nhân viên Bán hàng (Sales Staff)',
    roleTitle: 'Kinh Doanh & Chăm Sóc Khách',
    description: 'Lập báo giá thương lượng, tạo đơn bán hàng nhiều đợt và theo dõi tiền cọc.',
    badgeColor: '#11025e',
    permissions: [
      {
        category: 'Nghiệp Vụ Bán Hàng & Đơn Hàng',
        items: [
          { key: 'quote.create', label: 'Lập báo giá theo giá thương lượng', enabled: true },
          { key: 'order.create', label: 'Lập đơn bán hàng nhiều mặt hàng', enabled: true },
          { key: 'delivery.plan', label: 'Lập lịch giao nhiều đợt cho công trình', enabled: true },
          { key: 'debt.view', label: 'Xem tiến độ thanh toán & tiền cọc', enabled: true },
          { key: 'report.sales', label: 'Xem doanh số bán hàng cá nhân', enabled: true },
        ],
      },
    ],
  },
  {
    role: 'warehouse',
    roleName: 'Thủ kho & Vận hành (Inventory Staff)',
    roleTitle: 'Kho Vận & Quản Lý Lô Gạch',
    description: 'Kiểm đếm hàng nhập từ nhà máy, kiểm tra số lô & mã màu, điều phối xuất xe.',
    badgeColor: '#11025e',
    permissions: [
      {
        category: 'Nghiệp Vụ Kho & Lô Gạch',
        items: [
          { key: 'stock.inbound', label: 'Nhập kho theo mã hàng, số lô, mã màu', enabled: true },
          { key: 'stock.view', label: 'Theo dõi tồn kho thực tế & tồn khả dụng', enabled: true },
          { key: 'stock.check', label: 'Kiểm kê kho & xử lý chênh lệch', enabled: true },
          { key: 'stock.outbound', label: 'Lập phiếu xuất & cảnh báo lệch lô', enabled: true },
          { key: 'delivery.receive', label: 'Tiếp nhận xe giao từ nhà máy', enabled: true },
        ],
      },
    ],
  },
  {
    role: 'accountant',
    roleName: 'Kế toán công nợ (Accountant)',
    roleTitle: 'Kế Toán & Đối Chiếu Tài Chính',
    description: 'Đối chiếu công nợ 2 chiều, ghi nhận tiền tài xế thu nộp và xuất hóa đơn MISA.',
    badgeColor: '#11025e',
    permissions: [
      {
        category: 'Nghiệp Vụ Kế Toán & Thu Chi',
        items: [
          { key: 'debt.supplier', label: 'Đối chiếu công nợ nhà cung cấp gạch', enabled: true },
          { key: 'debt.customer', label: 'Thu tiền bán hàng & đối chiếu khách', enabled: true },
          { key: 'invoice.vat', label: 'Ghi nhận hóa đơn đầu vào', enabled: true },
          { key: 'invoice.misa', label: 'Xuất dữ liệu hóa đơn điện tử MISA', enabled: true },
          { key: 'cogs.report', label: 'Báo cáo giá vốn bình quân', enabled: true },
        ],
      },
    ],
  },
];
