import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button, Empty, Spin, message } from '@shared/ui';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { locationMoveStore } from '@features/location-moves/locationMoveStore';
import type { LocationMove } from '@features/location-moves/locationMoveTypes';
import {
  CancelMoveDialog,
  ConfirmCompleteDialog,
  LocationMoveHeader,
  LocationMoveHistoryTimeline,
  LocationMoveItemsTable,
  LocationMoveOverviewCard,
} from './components';

export const LocationMoveDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const [loading, setLoading] = useState(true);
  const [move, setMove] = useState<LocationMove | null>(() => {
    if (!id) return null;
    return locationMoveStore.getById(id) || null;
  });
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (id) {
        setMove(locationMoveStore.getById(id) || null);
      }
      setLoading(false);
    }, 120);

    return () => clearTimeout(timer);
  }, [id]);

  // Kiểm tra phân quyền kho cho thủ kho
  const isWarehouseOutsideAssignment =
    currentRole === 'warehouse' &&
    Boolean(currentUser?.warehouseId) &&
    Boolean(move?.warehouseId) &&
    currentUser?.warehouseId !== move?.warehouseId;

  const handleConfirmComplete = (completionNotes: string) => {
    if (!move) return;

    try {
      setSubmitting(true);
      const actorName = currentUser?.name || 'Thủ kho phụ trách';
      const actorRole = currentUser?.roleTitle || (currentRole === 'owner' ? 'Chủ cửa hàng' : 'Thủ kho & Điều phối');

      const updated = locationMoveStore.confirmComplete(
        move.id,
        actorName,
        actorRole,
        completionNotes,
      );

      setMove({ ...updated });
      setConfirmDialogOpen(false);
      message.success(`Đã xác nhận hoàn tất phiếu chuyển vị trí ${updated.code}`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi xác nhận hoàn tất.';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelMove = (reason: string) => {
    if (!move) return;

    try {
      setSubmitting(true);
      const actorName = currentUser?.name || 'Thủ kho phụ trách';
      const actorRole = currentUser?.roleTitle || (currentRole === 'owner' ? 'Chủ cửa hàng' : 'Thủ kho & Điều phối');

      const updated = locationMoveStore.cancelMove(
        move.id,
        reason,
        actorName,
        actorRole,
      );

      setMove({ ...updated });
      setCancelDialogOpen(false);
      message.success(`Đã huỷ phiếu chuyển vị trí ${updated.code}`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi huỷ phiếu chuyển vị trí.';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className='w-full min-w-0 flex items-center justify-center p-12'>
        <Spin size='large' tip='Đang tải thông tin phiếu chuyển vị trí...' />
      </div>
    );
  }

  if (!move) {
    return (
      <div className='w-full min-w-0 space-y-6 p-6'>
        <Empty
          description={`Không tìm thấy phiếu chuyển vị trí với mã "${id}"`}
          className='my-12'
        >
          <Button
            type='primary'
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/location-moves')}
            className='bg-[#11025e]! border-[#11025e]!'
          >
            Quay lại danh sách chuyển vị trí
          </Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header */}
      <LocationMoveHeader
        move={move}
        isWarehouseOutsideAssignment={isWarehouseOutsideAssignment}
        onOpenConfirmComplete={() => setConfirmDialogOpen(true)}
        onOpenCancelMove={() => setCancelDialogOpen(true)}
        onPrint={handlePrint}
      />

      {/* 2. Overview KPI Cards */}
      <LocationMoveOverviewCard move={move} />

      {/* 3. Bảng danh sách dòng hàng cần chuyển */}
      <LocationMoveItemsTable
        items={move.items}
        totalBoxes={move.totalBoxes}
        totalSqm={move.totalSqm}
      />

      {/* 4. Nhật ký và Lịch sử thao tác */}
      <LocationMoveHistoryTimeline
        events={move.events}
        isCompleted={move.status === 'completed'}
        completedAt={move.completedAt}
        isCancelled={move.status === 'cancelled'}
      />

      {/* Summary Dialog: Xác nhận hoàn tất */}
      <ConfirmCompleteDialog
        open={confirmDialogOpen}
        move={move}
        loading={submitting}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmComplete}
      />

      {/* Dialog: Huỷ phiếu */}
      <CancelMoveDialog
        open={cancelDialogOpen}
        moveCode={move.code}
        loading={submitting}
        onClose={() => setCancelDialogOpen(false)}
        onConfirm={handleCancelMove}
      />
    </div>
  );
};

