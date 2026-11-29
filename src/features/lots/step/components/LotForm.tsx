import React from 'react';
import {
  InfoCircleOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  Space,
  Typography,
} from '@shared/ui';
import { useLotForm } from './useLotForm';
import { LotBasicInfoCard } from './LotBasicInfoCard';
import { LotSpecsCard } from './LotSpecsCard';
import { LotWarehouseCard } from './LotWarehouseCard';
import { LotProductSummaryCard } from './LotProductSummaryCard';
import { LotTileGuideCard } from './LotTileGuideCard';
import type { LotFormProps } from './LotFormTypes';

export * from './LotFormTypes';

const { Text } = Typography;

export const LotForm: React.FC<LotFormProps> = ({
  initialValues,
  onSuccess,
  onCancel,
  isModal = false,
}) => {
  const {
    allProducts,
    allSuppliers,
    allWarehouses,
    todayYmd,
    productId,
    handleProductChange,
    lotNumber,
    setLotNumber,
    handleAutoGenerateLotNumber,
    tone,
    setTone,
    calibre,
    setCalibre,
    manufactureDateYmd,
    setManufactureDateYmd,
    supplierName,
    setSupplierName,
    importDocNumber,
    setImportDocNumber,
    warehouseName,
    setWarehouseName,
    notes,
    setNotes,
    grade,
    setGrade,
    shadeVariation,
    setShadeVariation,
    factoryBatchCode,
    setFactoryBatchCode,
    initialBoxes,
    setInitialBoxes,
    submitting,
    cancelConfirmOpen,
    setCancelConfirmOpen,
    selectedProduct,
    boxSqm,
    productLots,
    isDuplicateLotNumber,
    sameToneCalibreLot,
    handleCancelClick,
    handleConfirmCancel,
    handleSubmit,
  } = useLotForm({ initialValues, onSuccess, onCancel });

  return (
    <div className='w-full min-w-0'>
      <form onSubmit={handleSubmit} className='space-y-6'>
        {/* Banner nguyên tắc quản lý tone & cỡ */}
        <Alert
          type='info'
          showIcon
          icon={<InfoCircleOutlined className='text-[#11025e]' />}
          title='Nguyên tắc quản lý lô gạch ốp lát (Tone & Cỡ)'
          description='Mỗi lô hàng đặc trưng bởi Mã lô, Tone màu sắc độ và Cỡ kích thước (Calibre) theo mẻ nung thực tế của nhà máy để chống lệch màu khi thi công.'
          className='border-[#d9d5f7] bg-[#f6f5fe] text-xs'
        />

        {isModal ? (
          /* MODAL COMPACT LAYOUT */
          <Card className='border-0! p-0! shadow-none! space-y-4'>
            <LotBasicInfoCard
              allProducts={allProducts}
              productId={productId}
              onProductChange={handleProductChange}
              selectedProduct={selectedProduct}
              boxSqm={boxSqm}
              lotNumber={lotNumber}
              onLotNumberChange={setLotNumber}
              onAutoGenerateLotNumber={handleAutoGenerateLotNumber}
              isDuplicateLotNumber={isDuplicateLotNumber}
              tone={tone}
              onToneChange={setTone}
              calibre={calibre}
              onCalibreChange={setCalibre}
              sameToneCalibreLot={sameToneCalibreLot}
            />

            <LotSpecsCard
              grade={grade}
              onGradeChange={setGrade}
              factoryBatchCode={factoryBatchCode}
              onFactoryBatchCodeChange={setFactoryBatchCode}
              shadeVariation={shadeVariation}
              onShadeVariationChange={setShadeVariation}
              manufactureDateYmd={manufactureDateYmd}
              onManufactureDateChange={setManufactureDateYmd}
              todayYmd={todayYmd}
              allSuppliers={allSuppliers}
              supplierName={supplierName}
              onSupplierChange={setSupplierName}
            />

            <LotWarehouseCard
              importDocNumber={importDocNumber}
              onImportDocNumberChange={setImportDocNumber}
              allWarehouses={allWarehouses}
              warehouseName={warehouseName}
              onWarehouseNameChange={setWarehouseName}
              initialBoxes={initialBoxes}
              onInitialBoxesChange={setInitialBoxes}
              boxSqm={boxSqm}
              notes={notes}
              onNotesChange={setNotes}
            />

            {/* Modal Actions Footer */}
            <div className='flex items-center justify-between border-t border-border-divider pt-4'>
              <div className='text-xs text-text-secondary'>
                <Text type='secondary'>* Các trường bắt buộc phải điền đầy đủ</Text>
              </div>
              <Space>
                <Button onClick={handleCancelClick} disabled={submitting}>
                  Huỷ
                </Button>
                <Button
                  type='primary'
                  htmlType='submit'
                  loading={submitting}
                  icon={<SaveOutlined />}
                  disabled={isDuplicateLotNumber}
                  className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#24128f]!'
                >
                  Lưu lô hàng
                </Button>
              </Space>
            </div>
          </Card>
        ) : (
          /* FULL-WIDTH FLUID 12-COLUMN PAGE LAYOUT (100% Width) */
          <div className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'>
            {/* Left 8 columns: Input cards */}
            <div className='lg:col-span-8 space-y-6'>
              <LotBasicInfoCard
                allProducts={allProducts}
                productId={productId}
                onProductChange={handleProductChange}
                selectedProduct={selectedProduct}
                boxSqm={boxSqm}
                lotNumber={lotNumber}
                onLotNumberChange={setLotNumber}
                onAutoGenerateLotNumber={handleAutoGenerateLotNumber}
                isDuplicateLotNumber={isDuplicateLotNumber}
                tone={tone}
                onToneChange={setTone}
                calibre={calibre}
                onCalibreChange={setCalibre}
                sameToneCalibreLot={sameToneCalibreLot}
              />

              <LotSpecsCard
                grade={grade}
                onGradeChange={setGrade}
                factoryBatchCode={factoryBatchCode}
                onFactoryBatchCodeChange={setFactoryBatchCode}
                shadeVariation={shadeVariation}
                onShadeVariationChange={setShadeVariation}
                manufactureDateYmd={manufactureDateYmd}
                onManufactureDateChange={setManufactureDateYmd}
                todayYmd={todayYmd}
                allSuppliers={allSuppliers}
                supplierName={supplierName}
                onSupplierChange={setSupplierName}
              />

              <LotWarehouseCard
                importDocNumber={importDocNumber}
                onImportDocNumberChange={setImportDocNumber}
                allWarehouses={allWarehouses}
                warehouseName={warehouseName}
                onWarehouseNameChange={setWarehouseName}
                initialBoxes={initialBoxes}
                onInitialBoxesChange={setInitialBoxes}
                boxSqm={boxSqm}
                notes={notes}
                onNotesChange={setNotes}
              />

              {/* Bottom Actions Card */}
              <Card className='border-[#e6e8f0] bg-white p-4 rounded-xl shadow-2xs'>
                <div className='flex flex-col sm:flex-row items-center justify-between gap-4'>
                  <div className='text-xs text-text-secondary'>
                    <Text type='secondary'>
                      * Các trường Sản phẩm, Mã lô, Tone màu và Cỡ kích thước bắt buộc điền
                    </Text>
                  </div>
                  <Space>
                    <Button onClick={handleCancelClick} disabled={submitting}>
                      Huỷ
                    </Button>
                    <Button
                      type='primary'
                      htmlType='submit'
                      loading={submitting}
                      icon={<SaveOutlined />}
                      disabled={isDuplicateLotNumber}
                      className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#24128f]!'
                    >
                      Lưu lô hàng
                    </Button>
                  </Space>
                </div>
              </Card>
            </div>

            {/* Right 4 columns: Product specs summary & domain guide */}
            <div className='lg:col-span-4 space-y-6'>
              <LotProductSummaryCard
                product={selectedProduct}
                boxSqm={boxSqm}
                existingLots={productLots}
              />

              <LotTileGuideCard />
            </div>
          </div>
        )}
      </form>

      {/* Confirmation Dialog on Cancel when form is dirty */}
      <Dialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        title='Xác nhận huỷ thao tác'
        footer={
          <div className='flex justify-end gap-2'>
            <Button onClick={() => setCancelConfirmOpen(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            <Button type='primary' danger onClick={handleConfirmCancel}>
              Xác nhận huỷ
            </Button>
          </div>
        }
      >
        <p className='text-sm text-text-secondary'>
          Bạn có chắc chắn muốn huỷ tạo lô hàng? Mọi thông tin bạn đã nhập sẽ
          không được lưu.
        </p>
      </Dialog>
    </div>
  );
};
