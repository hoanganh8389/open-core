// @bizcity-layer P events
// [2026-11-30 07:32 PM Johnny Chu - Chu Hoàng Anh] S002-4b — bộ giao tới bản cài khác (ADR-0003 §2.3, bizcity_sync@1 0.1): NHẬN – GỬI – CHỐT trên chính
//   event_deliveries (migration 0012), không hàng đợi thứ hai, không phụ thuộc mới.
// [2026-11-30 07:58 PM Johnny Chu - Chu Hoàng Anh] S002-4b phần 2 — tổng quát thành KÊNH GỬI RA NGOÀI: registerPeer (bizcity_sync@1, cần biên nhận) và webhook
//   app ngoài (apps.ts, hợp đồng cũ không đổi — ADR-0003 D-4) dùng chung một bộ giao; không còn lời gọi mạng nào trong giao dịch của dispatcher.
/**
 * GỬI RA NGOÀI — khác subscriber nội bộ ở một điểm: không giao dịch nào mở khi gọi mạng (R-STD-SYNC-2).
 *
 *   registerOutboundChannel(ch)  một kênh = một consumer trong sổ subscriber (cờ `external`), nên emitEvent tạo việc giao cùng giao dịch với
 *                                 dữ liệu như mọi subscriber; dispatcher nội bộ bỏ qua. Kênh tự dựng yêu cầu (`prepare`) và đọc phản hồi (`classify`).
 *   registerPeer(def)            kênh tới bản cài khác theo bizcity_sync@1: phong bì DeliveryEnvelope, chữ ký cặp bản cài, xong = biên nhận khớp.
 *   dispatchPeersOnce()          một lượt cho mọi kênh, song song giữa các kênh (đích chậm không chặn đích khác — R-STD-SYNC-9):
 *     ① NHẬN   giao dịch ngắn: việc đến hạn, chưa ai giữ chỗ (hoặc giữ chỗ hết hạn), việc ĐẦU của subject chưa xong (việc trước còn pending —
 *              hoặc dead nếu kênh chặn subject khi chết, D-3) ⇒ FOR UPDATE SKIP LOCKED, đặt locked_until + lease_token, started_attempts + 1.
 *     ② GỬI    không giao dịch; hạn gọi < hạn giữ chỗ (kiểm lúc khai); không theo chuyển hướng.
 *     ③ CHỐT  giao dịch ngắn, chỉ khi lease_token còn khớp: done (+ biên nhận) · skipped · pending hẹn lại (giãn nhịp có jitter, Retry-After có trần) · dead.
 *     Tiến trình chết giữa ② và ③ ⇒ giữ chỗ hết hạn ⇒ nhận lại ⇒ gửi lại cùng mã. started_attempts − attempts > ngưỡng ⇒ dead lớp `crash`.
 */
import { sql } from 'kysely';
import { db, type Db } from '../db/client.js';
import { dbAfterMs, defineSubscriber, registerEventLoop, registerSubscribers, eachSite, type EventEnvelope, type SubscriberDef } from './events.js';
import { metrics } from './metrics.js';
import { logError } from './logger.js';
import { instanceOrUndefined, selfInstance } from './instance.js';
import { siteMode } from '../db/site.js';
import { RECEIPT_EVENT_TYPE, SYNC_CONTRACT, classifyResponse, signHmac, type DeliveryEnvelope, type SendClass, type SendResponse, type SyncEvent, type SyncTarget } from './sync-wire.js';

export interface Lane { concurrency: number; leaseMs: number; timeoutMs: number; maxAttempts: number; baseDelayMs: number; maxDelayMs: number; maxRetryAfterSec: number; maxCrashes: number }
const LANE: Lane = { concurrency: 4, leaseMs: 30_000, timeoutMs: 10_000, maxAttempts: 12, baseDelayMs: 5_000, maxDelayMs: 3_600_000, maxRetryAfterSec: 3_600, maxCrashes: 3 };

/** Việc giao đã nhận (bước ①): dòng outbox + mã đơn vị + mã giữ chỗ. */
export interface ClaimedDelivery {
  event_id: string; lease_token: string; started_attempts: number; attempts: number;
  tenant_id: string; tenant_code: string; type: string; version: number; subject: string; source_module: string;
  actor_kind: SyncEvent['actor']['kind']; actor_id: string; correlation_id: string | null; causation_id: string | null;
  data: Record<string, unknown>; occurred_at: Date; trace_parent: string | null;
}

