import React from 'react';
import { Tag as AntdTag, type TagProps } from 'antd';

export type { TagProps };

export const Tag: React.FC<TagProps> = (props) => {
  return <AntdTag {...props} />;
};
