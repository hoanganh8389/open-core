// @bizcity-layer P permissions
// [2026-12-05 05:31 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-3B — R-USER-29 (bizcity_users@1 1.2.0 §14.4): xác thực lại bằng mật khẩu trước việc rủi ro cao, có hãm số lần nhập sai.
/**
 * XÁC THỰC LẠI (step-up). Một chỗ ghi: `user_sessions.step_up_at` của phiên `ssn` đang gọi (không gắn vào người). Còn hiệu lực ≤ 10 phút (`stepUpValid`).
 *   requireStepUp(tx, me, confirmPassword?)  cổng cho action rủi ro cao: còn hiệu lực ⇒ qua; chưa mà có confirmPassword đúng ⇒ ghi step_up_at rồi qua;
 *                                            không ⇒ FORBIDDEN + AUTH_STEP_UP_REQUIRED. Cùng cách với core.roles.assign (confirmPassword trong lời gọi).
 *   core.auth.step-up                        POST /api/v1/auth/step-up {password} → {ok, expiresAt}: màn nhập lại mật khẩu gọi trước, rồi gọi action rủi ro.
 * Hãm nhập sai (R-USER-36): bộ hãm riêng stepup.user (auth_throttle, theo tenant + người), KHÔNG dùng bộ đếm đăng nhập — xem guessGuardedPasswordCheck.
 */
import { sql } from 'kysely';
import { z } from 'zod';
import { ERROR_CODES } from '@bizcity/contracts';
import { db, type Db } from '../db/client.js';
import { defineAction } from './actions.js';
import type { AuthContext } from './auth.js';
import { authError, caller, dummy, iso, toSec } from './auth-session.js';
import { lockoutThresholdOf } from './auth-token-actions.js';
import { AppError } from './errors.js';
import * as P from './security/auth-policy.js';
import { verifyPassword } from './security/password.js';

export const stepUpRequired = (message = 'Việc này rủi ro cao — nhập lại mật khẩu của bạn (trong 10 phút) rồi làm lại'): AppError =>
  new AppError(ERROR_CODES.FORBIDDEN, message, 403, { reason: 'AUTH_STEP_UP_REQUIRED' });

// [2026-12-05 06:56 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-STEPUP — R-USER-36: MỘT chỗ kiểm mật khẩu hiện tại cho đổi mật khẩu + xác thực lại; bộ đếm riêng ở auth_throttle, KHÔNG dùng failed_login_count của đăng nhập
/**
 * Kiểm mật khẩu của chính người gọi qua bộ hãm `kind` (change-password.user | stepup.user), khoá bucketHash(kind, [tenant, userId]), đếm ở auth_throttle
 * (window_start = 0, locked_until). Quyết bằng guessOutcome (hàm thuần có vector): đang khoá ⇒ 429 AUTH_TEMPORARILY_LOCKED, KHÔNG kiểm mật khẩu, KHÔNG đếm;
 * sai ⇒ đếm nguyên tử (câu tự commit — giao dịch action bị huỷ khi ném lỗi), chạm ngưỡng ⇒ khoá luôn, chưa chạm ⇒ 401 AUTH_INVALID_CREDENTIALS; đúng ⇒ bộ đếm bộ này về 0.
 * Không chạm users.failed_login_count / locked_until: kẻ cầm trộm vé dò mật khẩu qua đường này không khoá được người thật khỏi ĐĂNG NHẬP.
 */
