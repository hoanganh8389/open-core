// @bizcity-layer P master-data
// [2026-12-03 12:07 AM Johnny Chu - Chu Hoàng Anh] SYNC-PULL — kéo từ chủ giữa các bản cài (bizcity_sync@1 0.2.0-draft §5b, S002-4 phía chủ).
/**
 * PHÍA CHỦ — phục vụ digest / feed của một trục cho bản chiếu đã ghép cặp:
 *   servePull(req)          kiểm theo thứ tự: chữ ký cặp bản cài trên `GET <đường dẫn + query>` ⇒ nguồn được đọc trục (`registerPeerSource({ reads })`)
 *                           ⇒ trục có `serve` + đơn vị có thật (và được phép) ⇒ bản cài này là CHỦ hiện hành (sổ chủ dữ liệu) ⇒ trả DigestPage / ChangePage
 *                           kèm meta.owner. Không phải chủ ⇒ 409 SYNC_NOT_OWNER (bản chiếu không phát lại bản sao). Chỉ đọc, không ghi gì.
 *   mountSyncPull(app)      `GET /api/v1/sync/:axis/digest?tenant=` + `GET /api/v1/sync/:axis?tenant=&since=&limit=` (route công khai về phiên người dùng).
 *   tableAxisServe(opts)    dựng `serve` cho trục nằm trong một bảng có tenant_id + updated_at + trigger nhật ký (changelogTriggerDdl, migration 0018):
 *                           version = epoch ms updated_at; feed = chụp toàn trục rồi theo nhật ký thay đổi có xid — con trỏ không phải mốc thời gian.
 *
 * PHÍA BẢN CHIẾU — kéo bằng khoá ghép cặp của kênh gửi (registerPeer: url ⇒ gốc máy chủ, key(tenantId), targetTenant):
 *   peerDigestSource(peer, axis)   nguồn digest cho đối chiếu (registerDigestSource) gọi digest có ký của chủ.
 *   pullAxis({ … })                kéo feed theo con trỏ, mỗi trang một giao dịch syncReceiver.applyPage; lỗi mạng / chủ từ chối ⇒ trả stage + lý do, không ném.
 *
 * Giới hạn đã biết: hai lần sửa cùng một mili giây cùng version (bên nhận bỏ lần sau là DUPLICATE) — app tăng updated_at mỗi lần sửa.
 * Chưa có: dọn nhật ký theo hạn giữ (con trỏ cũ hơn hạn ⇒ SYNC_CURSOR_EXPIRED), đối chiếu theo vùng.
 */
import { sql } from 'kysely';
import type { FastifyInstance } from 'fastify';
import { ERROR_CATALOG, ERROR_CODES, type ChangeRow, type ErrorCode } from '@bizcity/contracts';
import { db, type Db } from '../../db/client.js';
import { AppError, Errors } from '../errors.js';
import { getAxis, type AxisServe } from '../axes.js';
import { selfInstance } from '../instance.js';
import { dataAuthority } from '../master-data.js';
import { listPeers } from '../peer-delivery.js';
import { currentRequest, withRequestContext } from '../request-context.js';
import { peerSourceOf } from '../sync-inbound.js';
import { signHmac, verifySignature } from '../sync-wire.js';
import { DIGEST_MAX_ROWS, registerDigestSource } from './reconcile.js';
import { syncReceiver, type ApplyPageResult, type OnApply } from './receiver.js';

const AXIS_RE = /^[a-z][a-z0-9_]{0,39}$/;
const TENANT_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const FEED_LIMIT_DEFAULT = 500;
export const FEED_LIMIT_MAX = 1000;

const fail = (code: ErrorCode, reason: string, message: string, extra: Record<string, unknown> = {}) =>
  new AppError(code, message, ERROR_CATALOG[code].http, { reason, ...extra });

export interface PullRequest { headers: Record<string, string | string[] | undefined>; /** đường dẫn + query đúng như gửi */ url: string; now?: number; requestId?: string }
export interface DigestPage { data: { id: string; version: number; deleted: boolean }[]; meta: { as_of: string; count: number; owner: { instance: string; epoch: number } } }
export interface FeedPage { data: ChangeRow[]; meta: { cursor: string; as_of: string; has_more: boolean; owner: { instance: string; epoch: number } } }

