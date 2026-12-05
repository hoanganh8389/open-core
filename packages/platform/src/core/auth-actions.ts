// @bizcity-layer P permissions
// [2026-12-05 12:27 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE — B6 lát 1 (PHASE-003 · 50, chủ duyệt 2026-12-04): bộ action chuẩn core.auth.* của lõi —
//   đăng nhập, làm mới vé (xoay, dùng lại ⇒ thu hồi cả họ), đăng xuất (máy này / mọi máy), me, đổi mật khẩu. bizcity_users@1 1.2.0 §10–§15.
/**
 * PHIÊN CỦA CHÍNH NGƯỜI GỌI — `AUTH_ACTIONS` (bizcity_users@1 1.2.0 §10.1). App gắn: `mountActions(app, [...AUTH_ACTIONS])` và gỡ route tự làm cùng đường dẫn
 * (R-USER-33); lịch dọn: `registerJobs([...AUTH_JOBS])`. Lõi không tự mở đường. Không action nào mở cho trợ lý (expose.mcp false, ai 'deny' — R-USER-18).
 *
 *   core.auth.login            POST /api/v1/auth/login            công khai   {tenantCode?, email, password, refreshTransport?} → LoginResult
 *   core.auth.refresh          POST /api/v1/auth/refresh          công khai   {refreshToken?} hoặc cookie bizcity_rt → LoginResult
 *   core.auth.logout           POST /api/v1/auth/logout           đã đăng nhập {all?} → {revoked}
 *   core.auth.me               GET  /api/v1/auth/me               đã đăng nhập → MeResult
 *   core.auth.change-password  POST /api/v1/auth/change-password  đã đăng nhập {currentPassword, newPassword} → LoginResult
 *
 * Quyết định là hàm thuần có vector (core/security/auth-policy.ts): loginOutcome, refreshDecision, lockoutSeconds, checkPassword…
 * Đơn vị khi đăng nhập (Q-U-2): mã đơn vị nếu gửi; không thì bộ giải theo tên miền của app (registerAuthTenantResolver); không thì đơn vị DUY NHẤT
 * đang hoạt động của bản cài. Tìm thấy đơn vị ⇒ đặt ngữ cảnh RLS (set_config bizcity.tenant_id) rồi mới đọc users — không dùng vai bỏ RLS.
 * Không lộ tài khoản (R-USER-25): email không có vẫn chạy scrypt trên hash giả, được đếm và tạm khoá như email có (bộ đếm ở auth_throttle).
 * Ghi ở nhánh lỗi (bộ đếm sai, tạm khoá, thu hồi cả họ) đi bằng câu tự commit NGOÀI giao dịch của action — giao dịch action bị huỷ khi ném lỗi.
 * Vé truy cập: JWT 30 phút có `ssn` = user_sessions.id; checkSession kiểm phiên chưa thu hồi mỗi yêu cầu (không đệm). Vé làm mới: 32 byte base64url,
 * chỉ lưu băm; ở cookie `bizcity_rt` (HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth) khi gọi qua trình duyệt, ở thân JSON khi
 * `refreshTransport: 'body'` (app di động) hoặc khi gọi không qua HTTP.
 * Thời kỳ chuyển (§17): vé không ssn của đường cũ còn hợp lệ tới hết hạn (checkSession đi câu cũ, không chạm cột 0021).
 * Chưa làm ở lát này: mã một lần (mời / quên / đặt lại / đăng ký — lát 2), core.users.* / core.roles.* (lát 3), cài đặt bizcity.auth.* (dùng số mặc định).
 */
import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { z } from 'zod';
import { ERROR_CODES, type ErrorReason } from '@bizcity/contracts';
import { db, type Db } from '../db/client.js';
import { defineAction, requestHash, redactSecrets, type ActionContext, type AnyActionDef } from './actions.js';
import { writeEvidence } from './audit.js';
import type { AuthContext } from './auth.js';
import { AppError, Errors } from './errors.js';
import { defineSchedule } from './jobs.js';
import { currentRequest } from './request-context.js';
import * as P from './security/auth-policy.js';
import { hashPassword, verifyPassword } from './security/password.js';
import { bumpSession } from './security/session-state.js';
import { ACCESS_TOKEN_SECONDS, signSession } from './security/tokens.js';

