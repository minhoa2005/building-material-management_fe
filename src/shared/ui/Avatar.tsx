import {
  Avatar as AntAvatar,
  type AvatarProps as AntAvatarProps,
} from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

export type AvatarProps = AntAvatarProps;

type CompoundedAvatar = FC<AvatarProps> & {
  Group: typeof AntAvatar.Group;
};

/**
 * Ảnh đại diện người dùng (Avatar):
 * Dùng để hiển thị hình đại diện, chữ cái viết tắt hoặc icon của người dùng hoặc thực thể.
 */
export const Avatar: CompoundedAvatar = Object.assign(
  (({ className, ...props }: AvatarProps) => (
    <AntAvatar className={clsx(className)} {...props} />
  )) as FC<AvatarProps>,
  {
    Group: AntAvatar.Group,
  },
);