/** Yêu cầu kênh dựng cho một việc, hoặc kết thúc việc không gửi (kết nối tắt ⇒ done; phân hệ tắt ⇒ skipped). */
export type Prepared = { skip: 'done' | 'skipped' } | { url: string; body: string; headers: Record<string, string>; ctx?: unknown };

export interface OutboundChannel {
  /** consumer (= id subscriber, `<module>.<việc>`); đổi id = mất lịch sử giao. */
  id: string;
  /** Module sở hữu (nhãn log). */
  module: string;
  on: string[];
  accepts?(trx: Db, tenantId: string, type: string): Promise<boolean>;
  /** Việc đầu của subject chết ⇒ chặn việc sau cùng subject của kênh này (D-3). */
  blockSubjectOnDead: boolean;
  lane?: Partial<Lane>;
  prepare(c: ClaimedDelivery): Promise<Prepared>;
  classify(resp: SendResponse, c: ClaimedDelivery, prepared: Extract<Prepared, { url: string }>): SendClass;
}

type Registered = { ch: OutboundChannel; lane: Lane };
const channels = new Map<string, Registered>();

/** Khai một kênh gửi ra ngoài. Khai trùng id ⇒ lỗi. */
export function registerOutboundChannel(ch: OutboundChannel): SubscriberDef {
  const lane = { ...LANE, ...ch.lane };
  // Bất biến ADR-0003 §2.3: hạn gọi < hạn giữ chỗ — không thì hai tiến trình cùng gửi một việc.
  if (lane.timeoutMs >= lane.leaseMs) throw new Error(`Kênh ${ch.id}: timeoutMs (${lane.timeoutMs}) phải nhỏ hơn leaseMs (${lane.leaseMs})`);
  if (channels.has(ch.id)) throw new Error(`Kênh ${ch.id} khai hai lần`);
  const sub = defineSubscriber({
    id: ch.id, module: ch.module, on: ch.on, external: true, accepts: ch.accepts,
    handle: async () => { throw new Error(`${ch.id} giao bằng dispatchPeersOnce, không bằng dispatcher nội bộ`); },
  });
  registerSubscribers([sub]);
  channels.set(ch.id, { ch, lane });
  return sub;
}

// ── Kênh tới bản cài khác (bizcity_sync@1) ─────────────────────────────────────────────────────────────────────────────────
export interface PeerDef {
  /** Bản cài đích (định danh ổn định, `[a-z0-9-]`) — consumer là `peer.<instance>`. */
  instance: string;
  /** Bản cài này (nguồn) — ghi vào `event.source.instance`. */
  // [2026-11-30 08:36 PM Johnny Chu - Chu Hoàng Anh] S002-0 — bỏ trống = mã bản cài của lõi (selfInstance), đọc lúc gửi
  from?: string;
  /** Điểm nhận của bản cài đích. HTTPS; http chỉ cho máy cục bộ (thử). Lấy từ danh bạ đã ghép cặp, không bao giờ từ nội dung sự kiện. */
  url: string;
  on: string[];
  accepts?(trx: Db, tenantId: string, type: string): Promise<boolean>;
  /** Khoá ký của cặp bản cài cho đơn vị (đọc từ kho bí mật). */
  key(tenantId: string): Promise<{ keyId: string; secret: string }>;
  /** Đơn vị đích (slug) ứng với đơn vị nguồn; mặc định cùng slug. */
  targetTenant?(tenantSlug: string): string;
  lane?: Partial<Lane>;
}

const KEY_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;
export const peerConsumer = (instance: string): string => `peer.${instance}`;
const peerDefs = new Map<string, PeerDef>();

function urlProblem(u: string): string | null {
  let p: URL;
  try { p = new URL(u); } catch { return 'URL không hợp lệ'; }
  if (p.protocol === 'https:') return null;
  if (p.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(p.hostname)) return null;
  return 'điểm nhận phải là HTTPS (http chỉ cho máy cục bộ)';
}

function syncEnvelope(def: PeerDef, c: ClaimedDelivery): { env: DeliveryEnvelope; target: SyncTarget } {
  const target: SyncTarget = { instance: def.instance, tenant: def.targetTenant ? def.targetTenant(c.tenant_code) : c.tenant_code };
  const event: SyncEvent = {
    id: c.event_id, type: c.type, version: c.version, tenant: c.tenant_code, occurredAt: new Date(c.occurred_at).toISOString(),
    source: { module: c.source_module, instance: def.from ?? selfInstance() }, subject: c.subject, actor: { kind: c.actor_kind, id: c.actor_id },
    correlationId: c.correlation_id, causationId: c.causation_id, data: (c.data ?? {}) as Record<string, unknown>,
  };
  return { env: { contract: SYNC_CONTRACT, event, target }, target };
}

