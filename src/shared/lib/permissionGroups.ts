/** Vietnamese labels for permission modules (`<module>:<action>` codes). */
export const PERMISSION_GROUP_NAMES: Record<string, string> = {
  user: 'Tài khoản', access_control: 'Vai trò và phân quyền', product: 'Sản phẩm',
  product_lot: 'Lô hàng', warehouse_location: 'Kho và vị trí', inventory: 'Tồn kho',
  stock_movement: 'Lịch sử tồn kho', stock_transfer: 'Chuyển kho', stock_relocation: 'Chuyển vị trí',
  supplier: 'Nhà cung cấp', customer: 'Khách hàng', purchase_order: 'Đơn mua hàng',
  replenishment_request: 'Đề nghị bổ sung hàng', sales_order: 'Yêu cầu mua hàng của khách',
  goods_receipt_inspection: 'Kiểm nhận và nhập hàng',
  issue_request: 'Đề nghị xuất kho', outbound_delivery: 'Lệnh giao hàng', picking_task: 'Soạn hàng',
  goods_issue: 'Xuất hàng', customer_return: 'Khách trả hàng', supplier_return: 'Trả nhà cung cấp',
  defect: 'Hàng lỗi', stocktake: 'Kiểm kê', stock_adjustment: 'Điều chỉnh tồn', report: 'Báo cáo',
  delivery_confirmation: 'Xác nhận giao hàng', payment_confirmation: 'Xác nhận thanh toán',
  external_reference: 'Chứng từ ngoài', fulfilment_option: 'Phương án giao hàng',
  purchase_custody: 'Hàng giữ hộ', uom: 'Đơn vị tính', conversion: 'Quy đổi', warehouse_layout_function: 'Chức năng khu vực Kho 3D',
  dashboard: 'Bảng điều hành', audit_log: 'Nhật ký hệ thống',
  api_catalogue: 'Danh mục API', system_monitor: 'Giám sát máy chủ', system_setting: 'Cấu hình hệ thống', notification: 'Thông báo', opening_stock: 'Tồn đầu kỳ',
};
