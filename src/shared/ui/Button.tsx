import React from 'react';
import { Button as AntdButton, type ButtonProps } from 'antd';

export type { ButtonProps };

export const Button: React.FC<ButtonProps> = (props) => {
  return <AntdButton {...props} />;
};
