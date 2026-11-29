// @bizcity-layer P core
// [2026-11-29 03:50 PM Johnny Chu - Chu Hoàng Anh] S006-C1-1 — lớp cache chung (ADR-0007, FND-11): defineCache — lõi tự ghép site / đơn vị vào khoá, hạn + phiên bản, LRU, chống dồn nạp, số đo theo vùng tên
/**
 * LỚP CACHE CHUNG (ADR-0007; PHASE-006 · 20). Chỉ trong bộ nhớ của tiến trình (L1). Không là nguồn sự thật: không cho ghi dựa trên đệm.
 *
 *   defineCache<T>({ name, scope, ttlMs, max })   một vùng tên; trùng tên ⇒ ném (như trùng mã action)
 *   cache.get(key, { version }, load)             trúng ⇒ trả; trượt / hết hạn / khác phiên bản ⇒ nạp; nhiều lời gọi cùng khoá ⇒ nạp một lần
 *   cache.peek(key, { version })                  chỉ đọc đệm, không nạp, không đếm
 *   cache.set(key, value, { version })            ghi thẳng (vd vừa đọc xong ở chỗ khác)
 *   cache.forget(key) / forgetScope() / forgetAll()   xoá một khoá / mọi khoá của site (+ đơn vị) đang chạy / cả vùng tên
 *   listCaches()                                  số đếm từng vùng tên (Bàn soi, số đo) — không khoá, không giá trị
 *
 * Phạm vi khoá do LÕI ghép từ ngữ cảnh yêu cầu, người gọi không tự ghép:
 *   'site'   (mặc định) site ⨯ khoá — SITE_MODE=multi mà thiếu site ⇒ currentSiteId() ném (đóng an toàn)
 *   'tenant' site ⨯ đơn vị ⨯ khoá — thiếu đơn vị trong ngữ cảnh ⇒ ném CacheScopeError, không lặng lẽ dùng khoá chung
 *   'global' chỉ khoá — CHỈ cho dữ liệu không thuộc site nào (manifest, tệp workflow). Dữ liệu từ CSDL không được dùng 'global'.
 *
 * Lỗi lúc nạp: không ghi vào đệm, ném lại nguyên lỗi; lời gọi đang chờ cùng khoá nhận cùng lỗi.
 * Số đo (R-OBS-4): bizcity_cache_requests_total{cache,result=hit|miss|stale}, bizcity_cache_evictions_total{cache,reason=lru|forget}
 *   — nhãn là tên vùng (tập nhỏ, khai ở mã), không đơn vị, không khoá.
 */
import { Counter } from '../core/metrics.js';
import { currentRequest } from '../core/request-context.js';
import { currentSiteId } from '../db/site.js';
// [2026-11-29 04:11 PM Johnny Chu - Chu Hoàng Anh] S006-I7-1 — Bàn soi thấy từng lần đọc đệm trong yêu cầu (tắt ⇒ trả về ngay)
import { inspectCacheRead } from '../inspect/collector.js';

export type CacheScope = 'site' | 'tenant' | 'global';
export type CacheVersion = string | number;

export interface CacheOptions {
  /** Vùng tên: chữ thường, số, chấm, gạch ngang (vd core.authz.extra-roles). Là nhãn số đo. */
  name: string;
  scope?: CacheScope;
  /** Hạn mỗi mục (ms). Không đặt ⇒ không hết hạn theo thời gian (chỉ theo phiên bản / xoá / LRU). */
  ttlMs?: number;
  /** Trần số mục của vùng tên; vượt ⇒ bỏ mục dùng lâu nhất. Mặc định 1 000. */
  max?: number;
  /** Đồng hồ (ms) — chỉ để test. */
  now?: () => number;
}

export interface CacheReadOptions {
  // [2026-11-29 04:14 PM Johnny Chu - Chu Hoàng Anh] S006-C1-2 — scope tenant nhận đơn vị tường minh (ctx.tenant.id của action): runAction gọi thẳng (MCP / CLI) không có đơn vị trong ngữ cảnh yêu cầu
  /** Đơn vị cho scope 'tenant' khi ngữ cảnh yêu cầu không có (action: truyền ctx.tenant.id). Có cả hai mà khác nhau ⇒ ném CacheScopeError. */
  tenantId?: string;
  /** Mục chỉ hợp lệ khi cùng phiên bản (vd tenants.authz_version). Không truyền ⇒ không xét phiên bản. */
  version?: CacheVersion;
}

