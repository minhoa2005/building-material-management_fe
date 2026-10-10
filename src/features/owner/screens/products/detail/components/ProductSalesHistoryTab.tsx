import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { HistoryOutlined } from '@ant-design/icons';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TileProductDetail } from '@features/owner/ownerTypes';

export interface ProductSalesHistoryTabProps {
  product: TileProductDetail;
}

interface IssueHistoryRecord {
  id: string;
  code: string;
  date: string;
  customerName: string;
  customerPhone: string;
  lotInfo: string;
  boxes: number;
  sqm: number;
  status: 'draft' | 'pending' | 'picking' | 'dispatched' | 'delivered';
  statusLabel: string;
}

export const ProductSalesHistoryTab: React.FC<ProductSalesHistoryTabProps> = React.memo(
  ({ product }) => {
    const navigate = useNavigate();
    const boxPkg = product.packaging.find((p) => p.name === 'Hộp');
    const sqmPerBox = boxPkg?.sqm || 1.44;

    const historyData: IssueHistoryRecord[] = useMemo(() => {
      const customers = [
        { name: 'Công ty XD Hòa Bình (Dự án Ecopark)', phone: '0912 345 678' },
        { name: 'Anh Trần Hữu Tuấn (Biệt thự Ciputra)', phone: '0988 123 456' },
        { name: 'Chị Lê Thị Bích Ngọc (Vinhomes Ocean Park)', phone: '0904 555 888' },
        { name: 'Xây dựng Phục Hưng Holdings', phone: '0977 222 333' },
        { name: 'Anh Nguyễn Minh Đức (Nhà phố Tây Hồ)', phone: '0936 888 999' },
      ];

      const statuses: { status: IssueHistoryRecord['status']; label: string }[] = [
        { status: 'delivered', label: 'Đã giao hàng' },
        { status: 'dispatched', label: 'Đã xuất kho' },
        { status: 'picking', label: 'Đang soạn hàng' },
        { status: 'pending', label: 'Chờ xuất kho' },
      ];

      return Array.from({ length: 20 }).map((_, index) => {
        const num = 120 - index;
        const cust = customers[index % customers.length];
        const stat = statuses[index % statuses.length];
        const boxes = (index + 2) * 15;
        const sqm = Math.round(boxes * sqmPerBox * 100) / 100;
        const day = 10 - Math.floor(index / 2);
        const dayStr = day < 10 ? `0${day}` : `${day}`;

        return {
          id: `req-${num}`,
          code: `YCXK-2026-${String(num).padStart(4, '0')}`,
          date: `${dayStr}/10/2026 ${14 - (index % 6)}:${(index * 13) % 60}`,
          customerName: cust.name,
          customerPhone: cust.phone,
          lotInfo: `LOT-${product.brand.substring(0, 3).toUpperCase()}-20260${(index % 4) + 5} (Tone T0${(index % 3) + 1})`,
          boxes,
          sqm,
          status: stat.status,
          statusLabel: stat.label,
        };
      });
    }, [product.brand, sqmPerBox]);

    const getStatusTag = (status: IssueHistoryRecord['status'], label: string) => {
      switch (status) {
        case 'delivered':
        case 'dispatched':
          return <Tag color="success">{label}</Tag>;
        case 'picking':
          return <Tag color="processing">{label}</Tag>;
        case 'pending':
        default:
          return <Tag color="warning">{label}</Tag>;
      }
    };

    const columns: ColumnsType<IssueHistoryRecord> = [
      {
        title: 'Mã yêu cầu xuất',
        dataIndex: 'code',
        key: 'code',
        width: 170,
        render: (code: string, record) => (
          <span
            onClick={() => navigate(`/issue-requests/${record.id}`)}
            className="font-mono font-bold text-brand hover:underline cursor-pointer"
          >
            {code}
          </span>
        ),
      },
      {
        title: 'Ngày yêu cầu',
        dataIndex: 'date',
        key: 'date',
        width: 150,
        render: (d: string) => <span className="text-text-secondary">{d}</span>,
      },
      {
        title: 'Khách hàng / Công trình',
        key: 'customer',
        width: 240,
        render: (_, record) => (
          <div>
            <strong className="block text-text-main text-xs">{record.customerName}</strong>
            <span className="text-[11px] text-text-muted">{record.customerPhone}</span>
          </div>
        ),
      },
      {
        title: 'Lô đã chỉ định / xuất',
        dataIndex: 'lotInfo',
        key: 'lotInfo',
        width: 200,
        render: (lot: string) => <span className="font-mono text-text-main text-xs">{lot}</span>,
      },
      {
        title: 'Số lượng xuất',
        key: 'quantity',
        width: 170,
        align: 'right',
        render: (_, record) => (
          <div className="text-right">
            <span className="font-mono font-bold text-brand block">{record.sqm} m²</span>
            <span className="text-[11px] text-text-muted">({record.boxes} hộp)</span>
          </div>
        ),
      },
      {
        title: 'Trạng thái',
        key: 'status',
        width: 150,
        render: (_, record) => getStatusTag(record.status, record.statusLabel),
      },
    ];

    return (
      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-4 border-b border-border-divider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HistoryOutlined className="text-brand text-base" />
            <h3 className="font-bold text-text-main text-sm m-0">
              Lịch Sử 20 Yêu Cầu Xuất Kho Gần Nhất
            </h3>
          </div>
          <span className="text-text-muted text-xs">
            Theo dõi tần suất xuất hàng & khách hàng đã sử dụng mã gạch này
          </span>
        </div>

        <Table<IssueHistoryRecord>
          columns={columns}
          dataSource={historyData}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    );
  },
);

ProductSalesHistoryTab.displayName = 'ProductSalesHistoryTab';
