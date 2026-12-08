import { InfoCircleOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "@shared/ui";

export function LooseCartonHint({ cartons, cartonName }: { cartons: string; cartonName: string }) {
  return (
    <div className="flex items-center gap-1 text-left text-(length:--font-size-sm) text-text-secondary">
      <span role="status" className="tabular-nums">Đủ {cartons} {cartonName}</span>
      <Tooltip
        title={`Nếu là hàng nguyên thùng, chọn đơn vị ${cartonName}.`}
        placement="bottomLeft"
        trigger={["hover", "focus", "click"]}
      >
        <Button
          type="text"
          size="small"
          className="shrink-0"
          aria-label="Hướng dẫn chọn đơn vị"
          icon={<InfoCircleOutlined />}
        />
      </Tooltip>
    </div>
  );
}