export async function guessGuardedPasswordCheck(tx: Db, me: AuthContext & { userId: string }, kind: P.GuessKind, password: string): Promise<void> {
  const now = P.unixSec();
  const bucket = P.bucketHash(kind, [me.tenantId, me.userId]);
  const b = await db.selectFrom('auth_throttle').select(['count', 'locked_until']).where('bucket_hash', '=', bucket).where('window_start', '=', '0').executeTakeFirst();
  const failuresBefore = Number(b?.count ?? 0);
  const lockedUntil = toSec(b?.locked_until);
  const threshold = await lockoutThresholdOf(tx, me.tenantId);
  const pre = P.guessOutcome({ kind, lockedUntil, nowSec: now, passwordOk: false, failuresBefore, threshold });
  if (pre.http === 429 && pre.failuresAfter === failuresBefore) throw authError('AUTH_TEMPORARILY_LOCKED', { retryAfter: pre.retryAfterSec }); // đang khoá: không kiểm mật khẩu, không đếm
  const u = await tx.selectFrom('users').select(['password_hash', 'password_set_at']).where('id', '=', me.userId).executeTakeFirst();
  const usable = !!u && u.password_set_at !== null;
  const ok = await verifyPassword(password, usable ? u!.password_hash : await dummy());
  if (usable && ok) {
    if (failuresBefore > 0 || lockedUntil != null) await db.updateTable('auth_throttle').set({ count: 0, locked_until: null, updated_at: new Date() }).where('bucket_hash', '=', bucket).where('window_start', '=', '0').execute();
    return;
  }
  const n = Number((await sql<{ n: number }>`SELECT bizcity_auth_throttle_hit(${bucket}, 0) AS n`.execute(db)).rows[0]?.n ?? 0);
  const fin = P.guessOutcome({ kind, lockedUntil: null, nowSec: now, passwordOk: false, failuresBefore: n - 1, threshold });
  if (fin.http === 429 && fin.lockSeconds) {
    await db.updateTable('auth_throttle').set({ locked_until: new Date((now + fin.lockSeconds) * 1000) }).where('bucket_hash', '=', bucket).where('window_start', '=', '0').execute();
    throw authError('AUTH_TEMPORARILY_LOCKED', { retryAfter: fin.retryAfterSec });
  }
  throw authError('AUTH_INVALID_CREDENTIALS');
}

/** Cổng xác thực lại cho action rủi ro cao. Vé không có phiên (`ssn`): chỉ confirmPassword trong chính lời gọi, không ghi gì. */
export async function requireStepUp(tx: Db, me: AuthContext & { userId: string }, confirmPassword?: string): Promise<void> {
  if (me.sessionId) {
    const s = await tx.selectFrom('user_sessions').select('step_up_at').where('id', '=', me.sessionId).where('user_id', '=', me.userId).executeTakeFirst();
    if (P.stepUpValid(toSec(s?.step_up_at), P.unixSec())) return;
  }
  if (!confirmPassword) throw stepUpRequired();
  await guessGuardedPasswordCheck(tx, me, 'stepup.user', confirmPassword);
  if (me.sessionId) await tx.updateTable('user_sessions').set({ step_up_at: sql`now()` }).where('id', '=', me.sessionId).execute();
}

export const authStepUpAction = defineAction({
  id: 'core.auth.step-up', title: 'Nhập lại mật khẩu để làm việc rủi ro cao', tags: ['auth'],
  description: 'Nhập lại mật khẩu của chính mình ⇒ phiên này được làm việc rủi ro cao (khoá người dùng, đặt lại mật khẩu, tạo với mật khẩu tạm, gán vai quyền cao) trong 10 phút. Sai nhiều lần ⇒ tạm khoá riêng của bước này (không ảnh hưởng đăng nhập).',
  permission: 'public', effect: 'write', idempotency: 'natural', sideEffects: ['settings'], secretInput: true,
  publicWrite: { reason: 'đã đăng nhập — kiểm trong handler (người dùng có phiên, không khoá API); mở cả khi đang phải đổi mật khẩu sẽ bị cổng R-USER-22 chặn' },
  input: z.object({ password: z.string().min(1).max(1024) }),
  output: z.object({ ok: z.literal(true), expiresAt: z.string() }).strict(),
  expose: { http: { method: 'POST', path: '/api/v1/auth/step-up' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED, ERROR_CODES.FORBIDDEN, ERROR_CODES.RATE_LIMITED],
  evidence: { objectType: 'session', objectId: () => undefined },
  async handler(ctx, input) {
    const me = caller(ctx);
    if (!me.sessionId) throw authError('AUTH_SESSION_REVOKED'); // vé cũ không có phiên: đăng nhập lại để có phiên
    const tx = ctx.data.tx as unknown as Db;
    await guessGuardedPasswordCheck(tx, me, 'stepup.user', input.password);
    const now = P.unixSec();
    const r = await tx.updateTable('user_sessions').set({ step_up_at: sql`now()` }).where('id', '=', me.sessionId).where('user_id', '=', me.userId).where('revoked_at', 'is', null).executeTakeFirst();
    if (!Number(r.numUpdatedRows ?? 0)) throw authError('AUTH_SESSION_REVOKED');
    return { ok: true as const, expiresAt: iso(now + P.AUTH_POLICY.stepUpSeconds) };
  },
});
