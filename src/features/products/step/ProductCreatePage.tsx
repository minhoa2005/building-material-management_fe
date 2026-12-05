import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  AppstoreAddOutlined,
  ArrowLeftOutlined,
  CloseOutlined,
  PlusOutlined,
  DeleteOutlined,
  PictureOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useCurrentRole } from "@shared/hooks";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  PageHeader,
  Result,
  Select,
  message,
} from "@shared/ui";
import {
  useCreateProductMutation,
  useGetProductOptionsQuery,
  type CreateProductInput,
} from "@features/products/api/productsApi";
import { mToMm } from '@shared/lib/units';

interface ConversionRow {
  key: string;
  uomId: string;
  basePerUnit: string;
}

const validateDimension = (
  label: string,
  pairFieldName?: string,
  pairLabel?: string,
) => {
  return ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => ({
    validator(_: unknown, value: unknown) {
      const hasValue =
        value !== undefined && value !== null && String(value).trim() !== "";

      if (pairFieldName && pairLabel) {
        const pairVal = getFieldValue(pairFieldName);
        const hasPair =
          pairVal !== undefined &&
          pairVal !== null &&
          String(pairVal).trim() !== "";

        if (!hasValue && hasPair) {
          return Promise.reject(
            new Error(
              `Vui lòng nhập ${label.toLowerCase()} khi đã nhập ${pairLabel.toLowerCase()}.`,
            ),
          );
        }
      }

      if (hasValue) {
        const strVal = String(value).trim();
        const normalizedVal = strVal.replace(",", ".");
        const num = Number(normalizedVal);

        if (!/^\d+(?:\.\d+)?$/.test(normalizedVal) || isNaN(num) || num <= 0) {
          return Promise.reject(
            new Error(`${label} phải là số dương lớn hơn 0.`),
          );
        }

        const parts = normalizedVal.split(".");
        if (parts[1] && parts[1].length > 9) {
          return Promise.reject(
            new Error(`${label} chỉ được tối đa 9 chữ số phần thập phân.`),
          );
        }
      }

      return Promise.resolve();
    },
  });
};

const formatDimensionString = (val: unknown): string | undefined => {
  if (val === undefined || val === null) return undefined;
  // Entered in metres; the API keeps millimetres (29/11/2026).
  return mToMm(String(val)) ?? undefined;
};