export interface CacheStats {
  name: string;
  scope: CacheScope;
  size: number;
  max: number;
  ttlMs?: number;
  hits: number;
  misses: number;
  stale: number;
  loads: number;
  loadErrors: number;
  loadMs: number;
  evictions: { lru: number; forget: number };
}

export class CacheScopeError extends Error {
  constructor(name: string, why = "phạm vi 'tenant' cần đơn vị (ngữ cảnh yêu cầu hoặc { tenantId }) — không có đơn vị thì không đọc / ghi đệm") {
    super(`defineCache(${name}): ${why}`);
    this.name = 'CacheScopeError';
  }
}

export interface Cache<T> {
  readonly name: string;
  get(key: string, opts: CacheReadOptions, load: () => Promise<T>): Promise<T>;
  peek(key: string, opts?: CacheReadOptions): T | undefined;
  set(key: string, value: T, opts?: CacheReadOptions): void;
  forget(key: string, opts?: Pick<CacheReadOptions, 'tenantId'>): void;
  forgetScope(opts?: Pick<CacheReadOptions, 'tenantId'>): void;
  forgetAll(): void;
  stats(): CacheStats;
}

const NAME = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)*$/;
const SEP = '\u0001';
const registry = new Map<string, CacheImpl<unknown>>();
const requests = new Counter('bizcity_cache_requests_total', 'Lần đọc lớp cache chung theo vùng tên và kết quả (hit / miss / stale)');
const evictions = new Counter('bizcity_cache_evictions_total', 'Mục bị bỏ khỏi lớp cache chung theo vùng tên và lý do (lru / forget)');

interface Entry<T> { value: T; at: number; version?: CacheVersion }

class CacheImpl<T> implements Cache<T> {
  readonly name: string;
  private readonly scope: CacheScope;
  private readonly ttlMs?: number;
  private readonly max: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, Entry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();
  private readonly c = { hits: 0, misses: 0, stale: 0, loads: 0, loadErrors: 0, loadMs: 0, lru: 0, forget: 0 };

  constructor(o: CacheOptions) {
    this.name = o.name;
    this.scope = o.scope ?? 'site';
    this.ttlMs = o.ttlMs;
    this.max = o.max ?? 1_000;
    this.now = o.now ?? Date.now;
  }

  /** Tiền tố phạm vi của ngữ cảnh đang chạy ('' cho global). */
  private prefix(explicitTenant?: string): string {
    if (this.scope === 'global') return '';
    const site = currentSiteId();
    if (this.scope === 'site') return `${site}${SEP}`;
    // [2026-11-29 04:14 PM Johnny Chu - Chu Hoàng Anh] S006-C1-2 — scope tenant nhận đơn vị tường minh (ctx.tenant.id của action): runAction gọi thẳng (MCP / CLI) không có đơn vị trong ngữ cảnh yêu cầu
    const fromCtx = currentRequest()?.tenantId;
    if (explicitTenant && fromCtx && explicitTenant !== fromCtx) throw new CacheScopeError(this.name, 'đơn vị truyền vào khác đơn vị của ngữ cảnh yêu cầu');
    const tenant = explicitTenant ?? fromCtx;
    if (!tenant) throw new CacheScopeError(this.name);
    return `${site}${SEP}${tenant}${SEP}`;
  }

  private fresh(e: Entry<T>, opts?: CacheReadOptions): boolean {
    if (opts?.version !== undefined && e.version !== opts.version) return false;
    return this.ttlMs === undefined || this.now() - e.at < this.ttlMs;
  }

  private store(full: string, value: T, version?: CacheVersion): void {
    this.entries.delete(full);
    this.entries.set(full, { value, at: this.now(), ...(version !== undefined ? { version } : {}) });
    while (this.entries.size > this.max) {
      this.entries.delete(this.entries.keys().next().value!);
      this.c.lru++;
      evictions.inc({ cache: this.name, reason: 'lru' });
    }
  }