/** Khai một bản cài đích (kênh bizcity_sync@1). */
export function registerPeer(def: PeerDef): SubscriberDef {
  if (!KEY_RE.test(def.instance)) throw new Error(`Peer "${def.instance}": instance phải dạng [a-z0-9-]`);
  if (def.from !== undefined && !KEY_RE.test(def.from)) throw new Error(`Peer ${def.instance}: from "${def.from}" phải dạng [a-z0-9-]`);
  // S002-0: một site mà không có mã bản cài (không truyền from, chưa đặt BIZCITY_INSTANCE) ⇒ báo ngay lúc khai, không đợi tới lúc gửi.
  if (def.from === undefined && siteMode() !== 'multi' && !instanceOrUndefined()) selfInstance();
  const bad = urlProblem(def.url);
  if (bad) throw new Error(`Peer ${def.instance}: ${bad}`);
  if (channels.has(peerConsumer(def.instance))) throw new Error(`Peer ${def.instance} khai hai lần`);
  const maxRetryAfterSec = { ...LANE, ...def.lane }.maxRetryAfterSec;
  const sub = registerOutboundChannel({
    id: peerConsumer(def.instance), module: 'bizcity.platform', on: def.on, accepts: def.accepts, blockSubjectOnDead: true, lane: def.lane,
    async prepare(c) {
      // [2026-11-30 09:42 PM Johnny Chu - Chu Hoàng Anh] S002-4e — biên nhận nghiệp vụ chỉ về ĐÚNG bản cài đã gửi gói gốc; đích khác ⇒ xong, không gửi
      if (c.type === RECEIPT_EVENT_TYPE && (c.data as { source?: unknown }).source !== def.instance) return { skip: 'done' };
      const { env, target } = syncEnvelope(def, c);
      const body = JSON.stringify(env);
      const k = await def.key(c.tenant_id);
      return {
        url: def.url, body, ctx: target,
        headers: {
          'content-type': 'application/json', 'user-agent': 'bizcity-sync/1', 'idempotency-key': c.event_id,
          'bizcity-signature': signHmac(k.secret, body), 'bizcity-key-id': k.keyId, 'bizcity-source-instance': env.event.source.instance,
          ...(c.trace_parent ? { traceparent: c.trace_parent } : {}),
        },
      };
    },
    classify: (resp, c, p) => classifyResponse(resp, { eventId: c.event_id, target: p.ctx as SyncTarget }, { maxRetryAfterSec }),
  });
  peerDefs.set(def.instance, def);
  return sub;
}

export const listPeers = (): PeerDef[] => [...peerDefs.values()];

/** Phong bì sự kiện bizcity_event@1 1.3 (thân webhook app ngoài) dựng từ việc đã nhận — cùng khoá, cùng thứ tự với events.ts. */
export const legacyEnvelope = (c: ClaimedDelivery): EventEnvelope => ({
  id: c.event_id, type: c.type, version: c.version, tenantId: String(c.tenant_id), occurredAt: new Date(c.occurred_at).toISOString(),
  source: { module: c.source_module }, subject: c.subject, actor: { kind: c.actor_kind, id: c.actor_id },
  correlationId: c.correlation_id, causationId: c.causation_id, data: (c.data ?? {}) as Record<string, unknown>,
});

/** Giãn nhịp luỹ thừa có jitter (nửa cố định + nửa ngẫu nhiên), trong [base/2, max]. */
export function peerRetryDelayMs(lane: Pick<Lane, 'baseDelayMs' | 'maxDelayMs'>, attempts: number, rnd: () => number = Math.random): number {
  const d = Math.min(lane.maxDelayMs, lane.baseDelayMs * 2 ** Math.max(0, attempts - 1));
  return Math.round(d / 2 + rnd() * (d / 2));
}

export interface PeerDispatchResult { done: number; retry: number; dead: number; crash: number; skipped: number; lost: number }

