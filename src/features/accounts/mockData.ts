import type {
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
    typeLabel: 'Văn phòng hành chính',
  },
];

export const ADMIN_MODULE_SPECS: ModulePermissionSpec[] = [
  {
    moduleId: 'products',
    moduleName: 'Quản lý Sản phẩm & Danh mục',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'lots',
    moduleName: 'Quản lý Lô gạch & Vị trí',
    supportedActions: ['view', 'create', 'edit'],
  },
  {
    moduleId: 'inventory',
    moduleName: 'Tồn kho & Thẻ kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'adjustments',
    moduleName: 'Điều chỉnh & Cân bằng tồn',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'replenishments',
    moduleName: 'Yêu cầu Bổ sung kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'purchase_orders',
    moduleName: 'Đơn mua hàng & Nhập kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'issue_requests',
    moduleName: 'Yêu cầu Xuất kho & Soạn hàng',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'location_moves',
    moduleName: 'Chuyển vị trí & Đảo kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'supplier_returns',
    moduleName: 'Trả hàng Nhà cung cấp',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'customer_returns',
    moduleName: 'Khách hàng Trả hàng',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'defective_goods',
    moduleName: 'Hàng lỗi & Xử lý khiếu nại',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'stocktakes',
    moduleName: 'Kiểm kê kho',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    moduleId: 'reports',
    moduleName: 'Báo cáo & Phân tích',
    supportedActions: ['view'],
  },
  {
    moduleId: 'access_control',
    moduleName: 'Phân quyền & Tài khoản',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<StaffRole, RolePermissionConfig> = {
  admin: {
    role: 'admin',
    roleName: 'Quản trị viên (Admin)',
    roleTitle: 'Quản trị hệ thống',
    description: 'Toàn quyền cấu hình hệ thống, quản lý tài khoản và phân quyền.',
    badgeColor: 'blue',
    permissions: [
      {
        category: 'Quản lý tài khoản',
        items: [
          { key: 'access_control.view', label: 'Xem tài khoản & phân quyền', enabled: true },
          { key: 'access_control.create', label: 'Tạo tài khoản mới', enabled: true },
          { key: 'access_control.edit', label: 'Sửa tài khoản & quyền', enabled: true },
          { key: 'access_control.approve', label: 'Khoá / Mở khoá tài khoản', enabled: true },
        ],
      },
    ],
  },
  owner: {
    role: 'owner',
    roleName: 'Chủ cửa hàng (Store Owner)',
    roleTitle: 'Ban điều hành',
    description: 'Toàn quyền điều hành kinh doanh, phê duyệt mua hàng và theo dõi tài chính.',
    badgeColor: 'purple',
    permissions: [],
  },
  sales: {
    role: 'sales',
    roleName: 'Nhân viên Bán hàng (Sales Staff)',
    roleTitle: 'Kinh doanh',
    description: 'Quản lý báo giá, đơn hàng, theo dõi công nợ khách hàng.',
    badgeColor: 'green',
    permissions: [],
  },
  warehouse: {
    role: 'warehouse',
    roleName: 'Thủ kho & Điều phối (Inventory Staff)',
    roleTitle: 'Kho vận',
    description: 'Nhập xuất kho, chuyển vị trí, soạn hàng, kiểm kê.',
    badgeColor: 'orange',
    permissions: [],
  },
  accountant: {
    role: 'accountant',
    roleName: 'Kế toán công nợ (Accountant)',
    roleTitle: 'Kế toán',
    description: 'Quản lý hóa đơn, công nợ nhà cung cấp, thanh toán mua hàng.',
    badgeColor: 'cyan',
    permissions: [],
  },
};

export const INITIAL_ROLE_MATRICES: Record<StaffRole, RolePermissionMatrix> = {
  admin: {
    role: 'admin',
    roleName: 'Quản trị viên',
    roleTitle: 'Quản trị hệ thống',
    description: 'Toàn quyền cấu hình người dùng, vai trò và phân quyền.',
    isSystem: true,
    actions: {
      access_control: { view: true, create: true, edit: true, approve: true },
    },
  },
  owner: {
    role: 'owner',
    roleName: 'Chủ cửa hàng',
    roleTitle: 'Ban điều hành',
    description: 'Toàn quyền kiểm soát và phê duyệt mọi nghiệp vụ.',
    isSystem: true,
    actions: {
      products: { view: true, create: true, edit: true },
      lots: { view: true, create: true, edit: true },
      inventory: { view: true, create: true, edit: true, approve: true },
      adjustments: { view: true, create: true, edit: true, approve: true },
      replenishments: { view: true, create: true, edit: true, approve: true },
      purchase_orders: { view: true, create: true, edit: true, approve: true },
      issue_requests: { view: true, create: true, edit: true, approve: true },
      location_moves: { view: true, create: true, edit: true, approve: true },
      supplier_returns: { view: true, create: true, edit: true, approve: true },
      customer_returns: { view: true, create: true, edit: true, approve: true },
      defective_goods: { view: true, create: true, edit: true, approve: true },
      stocktakes: { view: true, create: true, edit: true, approve: true },
      reports: { view: true },
      access_control: { view: true, create: false, edit: false, approve: false },
    },
  },
  sales: {
    role: 'sales',
    roleName: 'Bán hàng',
    roleTitle: 'Kinh doanh & Đơn hàng',
    description: 'Tạo đơn bán, đề nghị xuất kho, theo dõi tồn sản phẩm.',
    isSystem: true,
    actions: {
      products: { view: true, create: false, edit: false },
      lots: { view: true, create: false, edit: false },
      inventory: { view: true, create: false, edit: false, approve: false },
      issue_requests: { view: true, create: true, edit: true, approve: false },
      customer_returns: { view: true, create: true, edit: false, approve: false },
    },
  },
  warehouse: {
    role: 'warehouse',
    roleName: 'Thủ kho',
    roleTitle: 'Kho vận & Điều phối',
    description: 'Nhập xuất kho, chuyển vị trí, soạn hàng xuất.',
    isSystem: true,
    actions: {
      products: { view: true, create: false, edit: false },
      lots: { view: true, create: true, edit: true },
      inventory: { view: true, create: false, edit: false, approve: false },
      location_moves: { view: true, create: true, edit: true, approve: false },
      issue_requests: { view: true, create: false, edit: false, approve: false },
      stocktakes: { view: true, create: true, edit: true, approve: false },
    },
  },
  accountant: {
    role: 'accountant',
    roleName: 'Kế toán',
    roleTitle: 'Kế toán công nợ',
    description: 'Quản lý đơn mua hàng, công nợ nhà cung cấp và duyệt thanh toán.',
    isSystem: true,
    actions: {
      products: { view: true, create: false, edit: false },
      replenishments: { view: true, create: true, edit: true, approve: false },
      purchase_orders: { view: true, create: true, edit: true, approve: false },
      supplier_returns: { view: true, create: true, edit: false, approve: false },
      reports: { view: true },
    },
  },
};

export function getStoredRoleMatrices(): Record<StaffRole, RolePermissionMatrix> {
  return INITIAL_ROLE_MATRICES;
}

export function saveStoredRoleMatrices(_matrices: Record<StaffRole, RolePermissionMatrix>): void {
  // Persistence happens directly through API
}

export function getStoredAccounts(): StaffAccount[] {
  return [];
}
