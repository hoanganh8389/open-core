// @bizcity-layer P events
// [2026-11-30 07:32 PM Johnny Chu - Chu Hoàng Anh] S002-4b — bộ giao tới bản cài khác (ADR-0003 §2.3, bizcity_sync@1 0.1): NHẬN – GỬI – CHỐT trên chính
//   event_deliveries (migration 0012), không hàng đợi thứ hai, không phụ thuộc mới.
/**
 * GIAO TỚI BẢN CÀI KHÁC — khác subscriber nội bộ ở một điểm: không giao dịch nào mở khi gọi mạng (R-STD-SYNC-2).
 *
 *   registerPeer(def)     khai một bản cài đích: điểm nhận, loại sự kiện, khoá ký. Tạo một consumer `peer.<instance>` trong sổ subscriber
 *                          để emitEvent tạo việc giao cùng giao dịch với dữ liệu (như mọi subscriber); dispatcher nội bộ bỏ qua consumer này.
 *   dispatchPeersOnce()   một lượt cho mọi bản cài đích, song song giữa các đích (đích chậm không chặn đích khác — R-STD-SYNC-9):
 *     ① NHẬN   giao dịch ngắn: việc đến hạn, chưa có ai giữ chỗ (hoặc giữ chỗ đã hết hạn), là việc ĐẦU của subject chưa xong
 *              (việc trước còn pending hoặc dead ⇒ chặn — D-3), FOR UPDATE SKIP LOCKED ⇒ đặt locked_until + lease_token, started_attempts + 1.
 *     ② GỬI    không giao dịch: POST phong bì bizcity_sync@1, ký `Bizcity-Signature` (khuôn webhook của lõi), Idempotency-Key = event.id,
 *              hạn gọi < hạn giữ chỗ (kiểm lúc khai), không theo chuyển hướng.
 *     ③ CHỐT  giao dịch ngắn, chỉ khi lease_token còn khớp: biên nhận khớp ⇒ done + lưu biên nhận · tạm thời ⇒ hẹn lại (giãn nhịp có jitter,
 *              Retry-After có trần) · vĩnh viễn ⇒ dead. Hết lượt thử ⇒ dead.
 *     Tiến trình chết giữa ② và ③ ⇒ giữ chỗ hết hạn ⇒ việc được nhận lại ⇒ gửi lại cùng mã. started_attempts − attempts ≥ ngưỡng ⇒ dead
 *     (lớp `crash`): việc này làm tiến trình chết lặp lại, cần người xem.
 */
import { sql } from 'kysely';
import { db, type Db } from '../db/client.js';
import { signWebhook } from './apps.js';
import { defineSubscriber, registerEventLoop, registerSubscribers, eachSite, type SubscriberDef } from './events.js';
import { metrics } from './metrics.js';
import { logError } from './logger.js';
import { SYNC_CONTRACT, classifyResponse, type DeliveryEnvelope, type SendClass, type SendResponse, type SyncEvent, type SyncTarget } from './sync-wire.js';

export interface PeerDef {
  /** Bản cài đích (định danh ổn định, `[a-z0-9-]`) — consumer là `peer.<instance>`; đổi = mất lịch sử giao. */
  instance: string;
  /** Bản cài này (nguồn) — ghi vào `event.source.instance`. */
  from: string;
  /** Điểm nhận của bản cài đích. HTTPS; http chỉ cho máy cục bộ (thử). Lấy từ danh bạ đã ghép cặp, không bao giờ từ nội dung sự kiện. */
  url: string;
  /** Loại sự kiện gửi sang. */
  on: string[];
  /** Lọc theo đơn vị lúc phát (vd chỉ đơn vị đã ghép cặp với đích này). */
  accepts?(trx: Db, tenantId: string, type: string): Promise<boolean>;
  /** Khoá ký của cặp bản cài cho đơn vị (đọc từ kho bí mật). */
  key(tenantId: string): Promise<{ keyId: string; secret: string }>;
  /** Đơn vị đích (slug) ứng với đơn vị nguồn; mặc định cùng slug. */
  targetTenant?(tenantSlug: string): string;
  lane?: { concurrency?: number; leaseMs?: number; timeoutMs?: number; maxAttempts?: number; baseDelayMs?: number; maxDelayMs?: number; maxRetryAfterSec?: number; maxCrashes?: number };
}