export const ProductCreatePage: React.FC = () => {
  const {name: packagingName} = usePackagingUnit();

  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === "owner";

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState("");

  // Image upload state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Conversion units dynamic state
  const [conversions, setConversions] = useState<ConversionRow[]>([]);
  const selectedBaseUnit = Form.useWatch("baseUnit", form);

  const { data: optionsData, isLoading: isLoadingOptions } =
    useGetProductOptionsQuery();
  const [createProduct, { isLoading }] = useCreateProductMutation();

  const uoms = optionsData?.data?.uoms || [];
  const categories = optionsData?.data?.categories || [];
  const warehouses = optionsData?.data?.warehouses || [];

  // Cleanup object URLs on unmount or file change
  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [previewUrls]);

  const defaultWarehouseId = warehouses[0]?.id;
  // Set the default only when options arrive and the user has not selected a warehouse.
  useEffect(() => {
    if (defaultWarehouseId && !form.getFieldValue("thresholdWarehouseId")) {
      form.setFieldsValue({ thresholdWarehouseId: defaultWarehouseId });
    }
  }, [defaultWarehouseId, form]);

  if (!isOwner) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Chỉ Chủ cửa hàng mới có quyền thêm sản phẩm mới."
      />
    );
  }

  // Handle image files selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newFiles: File[] = [];
    const newPreviews: string[] = [];
    const remainingSlots = 5 - selectedFiles.length;

    if (remainingSlots <= 0) {
      message.warning("Bạn chỉ có thể tải lên tối đa 5 ảnh cho mỗi sản phẩm.");
      return;
    }

    const countToAdd = Math.min(files.length, remainingSlots);
    for (let i = 0; i < countToAdd; i++) {
      const file = files[i];
      if (file.size > 5 * 1024 * 1024) {
        message.error(`File "${file.name}" vượt quá dung lượng tối đa 5MB.`);
        continue;
      }
      newFiles.push(file);
      newPreviews.push(URL.createObjectURL(file));
    }

    setSelectedFiles((prev) => [...prev, ...newFiles]);
    setPreviewUrls((prev) => [...prev, ...newPreviews]);

    // Reset input value so same file can be chosen again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveImage = (index: number) => {
    const urlToRemove = previewUrls[index];
    if (urlToRemove && urlToRemove.startsWith("blob:")) {
      URL.revokeObjectURL(urlToRemove);
    }
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  // Conversions management
  const handleAddConversion = () => {
    const newKey = `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setConversions((prev) => [
      ...prev,
      { key: newKey, uomId: "", basePerUnit: "" },
    ]);
  };

  const handleRemoveConversion = (key: string) => {
    setConversions((prev) => prev.filter((item) => item.key !== key));
  };

  const handleUpdateConversion = (
    key: string,
    field: "uomId" | "basePerUnit",
    val: string,
  ) => {
    setConversions((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: val } : item)),
    );
  };

  const handleSubmit = async () => {
    setErrorMsg("");
    try {
      const values = await form.validateFields();

      // Validate conversion units
      const formattedConversions: Array<{
        uomId: string;
        basePerUnit: string;
      }> = [];
      const selectedUomIds = new Set<string>();

      for (let i = 0; i < conversions.length; i++) {
        const item = conversions[i];
        if (!item.uomId) {
          setErrorMsg(`Vui lòng chọn đơn vị quy đổi ở dòng ${i + 1}.`);
          return;
        }
        if (selectedUomIds.has(item.uomId)) {
          setErrorMsg(`Đơn vị quy đổi ở dòng ${i + 1} bị trùng lặp.`);
          return;
        }
        selectedUomIds.add(item.uomId);

        const factor = Number(item.basePerUnit?.replace(",", "."));
        if (isNaN(factor) || factor <= 0) {
          setErrorMsg(
            `Hệ số quy đổi ở dòng ${i + 1} phải là số dương lớn hơn 0.`,
          );
          return;
        }

        if (values.wholeBaseUnits) {
          const targetUom = uoms.find((u) => u.id === item.uomId);
          if (targetUom?.isCarton && !Number.isInteger(factor)) {
            setErrorMsg(
              `Đơn vị ${packagingName.toLocaleLowerCase('vi')} yêu cầu hệ số quy đổi là số nguyên.`,
            );
            return;
          }
        }

        formattedConversions.push({
          uomId: item.uomId,
          basePerUnit: String(factor),
        });
      }

      // Validate optional stock threshold
      const formattedThresholds: Array<{
        warehouseId: string;
        minimumQty: string;
        targetQty?: string;
      }> = [];

      const hasMin =
        values.thresholdMinQty !== undefined &&
        String(values.thresholdMinQty).trim() !== "";
      const hasTarget =
        values.thresholdTargetQty !== undefined &&
        String(values.thresholdTargetQty).trim() !== "";

      if (hasMin || hasTarget) {
        if (!values.thresholdWarehouseId) {
          form.setFields([
            {
              name: "thresholdWarehouseId",
              errors: ["Vui lòng chọn kho áp dụng định mức tồn."],
            },
          ]);
          return;
        }

        const minNum = Number(
          String(values.thresholdMinQty || "0").replace(",", "."),
        );
        const targetNum = hasTarget
          ? Number(String(values.thresholdTargetQty).replace(",", "."))
          : minNum;

        if (isNaN(minNum) || minNum < 0) {
          form.setFields([
            {
              name: "thresholdMinQty",
              errors: ["Định mức tồn tối thiểu không được âm."],
            },
          ]);
          return;
        }

        if (isNaN(targetNum) || targetNum < minNum) {
          form.setFields([
            {
              name: "thresholdTargetQty",
              errors: [
                "Định mức tồn tối đa (mục tiêu) phải lớn hơn hoặc bằng định mức tối thiểu.",
              ],
            },
          ]);
          return;
        }

        if (
          values.wholeBaseUnits &&
          (!Number.isInteger(minNum) || !Number.isInteger(targetNum))
        ) {
          if (!Number.isInteger(minNum)) {
            form.setFields([
              {
                name: "thresholdMinQty",
                errors: [
                  "Sản phẩm tính nguyên viên yêu cầu số lượng tồn kho phải là số nguyên.",
                ],
              },
            ]);
            return;
          }
          if (!Number.isInteger(targetNum)) {
            form.setFields([
              {
                name: "thresholdTargetQty",
                errors: [
                  "Sản phẩm tính nguyên viên yêu cầu số lượng tồn kho phải là số nguyên.",
                ],
              },
            ]);
            return;
          }
        }

        formattedThresholds.push({
          warehouseId: values.thresholdWarehouseId,
          minimumQty: String(minNum),
          targetQty: String(targetNum),
        });
      }

      const payload: CreateProductInput = {
        sku: values.sku.trim().toUpperCase(),
        name: values.name.trim(),
        baseUnit: values.baseUnit,
        wholeBaseUnits: Boolean(values.wholeBaseUnits),
        lengthMm: formatDimensionString(values.lengthMm),
        widthMm: formatDimensionString(values.widthMm),
        thicknessMm: formatDimensionString(values.thicknessMm),
        categoryId: values.categoryId,
        brand: values.brand?.trim() || undefined,
        material: values.material?.trim() || undefined,
        surface: values.surface?.trim() || undefined,
        color: values.color?.trim() || "",
        origin: values.origin?.trim() || undefined,
        description: values.description?.trim() || undefined,
        conversions:
          formattedConversions.length > 0 ? formattedConversions : undefined,
        stockThresholds:
          formattedThresholds.length > 0 ? formattedThresholds : undefined,
        images: selectedFiles.length > 0 ? selectedFiles : undefined,
      };

      const res = await createProduct(payload).unwrap();
      message.success("Đã thêm sản phẩm mới thành công.");
      navigate(`/products/${res.data.id}`);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "errorFields" in err) {
        return;
      }

      const apiErr = err as {
        data?: {
          message?: string;
          code?: string;
          fieldErrors?: Array<{
            path?: string;
            field?: string;
            message: string;
          }>;
        };
      };

      // 1. Backend validation field errors
      if (
        Array.isArray(apiErr?.data?.fieldErrors) &&
        apiErr.data.fieldErrors.length > 0
      ) {
        const fieldErrorMap: Record<string, string[]> = {};
        const unhandledErrors: string[] = [];

        for (const item of apiErr.data.fieldErrors) {
          const rawPath = item.path || item.field || "";
          const fieldName = rawPath.replace(/^(body|query|params)\./, "");
          if (fieldName) {
            if (!fieldErrorMap[fieldName]) {
              fieldErrorMap[fieldName] = [];
            }
            fieldErrorMap[fieldName].push(item.message);
          } else if (item.message) {
            unhandledErrors.push(item.message);
          }
        }

        const fieldsToSet = Object.entries(fieldErrorMap).map(
          ([name, errors]) => ({
            name,
            errors,
          }),
        );

        if (fieldsToSet.length > 0) {
          form.setFields(fieldsToSet);
        }
        if (unhandledErrors.length > 0) {
          setErrorMsg(unhandledErrors.join("; "));
        }
        return;
      }

      // 2. Duplicate SKU error
      if (
        apiErr?.data?.code === "ERR-CORE-409-002" ||
        (apiErr?.data?.message &&
          /sku.*(tồn tại|duplicate|already exists)/i.test(apiErr.data.message))
      ) {
        form.setFields([
          {
            name: "sku",
            errors: [
              "Mã hàng này đã tồn tại. Vui lòng nhập mã khác.",
            ],
          },
        ]);
        return;
      }

      // 3. Base UOM error
      if (
        apiErr?.data?.message &&
        /đơn vị (tính|gốc)/i.test(apiErr.data.message)
      ) {
        form.setFields([
          {
            name: "baseUnit",
            errors: [apiErr.data.message],
          },
        ]);
        return;
      }

      // 4. Fallback general error
      if (apiErr?.data?.message) {
        setErrorMsg(apiErr.data.message);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Đã xảy ra lỗi khi tạo sản phẩm.");
      }
    }
  };

  const currentBaseUomName =
    uoms.find((u) => u.code === selectedBaseUnit)?.name ||
    selectedBaseUnit ||
    "Đơn vị cơ bản";

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/products")}
        >
          Quay lại
        </Button>
      </div>

      <PageHeader
        title="Thêm sản phẩm"
        icon={<AppstoreAddOutlined />}
        breadcrumbItems={[
          { title: "Sản phẩm", path: "/products" },
          "Thêm mới",
        ]}
      />

      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          wholeBaseUnits: true,
          color: "",
        }}
        className="space-y-6"
      >
        {/* Hidden input for selecting images */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          className="hidden"
        />

        {/* =========================================================================
            KHỐI 1: THÔNG TIN CHUNG & HÌNH ẢNH (Bố cục 2 cột theo đúng Wireframe)
           ========================================================================= */}
        <Card className="p-5">
          <div className="border-b border-border-divider pb-2 mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-text-main m-0">
              Thông tin chung
            </h3>
            <span className="text-xs text-text-muted">
              {previewUrls.length}/5 ảnh đã chọn
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Cột trái: Các trường thông tin (8 / 12) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <Form.Item
                    name="name"
                    label="Tên sản phẩm (*)"
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: "Vui lòng nhập tên sản phẩm.",
                      },
                      { max: 200, message: "Tên sản phẩm tối đa 200 ký tự." },
                    ]}
                  >
                    <Input placeholder="Ví dụ: Gạch Men Ceramic Viglacera 60x60 Vân Đá..." />
                  </Form.Item>
                </div>

                <div className="sm:col-span-5">
                  <Form.Item
                    name="sku"
                    label="Mã hàng (*)"
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: "Vui lòng nhập mã hàng.",
                      },
                      { max: 60, message: "Mã hàng tối đa 60 ký tự." },
                    ]}
                  >
                    <Input
                      placeholder="Ví dụ: GAC-6060-VIG01"
                      className="font-mono uppercase"
                    />
                  </Form.Item>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Form.Item
                  name="brand"
                  label="Thương hiệu"
                  rules={[
                    { max: 100, message: "Thương hiệu tối đa 100 ký tự." },
                  ]}
                >
                  <Input placeholder="Viglacera, Prime, Đồng Tâm, Taicera..." />
                </Form.Item>

                <Form.Item
                  name="origin"
                  label="Xuất xứ"
                  rules={[{ max: 100, message: "Xuất xứ tối đa 100 ký tự." }]}
                >
                  <Input placeholder="Việt Nam, Ấn Độ, Tây Ban Nha, Ý..." />
                </Form.Item>
              </div>

              <Form.Item
                name="description"
                label="Mô tả"
                rules={[
                  { max: 2000, message: "Mô tả chi tiết tối đa 2000 ký tự." },
                ]}
              >
                <Input.TextArea
                  rows={3}
                  placeholder="Mô tả công năng, vị trí sử dụng (phòng khách, nhà tắm, ngoại thất), đặc tính bề mặt..."
                />
              </Form.Item>
            </div>

            {/* Cột phải: Khu vực thêm ảnh (4 / 12) */}
            <div className="lg:col-span-4 flex flex-col items-center">
              <div className="w-full max-w-[260px] flex flex-col gap-3">
                {/* Khung ảnh chính */}
                <div
                  className="w-full aspect-square rounded-md border-2 border-dashed border-border-divider hover:border-brand-primary transition-colors flex flex-col items-center justify-center p-2 relative bg-surface-neutral overflow-hidden group cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                  title="Nhấn để chọn ảnh từ máy tính"
                >
                  {previewUrls[0] ? (
                    <>
                      <img
                        src={previewUrls[0]}
                        alt="Ảnh chính sản phẩm"
                        className="w-full h-full object-cover rounded-sm"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-white hover:text-white"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                          }}
                        >
                          Thay đổi
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<DeleteOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveImage(0);
                          }}
                        />
                      </div>
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 text-(length:--font-size-sm) font-medium bg-black/60 text-white rounded-sm">
                        Ảnh chính
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-3 text-text-muted">
                      <PictureOutlined className="text-3xl text-text-muted mb-2 group-hover:text-brand-primary transition-colors" />
                      <span className="text-xs font-semibold text-text-main group-hover:text-brand-primary">
                        Thêm ảnh chính
                      </span>
                      <span className="text-(length:--font-size-sm) text-text-muted mt-1">
                        PNG, JPG, WebP tối đa 5MB
                      </span>
                    </div>
                  )}
                </div>

                {/* Dải thumbnail ảnh phụ (+, +, +) */}
                <div className="grid grid-cols-3 gap-2 w-full">
                  {[1, 2, 3].map((slotIndex) => {
                    const hasImage = previewUrls[slotIndex];
                    return (
                      <div
                        key={slotIndex}
                        className="aspect-square rounded-sm border-2 border-dashed border-border-divider hover:border-brand-primary transition-colors flex items-center justify-center relative bg-surface-neutral overflow-hidden group cursor-pointer"
                        onClick={() => fileInputRef.current?.click()}
                        title={
                          hasImage
                            ? `Ảnh phụ ${slotIndex}`
                            : `Thêm ảnh phụ ${slotIndex}`
                        }
                      >
                        {hasImage ? (
                          <>
                            <img
                              src={hasImage}
                              alt={`Ảnh phụ ${slotIndex}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              className="absolute top-1 right-1 text-white bg-black/60 hover:bg-black rounded-full w-4 h-4 flex items-center justify-center text-(length:--font-size-sm) cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveImage(slotIndex);
                              }}
                            >
                              <CloseOutlined />
                            </button>
                          </>
                        ) : (
                          <PlusOutlined className="text-sm text-text-muted group-hover:text-brand-primary" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* =========================================================================
            HÀNG 2: THUỘC TÍNH & ĐƠN VỊ TÍNH (Grid 2 cột song song theo Wireframe)
           ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {/* KHỐI 2: THUỘC TÍNH */}
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2 mb-4">
                Thuộc tính
              </h3>

              {/* Dài - Rộng - Cao (3 ô kích thước) */}
              <div className="grid grid-cols-3 gap-3 mb-2">
                <Form.Item
                  name="lengthMm"
                  label="Dài (m)"
                  dependencies={["widthMm"]}
                  rules={[validateDimension("Dài", "widthMm", "Rộng")]}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="0,6"
                    className="font-mono text-center"
                  />
                </Form.Item>

                <Form.Item
                  name="widthMm"
                  label="Rộng (m)"
                  dependencies={["lengthMm"]}
                  rules={[validateDimension("Rộng", "lengthMm", "Dài")]}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="0,6"
                    className="font-mono text-center"
                  />
                </Form.Item>

                <Form.Item
                  name="thicknessMm"
                  label="Cao / Dày (m)"
                  rules={[validateDimension("Cao / Dày")]}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="0,0095"
                    className="font-mono text-center"
                  />
                </Form.Item>
              </div>

              {/* Phân loại danh mục */}
              <Form.Item
                name="categoryId"
                label="Phân loại (*)"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng chọn phân loại sản phẩm.",
                  },
                ]}
              >
                <Select
                  placeholder="Chọn phân loại"
                  loading={isLoadingOptions}
                  notFoundContent="Không có danh mục đang hoạt động"
                  options={categories.map(({ id, name }) => ({
                    value: id,
                    label: name,
                  }))}
                />
              </Form.Item>

              {/* Chất liệu & Bề mặt */}
              <div className="grid grid-cols-2 gap-3">
                <Form.Item name="material" label="Chất liệu">
                  <Select
                    allowClear
                    placeholder="Chọn chất liệu"
                    options={[
                      { value: "Ceramic", label: "Ceramic" },
                      { value: "Granite", label: "Granite" },
                      { value: "Porcelain", label: "Porcelain" },
                      { value: "Bán sứ", label: "Bán sứ" },
                      { value: "Đá tự nhiên", label: "Đá tự nhiên" },
                    ]}
                  />
                </Form.Item>

                <Form.Item name="surface" label="Bề mặt">
                  <Select
                    allowClear
                    placeholder="Chọn bề mặt"
                    options={[
                      { value: "Men bóng Nano", label: "Men bóng Nano" },
                      { value: "Men mờ (Matt)", label: "Men mờ (Matt)" },
                      { value: "Nhám chống trơn", label: "Nhám chống trơn" },
                      {
                        value: "Bán bóng (Lappato)",
                        label: "Bán bóng (Lappato)",
                      },
                    ]}
                  />
                </Form.Item>
              </div>

              {/* Màu sắc */}
              <Form.Item
                name="color"
                label="Màu sắc"
                rules={[{ max: 160, message: "Màu sắc tối đa 160 ký tự." }]}
              >
                <Input placeholder="Trắng vân đá, Ghi xám, Vàng kem..." />
              </Form.Item>
            </div>
          </Card>

          {/* KHỐI 3: ĐƠN VỊ TÍNH */}
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2 mb-4">
                Đơn vị tính
              </h3>

              {/* Đơn vị cơ bản & Checkbox nguyên chiếc */}
              <div className="space-y-3 mb-4">
                  <Form.Item
                  name="baseUnit"
                  label="Đơn vị cơ bản (*)"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng chọn đơn vị cơ bản.",
                    },
                  ]}
                >
                  <Select
                    placeholder="Chọn đơn vị cơ bản (Viên, Mét vuông...)"
                    loading={isLoadingOptions}
                    options={uoms.map((u) => ({
                      value: u.code,
                      label: u.code,
                    }))}
                  />
                </Form.Item>

                <Form.Item
                  name="wholeBaseUnits"
                  valuePropName="checked"
                  className="m-0"
                >
                  <Checkbox>
                    Tính nguyên viên (không chia lẻ số lượng, ví dụ: Viên)
                  </Checkbox>
                </Form.Item>
              </div>

              {/* Quy đổi đơn vị (optional) */}
              <div className="pt-3 border-t border-border-divider">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-text-main">
                    Quy đổi đơn vị (tùy chọn)
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<PlusOutlined />}
                    onClick={handleAddConversion}
                  >
                    Thêm dòng
                  </Button>
                </div>

                {!selectedBaseUnit && (
                  <p className="text-xs text-text-muted italic mb-3">
                    Hãy chọn đơn vị cơ bản ở trên trước khi thêm quy đổi đơn vị.
                  </p>
                )}

                {conversions.length === 0 ? (
                  <div className="rounded-sm border border-dashed border-border-divider p-3 text-center text-xs text-text-muted">
                    Chưa có quy đổi đơn vị nào.
                  </div>
                ) : (
                  <div className="space-y-2 mt-2">
                    {conversions.map((conv, idx) => {
                      // Filter eligible UoMs: exclude base unit and already selected in other rows
                      const otherSelectedUoms = conversions
                        .filter((c) => c.key !== conv.key && c.uomId)
                        .map((c) => c.uomId);

                      const eligibleUoms = uoms.filter(
                        (u) =>
                          u.code !== selectedBaseUnit &&
                          !otherSelectedUoms.includes(u.id),
                      );

                      return (
                        <div
                          key={conv.key}
                          className="flex items-center gap-2 p-2 rounded-sm bg-surface-neutral border border-border-divider text-xs"
                        >
                          <span className="text-text-muted font-medium w-4">
                            {idx + 1}.
                          </span>
                          <span className="text-text-muted">1</span>
                          <div className="w-36">
                            <Select
                              size="small"
                              placeholder="Đơn vị"
                              value={conv.uomId || undefined}
                              onChange={(val) =>
                                handleUpdateConversion(conv.key, "uomId", val)
                              }
                              options={eligibleUoms.map((u) => ({
                                value: u.id,
                                label: u.code,
                              }))}
                            />
                          </div>
                          <span className="text-text-muted">=</span>
                          <div className="w-24">
                            <Input
                              size="small"
                              inputMode="decimal"
                              placeholder="Hệ số"
                              value={conv.basePerUnit}
                              onChange={(e) =>
                                handleUpdateConversion(
                                  conv.key,
                                  "basePerUnit",
                                  e.target.value,
                                )
                              }
                              className="font-mono text-center"
                            />
                          </div>
                          <span className="text-text-main font-medium truncate max-w-[80px]">
                            {currentBaseUomName}
                          </span>
                          <Button
                            size="sm"
                            variant="danger"
                            icon={<DeleteOutlined />}
                            onClick={() => handleRemoveConversion(conv.key)}
                            className="ml-auto"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* =========================================================================
            KHỐI 4: ĐỊNH MỨC TỒN KHO (OPTIONAL) (Thẻ rộng toàn trang theo Wireframe)
           ========================================================================= */}
        <Card className="p-5">
          <div className="border-b border-border-divider pb-2 mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-text-main m-0">
              Định mức tồn kho (tùy chọn)
            </h3>
            <span className="text-xs text-text-muted">
              Cảnh báo thiếu hàng khi tồn kho xuống dưới mức ít nhất
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Form.Item
              name="thresholdWarehouseId"
              label="Kho áp dụng"
              tooltip="Chọn kho hàng để cài định mức tồn cho sản phẩm này"
            >
              <Select
                placeholder="Chọn kho áp dụng"
                loading={isLoadingOptions}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.name} (${w.code})`,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="thresholdMinQty"
              label={`Tồn ít nhất (${currentBaseUomName})`}
              tooltip="Khi tồn kho dưới mức này, hệ thống sẽ báo cần nhập thêm hàng"
            >
              <Input
                inputMode="decimal"
                placeholder="0"
                className="font-mono"
              />
            </Form.Item>

            <Form.Item
              name="thresholdTargetQty"
              label={`Mức tồn mong muốn (${currentBaseUomName})`}
              tooltip="Số lượng tồn kho mong muốn giữ trong kho"
            >
              <Input
                inputMode="decimal"
                placeholder="0"
                className="font-mono"
              />
            </Form.Item>
          </div>
        </Card>

        {/* =========================================================================
            ACTION BAR (Nút hành động góc dưới)
           ========================================================================= */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => navigate("/products")}>
            Hủy
          </Button>
          <Button type="primary" leftIcon={<SaveOutlined />} loading={isLoading} onClick={handleSubmit}>
            Lưu
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ProductCreatePage;
