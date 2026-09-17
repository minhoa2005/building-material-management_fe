import { Image as AntImage, type ImageProps as AntImageProps } from 'antd';
import type { FC } from 'react';

export type ImageProps = AntImageProps;

/** Ảnh có preview (AntD). Lớp mỏng để feature không import `antd` trực tiếp. */
export const Image: FC<ImageProps> = (props) => <AntImage {...props} />;
