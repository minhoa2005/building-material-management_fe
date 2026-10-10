import { Image as AntImage, type ImageProps as AntImageProps } from 'antd';
import type { FC } from 'react';

export type ImageProps = AntImageProps;

type CompoundedImage = FC<ImageProps> & {
  PreviewGroup: typeof AntImage.PreviewGroup;
};

/** Ảnh có preview (AntD). Lớp mỏng để feature không import `antd` trực tiếp. */
export const Image: CompoundedImage = Object.assign(
  (props: ImageProps) => <AntImage {...props} />,
  {
    PreviewGroup: AntImage.PreviewGroup,
  },
);