const h = (headers: PullRequest['headers'], k: string) => { const v = headers[k]; return Array.isArray(v) ? v[0] : v; };

/** Tách `/api/v1/sync/<axis>[/digest]?…` ⇒ loại + trục + query. Không khớp ⇒ null. */
export function parsePullUrl(url: string): { kind: 'digest' | 'feed'; axis: string; query: URLSearchParams } | null {
  const u = new URL(url, 'http://x');
  const m = /^\/api\/v1\/sync\/([^/]+)(\/digest)?$/.exec(u.pathname);
  if (!m) return null;
  return { kind: m[2] ? 'digest' : 'feed', axis: decodeURIComponent(m[1]!), query: u.searchParams };
}

/** Phục vụ một lần kéo. Lỗi kiểm ⇒ ném AppError (code + details.reason theo BIZCITY-SYNC §5b / §6). */
export async function servePull(req: PullRequest): Promise<DigestPage | FeedPage> {
  // ① chữ ký trên `GET <đường dẫn + query>`; nguồn lạ cũng trả SYNC_SIGNATURE_INVALID (không cho biết bản cài nào có ở đây)
  const from = h(req.headers, 'bizcity-source-instance') ?? '';
  const src = peerSourceOf(from);
  const keys = src ? await src.keys() : { active: {} };
  const why = verifySignature({ header: h(req.headers, 'bizcity-signature'), keyId: h(req.headers, 'bizcity-key-id'), rawBody: `GET ${req.url}`, now: req.now ?? Math.floor(Date.now() / 1000), keys: keys.active, revoked: keys.revoked });
  if (why || !src) throw fail(ERROR_CODES.UNAUTHORIZED, why ?? 'SYNC_SIGNATURE_INVALID', 'Chữ ký giữa hai bản cài không hợp lệ');
  const p = parsePullUrl(req.url);
  if (!p || !AXIS_RE.test(p.axis)) throw fail(ERROR_CODES.NOT_FOUND, 'SYNC_TARGET_UNKNOWN', 'Trục không có ở đây');
  // ② nguồn được đọc trục này
  if (!(src.reads ?? []).includes(p.axis)) throw fail(ERROR_CODES.FORBIDDEN, 'SYNC_PEER_NOT_ALLOWED', 'Bản cài kéo chưa được phép đọc trục này');
  // ③ trục phục vụ được + đơn vị có thật (và được phép)
  const serve: AxisServe | undefined = getAxis(p.axis)?.serve;
  if (!serve) throw fail(ERROR_CODES.NOT_FOUND, 'SYNC_TARGET_UNKNOWN', 'Trục không có ở đây');
  const tenant = p.query.get('tenant') ?? '';
  if (!TENANT_RE.test(tenant) || (src.tenants && !src.tenants.includes(tenant))) throw fail(ERROR_CODES.NOT_FOUND, 'SYNC_TARGET_UNKNOWN', 'Đơn vị không có ở đây');
  const t = await db.selectFrom('tenants').select('id').where('code', '=', tenant).where('is_active', '=', true).executeTakeFirst();
  if (!t) throw fail(ERROR_CODES.NOT_FOUND, 'SYNC_TARGET_UNKNOWN', 'Đơn vị không có ở đây');
  let since: string | null = null;
  let limit = FEED_LIMIT_DEFAULT;
  if (p.kind === 'feed') {
    since = p.query.get('since') || null;
    if (since !== null && !/^[^\x00-\x1f\x7f]{1,200}$/.test(since)) throw Errors.validation('Con trỏ không phải con trỏ do bản cài này cấp', { field: 'since' });
    const l = p.query.get('limit');
    if (l !== null) {
      limit = Number(l);
      if (!/^\d{1,4}$/.test(l) || limit < 1 || limit > FEED_LIMIT_MAX) throw Errors.validation(`limit phải từ 1 tới ${FEED_LIMIT_MAX}`, { field: 'limit' });
    }
  }
  const tenantId = String(t.id);
  return withRequestContext({ requestId: req.requestId ?? `sync-pull-${from}`, correlationId: req.requestId ?? `sync-pull-${from}`, tenantId, ...(currentRequest()?.siteId ? { siteId: currentRequest()!.siteId } : {}) },
    () => db.transaction().execute(async (trx) => {
      // ④ chỉ chủ hiện hành phục vụ
      const a = await dataAuthority.get(trx, tenantId, p.axis);
      const me = selfInstance();
      if (!a || a.state === 'replica' || a.ownerInstance !== me) {
        throw fail(ERROR_CODES.CONFLICT, 'SYNC_NOT_OWNER', 'Bản cài này không phải chủ của trục — kéo từ chủ hiện hành', a && a.ownerInstance !== me ? { owner: a.ownerInstance } : {});
      }
      const owner = { instance: me, epoch: a.epoch };
      const asOf = new Date().toISOString();
      if (p.kind === 'digest') {
        const rows = await serve.digest(trx, tenantId);
        if (rows.length > DIGEST_MAX_ROWS) throw fail(ERROR_CODES.VALIDATION, 'SYNC_TOO_LARGE', `Trục quá ${DIGEST_MAX_ROWS} dòng — đối chiếu theo vùng chưa có`);
        return { data: rows.map((r) => ({ id: r.id, version: r.version, deleted: r.deleted })), meta: { as_of: asOf, count: rows.length, owner } };
      }
      const c = await serve.changes(trx, tenantId, { since, limit });
      return { data: c.rows, meta: { cursor: c.cursor, as_of: asOf, has_more: c.hasMore, owner } };
    }));
}