/* ── lỗi chuẩn (BIZCITY-ERRORS §4d): một câu cho mỗi lý do ── */

const AUTH_MESSAGES: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng',
  AUTH_ACCOUNT_DISABLED: 'Tài khoản đã bị khoá hoặc đang chờ duyệt — liên hệ quản trị đơn vị',
  AUTH_TEMPORARILY_LOCKED: 'Sai mật khẩu nhiều lần — tài khoản tạm khoá, thử lại sau',
  AUTH_THROTTLED: 'Thử quá nhiều lần — thử lại sau',
  AUTH_SESSION_REVOKED: 'Phiên đăng nhập đã hết hoặc bị thu hồi — đăng nhập lại',
  AUTH_REFRESH_REUSED: 'Vé đăng nhập đã bị dùng lại — mọi máy của phiên này đã bị đăng xuất, đăng nhập lại',
};
const authError = (reason: ErrorReason, extra?: Record<string, unknown>): AppError => {
  const rate = reason === 'AUTH_TEMPORARILY_LOCKED' || reason === 'AUTH_THROTTLED';
  return new AppError(rate ? ERROR_CODES.RATE_LIMITED : ERROR_CODES.UNAUTHORIZED, AUTH_MESSAGES[reason] ?? reason, rate ? 429 : 401, { reason, ...extra });
};
const weakPassword = (rule: P.PasswordRule): AppError =>
  Errors.validation(`Mật khẩu mới chưa đạt: ${rule === 'length_min' ? `cần ít nhất ${P.AUTH_POLICY.passwordMinLength} ký tự` : rule === 'length_max' ? `tối đa ${P.AUTH_POLICY.passwordMaxLength} ký tự` : rule === 'common' ? 'mật khẩu quá phổ biến' : 'không được trùng email / tên đơn vị'}`,
    { reason: 'AUTH_PASSWORD_WEAK', rule, minLength: P.AUTH_POLICY.passwordMinLength });

/* ── đơn vị khi đăng nhập (Q-U-2) ── */

/** Bộ giải đơn vị theo tên miền của app (vd tên miền đã gắn một đơn vị): trả id đơn vị, hoặc null = không biết. */
export type AuthTenantResolver = (host: string | undefined) => Promise<string | null>;
let tenantResolver: AuthTenantResolver | null = null;
/** App đăng ký bộ giải đơn vị theo tên miền (khi đó ô mã đơn vị ẩn ở màn đăng nhập). */
export function registerAuthTenantResolver(fn: AuthTenantResolver | null): void { tenantResolver = fn; }

interface TenantRow { id: string; code: string; name: string }
async function resolveTenant(tx: Db, code: string | undefined, host: string | undefined): Promise<TenantRow | null> {
  const q = tx.selectFrom('tenants').select(['id', 'code', 'name']).where('is_active', '=', true);
  if (code) return (await q.where('code', '=', code).executeTakeFirst()) ?? null;
  const byHost = tenantResolver ? await tenantResolver(host) : null;
  if (byHost) return (await q.where('id', '=', byHost).executeTakeFirst()) ?? null;
  const two = await q.orderBy('id').limit(2).execute();
  return two.length === 1 ? two[0]! : null;
}

/** Đặt ngữ cảnh RLS đơn vị cho giao dịch của action VÀ cho các kết nối mượn sau (câu tự commit ở nhánh lỗi). */
async function enterTenant(tx: Db, tenantId: string): Promise<void> {
  await sql`SELECT set_config('bizcity.tenant_id', ${tenantId}, true)`.execute(tx);
  const rc = currentRequest();
  if (rc) rc.tenantId = tenantId;
}

/* ── bộ hãm dùng chung (auth_throttle, R-USER-26) ── */

/** Đếm một lần vào bộ hãm `kind` (câu tự commit, nguyên tử giữa nhiều bản API); trả số lần trong cửa sổ, đã gồm lần này. */
async function throttleHit(kind: P.ThrottleKind, parts: string[], nowSec: number): Promise<number> {
  const w = P.windowStart(nowSec, P.THROTTLES[kind].windowSec);
  const r = await sql<{ n: number }>`SELECT bizcity_auth_throttle_hit(${P.bucketHash(kind, parts)}, ${w}) AS n`.execute(db);
  return Number(r.rows[0]?.n ?? 0);
}
/** Bộ đếm sai mật khẩu của email KHÔNG có thật (đếm và khoá như email có — không lộ tài khoản). window_start = 0 (không cửa sổ). */
const accountBucket = (tenantKey: string, email: string): string => P.bucketHash('login.account', [tenantKey, email]);

