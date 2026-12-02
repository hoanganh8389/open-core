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

/** Lỗi đọc ⇒ câu + gợi ý (R-ERROR-UX). */
export function settingsError(e: unknown): { message: string; hint?: string; code: string; requestId?: string } {
  const x = (e ?? {}) as { code?: string; message?: string; requestId?: string };
  const rid = x.requestId ? { requestId: x.requestId } : {};
  if (x.code === 'FORBIDDEN') return { message: 'Bạn không có quyền xem cài đặt', hint: 'Nhờ chủ đơn vị cấp quyền documents:read.', code: 'FORBIDDEN', ...rid };
  if (x.code === 'NOT_FOUND' || x.code === 'UNKNOWN_ACTION') return { message: 'App này chưa gắn màn cài đặt', hint: 'Gắn SETTINGS_ACTIONS của lõi ở máy chủ.', code: x.code };
  return { message: x.message ?? 'Không đọc được cài đặt', code: x.code ?? 'INTERNAL_ERROR', ...rid };
}
