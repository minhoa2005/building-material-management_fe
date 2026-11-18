import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { Form } from "@shared/ui";
import { store } from "@app/store";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReplenishmentProductTable } from "./ReplenishmentProductTable";

afterEach(cleanup);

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

  it("overwrites area quantity on blur, displays breakdown without rounding label, and rejects fractional whole units", async () => {
    const areaProduct = {
      id: "p-area",
      sku: "GAC-60",
      name: "Gạch 60x60",
      baseUnit: "PIECE",
      wholeBaseUnits: true,
      units: [
        { id: "u1", code: "PIECE", name: "Viên", basePerUnit: "1" },
        { id: "u2", code: "BOX", name: "Thùng", basePerUnit: "4", isCarton: true },
        { id: "u3", code: "M2", name: "m²", basePerUnit: "2.777777777778", areaMm2: "1000000" },
      ],
    };

    function AreaWrapper({
      initialEnteredQty,
      initialUnit = "M2",
      onInvalidate = vi.fn(),
    }: {
      initialEnteredQty: string;
      initialUnit?: string;
      onInvalidate?: () => void;
    }) {
      const [form] = Form.useForm();
      const watchedLines = Form.useWatch("lines", form) || [
        { productId: "p-area", enteredUnit: initialUnit, enteredQty: initialEnteredQty },
      ];
      return (
        <Provider store={store}>
          <Form
            form={form}
            initialValues={{
              lines: [{ productId: "p-area", enteredUnit: initialUnit, enteredQty: initialEnteredQty }],
            }}
          >
            <Form.List name="lines">
              {(fields, { remove }) => (
                <ReplenishmentProductTable
                  fields={fields}
                  remove={remove}
                  form={form}
                  lines={watchedLines}
                  products={[areaProduct]}
                  sources={[]}
                  evaluations={[]}
                  warehouseId="w"
                  authorized={true}
                  onInvalidate={onInvalidate}
                />
              )}
            </Form.List>
          </Form>
        </Provider>
      );
    }

    const onInvalidate = vi.fn();
    render(<AreaWrapper initialEnteredQty="20" onInvalidate={onInvalidate} />);
    const input = screen.getByLabelText("Số lượng yêu cầu");
    expect(screen.getByText("14 Thùng · 56 Viên · 20,16 m²")).toBeInTheDocument();
    expect(screen.queryByText(/Làm tròn lên/)).not.toBeInTheDocument();

    fireEvent.blur(input);
    await waitFor(() => expect(input).toHaveValue("20.16"));
    expect(onInvalidate).toHaveBeenCalled();

    cleanup();
    render(<AreaWrapper initialEnteredQty="3.5" initialUnit="BOX" />);
    const cartonInput = screen.getByLabelText("Số lượng yêu cầu");
    fireEvent.change(cartonInput, { target: { value: "3,5" } });
    expect(await screen.findByText("Số thùng phải là số nguyên")).toBeInTheDocument();

    cleanup();
    render(<AreaWrapper initialEnteredQty="50" initialUnit="PIECE" />);
    const pieceInput = screen.getByLabelText("Số lượng yêu cầu");
    fireEvent.change(pieceInput, { target: { value: "55.5" } });
    expect(
      await screen.findByText("Số lượng theo đơn vị gốc phải là số nguyên"),
    ).toBeInTheDocument();
  });
});
