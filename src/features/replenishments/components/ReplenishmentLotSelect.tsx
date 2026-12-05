import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { Select } from "@shared/ui";
import { useGetReplenishmentLotOptionsInfiniteQuery } from "../api/replenishmentsApi";

export interface ReplenishmentLotSelectProps {
  productId?: string;
  warehouseId?: string;
  requestId?: string;
  allowed: boolean;
  value?: string;
  onChange?: (value?: string, piecesPerCarton?: string | null) => void;
  id?: string;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

export const ReplenishmentLotSelect: React.FC<ReplenishmentLotSelectProps> = ({
  productId,
  warehouseId,
  requestId,
  allowed,
  placeholder = "Chưa chỉ định lô",
  className,
  onChange,
  "aria-label": ariaLabel = "Lô và quy cách hộp",
  ...field
}) => {
  const {name: packagingName} = usePackagingUnit();

  const skip = !allowed || !productId || !warehouseId;
  const lots = useGetReplenishmentLotOptionsInfiniteQuery(
    {
      productId: productId ?? "",
      warehouseId: warehouseId ?? "",
      ...(requestId ? { requestId } : {}),
    },
    { skip },
  );

  const items = lots.currentData?.pages?.flatMap((page) => page?.data?.items ?? []) ?? [];
  const lotOptions = items.map((lot) => ({
    value: lot.id,
    label: lot.piecesPerCarton
      ? `${lot.manufacturerLot} (${lot.piecesPerCarton} viên/${packagingName.toLocaleLowerCase('vi')})`
      : lot.manufacturerLot,
  }));

  // Thuật ngữ chuyên ngành quản lý kho: khi chưa chọn lô cụ thể hoặc để trống, chọn "Chưa chỉ định lô"
  const options = [{ value: "", label: "Chưa chỉ định lô" }, ...lotOptions];

  // Chỉ vô hiệu hóa khi người dùng không có quyền hoặc dòng chưa chọn sản phẩm
  const isDisabled = !allowed || !productId;

  return (
    <Select
      {...field}
      aria-label={ariaLabel}
      placeholder={!warehouseId ? "Chọn kho nhận hàng trước" : placeholder}
      className={className}
      allowClear
      disabled={isDisabled}
      loading={lots.isFetching}
      options={options}
      status={field["aria-invalid"] || lots.isError ? "error" : undefined}
      onChange={(id?: string) => {
        const lot = items.find((item) => item.id === id);
        onChange?.(id, lot ? lot.piecesPerCarton ? String(lot.piecesPerCarton) : null : undefined);
      }}
      notFoundContent={
        !warehouseId
          ? "Vui lòng chọn kho nhận hàng để tải danh sách lô"
          : lots.isError
            ? "Không thể tải lô trong phạm vi đã chọn"
            : "Không có lô hàng khả dụng"
      }
      onPopupScroll={({ currentTarget }) => {
        if (
          lots.hasNextPage &&
          !lots.isFetching &&
          currentTarget.scrollHeight -
            currentTarget.scrollTop -
            currentTarget.clientHeight <
            32
        ) {
          void lots.fetchNextPage();
        }
      }}
    />
  );
};
