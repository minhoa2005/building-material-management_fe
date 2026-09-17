import React from 'react';
import { Input as AntdInput, type InputProps, type InputRef } from 'antd';
import type { SearchProps } from 'antd/es/input';

export type { InputProps, SearchProps, InputRef };

type CompoundedInput = React.ForwardRefExoticComponent<
  InputProps & React.RefAttributes<InputRef>
> & {
  Search: typeof AntdInput.Search;
  TextArea: typeof AntdInput.TextArea;
  Password: typeof AntdInput.Password;
};

const BaseInput = React.forwardRef<InputRef, InputProps>((props, ref) => {
  return <AntdInput ref={ref} {...props} />;
});

BaseInput.displayName = 'Input';

export const Input = BaseInput as CompoundedInput;
Input.Search = AntdInput.Search;
Input.TextArea = AntdInput.TextArea;
Input.Password = AntdInput.Password;
