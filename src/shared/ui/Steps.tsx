import {
  Steps as AntSteps,
  type StepsProps as AntStepsProps,
} from 'antd';
import clsx from 'clsx';
import type { FC } from 'react';

/**
 * Props của component Steps (thừa hưởng từ Ant Design StepsProps).
 */
export type StepsProps = AntStepsProps;

/**
 * Props của từng bước (StepProps).
 */
export type StepProps = NonNullable<AntStepsProps['items']>[number];

/**
 * Thanh tiến trình nhiều bước (Steps / Stepper):
 * Điều hướng người dùng qua các giai đoạn tuần tự của một quy trình nghiệp vụ.
 */
export const Steps: FC<StepsProps> = ({ className, ...props }) => (
  <AntSteps className={clsx(className)} {...props} />
);
