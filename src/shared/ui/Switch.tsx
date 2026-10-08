import { Switch as AntSwitch, type SwitchProps as AntSwitchProps } from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

/**
 * Props của component Switch (thừa hưởng từ Ant Design SwitchProps).
 */
export type SwitchProps = AntSwitchProps;

/**
 * Nút gạt chuyển đổi trạng thái (Switch):
 * Cho phép chuyển đổi giữa 2 trạng thái Bật / Tắt (On / Off).
 */
export const Switch: FC<SwitchProps> = ({ className, ...props }) => (
  <AntSwitch className={clsx(className)} {...props} />
);
