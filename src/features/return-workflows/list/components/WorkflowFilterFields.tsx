import { isDocumentKindVisible } from '@config/salesVisibility';
import { Form, Select } from '@shared/ui';
import { RecordPicker } from '../../RecordPicker';
import { type Resource } from '../../workflow-ui';

export function WorkflowFilterFields({ resource, section }: { resource: Resource; section: 'primary' | 'advanced' }) {
  return <>
          {resource === 'supplier-returns' && section === 'primary' && (
            <Form.Item name="supplierId" label="NCC">
              <RecordPicker kind="suppliers" title="Nhà cung cấp" />
            </Form.Item>
          )}
          {resource === 'defects' && section === 'primary' && (
            <>
              <Form.Item name="sourceKind" label="Nguồn">
                <Select
                  allowClear
                  className="min-w-40"
                  options={['RECEIPT', 'ISSUE', 'STOCKTAKE', 'TRANSFER', 'CUSTOMER_RETURN', 'MANUAL'].map(
                    (x, i) => ({
                      value: x,
                      label: ['Nhập', 'Xuất', 'Kiểm kê', 'Điều chuyển', 'Khách trả', 'Tại kho'][i],
                    })
                  ).filter(option => isDocumentKindVisible(option.value))}
                />
              </Form.Item>
            </>
          )}
          {resource === 'defects' && section === 'advanced' && (
            <>
              {/* Lot and location pickers live under "Bộ lọc khác" so the list is visible without scrolling (25/11/2026). */}
              <Form.Item name="lotId" label="Lô">
                <RecordPicker kind="lots" title="Lô hàng" />
              </Form.Item>
              <Form.Item name="locationId" label="Vị trí">
                <RecordPicker kind="locations" title="Vị trí kho" />
              </Form.Item>
              <Form.Item name="ownerPartyId" label="Chủ sở hữu">
                <RecordPicker kind="parties" title="Chủ hàng" />
              </Form.Item>
              <Form.Item name="hasEvidence" label="Chứng cứ">
                <Select
                  allowClear
                  className="min-w-28"
                  options={[
                    { value: 'yes', label: 'Có' },
                    { value: 'no', label: 'Chưa có' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="unresolvedOnly" label="Lượng tồn đọng">
                <Select
                  allowClear
                  className="min-w-32"
                  options={[
                    { value: 'yes', label: 'Chưa xử lý hết' },
                    { value: 'no', label: 'Đã xử lý hết' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="disposition" label="Hướng xử lý">
                <Select
                  allowClear
                  className="min-w-36"
                  options={['RELEASE', 'REGRADE', 'SCRAP', 'RETURN_SUPPLIER'].map((x, i) => ({
                    value: x,
                    label: ['Giải phóng', 'Đổi phẩm cấp', 'Hủy', 'Trả NCC'][i],
                  }))}
                />
              </Form.Item>
            </>
          )}

  </>;
}