const safeIp = (ip: string | undefined): string | undefined => { try { return ip ? P.normIp(ip) : undefined; } catch { return undefined; } }; // nuot-loi: IP lạ ⇒ không đếm theo IP
const toSec = (d: Date | string | null | undefined): number | null => (d == null ? null : P.unixSec(new Date(d)));
const iso = (sec: number): string => new Date(sec * 1000).toISOString();

/* ── hash giả cho email không có (R-USER-25: cùng đường scrypt) ── */
let dummyHash: Promise<string> | null = null;
const dummy = (): Promise<string> => (dummyHash ??= hashPassword(P.newRawToken()));
void dummy(); // dựng sẵn lúc nạp: lần đăng nhập đầu với email lạ không chậm hơn email có

/* ── vé + cookie ── */

/** Tên cookie vé làm mới (Path=/api/v1/auth). */
export const REFRESH_COOKIE = 'bizcity_rt';
const COOKIE_TAIL = 'Path=/api/v1/auth; HttpOnly; Secure; SameSite=Strict';
function setRefreshCookie(ctx: ActionContext, raw: string, maxAgeSec: number): void {
  ctx.http?.setHeader('set-cookie', `${REFRESH_COOKIE}=${raw}; Max-Age=${maxAgeSec}; ${COOKIE_TAIL}`);
}
function clearRefreshCookie(ctx: ActionContext): void {
  ctx.http?.setHeader('set-cookie', `${REFRESH_COOKIE}=; Max-Age=0; ${COOKIE_TAIL}`);
}

// Khuôn ra khớp schema/users/auth.schema.json (LoginResult, MeResult, UserSummary — additionalProperties false); test chạy vector users-auth.vectors.json.
const JWT = z.string().regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/).max(8192);
const TIME = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$/);
const UserSummary = z.object({ id: z.string(), email: z.string(), fullName: z.string(), role: z.string() }).strict();
export const LoginResultSchema = z.object({
  accessToken: JWT, expiresAt: TIME, refreshToken: z.string().regex(P.RAW_TOKEN).optional(), refreshExpiresAt: TIME.optional(),
  user: UserSummary, mustChangePassword: z.boolean(),
}).strict();
export type LoginResult = z.infer<typeof LoginResultSchema>;
const Transport = z.enum(['cookie', 'body']).optional().describe('Vé làm mới ở cookie HttpOnly (trình duyệt cùng gốc, mặc định khi gọi qua HTTP) hay ở thân JSON (app di động)');

interface SessionUser { id: string; tenant_id: string; email: string; full_name: string; role: string; session_version: number; must_change_password: boolean }

/** Tạo một dòng user_sessions + vé truy cập (ssn) + vé làm mới. `family` có ⇒ dòng xoay (cùng họ, cùng đầu họ). */
async function issueSession(tx: Db, ctx: ActionContext, u: SessionUser, transport: 'cookie' | 'body', family?: { id: string; startedSec: number }): Promise<{ result: LoginResult; sessionId: string }> {
  const now = P.unixSec();
  const raw = P.newRawToken();
  const famStart = family?.startedSec ?? now;
  const exp = P.refreshExpiresAt(famStart, now);
  const ua = ctx.http?.userAgent?.slice(0, 200);
  const ipp = ctx.http?.ip ? P.ipPrefix(ctx.http.ip) : undefined;
  const row = await tx.insertInto('user_sessions').values({
    tenant_id: u.tenant_id, user_id: u.id, refresh_hash: P.tokenHash(raw), family_id: family?.id ?? randomUUID(), family_started_at: new Date(famStart * 1000),
    session_version: u.session_version, expires_at: new Date(exp * 1000), user_agent: ua ?? null, ip_prefix: ipp ?? null,
  }).returning('id').executeTakeFirstOrThrow();
  const sessionId = String(row.id);
  const accessToken = await signSession({ sub: u.id, tid: u.tenant_id, role: u.role, name: u.full_name, sv: u.session_version, ssn: sessionId });
  const useCookie = transport === 'cookie' && !!ctx.http;
  if (useCookie) setRefreshCookie(ctx, raw, exp - now);
  return {
    sessionId,
    result: {
      accessToken, expiresAt: iso(now + ACCESS_TOKEN_SECONDS), ...(useCookie ? {} : { refreshToken: raw }), refreshExpiresAt: iso(exp),
      user: { id: u.id, email: u.email, fullName: u.full_name, role: u.role }, mustChangePassword: u.must_change_password,
    },
  };
}