const KEY_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;
const LANE = { concurrency: 4, leaseMs: 30_000, timeoutMs: 10_000, maxAttempts: 12, baseDelayMs: 5_000, maxDelayMs: 3_600_000, maxRetryAfterSec: 3_600, maxCrashes: 3 };
type Lane = typeof LANE;
const peers = new Map<string, { def: PeerDef; lane: Lane; consumer: string }>();

export const peerConsumer = (instance: string): string => `peer.${instance}`;

function urlProblem(u: string): string | null {
  let p: URL;
  try { p = new URL(u); } catch { return 'URL không hợp lệ'; }
  if (p.protocol === 'https:') return null;
  if (p.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(p.hostname)) return null;
  return 'điểm nhận phải là HTTPS (http chỉ cho máy cục bộ)';
}

/** Khai một bản cài đích. Gọi lại cùng instance ⇒ lỗi (như registerSubscribers). */
export function registerPeer(def: PeerDef): SubscriberDef {
  if (!KEY_RE.test(def.instance)) throw new Error(`Peer "${def.instance}": instance phải dạng [a-z0-9-]`);
  if (!KEY_RE.test(def.from)) throw new Error(`Peer ${def.instance}: from "${def.from}" phải dạng [a-z0-9-]`);
  const bad = urlProblem(def.url);
  if (bad) throw new Error(`Peer ${def.instance}: ${bad}`);
  const lane = { ...LANE, ...def.lane };
  // Bất biến ADR-0003 §2.3: hạn gọi < hạn giữ chỗ — không thì hai tiến trình cùng gửi một việc.
  if (lane.timeoutMs >= lane.leaseMs) throw new Error(`Peer ${def.instance}: timeoutMs (${lane.timeoutMs}) phải nhỏ hơn leaseMs (${lane.leaseMs})`);
  const consumer = peerConsumer(def.instance);
  if (peers.has(consumer)) throw new Error(`Peer ${def.instance} khai hai lần`);
  const sub = defineSubscriber({
    id: consumer, module: 'bizcity.platform', on: def.on, external: true,
    accepts: def.accepts,
    handle: async () => { throw new Error(`${consumer} giao bằng dispatchPeersOnce, không bằng dispatcher nội bộ`); },
  });
  registerSubscribers([sub]);
  peers.set(consumer, { def, lane, consumer });
  return sub;
}

export const listPeers = (): PeerDef[] => [...peers.values()].map((p) => p.def);

/** Giãn nhịp luỹ thừa có jitter (nửa cố định + nửa ngẫu nhiên), trong [base/2, max]. */
export function peerRetryDelayMs(lane: Pick<Lane, 'baseDelayMs' | 'maxDelayMs'>, attempts: number, rnd: () => number = Math.random): number {
  const d = Math.min(lane.maxDelayMs, lane.baseDelayMs * 2 ** Math.max(0, attempts - 1));
  return Math.round(d / 2 + rnd() * (d / 2));
}

type Claimed = {
  event_id: string; lease_token: string; started_attempts: number; attempts: number;
  tenant_id: string; tenant_code: string; type: string; version: number; subject: string; source_module: string;
  actor_kind: SyncEvent['actor']['kind']; actor_id: string; correlation_id: string | null; causation_id: string | null;
  data: Record<string, unknown>; occurred_at: Date; trace_parent: string | null;
};

export interface PeerDispatchResult { done: number; retry: number; dead: number; crash: number; lost: number }

/** ① NHẬN — giao dịch ngắn. Việc đầu của mỗi (đơn vị, subject) chưa xong; việc trước còn pending / dead ⇒ không nhận việc sau. */
async function claim(consumer: string, lane: Lane, limit: number): Promise<Claimed[]> {
  const r = await sql<Claimed>`
    WITH cand AS (
      SELECT d.consumer, d.event_id
        FROM event_deliveries d JOIN event_outbox o ON o.id = d.event_id
       WHERE d.consumer = ${consumer} AND d.status = 'pending' AND d.next_at <= now()
         AND (d.locked_until IS NULL OR d.locked_until < now())
         AND NOT EXISTS (SELECT 1 FROM event_deliveries d2 JOIN event_outbox o2 ON o2.id = d2.event_id
                          WHERE d2.consumer = d.consumer AND d2.status IN ('pending', 'dead')
                            AND o2.tenant_id = o.tenant_id AND o2.subject = o.subject AND o2.seq < o.seq)
       ORDER BY o.seq
       LIMIT ${limit}
       FOR UPDATE OF d SKIP LOCKED
    ), upd AS (
      UPDATE event_deliveries d
         SET locked_until = now() + make_interval(secs => ${lane.leaseMs / 1000}), lease_token = gen_random_uuid(), started_attempts = d.started_attempts + 1
        FROM cand WHERE d.consumer = cand.consumer AND d.event_id = cand.event_id
      RETURNING d.event_id, d.lease_token, d.started_attempts, d.attempts
    )
    SELECT upd.event_id::text, upd.lease_token::text, upd.started_attempts, upd.attempts,
           o.tenant_id::text, t.code AS tenant_code, o.type, o.version, o.subject, o.source_module, o.actor_kind, o.actor_id,
           o.correlation_id, o.causation_id::text, o.data, o.occurred_at, o.trace_parent
      FROM upd JOIN event_outbox o ON o.id = upd.event_id JOIN tenants t ON t.id = o.tenant_id
     ORDER BY o.seq`.execute(db);
  return r.rows;
}

