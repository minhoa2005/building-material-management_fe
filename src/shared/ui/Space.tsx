import React from 'react';
import { Space as AntdSpace, type SpaceProps } from 'antd';

export type { SpaceProps };

export const Space: React.FC<SpaceProps> = (props) => {
  return <AntdSpace {...props} />;
};
