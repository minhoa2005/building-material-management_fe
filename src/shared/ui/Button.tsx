import { Button as AntButton, type ButtonProps as AntButtonProps } from 'antd';
import clsx from 'clsx';
import type { FC, MouseEvent, ReactNode } from 'react';
import { useHref, useLinkClickHandler } from 'react-router-dom';

/**
 * Các biến thể giao diện của nút (primary, secondary, outline, danger, ghost, link,...).
 */
export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'danger' | 'danger-outline' | 'ghost' | 'link';

/**
 * Kích thước nút bấm.
 */
export type ButtonSize = 'sm' | 'md' | 'lg' | 'small' | 'middle' | 'large';

/**
 * Props của component Button.
 * Hỗ trợ các thuộc tính mở rộng như điều hướng `to` (React Router Link), `href` (thẻ a), `leftIcon`, `rightIcon`, `variant`.
 */
export interface ButtonProps extends Omit<AntButtonProps, 'size' | 'type' | 'variant'> {
  to?: string;
  href?: string;
  children?: ReactNode;
  target?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  type?: 'primary' | 'ghost' | 'dashed' | 'link' | 'text' | 'default';
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

const SIZE_MAP: Record<ButtonSize, AntButtonProps['size']> = {
  sm: 'small',
  md: 'middle',
  lg: 'large',
  small: 'small',
  middle: 'middle',
  large: 'large',
};

function RouterButton({ to, onClick, target, ...props }: AntButtonProps & { to: string }) {
  const href = useHref(to);
  const followLink = useLinkClickHandler<HTMLElement>(to, { target });

  return (
    <AntButton
      {...props}
      href={href}
      target={target}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) followLink(event);
      }}
    />
  );
}

/**
 * Nút bấm chuẩn của hệ thống (Button):
 * Tự động đồng bộ chiều cao chuẩn 40px với các ô nhập liệu, hỗ trợ chuyển trang (to/href), icon trái/phải và loading state.
 */
export const Button: FC<ButtonProps> = ({
  to,
  href,
  children,
  disabled,
  target,
  leftIcon,
  rightIcon,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  type,
  htmlType,
  icon,
  danger,
  ghost,
  onClick,
  style,
  ...rest
}) => {
  const antdSize = SIZE_MAP[size];

  let antdType: AntButtonProps['type'] = 'default';
  let isDanger = danger;

  if (type) {
    antdType = type === 'ghost' ? 'text' : type;
  } else {
    switch (variant) {
      case 'primary':
        antdType = 'primary';
        break;
      case 'danger':
        antdType = 'primary';
        isDanger = true;
        break;
      case 'danger-outline':
        isDanger = true;
        break;
      case 'ghost':
        antdType = 'text';
        break;
      case 'link':
        antdType = 'link';
        break;
      default:
        antdType = 'default';
    }
  }

  let variantClass = '';
  if (isDanger) {
    variantClass =
      variant === 'danger-outline'
        ? '!border-btn-danger-bg !text-btn-danger-bg hover:!bg-status-danger-light'
        : '!bg-btn-danger-bg hover:!bg-btn-danger-hover active:!bg-btn-danger-active !border-btn-danger-bg !text-btn-primary-text shadow-xs';
  } else if (variant === 'secondary') {
    variantClass =
      '!bg-btn-secondary-bg hover:!bg-btn-secondary-hover-bg !text-btn-secondary-text hover:!text-btn-secondary-hover-text !border-transparent';
  } else if (variant === 'outline') {
    variantClass =
      '!border-btn-outline-border hover:!border-btn-outline-hover-border hover:!text-btn-outline-hover-text text-text-main !bg-transparent';
  } else if (antdType === 'primary') {
    variantClass =
      '!bg-btn-primary-bg hover:!bg-btn-primary-hover active:!bg-btn-primary-active !border-btn-primary-bg !text-btn-primary-text shadow-xs';
  }

  // Kích thước chuẩn: md/lg cao 40px đồng bộ form; sm/small cao 32px đồng bộ bảng dữ liệu
  const isSmall = size === 'sm' || size === 'small';
  const heightClass = isSmall
    ? clsx('!h-8 !min-h-8 text-xs', !children && icon ? '!w-8 !px-0' : '')
    : clsx('!h-10 !min-h-10', !children && icon ? '!w-10 !px-0' : '');

  const buttonProps: AntButtonProps = {
    type: antdType,
    size: antdSize,
    htmlType,
    danger: isDanger,
    ghost,
    loading,
    disabled,
    icon: icon ?? leftIcon,
    onClick,
    className: clsx(heightClass, variantClass, className),
    style,
    children: rightIcon ? <>{children}<span className="ml-1 inline-flex items-center">{rightIcon}</span></> : children,
    ...rest,
  };

  if (to && !disabled && !loading) {
    return <RouterButton {...buttonProps} to={to} target={target} />;
  }

  if (href && !disabled && !loading) {
    return <AntButton {...buttonProps} href={href} target={target} rel="noreferrer" />;
  }

  return <AntButton {...buttonProps} />;
};
