// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 G5 — màn "Cài đặt chung" (mockup f9, chủ duyệt 2026-11-28) vẽ từ sổ cài đặt: phần THUẦN.
//   Lõi: core.settings.values (khoá có valueType, không bí mật) ⇒ { key, label, group, class, scopes, valueType, value, source, canWrite, basis, usedBy };
//   core.settings.get { key } ⇒ giá trị hiệu lực cho NGƯỜI ĐANG XEM (bậc cá nhân). Bậc nền của lõi: user → branch → tenant (app khai thêm bậc riêng).
//   f9 vẽ thêm "Bản cài" / "Chuỗi (site)": sổ cài đặt của lõi chưa có hai bậc này ⇒ màn không hiện (không giả).

export type SettingSource = { scope: string; scopeId: string; validFrom: string; version: number } | 'legacy' | 'default';
export interface SettingBasis { doc: string; article?: string; clause?: string; point?: string; url?: string; effectiveFrom?: string }
export interface SettingItem {
  key: string; label: string; group: string; owner: string; class: 'A' | 'B' | 'C' | null; scopes: string[]; valueType: string;
  default: string | null; permission: string | null; basis: SettingBasis | null; usedBy: { kind: string; ref: string }[];
  value: unknown; source: SettingSource; canWrite: boolean;
}
/** Bậc đang xem (f9 "Đang xem ở bậc"). */
export type SettingView = 'tenant' | 'branch' | 'user';

const SCOPE_NAME: Record<string, string> = { tenant: 'đơn vị', branch: 'chi nhánh', user: 'cá nhân' };
const scopeName = (s: string) => SCOPE_NAME[s] ?? s;