/** ① NHẬN — giao dịch ngắn. Việc đầu của mỗi (đơn vị, subject) chưa xong. */
async function claim(r: Registered, limit: number): Promise<ClaimedDelivery[]> {
  const blocking = r.ch.blockSubjectOnDead ? sql`d2.status IN ('pending', 'dead')` : sql`d2.status = 'pending'`;
  const res = await sql<ClaimedDelivery>`
    WITH cand AS (
      SELECT d.consumer, d.event_id
        FROM event_deliveries d JOIN event_outbox o ON o.id = d.event_id
       WHERE d.consumer = ${r.ch.id} AND d.status = 'pending' AND d.next_at <= now()
         AND (d.locked_until IS NULL OR d.locked_until < now())
         AND NOT EXISTS (SELECT 1 FROM event_deliveries d2 JOIN event_outbox o2 ON o2.id = d2.event_id
                          WHERE d2.consumer = d.consumer AND ${blocking}
                            AND o2.tenant_id = o.tenant_id AND o2.subject = o.subject AND o2.seq < o.seq)
       ORDER BY o.seq
       LIMIT ${limit}
       FOR UPDATE OF d SKIP LOCKED
    ), upd AS (
      UPDATE event_deliveries d
         SET locked_until = now() + make_interval(secs => ${r.lane.leaseMs / 1000}), lease_token = gen_random_uuid(), started_attempts = d.started_attempts + 1
        FROM cand WHERE d.consumer = cand.consumer AND d.event_id = cand.event_id
      RETURNING d.event_id, d.lease_token, d.started_attempts, d.attempts
    )
    SELECT upd.event_id::text, upd.lease_token::text, upd.started_attempts, upd.attempts,
           o.tenant_id::text, t.code AS tenant_code, o.type, o.version, o.subject, o.source_module, o.actor_kind, o.actor_id,
           o.correlation_id, o.causation_id::text, o.data, o.occurred_at, o.trace_parent
      FROM upd JOIN event_outbox o ON o.id = upd.event_id JOIN tenants t ON t.id = o.tenant_id
     ORDER BY o.seq`.execute(db);
  return res.rows;
}

type Outcome =
  | { status: 'done'; receipt?: unknown }
  | { status: 'skipped' }
  | { status: 'pending' | 'dead'; errorClass: 'transient' | 'permanent' | 'crash'; error: string; /** chờ bao lâu (ms) trước lần sau — mốc tính bằng đồng hồ CSDL (HOTFIX-CLOCK) */ delayMs?: number };

/** ③ CHỐT — giao dịch ngắn, chỉ khi lease_token còn là của mình. Trả false nếu đã mất chỗ (tiến trình khác đã nhận lại). */
async function settle(consumer: string, c: ClaimedDelivery, o: Outcome): Promise<boolean> {
  const base = sql`attempts = attempts + 1, locked_until = NULL, lease_token = NULL`;
  const set = o.status === 'done'
    ? (o.receipt === undefined
      ? sql`${base}, status = 'done', done_at = now(), last_error = NULL, error_class = NULL`
      : sql`${base}, status = 'done', done_at = now(), last_error = NULL, error_class = NULL, receipt = ${JSON.stringify(o.receipt)}::jsonb, receipt_at = now()`)
    : o.status === 'skipped'
      ? sql`${base}, status = 'skipped', done_at = now(), last_error = NULL, error_class = NULL`
      : sql`${base}, status = ${o.status}, last_error = ${o.error.slice(0, 500)}, error_class = ${o.errorClass}, next_at = ${dbAfterMs(o.delayMs ?? 0)}`;
  const r = await sql`UPDATE event_deliveries SET ${set}
     WHERE consumer = ${consumer} AND event_id = ${c.event_id}::uuid AND lease_token = ${c.lease_token}::uuid AND status = 'pending'`.execute(db);
  return Number(r.numAffectedRows ?? 0) === 1;
}

/** ② GỬI — không giao dịch. */
async function send(lane: Lane, p: Extract<Prepared, { url: string }>): Promise<SendResponse> {
  let res: Response;
  try {
    res = await fetch(p.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(lane.timeoutMs), headers: p.headers, body: p.body });
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    const code = e.cause?.code ?? '';
    return { network: e.name === 'TimeoutError' ? 'timeout' : code === 'ECONNREFUSED' ? 'refused' : code === 'ECONNRESET' || code === 'UND_ERR_SOCKET' ? 'reset' : 'error' };
  }
  // Thân phản hồi chỉ để đọc biên nhận; có trần, không ghi vào nhật ký (có thể chứa dữ liệu của bên kia).
  let receipt: unknown;
  try { const text = (await res.text()).slice(0, 65_536); receipt = text ? JSON.parse(text) : undefined; } catch { receipt = undefined; }
  const ra = res.headers.get('retry-after');
  const retryAfter = ra && /^\d+$/.test(ra.trim()) ? Number(ra.trim()) : undefined;
  return { status: res.status, receipt, ...(retryAfter !== undefined ? { retryAfter } : {}) };
}