/** Gắn hai đường kéo. App gọi khi có trục do mình làm chủ và bản chiếu cần kéo. */
export async function mountSyncPull(app: FastifyInstance): Promise<void> {
  const handle = async (req: { headers: PullRequest['headers']; url: string; id: unknown }) => servePull({ headers: req.headers, url: req.url, requestId: String(req.id) });
  app.get('/api/v1/sync/:axis/digest', { config: { public: true } }, async (req, reply) => reply.send(await handle(req)));
  app.get('/api/v1/sync/:axis', { config: { public: true } }, async (req, reply) => reply.send(await handle(req)));
}

// ── dựng serve cho trục trong một bảng ─────────────────────────────────────────────────────────────────────────────────────
// [2026-12-03 12:15 AM Johnny Chu - Chu Hoàng Anh] SYNC-PULL — feed theo nhật ký thay đổi có xid (migration 0018, ADR-0003 §2.6): không con trỏ mốc thời gian.
//   Con trỏ (mờ với bản chiếu — chỉ chuyền lại):
//     s1.<H>.<id dòng cuối>   đang chụp toàn trục (since rỗng): đọc dòng của bảng theo id; H = mốc nhật ký đã chốt lúc bắt đầu chụp
//     c1.<id nhật ký cuối>    đang theo thay đổi: đọc nhật ký sau id đó, CHỈ tiền tố đã chốt (xid < xmin snapshot) ⇒ giao dịch đang chạy không chen được
//   Mọi thay đổi sau H được phát lại sau khi chụp xong (trùng ⇒ bên nhận bỏ DUPLICATE theo version). Id nhật ký vượt id lớn nhất đang có ⇒ CSDL khác / khôi phục
//   ⇒ 409 SYNC_CURSOR_EXPIRED ⇒ bên nhận chụp lại từ đầu.
const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;
const SNAP_RE = /^s1\.(\d{1,19})\.(.{0,64})$/s;
const CHG_RE = /^c1\.(\d{1,19})$/;
export interface TableAxisServeOpts {
  /** mã trục (khớp tham số thứ nhất của trigger bizcity_sync_log trên bảng) */
  axis: string;
  /** bảng có `tenant_id` (đọc trong ngữ cảnh đơn vị, RLS vẫn chạy) và trigger changelogTriggerDdl() */
  table: string;
  /** cột khoá gửi đi làm `id` (mặc định `id`) */
  id?: string;
  /** cột thời điểm sửa (mặc định `updated_at`) — PHẢI đổi mỗi lần sửa dòng: version = epoch ms của cột này */
  updatedAt?: string;
  /** cột đánh dấu ngừng / lưu trữ (boolean hoặc thời điểm): khác null và khác false ⇒ `deleted` */
  deleted?: string;
  /** các cột đưa vào `data` của dòng feed */
  columns: string[];
}

