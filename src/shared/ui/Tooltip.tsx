import React from 'react';
import { Tooltip as AntdTooltip, type TooltipProps } from 'antd';

export type { TooltipProps };

export const Tooltip: React.FC<TooltipProps> = (props) => {
  return <AntdTooltip {...props} />;
};
