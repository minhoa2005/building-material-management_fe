import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopOutlined } from '@ant-design/icons';
import { PageHeader, Result, message } from '@shared/ui';
import { useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { SupplierPartner } from '@features/owner/ownerTypes';
import { SupplierForm } from '../components/SupplierForm';

export const SupplierCreatePage: React.FC = () => {
  const role = useCurrentRole();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check role: Only accountant can create suppliers per M-K05 / UC-20
  if (role !== 'accountant') {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ nhân viên Kế toán công nợ mới có quyền tạo hồ sơ nhà cung cấp mới theo quy trình nghiệp vụ."
        />
      </div>
    );
  }

  const handleSave = async (
    data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>,
  ) => {
    try {
      setIsSubmitting(true);
      const newSupplier = ownerStore.createSupplier(data);
      message.success(`Đã tạo nhà cung cấp "${newSupplier.name}" (${newSupplier.code}) thành công!`);
      navigate(`/suppliers/${newSupplier.id}`);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra khi tạo nhà cung cấp';
      message.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAndCreateAnother = async (
    data: Omit<SupplierPartner, 'id' | 'defectRate90d' | 'openPoCount'>,
  ) => {
    try {
      setIsSubmitting(true);
      const newSupplier = ownerStore.createSupplier(data);
      message.success(
        `Đã tạo nhà cung cấp "${newSupplier.name}" (${newSupplier.code}) thành công. Bạn có thể tiếp tục tạo nhà cung cấp mới!`,
      );
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Đã có lỗi xảy ra khi tạo nhà cung cấp';
      message.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate('/suppliers');
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Header */}
      <PageHeader
        title="Tạo Nhà Cung Cấp"
        subtitle="M-K05 &bull; UC-20 — Thiết lập hồ sơ nhà sản xuất, thông tin thuế và điều khoản thanh toán vật liệu"
        icon={<ShopOutlined />}
        breadcrumbItems={[
          { title: 'Nhà Cung Cấp', path: '/suppliers' },
          'Tạo Nhà Cung Cấp',
        ]}
      />

      {/* Main Reusable Form */}
      <SupplierForm
        onSave={handleSave}
        onSaveAndCreateAnother={handleSaveAndCreateAnother}
        onCancel={handleCancel}
        isSubmitting={isSubmitting}
      />
    </div>
  );
};
