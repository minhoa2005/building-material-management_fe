import React from 'react';
import {
  DeleteOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  InboxOutlined,
  PaperClipOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  EmptyState,
  Table,
  Upload,
  message,
} from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { GoodsReceiptAttachment } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptAttachmentsTabProps {
  attachments: GoodsReceiptAttachment[];
  canEdit: boolean;
  onAddAttachment: (file: { name: string; size: number; url?: string }) => void;
  onRemoveAttachment: (attachmentId: string) => void;
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

export const ReceiptAttachmentsTab: React.FC<ReceiptAttachmentsTabProps> = ({
  attachments,
  canEdit,
  onAddAttachment,
  onRemoveAttachment,
}) => {
  const columns: ColumnsType<GoodsReceiptAttachment> = [
    {
      title: 'Tên chứng từ',
      key: 'name',
      render: (_, r) => (
        <div className='flex items-center gap-2'>
          {r.name.toLowerCase().endsWith('.pdf') ? (
            <FilePdfOutlined className='text-rose-600 text-lg' />
          ) : (
            <FileTextOutlined className='text-blue-600 text-lg' />
          )}
          <div>
            <div className='font-semibold text-slate-800 text-sm'>{r.name}</div>
            <div className='text-xs text-slate-400'>{formatFileSize(r.size)}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Người tải lên',
      dataIndex: 'uploadedBy',
      key: 'uploadedBy',
      width: 180,
      render: (val) => <span className='text-xs text-slate-700 font-medium'>{val}</span>,
    },
    {
      title: 'Thời gian tải lên',
      dataIndex: 'uploadedAt',
      key: 'uploadedAt',
      width: 180,
      render: (val) => <span className='text-xs text-slate-600'>{val}</span>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      align: 'right',
      render: (_, r) => (
        <div className='flex items-center justify-end gap-2'>
          <Button
            size='small'
            icon={<DownloadOutlined />}
            onClick={() => message.info(`Đang tải chứng từ: ${r.name}`)}
            title='Tải về'
          />
          {canEdit && (
            <Button
              size='small'
              danger
              icon={<DeleteOutlined />}
              onClick={() => onRemoveAttachment(r.id)}
              title='Xoá chứng từ'
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className='space-y-4'>
      {canEdit && (
        <Card className='shadow-sm border border-slate-200'>
          <Upload.Dragger
            name='file'
            multiple
            showUploadList={false}
            beforeUpload={(file) => {
              onAddAttachment({
                name: file.name,
                size: file.size,
                url: URL.createObjectURL(file),
              });
              return false;
            }}
            className='border-dashed! border-slate-300! hover:border-brand! bg-slate-50/50!'
          >
            <p className='ant-upload-drag-icon text-brand text-3xl mb-2'>
              <InboxOutlined />
            </p>
            <p className='ant-upload-text font-semibold text-sm text-slate-800'>
              Nhấp hoặc kéo thả chứng từ (Hoá đơn, Phiếu giao nhận NCC, Ảnh hiện trường) vào đây
            </p>
            <p className='ant-upload-hint text-xs text-slate-500'>
              Hỗ trợ định dạng PDF, PNG, JPG. Dung lượng tối đa 10MB/tệp.
            </p>
          </Upload.Dragger>
        </Card>
      )}

      <Card className='shadow-sm border border-slate-200'>
        <div className='flex items-center justify-between mb-3'>
          <span className='font-bold text-slate-800 text-sm uppercase flex items-center gap-2'>
            <PaperClipOutlined /> Danh sách chứng từ kèm theo ({attachments.length})
          </span>
        </div>

        {attachments.length === 0 ? (
          <EmptyState
            description='Chưa có chứng từ đính kèm. Tải lên hoá đơn NCC hoặc biên bản giao nhận để phục vụ đối soát công nợ.'
          />
        ) : (
          <Table<GoodsReceiptAttachment>
            rowKey='id'
            columns={columns}
            dataSource={attachments}
            pagination={false}
          />
        )}
      </Card>
    </div>
  );
};