async function runOne(r: Registered, c: ClaimedDelivery, out: PeerDispatchResult): Promise<void> {
  const { ch, lane } = r;
  const record = async (o: Outcome, result: 'done' | 'retry' | 'dead' | 'skipped') => {
    if (!(await settle(ch.id, c, o))) { out.lost += 1; return; }
    out[result] += 1;
    metrics.outboxAttempts.inc({ consumer: ch.id, result });
  };
  // Việc làm tiến trình chết lặp lại (đã nhận nhiều lần mà chưa lần nào chốt) ⇒ dừng, không gửi nữa.
  if (c.started_attempts - c.attempts > lane.maxCrashes) {
    out.crash += 1;
    return record({ status: 'dead', errorClass: 'crash', error: `đã nhận ${c.started_attempts} lần, chỉ chốt ${c.attempts} lần: tiến trình dừng giữa chừng lặp lại` }, 'dead');
  }
  const p = await ch.prepare(c);
  if ('skip' in p) return record(p.skip === 'done' ? { status: 'done' } : { status: 'skipped' }, p.skip);
  const resp = await send(lane, p);
  const cls = ch.classify(resp, c, p);
  if (cls.class === 'done') return record({ status: 'done', receipt: 'status' in resp ? resp.receipt : undefined }, 'done');
  const n = c.attempts + 1;
  const dead = cls.class === 'permanent' || n >= lane.maxAttempts;
  const delay = Math.max((cls.class === 'retry' ? cls.retryAfterSec ?? 0 : 0) * 1000, peerRetryDelayMs(lane, n));
  return record({ status: dead ? 'dead' : 'pending', errorClass: cls.class === 'permanent' ? 'permanent' : 'transient', error: `${ch.id}: ${cls.reason}`, delayMs: delay }, dead ? 'dead' : 'retry');
}

let peerLog: { warn: (o: object, m?: string) => void; error: (o: object, m?: string) => void } | null = null;
export function setPeerLogger(log: typeof peerLog): void { peerLog = log; }

/**
 * Một lượt cho mọi kênh gửi ra ngoài (hoặc chỉ các bản cài đích `instances` / kênh `channels`), song song giữa các kênh; trong một kênh tối đa
 * `concurrency` việc cùng lúc.
 */
export async function dispatchPeersOnce(opts: { instances?: string[]; channels?: string[] } = {}): Promise<PeerDispatchResult> {
  const out: PeerDispatchResult = { done: 0, retry: 0, dead: 0, crash: 0, skipped: 0, lost: 0 };
  const want = opts.instances ? new Set(opts.instances.map(peerConsumer)) : opts.channels ? new Set(opts.channels) : null;
  const list = [...channels.values()].filter((r) => !want || want.has(r.ch.id));
  await Promise.all(list.map(async (r) => {
    try {
      const claimed = await claim(r, r.lane.concurrency);
      await Promise.all(claimed.map((c) => runOne(r, c, out).catch((err) => {
        // Lỗi ngoài luồng gửi (vd đọc khoá hỏng): không chốt ⇒ giữ chỗ hết hạn ⇒ lượt sau nhận lại; bộ đếm started − attempts bắt vòng lặp.
        if (peerLog) logError(peerLog, err, { evt: 'bizcity.sync.peer_failed', job: 'peer-delivery', fn: r.ch.id, module: r.ch.module, eventId: c.event_id }, `Gửi ra ngoài (${r.ch.id}) lỗi`);
      })));
    } catch (err) {
      if (peerLog) logError(peerLog, err, { evt: 'bizcity.sync.peer_failed', job: 'peer-delivery', fn: r.ch.id, module: r.ch.module }, `Nhận việc gửi ra ngoài (${r.ch.id}) lỗi`);
    }
  }));
  return out;
}

// Vòng riêng trong runtime sự kiện (không chung cờ bận với dispatcher nội bộ: một đích chậm không làm chậm subscriber nội bộ).
registerEventLoop({ name: 'gửi ra ngoài', everyMs: 1_000, run: async (onSiteError) => {
  if (!channels.size) return;
  await eachSite(async () => { await dispatchPeersOnce(); }, onSiteError);
}, setLogger: (log) => setPeerLogger(log) });
