const ACCESS_TOKEN_KEY = 'claim_access_token';

// NỢ BẢO MẬT (audit 13/09/2026, finding F10 — mức Low): access token lưu bền trong
// localStorage nên script cùng origin đọc được. Bản sửa chuyển token vào memory đã bị hoàn
// nguyên vì làm mất đăng nhập mỗi lần F5: không có luồng silent refresh lúc load app, và
// backend chưa set refresh token dạng httpOnly cookie.
//
// Hướng xử lý dứt điểm (làm thành thay đổi riêng, cần test runtime):
//   1. Backend set refresh token vào httpOnly cookie khi login/refresh, đọc lại từ cookie.
//      /auth/refresh đã có sẵn rotation + reuse detection.
//   2. FE gọi refresh lúc load app và khi gặp 401, giữ access token trong memory.
// Xem docs/security-audit-2026-09-13.md (F10). Giảm thiểu hiện tại: CSP trong nginx.conf.

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or security errors
  }
}

export function clearAccessToken(): void {
  setAccessToken(null);
}