/** Người gọi đã đăng nhập bằng tài khoản người dùng (khoá API ⇒ FORBIDDEN AUTHZ_USER_ONLY — R-USER-18). */
function caller(ctx: ActionContext): AuthContext & { userId: string } {
  const a = ctx.legacyAuth; // không đăng nhập ⇒ UNAUTHORIZED
  if (a.kind !== 'user' || !a.actor.startsWith('user:')) throw new AppError(ERROR_CODES.FORBIDDEN, 'Chỉ dùng cho người dùng đăng nhập, không dùng bằng khoá API', 403, { reason: 'AUTHZ_USER_ONLY' });
  return { ...a, userId: a.actor.slice('user:'.length) };
}

/** Thu hồi các phiên còn sống (câu theo điều kiện), trả số dòng. */
async function revokeSessions(conn: Db, where: { userId?: string; id?: string; familyId?: string }, reason: P.RevokedReason): Promise<number> {
  let q = conn.updateTable('user_sessions').set({ revoked_at: sql`now()`, revoked_reason: reason }).where('revoked_at', 'is', null);
  if (where.userId) q = q.where('user_id', '=', where.userId);
  if (where.id) q = q.where('id', '=', where.id);
  if (where.familyId) q = q.where('family_id', '=', where.familyId);
  const r = await q.executeTakeFirst();
  return Number(r.numUpdatedRows ?? 0);
}

/* ── core.auth.login ── */