/** ③ CHỐT — giao dịch ngắn, chỉ khi lease_token còn là của mình. Trả false nếu đã mất chỗ (tiến trình khác đã nhận lại). */
async function settle(consumer: string, c: Claimed, outcome: { status: 'done'; receipt: unknown } | { status: 'pending' | 'dead'; errorClass: 'transient' | 'permanent' | 'crash'; error: string; nextAt?: Date }): Promise<boolean> {
  const base = sql`attempts = attempts + 1, locked_until = NULL, lease_token = NULL`;
  const set = outcome.status === 'done'
    ? sql`${base}, status = 'done', done_at = now(), last_error = NULL, error_class = NULL, receipt = ${JSON.stringify(outcome.receipt)}::jsonb, receipt_at = now()`
    : sql`${base}, status = ${outcome.status}, last_error = ${outcome.error.slice(0, 500)}, error_class = ${outcome.errorClass}, next_at = ${outcome.nextAt ?? new Date()}`;
  const r = await sql`UPDATE event_deliveries SET ${set}
     WHERE consumer = ${consumer} AND event_id = ${c.event_id}::uuid AND lease_token = ${c.lease_token}::uuid AND status = 'pending'`.execute(db);
  return Number(r.numAffectedRows ?? 0) === 1;
}

function envelopeOf(def: PeerDef, c: Claimed): { env: DeliveryEnvelope; target: SyncTarget } {
  const target: SyncTarget = { instance: def.instance, tenant: def.targetTenant ? def.targetTenant(c.tenant_code) : c.tenant_code };
  const event: SyncEvent = {
    id: c.event_id, type: c.type, version: c.version, tenant: c.tenant_code, occurredAt: new Date(c.occurred_at).toISOString(),
    source: { module: c.source_module, instance: def.from }, subject: c.subject, actor: { kind: c.actor_kind, id: c.actor_id },
    correlationId: c.correlation_id, causationId: c.causation_id, data: (c.data ?? {}) as Record<string, unknown>,
  };
  return { env: { contract: SYNC_CONTRACT, event, target }, target };
}

/** ② GỬI — không giao dịch. Cùng event.id + cùng thân cho mọi lần thử (thân dựng lại từ outbox, outbox chỉ thêm). */
async function send(def: PeerDef, lane: Lane, c: Claimed, env: DeliveryEnvelope): Promise<SendResponse> {
  const body = JSON.stringify(env);
  const k = await def.key(c.tenant_id);
  let res: Response;
  try {
    res = await fetch(def.url, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(lane.timeoutMs),
      headers: {
        'content-type': 'application/json', 'user-agent': 'bizcity-sync/1', 'idempotency-key': c.event_id,
        'bizcity-signature': signWebhook(k.secret, body), 'bizcity-key-id': k.keyId, 'bizcity-source-instance': def.from,
        ...(c.trace_parent ? { traceparent: c.trace_parent } : {}),
      },
      body,
    });
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    const code = e.cause?.code ?? '';
    return { network: e.name === 'TimeoutError' ? 'timeout' : code === 'ECONNREFUSED' ? 'refused' : code === 'ECONNRESET' || code === 'UND_ERR_SOCKET' ? 'reset' : 'error' };
  }
  // Thân phản hồi chỉ để đọc biên nhận; có trần, không ghi vào nhật ký (có thể chứa dữ liệu của bản cài kia).
  let receipt: unknown;
  try { const text = (await res.text()).slice(0, 65_536); receipt = text ? JSON.parse(text) : undefined; } catch { receipt = undefined; }
  const ra = res.headers.get('retry-after');
  const retryAfter = ra && /^\d+$/.test(ra.trim()) ? Number(ra.trim()) : undefined;
  return { status: res.status, receipt, ...(retryAfter !== undefined ? { retryAfter } : {}) };
}