/** Giá trị ⇒ chữ người đọc, theo valueType của sổ (cùng bộ kiểu checkSettingValue của lõi). */
export function settingValueText(valueType: string, v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (valueType === 'boolean') return v === true ? 'Bật' : v === false ? 'Tắt' : String(v);
  if (valueType === 'string') return typeof v === 'string' ? (v.length ? v : '(trống)') : String(v);
  if (valueType === 'saved-views') {
    if (typeof v !== 'object') return String(v);
    const screens = Object.values(v as Record<string, { views?: unknown[] }>);
    const n = screens.reduce((a, s) => a + (Array.isArray(s?.views) ? s.views.length : 0), 0);
    return n ? `${n} bộ lọc ở ${screens.length} màn` : 'chưa có bộ lọc dùng chung';
  }
  if (valueType === 'string[]' || /^enum\[\]\(/.test(valueType)) {
    if (!Array.isArray(v)) return String(v);
    if (!v.length) return '(trống)';
    const s = v.map(String); return s.length > 4 ? `${s.slice(0, 4).join(', ')} … (+${s.length - 4})` : s.join(', ');
  }
  if (/^integer/.test(valueType) && typeof v === 'number') return v.toLocaleString('vi-VN');
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

/** Nguồn của giá trị (f9: "đặt ở chuỗi", "kế thừa từ bản cài", "mặc định"). Xem ở bậc hẹp hơn mà giá trị đến từ bậc rộng ⇒ "kế thừa từ …". */
export function settingSourceLabel(source: SettingSource, view: SettingView = 'tenant'): string {
  if (source === 'default') return 'mặc định';
  if (source === 'legacy') return 'giá trị cũ (trước sổ phiên bản)';
  const at = source.scope === view ? `đặt ở ${scopeName(source.scope)}` : `kế thừa từ ${scopeName(source.scope)}`;
  return `${at} · phiên bản ${source.version}${source.validFrom ? ` từ ${dmy(source.validFrom)}` : ''}`;
}
const dmy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[3]}/${m[2]}/${m[1]}` : iso; };

/** Dòng phụ dưới nhãn (f9: "bizcity.core.currency · lớp A · chỉ bậc bản cài", "· có căn cứ pháp lý", "· từng cửa hàng ghi đè"). */
export function settingNote(i: Pick<SettingItem, 'key' | 'class' | 'scopes' | 'basis'>): string {
  const narrower = i.scopes.filter((s) => s !== 'tenant');
  const parts = [i.key, i.class ? `lớp ${i.class}` : null,
    narrower.length ? `${narrower.map(scopeName).join(' / ')} ghi đè được` : 'chỉ bậc đơn vị',
    i.basis ? 'có căn cứ pháp lý' : null];
  return parts.filter(Boolean).join(' · ');
}

const GROUP_LABEL: Record<string, string> = { core: 'Chung', ui: 'Giao diện', list: 'Danh sách', sync: 'Kết nối', ketoan: 'Kế toán', pos: 'Bán hàng', cake: 'Cửa hàng' };
/** Nhóm theo miền của khoá (lõi trả `group`), giữ thứ tự khoá; nhãn nhóm quen thuộc, nhóm lạ giữ nguyên. */
export function groupSettings(items: SettingItem[]): { group: string; label: string; items: SettingItem[] }[] {
  const out: { group: string; label: string; items: SettingItem[] }[] = [];
  for (const i of items) {
    let g = out.find((x) => x.group === i.group);
    if (!g) { g = { group: i.group, label: GROUP_LABEL[i.group] ?? i.group, items: [] }; out.push(g); }
    g.items.push(i);
  }
  return out;
}

// [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — sheet "Sửa cài đặt" + "Lịch sử" (mockup s1…s4, chủ duyệt 2026-12-03 cùng Q-S-1…3 theo đề xuất):
//   ô theo valueType (cùng bộ kiểu checkSettingValue của lõi), luật theo lớp (A: lý do + căn cứ + gõ lại mã khoá; B: lý do; C: tự do), ngày hiệu lực
//   (tương lai được — "sắp hiệu lực"; quá khứ ⇒ lõi đòi lý do), câu lỗi theo mã lõi; lịch sử đánh dấu "đang áp" / "sắp hiệu lực".
export type SettingInput =
  | { kind: 'bool' } | { kind: 'enum'; options: string[] } | { kind: 'enum[]'; options: string[] }
  | { kind: 'int'; min: number | null; max: number | null } | { kind: 'string' } | { kind: 'string[]' } | { kind: 'readonly'; why: string };

/** Ô nhập theo valueType. Kiểu không sửa được bằng ô đơn (saved-views, kiểu lạ) ⇒ readonly kèm lý do. */
export function settingInput(valueType: string): SettingInput {
  if (valueType === 'boolean') return { kind: 'bool' };
  if (valueType === 'string') return { kind: 'string' };
  if (valueType === 'string[]') return { kind: 'string[]' };
  const en = /^enum(\[\])?\(([^)]+)\)$/.exec(valueType);
  if (en) return { kind: en[1] ? 'enum[]' : 'enum', options: en[2]!.split('|') };
  const int = /^integer(?:\[(-?\d+)\.\.(-?\d+)\])?$/.exec(valueType);
  if (int) return { kind: 'int', min: int[1] !== undefined ? Number(int[1]) : null, max: int[2] !== undefined ? Number(int[2]) : null };
  if (valueType === 'saved-views') return { kind: 'readonly', why: 'Bộ lọc dùng chung sửa ở chính danh sách (★ Bộ lọc đã lưu), không sửa ở đây.' };
  return { kind: 'readonly', why: `Kiểu "${valueType}" chưa có ô sửa trên màn này.` };
}

/** Chữ người gõ ⇒ giá trị gửi lõi, hoặc câu lỗi (kiểm trước, lõi vẫn kiểm lại). `raw` là chuỗi (ô chữ / số), mảng chuỗi (nhiều giá trị), hay boolean. */
export function parseSettingInput(valueType: string, raw: unknown): { value: unknown } | { error: string } {
  const inp = settingInput(valueType);
  switch (inp.kind) {
    case 'bool': return typeof raw === 'boolean' ? { value: raw } : { error: 'Chọn Bật hoặc Tắt.' };
    case 'enum': return typeof raw === 'string' && inp.options.includes(raw) ? { value: raw } : { error: `Chọn một trong: ${inp.options.join(', ')}.` };
    case 'enum[]': { const a = Array.isArray(raw) ? raw.map(String) : [];
      return a.every((x) => inp.options.includes(x)) && new Set(a).size === a.length ? { value: a } : { error: `Mỗi giá trị phải thuộc: ${inp.options.join(', ')}, không trùng.` }; }
    case 'int': { const s = String(raw ?? '').trim().replace(/[.\s]/g, '');
      if (!/^-?\d+$/.test(s)) return { error: 'Nhập số nguyên.' };
      const n = Number(s);
      if ((inp.min !== null && n < inp.min) || (inp.max !== null && n > inp.max)) return { error: `Nhập số trong khoảng ${inp.min} … ${inp.max}.` };
      return { value: n }; }
    case 'string': { const s = String(raw ?? ''); return s.length <= 2000 ? { value: s } : { error: 'Tối đa 2000 ký tự.' }; }
    case 'string[]': { const a = (Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(/\r?\n/)).map((x) => x.trim()).filter(Boolean);
      return a.length <= 200 ? { value: a } : { error: 'Tối đa 200 dòng.' }; }
    default: return { error: inp.why };
  }
}

/** Luật theo lớp (Q-S-1, Q-S-2 chủ chốt): A ⇒ lý do + căn cứ + gõ lại mã khoá; B ⇒ lý do; C ⇒ không bắt buộc. Hiệu lực lùi về trước hôm nay ⇒ lõi đòi lý do ở mọi lớp. */
export function editRules(cls: SettingItem['class'], validFrom: string, today: string): { reasonRequired: boolean; basisRequired: boolean; confirmKey: boolean } {
  return { reasonRequired: cls === 'A' || cls === 'B' || validFrom < today, basisRequired: cls === 'A', confirmKey: cls === 'A' };
}

export interface EditDraft { raw: unknown; validFrom: string; reason: string; basis: { doc: string; article: string; clause: string; url: string } }
/** Kiểm cả sheet trước khi gửi ⇒ lỗi theo ô (rỗng = được gửi). */
export function editProblems(item: Pick<SettingItem, 'valueType' | 'class'>, d: EditDraft, today: string): Record<string, string> {
  const out: Record<string, string> = {};
  const v = parseSettingInput(item.valueType, d.raw); if ('error' in v) out.value = v.error;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.validFrom)) out.validFrom = 'Chọn ngày hiệu lực.';
  const r = editRules(item.class, d.validFrom, today);
  if (r.reasonRequired && d.reason.trim().length < 3) out.reason = item.class === 'A' || item.class === 'B' ? `Khoá lớp ${item.class} cần lý do (ít nhất 3 ký tự).` : 'Hiệu lực lùi về trước hôm nay — cần lý do (ít nhất 3 ký tự).';
  if (d.reason.length > 500) out.reason = 'Lý do tối đa 500 ký tự.';
  if (r.basisRequired && !d.basis.doc.trim()) out.basis = 'Khoá lớp A cần căn cứ pháp lý (tên văn bản).';
  return out;
}

/** Đầu vào core.settings.set từ bản nháp đã kiểm (bậc đơn vị — chi nhánh chờ danh sách chi nhánh). */
export function editInput(key: string, item: Pick<SettingItem, 'valueType'>, d: EditDraft): Record<string, unknown> {
  const v = parseSettingInput(item.valueType, d.raw) as { value: unknown };
  const b = d.basis;
  const basis = b.doc.trim() ? { doc: b.doc.trim(), ...(b.article.trim() ? { article: b.article.trim() } : {}), ...(b.clause.trim() ? { clause: b.clause.trim() } : {}), ...(b.url.trim() ? { url: b.url.trim() } : {}) } : undefined;
  return { key, value: v.value, scope: 'tenant', validFrom: d.validFrom, ...(d.reason.trim() ? { reason: d.reason.trim() } : {}), ...(basis ? { basis } : {}) };
}

/** Lỗi ghi ⇒ câu trong sheet (R-ERROR-UX: câu + cách sửa + mã). */
export function setError(e: unknown): { field?: string; message: string } {
  const x = (e ?? {}) as { code?: string; message?: string; requestId?: string; details?: { field?: string } };
  const ma = `${x.code ?? 'LỖI'}${x.requestId ? ` · ${x.requestId}` : ''}`;
  if (x.code === 'PERIOD_LOCKED') return { field: 'validFrom', message: `${x.message ?? 'Ngày hiệu lực rơi vào kỳ đã khoá.'} (${ma})` };
  if (x.code === 'FORBIDDEN') return { message: `${x.message ?? 'Bạn chưa có quyền ghi khoá này.'} Cách sửa: nhờ chủ đơn vị cấp quyền. (${ma})` };
  return { ...(x.details?.field ? { field: x.details.field } : {}), message: `${x.message ?? 'Không lưu được cài đặt.'} (${ma})` };
}

export interface SettingVersion { scope: string; scopeId: string; value: unknown; validFrom: string; version: number; reason: string | null; basis: SettingBasis | null; by: string; at: string }
/** Lịch sử (core.settings.history) ⇒ dòng mới nhất trước, đánh dấu "đang áp" (bản hiệu lực ≤ hôm nay mới nhất của từng phạm vi) và "sắp hiệu lực". */
export function historyRows(items: SettingVersion[], today: string): (SettingVersion & { mark: 'current' | 'upcoming' | null })[] {
  const sorted = [...items].sort((a, b) => (b.validFrom.localeCompare(a.validFrom)) || (b.version - a.version));
  const cur = new Set<string>();
  return sorted.map((v) => {
    const sc = `${v.scope}:${v.scopeId}`;
    if (v.validFrom > today) return { ...v, mark: 'upcoming' as const };
    if (!cur.has(sc)) { cur.add(sc); return { ...v, mark: 'current' as const }; }
    return { ...v, mark: null };
  });
}
/** Căn cứ ⇒ một dòng ngắn ("TT 99/2025 · Đ4 · K1"). */
export const basisText = (b: SettingBasis | null | undefined) => !b ? '—' : [b.doc, b.article ? `Đ${b.article.replace(/^Điều\s*/i, '')}` : null, b.clause ? `K${b.clause.replace(/^Khoản\s*/i, '')}` : null].filter(Boolean).join(' · ');
/** Hôm nay theo giờ Việt Nam (YYYY-MM-DD) — cùng mốc settingsToday của lõi. */
export const vnToday = (now = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);

/** Lỗi đọc ⇒ câu + gợi ý (R-ERROR-UX). */
export function settingsError(e: unknown): { message: string; hint?: string; code: string; requestId?: string } {
  const x = (e ?? {}) as { code?: string; message?: string; requestId?: string };
  const rid = x.requestId ? { requestId: x.requestId } : {};
  if (x.code === 'FORBIDDEN') return { message: 'Bạn không có quyền xem cài đặt', hint: 'Nhờ chủ đơn vị cấp quyền documents:read.', code: 'FORBIDDEN', ...rid };
  if (x.code === 'NOT_FOUND' || x.code === 'UNKNOWN_ACTION') return { message: 'App này chưa gắn màn cài đặt', hint: 'Gắn SETTINGS_ACTIONS của lõi ở máy chủ.', code: x.code };
  return { message: x.message ?? 'Không đọc được cài đặt', code: x.code ?? 'INTERNAL_ERROR', ...rid };
}
