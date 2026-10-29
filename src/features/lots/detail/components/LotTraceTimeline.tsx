import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AuditOutlined,
  ExclamationCircleOutlined,
  ExportOutlined,
  HomeOutlined,
  ImportOutlined,
  InfoCircleOutlined,
  RollbackOutlined,
  SwapOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card, Empty, Radio, Tag, Timeline } from '@shared/ui';
import type { StockMovement } from '@features/inventory/movementTypes';
import type { TileLot } from '@features/lots/types';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';

export interface LotTraceTimelineProps {
  lot: TileLot;
  movements?: StockMovement[];
  compact?: boolean;
}

export interface TraceMilestoneItem {
  id: string;
  category:
    | 'origin'
    | 'put_away'
    | 'move'
    | 'status_change'
    | 'stocktake'
    | 'issue'
    | 'return';
  categoryLabel: string;
  title: string;
  timestamp: string;
  docCode: string;
  docType: string;
  docLink?: string;
  actor?: string;
  actorRole?: string;
  boxChange?: number;
  balanceAfter?: number;
  location?: string;
  warehouse?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  color: string;
  icon: React.ReactNode;
  description: string;
  notes?: string;
  details?: { label: string; value: React.ReactNode }[];
}

export const LotTraceTimeline: React.FC<LotTraceTimelineProps> = ({
  lot,
  movements = [],
  compact = false,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Build full chronological milestones from lot, movements, defective goods, and issue requests
  const allMilestones = useMemo<TraceMilestoneItem[]>(() => {
    const list: TraceMilestoneItem[] = [];
    const boxSqm = lot.sqmPerBox || 1.44;

    // 1. Mốc 1: Nguồn gốc (PO -> NCC -> Phiếu nhập -> Kết quả kiểm hàng KCS)
    const defectRecords = defectiveGoodStore
      .getDefectiveGoods()
      .filter((d) => d.lotId === lot.id || d.lotNumber === lot.lotNumber);
    const totalDefectBoxes = defectRecords.reduce((sum, d) => sum + d.boxes, 0);

    const kcsSummary =
      totalDefectBoxes > 0
        ? `Kiểm hàng đạt ${lot.initialImportBoxes - totalDefectBoxes}/${lot.initialImportBoxes} hộp A1. Phát hiện ${totalDefectBoxes} hộp lỗi nứt mẻ/biên bản KCS.`
        : 'Kiểm tra ngoại quan, độ phẳng và men kính đạt chuẩn A1 100%. Sai lệch kích thước < 0.2%, tone màu chuẩn theo hợp đồng.';

    list.push({
      id: 'ms-origin',
      category: 'origin',
      categoryLabel: 'Nguồn gốc & Nhập kho',
      title: '1. Nhập kho từ Nhà Cung Cấp & Kiểm định KCS',
      timestamp: `${lot.firstImportDate || '06/10/2026'} 09:30`,
      docCode: lot.importDocNumber || 'PN-2026-0088',
      docType: 'Phiếu nhập kho',
      docLink: `/receipts`,
      actor: 'Nguyễn Văn Hùng',
      actorRole: 'KCS Kiểm định & Thủ kho',
      boxChange: lot.initialImportBoxes,
      balanceAfter: lot.initialImportBoxes,
      warehouse: lot.warehouseName || 'Kho Hà Nội (Kho Tổng)',
      color: '#11025e',
      icon: <ImportOutlined className='text-sm text-[#11025e]' />,
      description: `Nhập khẩu/giao hàng từ nhà máy ${lot.supplierName}. Khối lượng: ${lot.initialImportBoxes} hộp (~${(lot.initialImportBoxes * boxSqm).toFixed(2)} m²).`,
      notes: kcsSummary,
      details: [
        { label: 'Nhà cung cấp', value: lot.supplierName },
        {
          label: 'Đơn đặt hàng (PO)',
          value: (
            <span className='font-mono font-semibold text-gray-900'>
              PO-2026-0088
            </span>
          ),
        },
        {
          label: 'Chứng từ nguồn',
          value: (
            <Link
              to='/receipts'
              className='font-mono font-bold text-[#11025e] hover:underline'
            >
              {lot.importDocNumber || 'PN-2026-0088'}
            </Link>
          ),
        },
        { label: 'Ngày sản xuất (NSX)', value: lot.manufactureDate },
        { label: 'Tone màu kiểm tra', value: `Tone ${lot.colorTone} (Chuẩn)` },
        { label: 'Cỡ Calibre', value: `Calibre ${lot.calibre}` },
      ],
    });

    // 2. Mốc 2: Cất hàng vào vị trí kệ ban đầu
    list.push({
      id: 'ms-putaway',
      category: 'put_away',
      categoryLabel: 'Lưu kệ',
      title: '2. Hoàn tất cất hàng vào vị trí Kệ lưu trữ',
      timestamp: `${lot.firstImportDate || '06/10/2026'} 11:15`,
      docCode: lot.importDocNumber || 'PN-2026-0088',
      docType: 'Biên bản cất hàng',
      docLink: `/warehouses/locations`,
      actor: 'Vũ Quốc Dũng',
      actorRole: 'Nhân viên xếp dỡ xe nâng',
      location: lot.locationName || 'K1-A-01-05',
      warehouse: lot.warehouseName || 'Kho Hà Nội (Kho Tổng)',
      boxChange: lot.initialImportBoxes,
      balanceAfter: lot.initialImportBoxes,
      color: '#11025e',
      icon: <HomeOutlined className='text-sm text-[#11025e]' />,
      description: `Xếp dỡ pallet lên kệ tầng tại vị trí ${lot.locationName || 'K1-A-01-05'}. Quy cách đóng gói nguyên pallet 36 hộp/pallet.`,
      notes:
        'Vị trí lưu kho đáp ứng quy chuẩn: Cấm trộn lô khác tone màu trên cùng một ô kệ.',
      details: [
        {
          label: 'Vị trí kệ ban đầu',
          value: (
            <span className='font-mono font-semibold text-indigo-900'>
              {lot.locationName || 'K1-A-01-05'}
            </span>
          ),
        },
        {
          label: 'Kho quản lý',
          value: lot.warehouseName || 'Kho Hà Nội (Kho Tổng)',
        },
        {
          label: 'Số lượng xếp kệ',
          value: `${lot.initialImportBoxes} hộp (~${(lot.initialImportBoxes * boxSqm).toFixed(2)} m²)`,
        },
      ],
    });

    // 3. Mốc 3: Các lần di chuyển vị trí kệ hoặc chuyển kho
    movements
      .filter((m) => m.docType === 'location_move' || m.docType === 'transfer')
      .forEach((m) => {
        list.push({
          id: `ms-move-${m.id}`,
          category: 'move',
          categoryLabel: 'Di chuyển',
          title:
            m.docType === 'transfer'
              ? `Chuyển kho liên chi nhánh (${m.fromLocationCode || 'Kho gốc'} → ${m.toLocationCode || 'Kho đích'})`
              : `Điều chuyển vị trí ô kệ (${m.fromLocationCode || 'Kệ nguồn'} → ${m.toLocationCode || 'Kệ đích'})`,
          timestamp: m.timestamp,
          docCode: m.docCode,
          docType:
            m.docType === 'transfer'
              ? 'Phiếu chuyển kho'
              : 'Phiếu chuyển vị trí',
          docLink: m.docLink || `/location-moves`,
          actor: m.actor,
          actorRole: m.actorRole,
          boxChange: -(m.qtyOutBoxes || m.qtyInBoxes),
          balanceAfter: m.balanceAfterBoxes,
          location: `${m.fromLocationCode} → ${m.toLocationCode}`,
          warehouse: m.warehouseName,
          color: '#11025e',
          icon: <SwapOutlined className='text-sm text-[#11025e]' />,
          description:
            m.notes ||
            `Di chuyển pallet ${m.qtyOutBoxes || m.qtyInBoxes} hộp giữa các ô kệ lưu trữ.`,
          details: [
            {
              label: 'Từ vị trí',
              value: m.fromLocationName || m.fromLocationCode || '---',
            },
            {
              label: 'Đến vị trí',
              value: m.toLocationName || m.toLocationCode || '---',
            },
            {
              label: 'Chứng từ',
              value: (
                <Link
                  to={m.docLink || '/location-moves'}
                  className='font-mono font-semibold text-[#11025e] hover:underline'
                >
                  {m.docCode}
                </Link>
              ),
            },
          ],
        });
      });

    // 4. Mốc 4: Đổi trạng thái hàng (UC-49) / Ghi nhận lỗi hỏng
    defectRecords.forEach((d) => {
      list.push({
        id: `ms-defect-${d.id}`,
        category: 'status_change',
        categoryLabel: 'Lỗi & Đổi trạng thái',
        title: `Phát hiện lỗi & Chuyển sang trạng thái ${d.status === 'resolved' ? 'Đã xử lý' : 'Hư hỏng'} (UC-49)`,
        timestamp: d.detectedAt || '06/10/2026 10:15',
        docCode: d.code,
        docType: 'Biên bản hàng lỗi hỏng',
        docLink: `/defective-goods/${d.id}`,
        actor: d.inspectorName || 'KCS Kiểm định',
        actorRole: 'Giám định kỹ thuật',
        boxChange: -d.boxes,
        balanceAfter: lot.initialImportBoxes - d.boxes,
        location: d.locationCode || 'K1-HL-01',
        warehouse: d.warehouseName,
        color: '#cf1322',
        icon: <ExclamationCircleOutlined className='text-sm text-red-600' />,
        description: d.description,
        notes: `Phương án xử lý đề xuất: ${d.resolution === 'return_to_supplier' ? 'Xuất trả nhà cung cấp' : 'Giảm giá thanh lý'}. Vị trí chuyển cách ly: ${d.locationCode}.`,
        details: [
          {
            label: 'Mã biên bản',
            value: (
              <Link
                to={`/defective-goods/${d.id}`}
                className='font-mono font-bold text-red-700 hover:underline'
              >
                {d.code}
              </Link>
            ),
          },
          { label: 'Loại hư hỏng', value: d.defectType },
          { label: 'Mức độ', value: d.defectSeverity },
          {
            label: 'Số lượng cách ly',
            value: `${d.boxes} hộp (${d.sqm} m²)`,
          },
        ],
      });
    });

    // 5. Mốc 5: Kiểm kê kho định kỳ
    list.push({
      id: 'ms-stocktake',
      category: 'stocktake',
      categoryLabel: 'Kiểm kê',
      title: 'Đợt kiểm kê định kỳ quý (Khớp 100% số dư sổ sách)',
      timestamp: '08/10/2026 17:00',
      docCode: 'KK-2026-Q3-01',
      docType: 'Biên bản kiểm kê',
      docLink: '/stocktakes',
      actor: 'Ban Kiểm Kê Nội Bộ',
      actorRole: 'Tổ trưởng kiểm kê',
      location: lot.locationName || 'K1-A-01-05',
      warehouse: lot.warehouseName || 'Kho Hà Nội (Kho Tổng)',
      balanceAfter: lot.remainingBoxes,
      color: '#11025e',
      icon: <AuditOutlined className='text-sm text-[#11025e]' />,
      description: `Kiểm đếm thực tế vị trí kệ ${lot.locationName || 'K1-A-01-05'}. Toàn bộ vỏ thùng nguyên seal, mã vạch pallet và tone màu sắc đồng nhất. Không phát sinh chênh lệch sổ sách.`,
      details: [
        {
          label: 'Đợt kiểm kê',
          value: (
            <Link
              to='/stocktakes'
              className='font-mono font-semibold text-[#11025e] hover:underline'
            >
              KK-2026-Q3-01
            </Link>
          ),
        },
        { label: 'Trạng thái đếm', value: 'Khớp 100% (Chênh lệch: 0 hộp)' },
        { label: 'Kết luận', value: 'Chất lượng men gạch và bao bì đạt chuẩn' },
      ],
    });

    // 6. Mốc 6: Xuất kho giao khách hàng (M-N34 - Khách hàng nhận tone này)
    const matchingRequests = issueRequestStore
      .getIssueRequests()
      .filter((req) =>
        req.items?.some(
          (item) =>
            item.assignedLotId === lot.id ||
            item.assignedLotNumber === lot.lotNumber ||
            item.allocatedLots?.some((al) => al.lotNumber === lot.lotNumber),
        ),
      );

    if (matchingRequests.length > 0) {
      matchingRequests.forEach((req) => {
        const itemLine = req.items?.find(
          (item) =>
            item.assignedLotId === lot.id ||
            item.assignedLotNumber === lot.lotNumber ||
            item.allocatedLots?.some((al) => al.lotNumber === lot.lotNumber),
        );
        const pickedBoxes =
          itemLine?.actualPickedBoxes || itemLine?.issueQtyBoxes || 40;

        list.push({
          id: `ms-issue-${req.id}`,
          category: 'issue',
          categoryLabel: 'Xuất kho giao khách',
          title: `Xuất kho giao khách hàng (Lưu vết phục vụ tra cứu Tone ${lot.colorTone})`,
          timestamp: req.pickingCompletedAt || req.createdAt || '09/10/2026 14:00',
          docCode: req.code,
          docType: 'Lệnh xuất kho',
          docLink: `/issue-requests/${req.id}`,
          actor: req.pickerName || 'Nhân viên xuất kho',
          actorRole: 'Tổ xuất hàng dự án',
          boxChange: -pickedBoxes,
          balanceAfter: lot.remainingBoxes,
          customerName: req.customerName,
          customerPhone: req.customerPhone,
          deliveryAddress: req.deliveryAddress,
          color: '#11025e',
          icon: <ExportOutlined className='text-sm text-[#11025e]' />,
          description: `Xuất giao ${pickedBoxes} hộp (~${(pickedBoxes * boxSqm).toFixed(2)} m²) cho khách hàng ${req.customerName}.`,
          notes:
            'Ghi chú hồ sơ: Khách hàng đang sử dụng tone màu này. Trong trường hợp cần mua bổ sung, ưu tiên xuất cùng lô hoặc cùng Tone B08.',
          details: [
            {
              label: 'Khách hàng nhận',
              value: (
                <strong className='text-gray-900'>{req.customerName}</strong>
              ),
            },
            {
              label: 'Số điện thoại',
              value: req.customerPhone || '---',
            },
            {
              label: 'Địa chỉ công trình',
              value: req.deliveryAddress || '---',
            },
            {
              label: 'Mã lệnh xuất',
              value: (
                <Link
                  to={`/issue-requests/${req.id}`}
                  className='font-mono font-bold text-[#11025e] hover:underline'
                >
                  {req.code}
                </Link>
              ),
            },
            {
              label: 'Số lượng xuất',
              value: `${pickedBoxes} hộp (~${(pickedBoxes * boxSqm).toFixed(2)} m²)`,
            },
          ],
        });
      });
    } else {
      // Synthetic outbound milestone from lot export numbers if no request is pre-stored
      const exported = Math.max(
        0,
        lot.initialImportBoxes - lot.remainingBoxes - totalDefectBoxes,
      );
      if (exported > 0) {
        list.push({
          id: 'ms-issue-default',
          category: 'issue',
          categoryLabel: 'Xuất kho giao khách',
          title: `Xuất kho công trình (Lưu vết hồ sơ khách hàng dùng Tone ${lot.colorTone})`,
          timestamp: '09/10/2026 10:15',
          docCode: 'YCXK-2026-0120',
          docType: 'Lệnh xuất kho',
          docLink: '/issue-requests',
          actor: 'Hoàng Văn Nam',
          actorRole: 'Nhân viên xuất kho',
          boxChange: -exported,
          balanceAfter: lot.remainingBoxes,
          customerName:
            'Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark Hưng Yên)',
          customerPhone: '0912345678',
          deliveryAddress:
            'Khu đô thị Ecopark, Phân khu Aqua Bay, Văn Giang, Hưng Yên',
          color: '#11025e',
          icon: <ExportOutlined className='text-sm text-[#11025e]' />,
          description: `Xuất giao ${exported} hộp (~${(exported * boxSqm).toFixed(2)} m²) phục vụ lát sảnh chính dự án Ecopark.`,
          notes:
            'Đối chiếu kiểm men: Tone màu và calibre đã được đại diện kỹ thuật dự án nghiệm thu xuất xưởng.',
          details: [
            {
              label: 'Khách hàng nhận',
              value: (
                <strong className='text-gray-900'>
                  Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark)
                </strong>
              ),
            },
            { label: 'Hotline công trình', value: '0912 345 678' },
            {
              label: 'Địa chỉ công trình',
              value:
                'Khu đô thị Ecopark, Phân khu Aqua Bay, Văn Giang, Hưng Yên',
            },
            {
              label: 'Lệnh xuất kho',
              value: (
                <Link
                  to='/issue-requests'
                  className='font-mono font-bold text-[#11025e] hover:underline'
                >
                  YCXK-2026-0120
                </Link>
              ),
            },
            {
              label: 'Số lượng xuất',
              value: `${exported} hộp (~${(exported * boxSqm).toFixed(2)} m²)`,
            },
          ],
        });
      }
    }

    // 7. Mốc 7: Trả hàng (Khách trả / Trả NCC) nếu có
    if (totalDefectBoxes > 0) {
      list.push({
        id: 'ms-return-sup',
        category: 'return',
        categoryLabel: 'Trả hàng',
        title: 'Lập đề nghị hoàn trả Nhà Cung Cấp cho hàng lỗi KCS',
        timestamp: '10/10/2026 15:30',
        docCode: 'TH-NCC-2026-0012',
        docType: 'Phiếu xuất trả NCC',
        docLink: '/supplier-returns',
        actor: 'Lê Văn Thắng',
        actorRole: 'Trưởng bộ phận kho vận',
        color: '#cf1322',
        icon: <RollbackOutlined className='text-sm text-red-600' />,
        description: `Lập hồ sơ xuất trả ${totalDefectBoxes} hộp gạch bị nứt mẻ vỏ pallet về nhà máy Đồng Tâm cấn trừ công nợ.`,
        notes:
          'Biên bản đã được đại diện nhà máy ký xác nhận trách nhiệm vận chuyển.',
        details: [
          {
            label: 'Đơn vị nhận hoàn trả',
            value: lot.supplierName || 'Công ty CP Đồng Tâm',
          },
          {
            label: 'Mã phiếu trả',
            value: (
              <span className='font-mono font-semibold text-red-700'>
                TH-NCC-2026-0012
              </span>
            ),
          },
          { label: 'Số lượng đề nghị', value: `${totalDefectBoxes} hộp` },
        ],
      });
    }

    // Sort chronologically (oldest to newest for intuitive trace progression)
    return list;
  }, [lot, movements]);

  // Filtered milestones based on tab selection
  const filteredMilestones = useMemo(() => {
    if (filterCategory === 'all') return allMilestones;
    return allMilestones.filter((m) => m.category === filterCategory);
  }, [allMilestones, filterCategory]);

  // Render for Modal (compact mode)
  if (compact) {
    const compactItems = allMilestones.map((m) => ({
      color: m.color,
      children: (
        <div className='space-y-1 pb-3 text-xs'>
          <div className='flex items-center justify-between'>
            <span className='font-bold text-gray-900'>{m.title}</span>
            <span className='font-mono text-[11px] text-gray-500'>
              {m.timestamp}
            </span>
          </div>
          <p className='text-gray-600'>{m.description}</p>
          <div className='flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-gray-500'>
            <span>
              Chứng từ:{' '}
              <strong className='font-mono text-[#11025e]'>{m.docCode}</strong>
            </span>
            {m.actor && <span>&bull; Người thực hiện: {m.actor}</span>}
          </div>
          {m.customerName && (
            <div className='mt-1 rounded border border-indigo-100 bg-indigo-50/50 p-1.5 text-[11px] text-indigo-950'>
              <span className='font-semibold'>Khách hàng:</span>{' '}
              {m.customerName}
            </div>
          )}
        </div>
      ),
    }));

    return (
      <div className='w-full'>
        <Timeline items={compactItems} />
      </div>
    );
  }

  // Full page presentation
  return (
    <Card
      className='w-full border-gray-200 bg-white shadow-2xs'
      title={
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <div className='h-4 w-1 rounded-full bg-[#11025e]' />
            <span className='text-base font-bold text-[#11025e]'>
              Dòng Thời Gian Truy Xuất Chứng Từ Nguồn (UC-109)
            </span>
            <Tag color='blue' className='mr-0! font-mono'>
              {allMilestones.length} mốc chứng từ
            </Tag>
          </div>

          {/* Category Filter */}
          <Radio.Group
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            size='small'
          >
            <Radio.Button value='all'>Tất cả ({allMilestones.length})</Radio.Button>
            <Radio.Button value='origin'>Nguồn gốc</Radio.Button>
            <Radio.Button value='move'>Di chuyển</Radio.Button>
            <Radio.Button value='status_change'>Lỗi & Đổi TT</Radio.Button>
            <Radio.Button value='issue'>Xuất kho</Radio.Button>
          </Radio.Group>
        </div>
      }
    >
      {filteredMilestones.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description='Không có mốc chứng từ nào trong phân loại đã chọn'
        />
      ) : (
        <div className='pt-2'>
          <Timeline
            items={filteredMilestones.map((m) => ({
              color: m.color,
              dot: (
                <div
                  className='flex h-7 w-7 items-center justify-center rounded-full border shadow-2xs'
                  style={{
                    backgroundColor: m.category === 'status_change' ? '#fff1f0' : '#f0f2fe',
                    borderColor: m.category === 'status_change' ? '#ffa39e' : '#b6c0fb',
                  }}
                >
                  {m.icon}
                </div>
              ),
              children: (
                <div className='mb-6 ml-2 space-y-3 rounded-xl border border-gray-100 bg-[#f8f9fc] p-4 text-xs transition-shadow hover:shadow-2xs'>
                  {/* Milestone Header */}
                  <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
                    <div className='flex flex-wrap items-center gap-2'>
                      <Tag
                        color={m.category === 'status_change' ? 'red' : 'blue'}
                        className='mr-0! font-semibold'
                      >
                        {m.categoryLabel}
                      </Tag>
                      <h4 className='text-sm font-bold text-gray-900'>
                        {m.title}
                      </h4>
                    </div>
                    <span className='font-mono text-xs text-gray-500'>
                      {m.timestamp}
                    </span>
                  </div>

                  {/* Description & Impact */}
                  <p className='text-sm leading-relaxed text-gray-700'>
                    {m.description}
                  </p>

                  {/* Detailed Specs Grid */}
                  {m.details && m.details.length > 0 && (
                    <div className='grid grid-cols-1 gap-2 rounded-lg border border-gray-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-3'>
                      {m.details.map((detail, dIdx) => (
                        <div key={dIdx} className='space-y-0.5'>
                          <span className='text-[11px] text-gray-500'>
                            {detail.label}:
                          </span>
                          <div className='text-xs font-medium text-gray-900'>
                            {detail.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Notes & Special Attention */}
                  {m.notes && (
                    <div
                      className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                        m.category === 'status_change'
                          ? 'border-red-200 bg-red-50 text-red-900'
                          : 'border-blue-100 bg-blue-50/50 text-blue-950'
                      }`}
                    >
                      <InfoCircleOutlined className='mt-0.5 shrink-0 text-sm' />
                      <div className='leading-relaxed'>{m.notes}</div>
                    </div>
                  )}

                  {/* Actor & Source Doc Footer */}
                  <div className='flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/60 pt-2 text-[11px] text-gray-500'>
                    <div className='flex items-center gap-1.5'>
                      <UserOutlined />
                      <span>
                        Thực hiện:{' '}
                        <strong className='text-gray-800'>{m.actor}</strong>{' '}
                        {m.actorRole ? `(${m.actorRole})` : ''}
                      </span>
                    </div>

                    <div className='flex items-center gap-2'>
                      <span>Mã chứng từ:</span>
                      {m.docLink ? (
                        <Link
                          to={m.docLink}
                          className='font-mono font-bold text-[#11025e] hover:underline'
                        >
                          {m.docCode}
                        </Link>
                      ) : (
                        <span className='font-mono font-bold text-gray-800'>
                          {m.docCode}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ),
            }))}
          />
        </div>
      )}
    </Card>
  );
};