export const authLoginAction = defineAction({
  id: 'core.auth.login', title: 'Đăng nhập', tags: ['auth'],
  description: 'Đăng nhập bằng email + mật khẩu (bizcity_users@1 §10.1). Sai email hay sai mật khẩu trả cùng một câu; 5 lần sai liên tiếp ⇒ tạm khoá 15 phút, gấp đôi mỗi lần lặp (trần 24 giờ).',
  permission: 'public', effect: 'write', idempotency: 'natural', sideEffects: ['settings'], secretInput: true,
  publicWrite: { reason: 'cửa trước đăng nhập: chưa có người gọi; bộ hãm IP + tạm khoá theo tài khoản (R-USER-25, R-USER-26)' },
  input: z.object({
    tenantCode: z.string().min(1).max(64).optional().describe('Mã đơn vị — chỉ cần khi bản cài có nhiều đơn vị và tên miền không gắn đơn vị'),
    email: z.string().min(1).max(254), password: z.string().max(1024), refreshTransport: Transport,
  }),
  output: LoginResultSchema,
  expose: { http: { method: 'POST', path: '/api/v1/auth/login' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED, ERROR_CODES.RATE_LIMITED],
  evidence: { objectType: 'session' },
  async handler(ctx, input) {
    const tx = ctx.data.tx as unknown as Db;
    const now = P.unixSec();
    const ip = safeIp(ctx.http?.ip);
    const ipCount = ip ? await throttleHit('login.ip', [ip], now) : 0;
    const email = P.normEmail(input.email);
    const tenant = await resolveTenant(tx, input.tenantCode, ctx.http?.host);
    if (tenant) await enterTenant(tx, tenant.id);
    const user = tenant
      ? await tx.selectFrom('users')
        .select(['id', 'tenant_id', 'email', 'full_name', 'role', 'password_hash', 'is_active', 'session_version', 'password_set_at', 'must_change_password', 'signup_pending', 'failed_login_count', 'locked_until'])
        .where('tenant_id', '=', tenant.id).where(sql<string>`lower(btrim(email))`, '=', email).orderBy('id').executeTakeFirst()
      : undefined;
    const tenantKey = tenant?.id ?? `code:${input.tenantCode ?? ''}`;
    const bucket = accountBucket(tenantKey, email);
    let lockedUntil: number | null;
    let failuresBefore: number;
    if (user) {
      lockedUntil = toSec(user.locked_until);
      failuresBefore = Number(user.failed_login_count);
    } else {
      const b = await db.selectFrom('auth_throttle').select(['count', 'locked_until']).where('bucket_hash', '=', bucket).where('window_start', '=', '0').executeTakeFirst();
      lockedUntil = toSec(b?.locked_until);
      failuresBefore = Number(b?.count ?? 0);
    }
    const facts: P.LoginFacts = {
      ipCount, accountLockedUntil: lockedUntil, nowSec: now, userExists: !!user, passwordOk: false, isActive: !!user?.is_active,
      signupPending: !!user?.signup_pending, mustChangePassword: !!user?.must_change_password, failuresBefore,
    };
    // Bộ hãm IP / đang tạm khoá quyết định trước mật khẩu (không kiểm mật khẩu, không đếm thêm).
    const pre = P.loginOutcome(facts);
    if (pre.http === 429 && pre.failuresAfter === failuresBefore) throw authError(pre.reason, { retryAfter: pre.retryAfterSec });
    // Luôn chạy scrypt (email không có / chưa đặt mật khẩu ⇒ hash giả): thời gian như nhau.
    const usable = !!user && user.password_set_at !== null;
    const match = await verifyPassword(input.password, usable ? user!.password_hash : await dummy());
    const out = P.loginOutcome({ ...facts, passwordOk: usable && match });
    if (out.http !== 200 && out.failuresAfter > failuresBefore) {
      // Sai: đếm NGUYÊN TỬ (câu tự commit — giao dịch action bị huỷ khi ném lỗi), rồi quyết lại theo số thật (hai lần sai song song không mất lần nào).
      let n: number;
      if (user) {
        const r = await db.updateTable('users').set({ failed_login_count: sql`failed_login_count + 1` }).where('id', '=', user.id).returning('failed_login_count').executeTakeFirstOrThrow();
        n = Number(r.failed_login_count);
      } else {
        n = Number((await sql<{ n: number }>`SELECT bizcity_auth_throttle_hit(${bucket}, 0) AS n`.execute(db)).rows[0]?.n ?? 0);
      }
      const fin = P.loginOutcome({ ...facts, passwordOk: false, failuresBefore: n - 1 });
      if (fin.http !== 200 && fin.lockSeconds) {
        const until = new Date((now + fin.lockSeconds) * 1000);
        if (user) await db.updateTable('users').set({ locked_until: until }).where('id', '=', user.id).execute();
        else await db.updateTable('auth_throttle').set({ locked_until: until }).where('bucket_hash', '=', bucket).where('window_start', '=', '0').execute();
      }
      if (fin.http !== 200) throw authError(fin.reason, fin.retryAfterSec ? { retryAfter: fin.retryAfterSec } : undefined);
    }
    if (out.http !== 200) throw authError(out.reason, out.retryAfterSec ? { retryAfter: out.retryAfterSec } : undefined);
    // Đạt: bộ đếm về 0, ghi lần đăng nhập, mở phiên.
    const u = user!;
    await tx.updateTable('users').set({ failed_login_count: 0, locked_until: null, last_login_at: new Date() }).where('id', '=', u.id).execute();
    const transport = input.refreshTransport ?? (ctx.http ? 'cookie' : 'body');
    const { result, sessionId } = await issueSession(tx, ctx, { ...u, id: String(u.id), tenant_id: String(u.tenant_id), session_version: Number(u.session_version) }, transport);
    // Bằng chứng (R-USER-35): runtime không ghi cho lời gọi công khai ⇒ ghi ở đây khi đã biết người; không email / mật khẩu / vé (R-USER-30).
    await writeEvidence(tx, {
      tenantId: String(u.tenant_id), actor: `user:${u.id}`, actorKind: 'user', action: 'core.auth.login', moduleId: 'core', objectType: 'session', objectId: sessionId,
      subject: `session:${sessionId}`, requestId: ctx.requestId, inputHash: `sha256:${requestHash(redactSecrets(input))}`, result: { ok: true },
      after: { session: sessionId, transport, mustChangePassword: result.mustChangePassword },
    });
    return result;
  },
});

/* ── core.auth.refresh ── */

export const authRefreshAction = defineAction({
  id: 'core.auth.refresh', title: 'Làm mới vé đăng nhập', tags: ['auth'],
  description: 'Đổi vé làm mới lấy vé mới (xoay, bizcity_users@1 §11). Vé đã xoay bị dùng lại ⇒ thu hồi cả họ phiên (AUTH_REFRESH_REUSED).',
  permission: 'public', effect: 'write', idempotency: 'natural', sideEffects: ['settings'], secretInput: true,
  publicWrite: { reason: 'mang vé làm mới thay cho vé truy cập đã hết hạn (R-USER-20)' },
  input: z.object({ refreshToken: z.string().max(200).optional(), refreshTransport: Transport }),
  output: LoginResultSchema,
  expose: { http: { method: 'POST', path: '/api/v1/auth/refresh' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED],
  evidence: { objectType: 'session' },
  async handler(ctx, input) {
    const tx = ctx.data.tx as unknown as Db;
    const fromCookie = !input.refreshToken;
    const raw = input.refreshToken ?? ctx.http?.cookie(REFRESH_COOKIE);
    const fail = (reason: ErrorReason): never => { if (fromCookie) clearRefreshCookie(ctx); throw authError(reason); };
    if (!raw || !P.RAW_TOKEN.test(raw)) return fail('AUTH_SESSION_REVOKED');
    const now = P.unixSec();
    const row = await tx.selectFrom('user_sessions as s').innerJoin('users as u', 'u.id', 's.user_id')
      .select(['s.id', 's.tenant_id', 's.family_id', 's.family_started_at', 's.session_version as s_sv', 's.expires_at', 's.revoked_reason',
        'u.id as user_id', 'u.email', 'u.full_name', 'u.role', 'u.is_active', 'u.session_version', 'u.must_change_password'])
      .where('s.refresh_hash', '=', P.tokenHash(raw)).executeTakeFirst();
    if (row) await enterTenant(tx, String(row.tenant_id));
    const d = P.refreshDecision(row ? {
      revokedReason: row.revoked_reason, expiresAt: toSec(row.expires_at)!, familyStart: toSec(row.family_started_at)!,
      userActive: row.is_active, sessionVersionOk: Number(row.s_sv) === Number(row.session_version),
    } : null, now);
    const reuse = async (): Promise<never> => {
      // Thu hồi cả họ + bằng chứng, commit riêng (lỗi ném ra huỷ giao dịch của action).
      await db.transaction().execute(async (t) => {
        await sql`SELECT set_config('bizcity.tenant_id', ${String(row!.tenant_id)}, true)`.execute(t);
        const n = await revokeSessions(t, { familyId: String(row!.family_id) }, 'refresh_reused');
        await writeEvidence(t, {
          tenantId: String(row!.tenant_id), actor: `user:${row!.user_id}`, actorKind: 'user', action: 'core.auth.refresh', moduleId: 'core', objectType: 'session-family',
          objectId: String(row!.family_id), requestId: ctx.requestId, result: { ok: false, code: ERROR_CODES.UNAUTHORIZED }, after: { reason: 'AUTH_REFRESH_REUSED', revoked: n },
        });
      });
      return fail('AUTH_REFRESH_REUSED');
    };
    if (d.outcome === 'revoke_family') return reuse();
    if (d.outcome === 'reject') {
      if (d.revoke && row) await revokeSessions(db, { id: String(row.id) }, d.revoke);
      return fail(d.reason);
    }
    // Xoay: chỉ một lời gọi thắng (UPDATE … WHERE revoked_at IS NULL); thua ⇒ vé vừa bị xoay ở lời gọi khác = dùng lại.
    const won = await tx.updateTable('user_sessions').set({ revoked_at: sql`now()`, revoked_reason: 'rotated', last_used_at: sql`now()` })
      .where('id', '=', String(row!.id)).where('revoked_at', 'is', null).returning('id').executeTakeFirst();
    if (!won) return reuse();
    const r = row!;
    const transport = input.refreshTransport ?? (fromCookie && ctx.http ? 'cookie' : 'body');
    const { result } = await issueSession(tx, ctx, {
      id: String(r.user_id), tenant_id: String(r.tenant_id), email: r.email, full_name: r.full_name, role: r.role, session_version: Number(r.session_version), must_change_password: r.must_change_password,
    }, transport, { id: String(r.family_id), startedSec: toSec(r.family_started_at)! });
    return result;
  },
});

/* ── core.auth.logout ── */

export const authLogoutAction = defineAction({
  id: 'core.auth.logout', title: 'Đăng xuất', tags: ['auth'],
  description: 'Thu hồi phiên hiện tại ở máy chủ; all = true ⇒ mọi phiên của người này + tăng session_version (thay logout-others).',
  permission: 'public', effect: 'write', idempotency: 'natural', sideEffects: ['settings'],
  publicWrite: { reason: 'đã đăng nhập — kiểm trong handler (người dùng, không khoá API); route công khai để vé đã thu hồi vẫn xoá được cookie' },
  input: z.object({ all: z.boolean().optional() }),
  output: z.object({ revoked: z.number().int() }),
  expose: { http: { method: 'POST', path: '/api/v1/auth/logout' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED, ERROR_CODES.FORBIDDEN],
  evidence: { objectType: 'session', objectId: () => undefined },
  async handler(ctx, { all }) {
    clearRefreshCookie(ctx);
    const me = caller(ctx);
    const tx = ctx.data.tx as unknown as Db;
    if (all) {
      const n = await revokeSessions(tx, { userId: me.userId }, 'logout_all');
      await bumpSession(tx, me.userId, ctx);
      return { revoked: n };
    }
    return { revoked: me.sessionId ? await revokeSessions(tx, { userId: me.userId, id: me.sessionId }, 'logout') : 0 };
  },
});

/* ── core.auth.me ── */

export const MeResultSchema = z.object({
  user: UserSummary, role: z.string(), tenant: z.object({ id: z.string(), code: z.string().optional(), name: z.string() }).strict(),
  permissions: z.array(z.string()), mustChangePassword: z.boolean(), sessions: z.number().int().min(0),
}).strict();
const PERMISSION_KEY = /^[a-z][a-z0-9-]*:[a-z0-9*][a-z0-9-]*$/;
export const authMeAction = defineAction({
  id: 'core.auth.me', title: 'Tôi là ai', tags: ['auth'],
  description: 'Người đang đăng nhập: vai, đơn vị, quyền hiệu lực, cờ phải đổi mật khẩu, số phiên đang mở.',
  permission: 'public', effect: 'read', idempotency: 'natural',
  input: z.object({}), output: MeResultSchema,
  expose: { http: { method: 'GET', path: '/api/v1/auth/me' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED],
  async handler(ctx) {
    const me = caller(ctx);
    const tx = ctx.data.tx as unknown as Db;
    const u = await tx.selectFrom('users').innerJoin('tenants', 'tenants.id', 'users.tenant_id')
      .select(['users.id', 'users.email', 'users.full_name', 'users.role', 'users.must_change_password', 'users.is_active', 'tenants.id as tid', 'tenants.code', 'tenants.name'])
      .where('users.id', '=', me.userId).executeTakeFirst();
    if (!u || !u.is_active) throw Errors.unauthorized();
    const s = await tx.selectFrom('user_sessions').select(sql<string>`count(*)`.as('n'))
      .where('user_id', '=', me.userId).where('revoked_at', 'is', null).where('expires_at', '>', new Date()).executeTakeFirst();
    return {
      user: { id: String(u.id), email: u.email, fullName: u.full_name, role: u.role }, role: me.role ?? u.role,
      tenant: { id: String(u.tid), code: u.code, name: u.name },
      permissions: [...me.permissions].filter((p) => PERMISSION_KEY.test(p)).sort(), mustChangePassword: u.must_change_password, sessions: Number(s?.n ?? 0),
    };
  },
});

/* ── core.auth.change-password ── */

export const authChangePasswordAction = defineAction({
  id: 'core.auth.change-password', title: 'Đổi mật khẩu', tags: ['auth'],
  description: 'Kiểm mật khẩu cũ ⇒ chính sách mật khẩu ⇒ ghi mới, bỏ cờ phải đổi ⇒ thu hồi mọi phiên khác + session_version++ ⇒ cấp vé mới cho máy này.',
  permission: 'public', effect: 'write', idempotency: 'natural', sideEffects: ['settings'], secretInput: true,
  publicWrite: { reason: 'đã đăng nhập — kiểm trong handler (người dùng, không khoá API); mở cả khi đang phải đổi mật khẩu (R-USER-22)' },
  input: z.object({ currentPassword: z.string().max(1024), newPassword: z.string().max(4096), refreshTransport: Transport }),
  output: LoginResultSchema,
  expose: { http: { method: 'POST', path: '/api/v1/auth/change-password' }, mcp: false, ai: 'deny' },
  errors: [ERROR_CODES.UNAUTHORIZED, ERROR_CODES.VALIDATION, ERROR_CODES.FORBIDDEN],
  evidence: { objectType: 'user', objectId: (_i, o) => o.user.id },
  async handler(ctx, input) {
    const me = caller(ctx);
    const tx = ctx.data.tx as unknown as Db;
    const u = await tx.selectFrom('users').innerJoin('tenants', 'tenants.id', 'users.tenant_id')
      .select(['users.id', 'users.tenant_id', 'users.email', 'users.full_name', 'users.role', 'users.password_hash', 'users.password_set_at', 'users.is_active', 'tenants.name as tenant_name'])
      .where('users.id', '=', me.userId).executeTakeFirst();
    if (!u || !u.is_active) throw Errors.unauthorized();
    const ok = await verifyPassword(input.currentPassword, u.password_set_at !== null ? u.password_hash : await dummy());
    if (!ok || u.password_set_at === null) throw authError('AUTH_INVALID_CREDENTIALS');
    const rule = P.checkPassword(input.newPassword, { email: u.email, tenantName: u.tenant_name });
    if (rule) throw weakPassword(rule);
    await tx.updateTable('users').set({ password_hash: await hashPassword(input.newPassword), password_set_at: new Date(), must_change_password: false, failed_login_count: 0, locked_until: null })
      .where('id', '=', me.userId).execute();
    const sv = await bumpSession(tx, me.userId, ctx);
    await revokeSessions(tx, { userId: me.userId }, 'password_changed');
    const transport = input.refreshTransport ?? (ctx.http ? 'cookie' : 'body');
    const { result } = await issueSession(tx, ctx, { id: String(u.id), tenant_id: String(u.tenant_id), email: u.email, full_name: u.full_name, role: u.role, session_version: sv, must_change_password: false }, transport);
    return result;
  },
});

/* ── dọn định kỳ (§15.2) ── */

/** Lịch dọn hằng ngày (4 giờ sáng): phiên hết hạn / thu hồi quá 30 ngày, mã một lần đã dùng / hết hạn / huỷ quá 30 ngày (theo đơn vị); bộ hãm không đổi quá 1 ngày, không còn khoá. */
export async function pruneAuth(tx: Db, tenantId: string): Promise<{ sessions: number; tokens: number; throttle: number }> {
  const cut = sql<Date>`now() - interval '30 days'`;
  const s = await tx.deleteFrom('user_sessions').where('tenant_id', '=', tenantId)
    .where((e) => e.or([e('expires_at', '<', cut), e('revoked_at', '<', cut)])).executeTakeFirst();
  const t = await tx.deleteFrom('user_tokens').where('tenant_id', '=', tenantId)
    .where((e) => e.or([e('expires_at', '<', cut), e('used_at', '<', cut), e('revoked_at', '<', cut)])).executeTakeFirst();
  const h = await tx.deleteFrom('auth_throttle').where('updated_at', '<', sql<Date>`now() - interval '1 day'`)
    .where((e) => e.or([e('locked_until', 'is', null), e('locked_until', '<', sql<Date>`now()`)])).executeTakeFirst();
  return { sessions: Number(s.numDeletedRows ?? 0), tokens: Number(t.numDeletedRows ?? 0), throttle: Number(h.numDeletedRows ?? 0) };
}
export const authCleanupSchedule = defineSchedule({
  id: 'core.auth-cleanup', module: 'core', every: { dailyAt: 4 }, label: 'Dọn phiên đăng nhập, mã một lần, bộ hãm đã hết hạn',
  async handle(ctx) { await pruneAuth(ctx.tx, ctx.tenantId); },
});

/** Bộ action phiên của chính người gọi (lát 1 của §10.1). */
export const AUTH_ACTIONS: readonly AnyActionDef[] = [authLoginAction, authRefreshAction, authLogoutAction, authMeAction, authChangePasswordAction] as AnyActionDef[];
/** Việc định kỳ của bộ đăng nhập (registerJobs). */
export const AUTH_JOBS = [authCleanupSchedule] as const;
