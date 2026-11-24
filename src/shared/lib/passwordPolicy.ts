export interface PasswordRule {
  key: string;
  label: string;
  test: (value: string) => boolean;
}

/**
 * User-chosen password policy (self-service change and forgot-password-by-OTP).
 * Mirrors the backend `newPasswordRule`; the backend remains authoritative.
 */
export const PASSWORD_RULES: PasswordRule[] = [
  { key: 'length', label: 'Từ 8 đến 72 ký tự', test: (v) => v.length >= 8 && v.length <= 72 },
  { key: 'upper', label: 'Có ít nhất một chữ hoa (A–Z)', test: (v) => /[A-Z]/.test(v) },
  { key: 'lower', label: 'Có ít nhất một chữ thường (a–z)', test: (v) => /[a-z]/.test(v) },
  { key: 'digit', label: 'Có ít nhất một chữ số (0–9)', test: (v) => /[0-9]/.test(v) },
  { key: 'space', label: 'Không chứa khoảng trắng', test: (v) => v.length > 0 && !/\s/.test(v) },
];

export const passwordMeetsPolicy = (value: string) => PASSWORD_RULES.every((rule) => rule.test(value));
