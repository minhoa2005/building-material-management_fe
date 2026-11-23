import { CheckCircleFilled, CloseCircleOutlined } from '@ant-design/icons';
import clsx from 'clsx';
import type { FC } from 'react';
import { PASSWORD_RULES } from '../lib/passwordPolicy';

export interface PasswordChecklistProps {
  value: string;
  className?: string;
}

/** Live checklist of the password policy; each rule is announced as met or not met, not by colour alone. */
export const PasswordChecklist: FC<PasswordChecklistProps> = ({ value, className }) => (
  <ul className={clsx('grid gap-2 sm:grid-cols-2', className)} aria-label="Yêu cầu mật khẩu mới">
    {PASSWORD_RULES.map((rule) => {
      const passed = rule.test(value);
      return (
        <li key={rule.key} className="flex items-center gap-2 text-(length:--font-size-sm)">
          {passed
            ? <CheckCircleFilled aria-hidden="true" className="text-status-success" />
            : <CloseCircleOutlined aria-hidden="true" className="text-text-secondary" />}
          <span className={passed ? 'text-text-main' : 'text-text-secondary'}>{rule.label}</span>
          <span className="sr-only">{passed ? ': đã đạt' : ': chưa đạt'}</span>
        </li>
      );
    })}
  </ul>
);