/** Câu SQL gắn trigger nhật ký thay đổi vào bảng trục — app ghi vào migration của CHÍNH app (lõi không tạo trigger lúc chạy). Chạy lại vô hại. */
export function changelogTriggerDdl(o: { table: string; axis: string; id?: string }): string {
  const id = o.id ?? 'id';
  for (const c of [o.table, id]) if (!IDENT.test(c)) throw new Error(`changelogTriggerDdl: tên "${c}" phải dạng chữ thường, số, _`);
  if (!AXIS_RE.test(o.axis)) throw new Error(`changelogTriggerDdl: trục "${o.axis}" sai khuôn`);
  const trg = `${o.table}_sync_log`.slice(0, 63);
  return [
    `-- Sinh bởi changelogTriggerDdl (SYNC-PULL): mỗi thêm / sửa / xoá dòng của ${o.table} ⇒ một dòng sync_changelog (trục ${o.axis}) cùng giao dịch.`,
    `DROP TRIGGER IF EXISTS ${trg} ON ${o.table};`,
    `CREATE TRIGGER ${trg} AFTER INSERT OR UPDATE OR DELETE ON ${o.table} FOR EACH ROW EXECUTE FUNCTION bizcity_sync_log('${o.axis}', '${id}');`,
  ].join('\n');
}

export const cursorExpired = (message = 'Con trỏ không còn dùng được ở chủ (CSDL khác hoặc đã khôi phục) — kéo lại từ đầu') =>
  fail(ERROR_CODES.CONFLICT, 'SYNC_CURSOR_EXPIRED', message);

