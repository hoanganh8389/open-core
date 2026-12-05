// @bizcity-layer P core
// [2026-12-05 06:24 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-DRIFT — R-USER-30: mã một lần / vé / mật khẩu không vào log, kể cả khi nằm ở query của URL (GET /auth/invite?token=…).
/**
 * Che giá trị các tham số nhạy cảm trong URL trước khi ghi log yêu cầu. Hàm thuần, không đọc env.
 *   redactLogUrl(url)            `/api/v1/auth/invite?token=abc&x=1` ⇒ `/api/v1/auth/invite?token=[REDACTED]&x=1`
 *   loggerWithRedaction(logger)  tuỳ chọn logger của Fastify có serializer `req` đã che (true ⇒ bật mặc định có che; false/undefined ⇒ giữ nguyên)
 */
export const SENSITIVE_QUERY_PARAMS: readonly string[] = ['token', 'refresh', 'refresh_token', 'refreshtoken', 'access_token', 'accesstoken', 'password', 'secret', 'code', 'otp', 'api_key', 'apikey'];
const SENSITIVE = new Set(SENSITIVE_QUERY_PARAMS);
export const REDACTED = '[REDACTED]';

/** Che giá trị của tham số nhạy cảm (so khoá không phân biệt hoa thường, cả khoá bị mã hoá %xx); phần còn lại của URL giữ nguyên từng ký tự. */
export function redactLogUrl(url: string): string {
  const i = url.indexOf('?');
  if (i < 0) return url;
  const hash = url.indexOf('#', i);
  const end = hash < 0 ? url.length : hash;
  const query = url.slice(i + 1, end).split('&').map((pair) => {
    const eq = pair.indexOf('=');
    const rawKey = eq < 0 ? pair : pair.slice(0, eq);
    let key = rawKey;
    try { key = decodeURIComponent(rawKey.replace(/\+/g, ' ')); } catch { /* nuot-loi: khoá không giải mã được ⇒ so nguyên văn */ }
    return SENSITIVE.has(key.toLowerCase()) ? `${rawKey}=${REDACTED}` : pair;
  }).join('&');
  return `${url.slice(0, i + 1)}${query}${url.slice(end)}`;
}

interface LogReq { method?: string; url?: string; hostname?: string; host?: string; ip?: string; socket?: { remotePort?: number } }
/** Serializer `req` thay cho mặc định của Fastify: cùng các trường (method, url, host, remoteAddress, remotePort), url đã che. */
export const redactingReqSerializer = (req: LogReq): Record<string, unknown> => ({
  method: req.method, url: req.url === undefined ? undefined : redactLogUrl(req.url), host: req.hostname ?? req.host, remoteAddress: req.ip, remotePort: req.socket?.remotePort,
});

/** Tuỳ chọn `logger` của Fastify với serializer `req` đã che. `false` / `undefined` ⇒ false (log tắt); `true` ⇒ bật; object ⇒ giữ tuỳ chọn; serializer `req` luôn là bản đã che (không để app vô tình ghi lại mã). */
export function loggerWithRedaction(logger?: boolean | Record<string, unknown>): false | Record<string, unknown> {
  if (!logger) return false;
  const own = logger === true ? {} : logger;
  const ser = (own.serializers ?? {}) as Record<string, unknown>;
  return { ...own, serializers: { ...ser, req: redactingReqSerializer } };
}
