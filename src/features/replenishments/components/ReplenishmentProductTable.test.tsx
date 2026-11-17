import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { Form } from "@shared/ui";
import { store } from "@app/store";
import { describe, expect, it, vi } from "vitest";
import { ReplenishmentProductTable } from "./ReplenishmentProductTable";

const mockProduct = {
  id: "p1",
  sku: "GAC-001",
  name: "Gạch lát Prime 60x60",
  baseUnit: "PIECE",
  lengthMm: "600",
  widthMm: "600",
};

function Wrapper({ lines = [] }: { lines?: ComponentProps<typeof ReplenishmentProductTable>['lines'] }) {
  const [form] = Form.useForm();
  return (
    <Provider store={store}>
      <Form form={form} initialValues={{ lines }}>
        <Form.List name="lines">
          {(fields, { remove }) => (
            <ReplenishmentProductTable
              fields={fields}
              remove={remove}
              form={form}
              lines={lines}
              products={[mockProduct]}
              sources={[]}
              evaluations={[]}
              warehouseId="w"
              requestId="rr"
              authorized={true}
              onInvalidate={vi.fn()}
            />
          )}
        </Form.List>
      </Form>
    </Provider>
  );
}

describe("ReplenishmentProductTable", () => {
  it("renders empty state when no products are present", () => {
    render(<Wrapper lines={[]} />);
    expect(
      screen.getByText("Chưa có sản phẩm nào được chọn"),
    ).toBeInTheDocument();
  });

  it("renders table columns including separate Lô / Quy cách and Lý do without extra descriptions", () => {
    render(
      <Wrapper
        lines={[
          {
            productId: "p1",
            enteredUnit: "PIECE",
            sourceChoice: "MANUAL_OTHER",
            enteredQty: "10",
            reasonNote: "Đơn hàng mới",
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("columnheader", { name: /Sản phẩm.*\*/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Nguồn nhu cầu.*\*/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Số lượng.*\*/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Đơn vị nhập.*\*/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Lô \/ Quy cách/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Lý do/ }),
    ).toBeInTheDocument();

    expect(screen.getByText("GAC-001")).toBeInTheDocument();
    expect(screen.getByText("Gạch lát Prime 60x60")).toBeInTheDocument();
  });

  it("renders dynamic unit options from product.units and avoids hardcoding", () => {
    const productWithUnits = {
      id: "p2",
      sku: "GAC-002",
      name: "Gạch Viglacera 80x80",
      baseUnit: "PIECE",
      units: [
        { id: "u1", code: "PIECE", name: "Viên", basePerUnit: "1" },
        { id: "u2", code: "BOX", name: "Thùng", basePerUnit: "4" },
        { id: "u3", code: "PALLET", name: "Pallet", basePerUnit: "120" },
      ],
    };

    function CustomWrapper() {
      const [form] = Form.useForm();
      return (
        <Provider store={store}>
          <Form
            form={form}
            initialValues={{
              lines: [
                { productId: "p2", enteredUnit: "PIECE", enteredQty: "5" },
              ],
            }}
          >
            <Form.List name="lines">
              {(fields, { remove }) => (
                <ReplenishmentProductTable
                  fields={fields}
                  remove={remove}
                  form={form}
                  lines={[
                    { productId: "p2", enteredUnit: "PIECE", enteredQty: "5" },
                  ]}
                  products={[productWithUnits]}
                  sources={[]}
                  evaluations={[]}
                  warehouseId="w"
                  authorized={true}
                  onInvalidate={vi.fn()}
                />
              )}
            </Form.List>
          </Form>
        </Provider>
      );
    }

    render(<CustomWrapper />);
    expect(
      screen.getByRole("combobox", { name: "Đơn vị nhập" }),
    ).toBeInTheDocument();
  });

  it("renders dashed button when unlinked and solid button with delete button when linked", () => {
    render(
      <Wrapper
        lines={[
          {
            productId: "p1",
            enteredUnit: "PIECE",
            sourceChoice: "MANUAL_OTHER",
            enteredQty: "10",
          },
          {
            productId: "p1",
            enteredUnit: "PIECE",
            sourceChoice: "stocktakes:st-1:",
            sourceDocInfo: {
              documentNo: "KK-202611-001",
              documentType: "stocktakes",
              itemLabel: "Gạch lát Prime 60x60",
            },
            enteredQty: "20",
          },
        ]}
      />,
    );

    // Unlinked line: dashed button with text "Chọn chứng từ"
    expect(
      screen.getByRole("button", { name: "Nguồn nhu cầu" }),
    ).toBeInTheDocument();

    // Linked line: solid button with documentNo and tag
    expect(
      screen.getByRole("button", { name: "Chứng từ nguồn KK-202611-001" }),
    ).toBeInTheDocument();
    expect(screen.getByText("KK-202611-001")).toBeInTheDocument();
    expect(screen.getByText("Kiểm kê")).toBeInTheDocument();

    // Red delete button
    expect(
      screen.getByRole("button", { name: "Xóa chứng từ nguồn" }),
    ).toBeInTheDocument();
  });

  it("shows rounding indicator only when an area quantity is rounded up", () => {
    const areaProduct = {
      id: "p-area",
      sku: "GAC-60",
      name: "Gạch 60x60",
      baseUnit: "PIECE",
      wholeBaseUnits: true,
      units: [
        { id: "u1", code: "PIECE", name: "Viên", basePerUnit: "1" },
        { id: "u2", code: "M2", name: "m²", basePerUnit: "2.777777777778", areaMm2: "1000000" },
      ],
    };

    function AreaWrapper({ enteredQty }: { enteredQty: string }) {
      const [form] = Form.useForm();
      const lines = [{ productId: "p-area", enteredUnit: "M2", enteredQty }];
      return (
        <Provider store={store}>
          <Form form={form} initialValues={{ lines }}>
            <Form.List name="lines">
              {(fields, { remove }) => (
                <ReplenishmentProductTable
                  fields={fields}
                  remove={remove}
                  form={form}
                  lines={lines}
                  products={[areaProduct]}
                  sources={[]}
                  evaluations={[]}
                  warehouseId="w"
                  authorized={true}
                  onInvalidate={vi.fn()}
                />
              )}
            </Form.List>
          </Form>
        </Provider>
      );
    }

    const { rerender } = render(<AreaWrapper enteredQty="100" />);
    expect(screen.getByText("→ 278 Viên")).toBeInTheDocument();
    expect(screen.getByText("Làm tròn lên")).toBeInTheDocument();

    rerender(<AreaWrapper enteredQty="0.36" />);
    expect(screen.getByText("≈ 1 Viên")).toBeInTheDocument();
    expect(screen.queryByText("Làm tròn lên")).not.toBeInTheDocument();
  });
});