async function runOne(p: { def: PeerDef; lane: Lane; consumer: string }, c: Claimed, out: PeerDispatchResult): Promise<void> {
  const { def, lane, consumer } = p;
  // Việc làm tiến trình chết lặp lại (đã nhận nhiều lần mà chưa lần nào chốt) ⇒ dừng, không gửi nữa.
  if (c.started_attempts - c.attempts > lane.maxCrashes) {
    if (await settle(consumer, c, { status: 'dead', errorClass: 'crash', error: `đã nhận ${c.started_attempts} lần, chỉ chốt ${c.attempts} lần: tiến trình dừng giữa chừng lặp lại` })) { out.crash += 1; out.dead += 1; }
    else out.lost += 1;
    metrics.outboxAttempts.inc({ consumer, result: 'dead' });
    return;
  }
  const { env, target } = envelopeOf(def, c);
  const resp = await send(def, lane, c, env);
  const cls: SendClass = classifyResponse(resp, { eventId: c.event_id, target }, { maxRetryAfterSec: lane.maxRetryAfterSec });
  const n = c.attempts + 1;
  let ok: boolean;
  let result: 'done' | 'retry' | 'dead';
  if (cls.class === 'done') { ok = await settle(consumer, c, { status: 'done', receipt: (resp as { receipt?: unknown }).receipt }); result = 'done'; }
  else {
    const dead = cls.class === 'permanent' || n >= lane.maxAttempts;
    const delay = Math.max((cls.class === 'retry' ? cls.retryAfterSec ?? 0 : 0) * 1000, peerRetryDelayMs(lane, n));
    ok = await settle(consumer, c, { status: dead ? 'dead' : 'pending', errorClass: cls.class === 'permanent' ? 'permanent' : 'transient', error: `${def.instance}: ${cls.reason}`, nextAt: new Date(Date.now() + delay) });
    result = dead ? 'dead' : 'retry';
  }
  if (!ok) { out.lost += 1; return; }
  out[result] += 1;
  metrics.outboxAttempts.inc({ consumer, result });
}

let peerLog: { warn: (o: object, m?: string) => void; error: (o: object, m?: string) => void } | null = null;
export function setPeerLogger(log: typeof peerLog): void { peerLog = log; }

/** Một lượt cho mọi bản cài đích (hoặc các đích chỉ định), song song giữa các đích; trong một đích tối đa `concurrency` việc cùng lúc. */
export async function dispatchPeersOnce(opts: { instances?: string[] } = {}): Promise<PeerDispatchResult> {
  const out: PeerDispatchResult = { done: 0, retry: 0, dead: 0, crash: 0, lost: 0 };
  const list = [...peers.values()].filter((p) => !opts.instances || opts.instances.includes(p.def.instance));
  await Promise.all(list.map(async (p) => {
    try {
      const claimed = await claim(p.consumer, p.lane, p.lane.concurrency);
      await Promise.all(claimed.map((c) => runOne(p, c, out).catch((err) => {
        // Lỗi ngoài luồng gửi (vd đọc khoá hỏng): không chốt ⇒ giữ chỗ hết hạn ⇒ lượt sau nhận lại; bộ đếm started − attempts bắt vòng lặp.
        if (peerLog) logError(peerLog, err, { evt: 'bizcity.sync.peer_failed', job: 'peer-delivery', fn: p.consumer, eventId: c.event_id }, `Giao tới ${p.def.instance} lỗi`);
      })));
    } catch (err) {
      if (peerLog) logError(peerLog, err, { evt: 'bizcity.sync.peer_failed', job: 'peer-delivery', fn: p.consumer }, `Nhận việc giao tới ${p.def.instance} lỗi`);
    }
  }));
  return out;
}

// Vòng riêng trong runtime sự kiện (không chung cờ bận với dispatcher nội bộ: một đích chậm không làm chậm subscriber nội bộ).
registerEventLoop({ name: 'giao tới bản cài khác', everyMs: 1_000, run: async (onSiteError) => {
  if (!peers.size) return;
  await eachSite(async () => { await dispatchPeersOnce(); }, onSiteError);
}, setLogger: (log) => setPeerLogger(log) });
