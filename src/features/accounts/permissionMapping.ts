import type { ModulePermissionSpec, PermissionAction, RolePermissionMatrix, StaffRole } from './types';

export const DEFAULT_ROLE_MATRICES: Record<StaffRole, RolePermissionMatrix> = {
  admin: {
    role: 'admin',
    roleName: 'Quản trị viên',
    roleTitle: 'Quản trị hệ thống',
    description: 'Toàn quyền cấu hình người dùng, vai trò và phân quyền.',
    isSystem: true,
    actions: {},
  },
  owner: {
    role: 'owner',
    roleName: 'Chủ cửa hàng',
    roleTitle: 'Ban điều hành',
    description: 'Toàn quyền kiểm soát và phê duyệt mọi nghiệp vụ.',
    isSystem: true,
    actions: {},
  },
  sales: {
    role: 'sales',
    roleName: 'Bán hàng',
    roleTitle: 'Kinh doanh & Đơn hàng',
    description: 'Tạo đơn bán, đề nghị xuất kho, theo dõi tồn sản phẩm.',
    isSystem: true,
    actions: {},
  },
  warehouse: {
    role: 'warehouse',
    roleName: 'Thủ kho',
    roleTitle: 'Kho vận & Điều phối',
    description: 'Nhập xuất kho, chuyển vị trí, soạn hàng xuất.',
    isSystem: true,
    actions: {},
  },
  accountant: {
    role: 'accountant',
    roleName: 'Kế toán',
    roleTitle: 'Kế toán công nợ',
    description: 'Quản lý đơn mua hàng, công nợ nhà cung cấp và duyệt thanh toán.',
    isSystem: true,
    actions: {},
  },
};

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

export const MODULE_ACTION_TO_BACKEND_PERMS: Record<string, Partial<Record<PermissionAction, string[]>>> = {
  products: {
    view: ['product:read', 'customer:read', 'supplier:read'],
    create: ['product:create', 'customer:create', 'supplier:create'],
    edit: ['product:update', 'customer:update', 'supplier:update', 'supplier:activate'],
  },
  lots: {
    view: ['product_lot:read', 'warehouse_location:read'],
    create: ['product_lot:create', 'warehouse_location:create'],
    edit: ['product_lot:update', 'warehouse_location:update'],
  },
  inventory: {
    view: ['inventory:read', 'stock_movement:read'],
  },
  adjustments: {
    view: ['stock_adjustment:read'],
    create: ['stock_adjustment:create'],
    edit: ['stock_adjustment:update'],
    approve: ['stock_adjustment:approve', 'stock_adjustment:post'],
  },
  replenishments: {
    view: ['replenishment_request:read'],
    create: ['replenishment_request:create'],
    edit: ['replenishment_request:update'],
    approve: ['replenishment_request:approve'],
  },
  purchase_orders: {
    view: ['purchase_order:read', 'goods_receipt_inspection:read', 'putaway_task:read', 'external_reference:read'],
    create: ['purchase_order:create', 'goods_receipt_inspection:create', 'putaway_task:create', 'external_reference:create'],
    edit: ['purchase_order:update', 'goods_receipt_inspection:update', 'goods_receipt_inspection:post', 'putaway_task:confirm'],
  },
  issue_requests: {
    view: ['sales_order:read', 'issue_request:read', 'outbound_delivery:read', 'picking_task:read', 'goods_issue:read', 'fulfilment_option:read', 'delivery_confirmation:read', 'payment_confirmation:read'],
    create: ['sales_order:create', 'issue_request:create', 'outbound_delivery:create', 'picking_task:create', 'goods_issue:create'],
    edit: ['sales_order:update', 'issue_request:update', 'outbound_delivery:update', 'picking_task:confirm', 'goods_issue:post', 'fulfilment_option:select', 'delivery_confirmation:confirm', 'payment_confirmation:confirm'],
  },
  location_moves: {
    view: ['stock_relocation:read', 'stock_transfer:read'],
    create: ['stock_relocation:create', 'stock_transfer:create'],
    edit: ['stock_relocation:confirm', 'stock_transfer:update', 'stock_transfer:dispatch', 'stock_transfer:receive'],
    approve: ['stock_transfer:approve', 'stock_transfer:approve_variance'],
  },
  supplier_returns: {
    view: ['supplier_return:read'],
    create: ['supplier_return:create'],
    edit: ['supplier_return:update', 'supplier_return:dispatch', 'supplier_return:record_agreement', 'supplier_return:close'],
  },
  customer_returns: {
    view: ['customer_return:read'],
    create: ['customer_return:create'],
    edit: ['customer_return:inspect', 'customer_return:post', 'customer_return:accept'],
    approve: ['customer_return:approve_exception'],
  },
  defective_goods: {
    view: ['defect:read'],
    create: ['defect:create'],
    edit: ['defect:execute'],
    approve: ['defect:approve'],
  },
  stocktakes: {
    view: ['stocktake:read'],
    create: ['stocktake:create'],
    edit: ['stocktake:update', 'stocktake:reconcile', 'stocktake:export'],
  },
  reports: {
    view: ['report:read'],
  },
  access_control: {
    view: ['user:read', 'access_control:read'],
    create: ['user:create', 'access_control:create'],
    edit: ['user:update', 'access_control:update'],
  },
};

export function convertBackendPermissionsToActions(
  permissionCodes: string[],
): Record<string, Partial<Record<PermissionAction, boolean>>> {
  const permSet = new Set(permissionCodes);
  const actions: Record<string, Partial<Record<PermissionAction, boolean>>> = {};

  ADMIN_MODULE_SPECS.forEach((mod) => {
    actions[mod.moduleId] = {};
    const moduleMappings = MODULE_ACTION_TO_BACKEND_PERMS[mod.moduleId] || {};

    mod.supportedActions.forEach((act) => {
      const neededPerms = moduleMappings[act] || [];
      actions[mod.moduleId][act] = neededPerms.length > 0 && neededPerms.some((code) => permSet.has(code));
    });
  });

  return actions;
}

export function convertActionsToBackendPermissions(
  actions: Record<string, Partial<Record<PermissionAction, boolean>>>,
): string[] {
  const result = new Set<string>();

  Object.entries(actions).forEach(([moduleId, actMap]) => {
    const moduleMappings = MODULE_ACTION_TO_BACKEND_PERMS[moduleId] || {};
    Object.entries(actMap || {}).forEach(([act, isChecked]) => {
      if (isChecked) {
        const codes = moduleMappings[act as PermissionAction] || [];
        codes.forEach((code) => result.add(code));
      }
    });
  });

  return Array.from(result);
}