  async get(key: string, opts: CacheReadOptions, load: () => Promise<T>): Promise<T> {
    const full = this.prefix(opts.tenantId) + key;
    const e = this.entries.get(full);
    if (e && this.fresh(e, opts)) {
      this.c.hits++;
      requests.inc({ cache: this.name, result: 'hit' });
      this.entries.delete(full);
      this.entries.set(full, e); // LRU: vừa dùng ⇒ cuối hàng
      inspectCacheRead(this.name, 'hit', 0, full);
      return e.value;
    }
    const result = e ? 'stale' : 'miss';
    this.c[result === 'stale' ? 'stale' : 'misses']++;
    requests.inc({ cache: this.name, result });
    const pending = this.inflight.get(full);
    if (pending) return pending;
    const started = this.now();
    const p = (async () => {
      try {
        const v = await load();
        this.store(full, v, opts.version);
        inspectCacheRead(this.name, result, this.now() - started, full);
        return v;
      } catch (err) {
        this.c.loadErrors++;
        inspectCacheRead(this.name, 'error', this.now() - started, full);
        throw err;
      } finally {
        this.c.loads++;
        this.c.loadMs += this.now() - started;
        this.inflight.delete(full);
      }
    })();
    this.inflight.set(full, p);
    return p;
  }

  peek(key: string, opts?: CacheReadOptions): T | undefined {
    const e = this.entries.get(this.prefix(opts?.tenantId) + key);
    return e && this.fresh(e, opts) ? e.value : undefined;
  }

  set(key: string, value: T, opts: CacheReadOptions = {}): void {
    this.store(this.prefix(opts.tenantId) + key, value, opts.version);
  }

  private drop(pred: (k: string) => boolean): void {
    for (const k of [...this.entries.keys()]) {
      if (!pred(k)) continue;
      this.entries.delete(k);
      this.c.forget++;
      evictions.inc({ cache: this.name, reason: 'forget' });
    }
  }

  forget(key: string, opts: Pick<CacheReadOptions, 'tenantId'> = {}): void {
    const full = this.prefix(opts.tenantId) + key;
    this.drop((k) => k === full);
  }

  forgetScope(opts: Pick<CacheReadOptions, 'tenantId'> = {}): void {
    const p = this.prefix(opts.tenantId);
    this.drop((k) => k.startsWith(p));
  }

  forgetAll(): void {
    this.drop(() => true);
  }

  stats(): CacheStats {
    return {
      name: this.name, scope: this.scope, size: this.entries.size, max: this.max, ...(this.ttlMs !== undefined ? { ttlMs: this.ttlMs } : {}),
      hits: this.c.hits, misses: this.c.misses, stale: this.c.stale, loads: this.c.loads, loadErrors: this.c.loadErrors,
      loadMs: Math.round(this.c.loadMs * 1000) / 1000, evictions: { lru: this.c.lru, forget: this.c.forget },
    };
  }
}

export function defineCache<T>(opts: CacheOptions): Cache<T> {
  if (!NAME.test(opts.name)) throw new Error(`defineCache: tên "${opts.name}" phải là chữ thường, số, chấm, gạch ngang (vd core.authz.extra-roles)`);
  if (registry.has(opts.name)) throw new Error(`defineCache: trùng vùng tên ${opts.name}`);
  if (opts.max !== undefined && (!Number.isInteger(opts.max) || opts.max < 1)) throw new Error(`defineCache(${opts.name}): max phải là số nguyên ≥ 1`);
  if (opts.ttlMs !== undefined && !(opts.ttlMs > 0)) throw new Error(`defineCache(${opts.name}): ttlMs phải > 0`);
  const c = new CacheImpl<T>(opts);
  registry.set(opts.name, c as CacheImpl<unknown>);
  return c;
}

/** Số đếm mọi vùng tên (Bàn soi I-7, màn vận hành). Không khoá, không giá trị. */
export function listCaches(): CacheStats[] {
  return [...registry.values()].map((c) => c.stats()).sort((a, b) => a.name.localeCompare(b.name));
}
