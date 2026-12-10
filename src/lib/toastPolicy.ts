/** Toast süre politikası: eylem sunan (yeniden bağlan) hata toast'ları daha uzun görünür kalır. */
export const TOAST_DEFAULT_MS = 3600;
export const TOAST_ACTIONABLE_MS = 9000;

const AUTH_ERROR_RE = /oturum|yetkilendirme|token|yeniden bağlan|client id/i;

export function isAuthErrorMessage(message: string, tone: string): boolean {
  return tone === 'error' && AUTH_ERROR_RE.test(message);
}

export function defaultToastDuration(message: string, tone: string): number {
  return isAuthErrorMessage(message, tone) ? TOAST_ACTIONABLE_MS : TOAST_DEFAULT_MS;
}