/** `serve` cho trục nằm trong một bảng có trigger nhật ký thay đổi. digest = (id, version, deleted) mọi dòng; feed = chụp toàn trục rồi theo nhật ký. */
export function tableAxisServe(o: TableAxisServeOpts): AxisServe {
  const id = o.id ?? 'id';
  const up = o.updatedAt ?? 'updated_at';
  if (!AXIS_RE.test(o.axis)) throw new Error(`tableAxisServe: trục "${o.axis}" sai khuôn`);
  for (const c of [o.table, id, up, ...(o.deleted ? [o.deleted] : []), ...o.columns]) {
    if (!IDENT.test(c)) throw new Error(`tableAxisServe: tên "${c}" phải dạng chữ thường, số, _`);
  }
  const T = sql.ref(o.table);
  const ID = sql.ref(id);
  const UP = sql.ref(up);
  const DEL = o.deleted ? sql`(${sql.ref(o.deleted)} IS NOT NULL AND ${sql.ref(o.deleted)}::text <> 'false')` : sql`false`;
  // version = epoch ms (bigint ⇒ chuỗi ⇒ số nguyên an toàn)
  const VER = sql`(floor(extract(epoch FROM ${UP}) * 1000))::bigint::text`;
  const TS = sql`to_char(${UP} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
  const cols = o.columns.map((c) => sql`${sql.ref(c)}`);
  type Row = { _id: string; _v: string; _d: boolean; _ts: string; [k: string]: unknown };
  const toChange = (x: Row): ChangeRow => ({
    id: x._id, version: Number(x._v), updated_at: x._ts, deleted: !!x._d,
    data: JSON.parse(JSON.stringify(Object.fromEntries(o.columns.map((c) => [c, x[c] ?? null])))) as Record<string, unknown>,
  });
  const select = sql`SELECT ${ID}::text AS _id, ${VER} AS _v, ${DEL} AS _d, ${TS} AS _ts${cols.length ? sql`, ${sql.join(cols)}` : sql``} FROM ${T}`;
  /** id nhật ký lớn nhất mà mọi id ≤ nó đã chốt (giao dịch ghi đã xong); 0 = chưa có. */
  const settledHigh = async (tx: Db, tenantId: string): Promise<{ high: string; max: string }> => {
    const r = await sql<{ pending: string | null; max: string | null }>`
      SELECT (SELECT min(id) FROM sync_changelog WHERE tenant_id = ${tenantId} AND axis = ${o.axis} AND txid >= pg_snapshot_xmin(pg_current_snapshot()))::text AS pending,
             (SELECT max(id) FROM sync_changelog WHERE tenant_id = ${tenantId} AND axis = ${o.axis})::text AS max`.execute(tx);
    const { pending, max } = r.rows[0]!;
    return { high: pending !== null ? String(BigInt(pending) - 1n) : max ?? '0', max: max ?? '0' };
  };
  return {
    async digest(tx, tenantId) {
      const r = await sql<{ id: string; v: string; d: boolean }>`SELECT ${ID}::text AS id, ${VER} AS v, ${DEL} AS d FROM ${T} WHERE tenant_id = ${tenantId} ORDER BY ${ID}`.execute(tx);
      return r.rows.map((x) => ({ id: x.id, version: Number(x.v), deleted: !!x.d }));
    },
    async changes(tx, tenantId, page) {
      // ① chụp toàn trục: since rỗng ⇒ mốc H mới; s1.H.last ⇒ trang tiếp theo id
      const snap = page.since === null ? null : SNAP_RE.exec(page.since);
      if (page.since === null || snap) {
        const H = snap ? snap[1]! : (await settledHigh(tx, tenantId)).high;
        const last = snap ? snap[2]! : null;
        const r = await sql<Row>`${select} WHERE tenant_id = ${tenantId} ${last !== null ? sql`AND ${ID}::text > ${last}` : sql``} ORDER BY ${ID}::text LIMIT ${page.limit + 1}`.execute(tx);
        const more = r.rows.length > page.limit;
        const rows = more ? r.rows.slice(0, page.limit) : r.rows;
        // chụp xong ⇒ chuyển sang theo nhật ký từ H; còn trang ⇒ has_more để bên nhận kéo tiếp
        return { rows: rows.map(toChange), cursor: more ? `s1.${H}.${rows[rows.length - 1]!._id}` : `c1.${H}`, hasMore: true };
      }
      const chg = CHG_RE.exec(page.since);
      if (!chg) throw Errors.validation('Con trỏ không phải con trỏ do bản cài này cấp', { field: 'since' });
      const from = chg[1]!;
      const { high, max } = await settledHigh(tx, tenantId);
      if (BigInt(from) > BigInt(max)) throw cursorExpired();
      // ② nhật ký sau con trỏ, chỉ tới mốc đã chốt; gộp theo dòng (giữ lần đổi cuối), đọc trạng thái HIỆN TẠI của dòng
      const log = await sql<{ id: string; row_id: string; at: string }>`
        SELECT id::text, row_id, (floor(extract(epoch FROM at) * 1000))::bigint::text AS at FROM sync_changelog
         WHERE tenant_id = ${tenantId} AND axis = ${o.axis} AND id > ${from}::bigint AND id <= ${high}::bigint ORDER BY id LIMIT ${page.limit + 1}`.execute(tx);
      const more = log.rows.length > page.limit;
      const entries = more ? log.rows.slice(0, page.limit) : log.rows;
      if (!entries.length) return { rows: [], cursor: page.since, hasMore: false };
      const lastAt = new Map<string, string>();
      for (const e of entries) { lastAt.delete(e.row_id); lastAt.set(e.row_id, e.at); }
      const ids = [...lastAt.keys()];
      const cur = await sql<Row>`${select} WHERE tenant_id = ${tenantId} AND ${ID}::text IN (${sql.join(ids)})`.execute(tx);
      const byId = new Map(cur.rows.map((x) => [x._id, x]));
      const rows = ids.map((rid): ChangeRow => {
        const x = byId.get(rid);
        if (x) return toChange(x);
        // dòng đã xoá hẳn ở chủ ⇒ bia mộ; version = lúc ghi nhật ký xoá (sau mọi lần sửa trước đó)
        const at = lastAt.get(rid)!;
        return { id: rid, version: Number(at), updated_at: new Date(Number(at)).toISOString(), deleted: true, data: {} };
      });
      return { rows, cursor: `c1.${entries[entries.length - 1]!.id}`, hasMore: more };
    },
  };
}

// ── phía bản chiếu ──────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Lỗi khi kéo: lý do đọc được (mã chuẩn của bên kia nếu có), không mang thân phản hồi. */
export class PullError extends Error {
  constructor(readonly reason: string, message: string, readonly httpStatus: number | null = null) { super(message); this.name = 'PullError'; }
}
const PULL_REASON: Record<string, string> = {
  SYNC_SIGNATURE_INVALID: 'Chủ không nhận khoá của bản cài này: kiểm lại khoá đã dán ở hai bên',
  SYNC_SIGNATURE_EXPIRED: 'Đồng hồ hai máy lệch quá cửa sổ chữ ký: chỉnh giờ máy',
  SYNC_KEY_REVOKED: 'Khoá đang dùng đã bị thu hồi ở chủ: dán khoá mới',
  SYNC_PEER_NOT_ALLOWED: 'Chủ chưa cho bản cài này đọc trục: khai reads ở chủ',
  SYNC_TARGET_UNKNOWN: 'Chủ không có trục hoặc đơn vị này',
  SYNC_NOT_OWNER: 'Bản cài được hỏi không còn là chủ của trục: theo chủ mới rồi kéo lại',
  SYNC_TOO_LARGE: 'Trục quá lớn để lấy digest một lần',
};

/** `GET` có ký tới chủ: hết giờ, không theo chuyển hướng, trần cỡ thân; lỗi ⇒ PullError (lý do lấy từ details.reason nếu bên kia trả). */
export async function pullGet(peer: string, tenantId: string, path: (remoteTenant: string) => string, opts: { tenantCode: string; timeoutMs?: number; maxBytes?: number }): Promise<unknown> {
  const def = listPeers().find((d) => d.instance === peer);
  if (!def) throw new PullError('SYNC_PEER_UNKNOWN', `Chưa ghép cặp với bản cài ${peer}`);
  const remoteTenant = def.targetTenant ? def.targetTenant(opts.tenantCode) : opts.tenantCode;
  const rel = path(remoteTenant);
  let k: { keyId: string; secret: string };
  try { k = await def.key(tenantId); } catch { throw new PullError('SYNC_KEY_UNAVAILABLE', 'Không đọc được khoá kết nối ở kho bí mật'); }
  const timeoutMs = opts.timeoutMs ?? 15_000;
  let res: Response;
  try {
    res = await fetch(new URL(def.url).origin + rel, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: {
      accept: 'application/json', 'user-agent': 'bizcity-sync/1',
      'bizcity-signature': signHmac(k.secret, `GET ${rel}`), 'bizcity-key-id': k.keyId, 'bizcity-source-instance': def.from ?? selfInstance(),
    } });
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    if (e.name === 'TimeoutError') throw new PullError('network:timeout', `Quá ${timeoutMs} ms không có trả lời`);
    if (e.cause?.code === 'ECONNREFUSED') throw new PullError('network:refused', 'Máy chủ bên kia từ chối kết nối');
    throw new PullError('network:error', 'Lỗi mạng khi kéo từ chủ');
  }
  const text = await res.text();
  if (text.length > (opts.maxBytes ?? 16 * 1024 * 1024)) throw new PullError('too_large', 'Trả lời của chủ quá lớn', res.status);
  let body: unknown;
  try { body = JSON.parse(text); } catch { body = undefined; }
  if (res.status < 200 || res.status >= 300) {
    const why = (body as { error?: { details?: { reason?: unknown } } } | undefined)?.error?.details?.reason;
    const reason = typeof why === 'string' && /^[A-Z_]{3,60}$/.test(why) ? why : `http:${res.status}`;
    throw new PullError(reason, PULL_REASON[reason] ?? `Chủ trả HTTP ${res.status}`, res.status);
  }
  if (body === undefined) throw new PullError('shape', 'Chủ trả lời không phải JSON', res.status);
  return body;
}

/** Khai nguồn digest (đối chiếu) cho cặp (chủ, trục) bằng đường digest có ký của chủ. */
export function peerDigestSource(peer: string, axis: string): void {
  registerDigestSource({
    peer, axis,
    digest: ({ tenantId, tenantCode }) => pullGet(peer, tenantId, (rt) => `/api/v1/sync/${axis}/digest?tenant=${encodeURIComponent(rt)}`, { tenantCode }),
  });
}

export type PullStage = 'done' | 'fetch' | 'shape' | 'blocked' | 'limit';
export interface PullResult {
  peer: string; axis: string; stage: PullStage; reason: string | null; message: string; pages: number;
  applied: ApplyPageResult['applied']; skipped: ApplyPageResult['skipped']; quarantined: number; blockedAt: string | null; cursor: string | null; done: boolean;
}

/** Kéo feed của một trục từ chủ tới hết (hoặc `maxPages`). Mỗi trang một giao dịch trong ngữ cảnh đơn vị; trang lỗi ⇒ huỷ trang đó, con trỏ đứng yên. */
export async function pullAxis(a: { tenantId: string; tenantCode: string; peer: string; axis: string; limit?: number; maxPages?: number; onApply?: OnApply }): Promise<PullResult> {
  const out: PullResult = { peer: a.peer, axis: a.axis, stage: 'done', reason: null, message: '', pages: 0, applied: { insert: 0, update: 0, tombstone: 0 }, skipped: { STALE: 0, DUPLICATE: 0 }, quarantined: 0, blockedAt: null, cursor: null, done: false };
  // số đếm, không phải tiền: chỉ nhận số nguyên dương, còn lại dùng mặc định (không làm tròn)
  const posInt = (v: number | undefined, dflt: number) => (Number.isInteger(v) && v! >= 1 ? v! : dflt);
  const limit = Math.min(posInt(a.limit, FEED_LIMIT_DEFAULT), FEED_LIMIT_MAX);
  const maxPages = posInt(a.maxPages, 50);
  const inTenant = <T>(fn: (trx: Db) => Promise<T>) => withRequestContext({ requestId: currentRequest()?.requestId ?? `sync-pull-${a.peer}-${a.axis}`, correlationId: currentRequest()?.correlationId ?? `sync-pull-${a.peer}-${a.axis}`, tenantId: a.tenantId, ...(currentRequest()?.siteId ? { siteId: currentRequest()!.siteId } : {}) },
    () => db.transaction().execute(fn));
  for (;;) {
    const since = await inTenant((trx) => syncReceiver.cursor(trx, a.tenantId, a));
    let page: unknown;
    try {
      page = await pullGet(a.peer, a.tenantId, (rt) => `/api/v1/sync/${a.axis}?tenant=${encodeURIComponent(rt)}${since ? `&since=${encodeURIComponent(since)}` : ''}&limit=${limit}`, { tenantCode: a.tenantCode });
    } catch (err) {
      if (!(err instanceof PullError)) throw err;
      return { ...out, cursor: since, stage: 'fetch', reason: err.reason, message: err.message };
    }
    let r: ApplyPageResult;
    try {
      r = await inTenant((trx) => syncReceiver.applyPage(trx, a.tenantId, a, page, a.onApply ? { onApply: a.onApply } : {}));
    } catch (err) {
      if (err instanceof AppError && err.code === ERROR_CODES.VALIDATION) return { ...out, cursor: since, stage: 'shape', reason: 'SYNC_PAGE_INVALID', message: err.message };
      throw err;
    }
    out.pages++;
    for (const k of ['insert', 'update', 'tombstone'] as const) out.applied[k] += r.applied[k];
    out.skipped.STALE += r.skipped.STALE; out.skipped.DUPLICATE += r.skipped.DUPLICATE;
    out.quarantined += r.quarantined;
    out.cursor = r.cursor; out.done = r.done;
    if (r.blockedAt !== null) {
      return { ...out, stage: 'blocked', blockedAt: r.blockedAt, reason: 'SYNC_QUARANTINED', message: `Dừng ở dòng ${r.blockedAt} (vào cách ly): xử lý cách ly rồi kéo lại` };
    }
    if (r.done) return { ...out, message: `Đã kéo ${out.pages} trang: thêm ${out.applied.insert}, sửa ${out.applied.update}, ngừng ${out.applied.tombstone}` };
    if (out.pages >= maxPages) return { ...out, stage: 'limit', message: `Đã kéo ${out.pages} trang, còn nữa — chạy lại để kéo tiếp` };
  }
}
