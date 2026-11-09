import React from 'react';
import { Alert, Input, Select, Table, Tag } from '@shared/ui';
import {
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_CONDITION_LABELS,
  PROPOSED_HANDLING_LABELS,
  type CustomerReturnCondition,
  type CustomerReturnLineItem,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

export interface CustomerReturnLinesDetailTableProps {
  items: CustomerReturnLineItem[];
  isWarehouseEditMode: boolean;
  validationError?: string | null;
  onUpdateReceivedBoxes: (lineId: string, boxes: number) => void;
  onUpdateReceivedLoosePieces: (lineId: string, loose: number) => void;
  onUpdateCondition: (lineId: string, condition: CustomerReturnCondition) => void;
  onUpdateAssessment: (lineId: string, updates: Partial<CustomerReturnLineItem>) => void;
  onUpdateWarehouseNotes: (lineId: string, notes: string) => void;
}

export const CustomerReturnLinesDetailTable: React.FC<CustomerReturnLinesDetailTableProps> = React.memo(({
  items,
  isWarehouseEditMode,
  validationError,
  onUpdateReceivedBoxes,
  onUpdateReceivedLoosePieces,
  onUpdateCondition,
  onUpdateAssessment,
  onUpdateWarehouseNotes,
}) => {
  // Compute totals
  const totalSalesBoxes = items.reduce((acc, it) => acc + (it.totalReturnBoxes || 0), 0);
  const totalSalesSqm = items.reduce((acc, it) => acc + (it.totalReturnSqm || 0), 0);
  const totalSalesAmount = items.reduce((acc, it) => acc + (it.totalAmount || 0), 0);

  const totalRecBoxes = items.reduce((acc, it) => acc + (it.totalReceivedBoxes ?? it.totalReturnBoxes ?? 0), 0);
  const totalRecSqm = items.reduce((acc, it) => acc + (it.totalReceivedSqm ?? it.totalReturnSqm ?? 0), 0);
  const totalRecAmount = items.reduce((acc, it) => acc + (it.actualTotalAmount ?? it.totalAmount ?? 0), 0);

  const columns = isWarehouseEditMode
    ? [
        {
          title: '#',
          key: 'index',
          width: 48,
          align: 'center' as const,
          render: (_: unknown, __: CustomerReturnLineItem, idx: number) => idx + 1,
        },
        {
          title: 'Sản phẩm & Lô xuất',
          key: 'product',
          width: 250,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-1'>
              <div className='font-semibold text-gray-900 text-xs'>{record.productName}</div>
              <div className='text-[11px] text-gray-500 font-mono'>{record.productSku} • {record.brand}</div>
              <div className='flex items-center gap-1.5 flex-wrap pt-0.5'>
                <Tag color='blue' className='text-[10px] m-0'>
                  {record.lotNumber || 'Chưa gán lô'}
                </Tag>
                {record.lotTone && (
                  <Tag className='text-[10px] m-0'>{record.lotTone}</Tag>
                )}
              </div>
              <div className='text-[10px] text-gray-400'>
                {record.piecesPerBox} viên/hộp • {record.sqmPerBox} m²/hộp • {formatCurrency(record.unitPrice)}/m²
              </div>
            </div>
          ),
        },
        {
          title: 'SL Sales ghi',
          key: 'salesQty',
          width: 160,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-1 text-xs'>
              <div className='font-semibold text-gray-800'>
                {record.returnBoxes} hộp
                {record.returnLoosePieces > 0 ? ` + ${record.returnLoosePieces} viên` : ''}
              </div>
              <div className='text-[11px] text-gray-500'>
                Quy đổi: <span className='font-medium text-gray-700'>{record.totalReturnBoxes} hộp</span> ({record.totalReturnSqm} m²)
              </div>
              <div className='text-[10px] text-purple-700 font-medium'>
                Lý do: {CUSTOMER_RETURN_REASON_LABELS[record.reason] || record.reason}
              </div>
              <div className='text-[10px] text-gray-400'>
                Đề xuất: {PROPOSED_HANDLING_LABELS[record.proposedHandling] || record.proposedHandling}
              </div>
            </div>
          ),
        },
        {
          title: (
            <div>
              <span>SL Thực nhận (Kho)</span>
              <span className='text-[10px] text-red-500 block font-normal'>≤ SL Sales ghi</span>
            </div>
          ),
          key: 'receivedQty',
          width: 190,
          render: (_: unknown, record: CustomerReturnLineItem) => {
            const hasDiscrepancy = (record.differenceBoxes || 0) < 0;
            return (
              <div className='space-y-1.5'>
                <div className='grid grid-cols-2 gap-1.5'>
                  <div>
                    <span className='text-[10px] text-gray-500 block'>Hộp nguyên</span>
                    <Input
                      type='number'
                      min={0}
                      max={record.returnBoxes}
                      value={record.receivedBoxes ?? 0}
                      onChange={(e) =>
                        onUpdateReceivedBoxes(
                          record.id,
                          Math.max(0, parseInt(e.target.value, 10) || 0),
                        )
                      }
                      className='h-8! text-xs font-semibold'
                      aria-label={`Thực nhận hộp ${record.productSku}`}
                    />
                  </div>
                  <div>
                    <span className='text-[10px] text-gray-500 block'>
                      Viên lẻ (&lt;{record.piecesPerBox})
                    </span>
                    <Input
                      type='number'
                      min={0}
                      max={Math.max(0, record.piecesPerBox - 1)}
                      value={record.receivedLoosePieces ?? 0}
                      onChange={(e) =>
                        onUpdateReceivedLoosePieces(
                          record.id,
                          Math.max(0, parseInt(e.target.value, 10) || 0),
                        )
                      }
                      className='h-8! text-xs font-semibold'
                      aria-label={`Thực nhận viên lẻ ${record.productSku}`}
                    />
                  </div>
                </div>
                <div className='text-[11px] text-gray-600 flex items-center justify-between'>
                  <span>
                    Tổng: <strong>{record.totalReceivedBoxes ?? 0} hộp</strong> (
                    {record.totalReceivedSqm ?? 0} m²)
                  </span>
                  {hasDiscrepancy && (
                    <Tag color='error' className='text-[10px] m-0 font-medium'>
                      Thiếu {Math.abs(record.differenceBoxes || 0)} hộp
                    </Tag>
                  )}
                </div>
              </div>
            );
          },
        },
        {
          title: 'Tình trạng thực tế',
          key: 'actualCondition',
          width: 170,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <Select
              value={record.actualCondition || 'intact_unopened'}
              onChange={(val) => onUpdateCondition(record.id, val as CustomerReturnCondition)}
              className='w-full text-xs'
              options={[
                { value: 'intact_unopened', label: 'Còn tốt – nguyên hộp' },
                { value: 'intact_opened', label: 'Còn tốt – hộp đã mở' },
                { value: 'damaged', label: 'Hư hỏng (vỡ, mẻ, lỗi)' },
                { value: 'needs_inspection', label: 'Cần kiểm tra' },
              ]}
            />
          ),
        },
        {
          title: 'Điều kiện kiểm tra D6',
          key: 'eligibility',
          width: 310,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-1.5'>
              <Select
                value={record.installationStatus || 'UNKNOWN'}
                onChange={(value) => onUpdateAssessment(record.id, { installationStatus: value as CustomerReturnLineItem['installationStatus'] })}
                className='w-full text-xs'
                aria-label={`Trạng thái thi công ${record.productSku}`}
                options={[
                  { value: 'UNUSED', label: 'Chưa thi công' },
                  { value: 'INSTALLED', label: 'Đã thi công' },
                  { value: 'UNKNOWN', label: 'Chưa xác minh' },
                ]}
              />
              <Select
                value={record.damageCause || 'UNKNOWN'}
                onChange={(value) => onUpdateAssessment(record.id, { damageCause: value as CustomerReturnLineItem['damageCause'] })}
                className='w-full text-xs'
                aria-label={`Nguyên nhân hư hỏng ${record.productSku}`}
                options={[
                  { value: 'NONE', label: 'Không hư hỏng' },
                  { value: 'CUSTOMER', label: 'Do khách hàng' },
                  { value: 'SUPPLIER', label: 'Do nhà cung cấp' },
                  { value: 'OTHER', label: 'Nguyên nhân khác' },
                  { value: 'UNKNOWN', label: 'Chưa xác minh' },
                ]}
              />
              <Select
                value={record.deadlineStatus || 'UNKNOWN'}
                onChange={(value) => onUpdateAssessment(record.id, { deadlineStatus: value as CustomerReturnLineItem['deadlineStatus'] })}
                className='w-full text-xs'
                aria-label={`Thời hạn đổi trả ${record.productSku}`}
                options={[
                  { value: 'WITHIN', label: 'Trong thời hạn đã xác minh' },
                  { value: 'EXCEEDED', label: 'Quá hạn đã xác minh' },
                  { value: 'NOT_APPLICABLE', label: 'Không áp dụng' },
                  { value: 'UNKNOWN', label: 'Chưa xác minh điều khoản' },
                ]}
              />
              {record.deadlineStatus && record.deadlineStatus !== 'UNKNOWN' && (
                <Input
                  value={record.deadlineReference || ''}
                  onChange={(event) => onUpdateAssessment(record.id, { deadlineReference: event.target.value })}
                  placeholder='Dẫn chiếu điều khoản / chứng cứ'
                  aria-label={`Dẫn chiếu thời hạn ${record.productSku}`}
                  className='text-xs'
                />
              )}
              <Input
                value={record.assessmentReason || ''}
                onChange={(event) => onUpdateAssessment(record.id, { assessmentReason: event.target.value })}
                placeholder='Lý do và ghi nhận kiểm tra *'
                aria-label={`Lý do kiểm tra ${record.productSku}`}
                className='text-xs'
              />
              <Tag color={record.eligibilityStatus === 'INELIGIBLE' ? 'error' : record.eligibilityStatus === 'CASE_REVIEW' ? 'success' : 'warning'}>
                {record.eligibilityStatus || 'PENDING'}
              </Tag>
            </div>
          ),
        },
        {
          title: 'Đề xuất Sales',
          key: 'finalHandling',
          width: 170,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <span className='text-xs'>{PROPOSED_HANDLING_LABELS[record.proposedHandling]}</span>
          ),
        },
        {
          title: 'Vị trí hàng',
          key: 'location',
          width: 200,
          render: () => <span className='text-xs text-gray-500'>Chờ bước nhập kho có quyết định</span>,
        },
        {
          title: 'Thành tiền',
          key: 'amount',
          width: 140,
          align: 'right' as const,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='text-right'>
              <div className='font-bold text-gray-900 text-xs'>
                {formatCurrency(record.actualTotalAmount ?? record.totalAmount)}
              </div>
              <div className='text-[10px] text-gray-400'>
                = {(record.totalReceivedSqm ?? 0).toFixed(2)} m² × {formatCurrency(record.unitPrice)}
              </div>
            </div>
          ),
        },
        {
          title: 'Ghi chú kho',
          key: 'warehouseNotes',
          width: 160,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <Input
              value={record.warehouseNotes || ''}
              onChange={(e) => onUpdateWarehouseNotes(record.id, e.target.value)}
              placeholder='Ghi chú dòng...'
              className='text-xs'
            />
          ),
        },
      ]
    : [
        {
          title: '#',
          key: 'index',
          width: 48,
          align: 'center' as const,
          render: (_: unknown, __: CustomerReturnLineItem, idx: number) => idx + 1,
        },
        {
          title: 'Sản phẩm & Lô hàng',
          key: 'product',
          width: 250,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-1'>
              <div className='font-semibold text-gray-900 text-xs'>{record.productName}</div>
              <div className='text-[11px] text-gray-500 font-mono'>{record.productSku} • {record.brand}</div>
              <div className='flex items-center gap-1.5 flex-wrap pt-0.5'>
                <Tag color='blue' className='text-[10px] m-0'>
                  {record.lotNumber || 'Chưa gán lô'}
                </Tag>
                {record.lotTone && (
                  <Tag className='text-[10px] m-0'>{record.lotTone}</Tag>
                )}
              </div>
              <div className='text-[10px] text-gray-400'>
                {record.piecesPerBox} viên/hộp • {record.sqmPerBox} m²/hộp
              </div>
            </div>
          ),
        },
        {
          title: 'Đơn giá bán',
          key: 'unitPrice',
          width: 110,
          align: 'right' as const,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='text-right font-medium text-xs text-gray-700'>
              {formatCurrency(record.unitPrice)}/m²
            </div>
          ),
        },
        {
          title: 'SL Sales ghi',
          key: 'salesQty',
          width: 160,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-0.5 text-xs'>
              <div className='font-semibold text-gray-800'>
                {record.returnBoxes} hộp
                {record.returnLoosePieces > 0 ? ` + ${record.returnLoosePieces} viên` : ''}
              </div>
              <div className='text-[11px] text-gray-500'>
                Tổng: <span className='font-medium'>{record.totalReturnBoxes} hộp</span> ({record.totalReturnSqm} m²)
              </div>
              <div className='text-[10px] text-purple-700'>
                Lý do: {CUSTOMER_RETURN_REASON_LABELS[record.reason] || record.reason}
              </div>
            </div>
          ),
        },
        {
          title: 'SL Thực nhận',
          key: 'receivedQty',
          width: 170,
          render: (_: unknown, record: CustomerReturnLineItem) => {
            const hasRec = record.receivedBoxes !== undefined;
            const diff = record.differenceBoxes || 0;
            if (!hasRec) {
              return <span className='text-xs text-gray-400 italic'>Chưa xác nhận</span>;
            }
            return (
              <div className='space-y-0.5 text-xs'>
                <div className='font-bold text-gray-900'>
                  {record.receivedBoxes ?? 0} hộp
                  {(record.receivedLoosePieces ?? 0) > 0 ? ` + ${record.receivedLoosePieces} viên` : ''}
                </div>
                <div className='text-[11px] text-gray-500'>
                  Tổng: <span className='font-medium'>{record.totalReceivedBoxes} hộp</span> ({record.totalReceivedSqm} m²)
                </div>
                {diff < 0 ? (
                  <Tag color='error' className='text-[10px] m-0 font-medium'>
                    Thiếu {Math.abs(diff)} hộp so với Sales
                  </Tag>
                ) : (
                  <Tag color='success' className='text-[10px] m-0'>
                    Nhận đủ
                  </Tag>
                )}
              </div>
            );
          },
        },
        {
          title: 'Tình trạng hàng',
          key: 'condition',
          width: 160,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='space-y-1 text-xs'>
              <div className='text-[11px] text-gray-500'>
                Sales ghi: <span className='font-medium text-gray-800'>{CUSTOMER_RETURN_CONDITION_LABELS[record.condition]}</span>
              </div>
              {record.actualCondition ? (
                <div className='text-[11px] text-blue-700'>
                  Kho xác nhận: <strong>{CUSTOMER_RETURN_CONDITION_LABELS[record.actualCondition]}</strong>
                </div>
              ) : (
                <div className='text-[11px] text-gray-400 italic'>Kho chưa kiểm</div>
              )}
            </div>
          ),
        },
        {
          title: 'Đề xuất Sales',
          key: 'handling',
          width: 190,
          render: (_: unknown, record: CustomerReturnLineItem) => {
            return (
              <span className='text-xs'>{PROPOSED_HANDLING_LABELS[record.proposedHandling] || record.proposedHandling}</span>
            );
          },
        },
        {
          title: 'Giá trị (Thành tiền)',
          key: 'amount',
          width: 140,
          align: 'right' as const,
          render: (_: unknown, record: CustomerReturnLineItem) => (
            <div className='text-right'>
              <div className='font-bold text-gray-900 text-xs'>
                {formatCurrency(record.actualTotalAmount ?? record.totalAmount)}
              </div>
              <div className='text-[10px] text-gray-400'>
                = {(record.totalReceivedSqm ?? record.totalReturnSqm).toFixed(2)} m² × {formatCurrency(record.unitPrice)}
              </div>
            </div>
          ),
        },
      ];

  return (
    <div className='w-full space-y-4'>
      {validationError && (
        <Alert
          type='error'
          showIcon
          icon={<ExclamationCircleOutlined />}
          message={validationError}
        />
      )}

      <div className='rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden'>
        <div className='p-4 border-b border-gray-100 flex items-center justify-between'>
          <div>
            <h3 className='text-sm font-bold text-[#11025e] uppercase tracking-wide'>
              Chi Tiết Từng Dòng Hàng Khách Trả ({items.length} mặt hàng)
            </h3>
            <p className='text-xs text-gray-500 mt-0.5'>
              {isWarehouseEditMode
                ? 'Thủ kho ghi nhận số lượng, tình trạng và điều kiện D6; tồn cửa hàng chưa thay đổi ở bước này'
                : 'Thông tin chi tiết quy cách, số lượng, tình trạng và giá trị gạch khách trả'}
            </p>
          </div>
          {isWarehouseEditMode && (
            <span className='text-xs font-semibold px-2.5 py-1 bg-amber-50 text-amber-700 rounded-md border border-amber-200'>
              Chế độ kiểm tra Warehouse
            </span>
          )}
        </div>

        <Table
          dataSource={items}
          columns={columns}
          rowKey='id'
          pagination={false}
          scroll={{ x: 1100 }}
          size='small'
        />

        {/* Bảng tổng kết số lượng và giá trị */}
        <div className='p-4 bg-gray-50 border-t border-gray-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
          <div className='bg-white p-3 rounded border border-gray-200'>
            <span className='text-xs text-gray-500 block'>Tổng SL Sales ghi:</span>
            <span className='text-sm font-bold text-gray-800'>
              {totalSalesBoxes.toFixed(2)} hộp ({totalSalesSqm.toFixed(2)} m²)
            </span>
            <div className='text-xs text-gray-500 mt-0.5'>
              Trị giá ghi nhận: <strong>{formatCurrency(totalSalesAmount)}</strong>
            </div>
          </div>

          <div className='bg-white p-3 rounded border border-gray-200'>
            <span className='text-xs text-gray-500 block'>Tổng SL Thực nhận:</span>
            <span className='text-sm font-bold text-[#11025e]'>
              {totalRecBoxes.toFixed(2)} hộp ({totalRecSqm.toFixed(2)} m²)
            </span>
            <div className='text-xs text-gray-500 mt-0.5'>
              Trị giá thực nhận: <strong>{formatCurrency(totalRecAmount)}</strong>
            </div>
          </div>

          <div className='bg-white p-3 rounded border border-gray-200'>
            <span className='text-xs text-gray-500 block'>Chênh lệch (Nhận - Ghi):</span>
            {totalRecBoxes < totalSalesBoxes ? (
              <div className='flex items-center gap-1.5 text-xs text-red-600 font-bold'>
                <WarningOutlined />
                <span>Thiếu {(totalSalesBoxes - totalRecBoxes).toFixed(2)} hộp</span>
              </div>
            ) : (
              <div className='flex items-center gap-1.5 text-xs text-green-600 font-bold'>
                <CheckCircleOutlined />
                <span>Không có chênh lệch thiếu</span>
              </div>
            )}
            <div className='text-[11px] text-gray-400 mt-0.5'>
              Giá trị chênh: {formatCurrency(totalRecAmount - totalSalesAmount)}
            </div>
          </div>

          <div className='bg-white p-3 rounded border border-gray-200 flex flex-col justify-center'>
            <span className='text-xs text-gray-500 block'>Giá trị thực nhận (tham khảo):</span>
            <span className='text-base font-extrabold text-[#11025e]'>
              {formatCurrency(totalRecAmount)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});


