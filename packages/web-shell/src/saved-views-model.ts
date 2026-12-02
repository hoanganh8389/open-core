// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 06:42 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 — "★ Bộ lọc của tôi" / "💾 Lưu bộ lọc" (mockup f1, f16 chủ duyệt 2026-11-28): phần THUẦN.
//   Lưu theo NGƯỜI qua tuỳ chọn cá nhân của lõi (core.me.meta.*, S003-2). Một khoá JSON do app khai (registerUserMetaKeys, kiểu 'json'), mọi màn chung:
//   { "<khoá màn>": { "views": [{ "name", "search" }] } }. `search` là chuỗi query chuẩn của danh sách (listUrl, không "?", không con trỏ trang).
//   Đọc - sửa - ghi cả khoá: hai thẻ cùng lưu thì lần ghi sau thắng (chấp nhận cho tuỳ chọn cá nhân). Bộ lọc theo tổ chức / đơn vị: chờ lõi (G4).
import { listUrl, parseListUrl, type ScreenMeta } from './model.js';
// [2026-12-03 12:04 AM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-2 — câu lỗi tên / trần bộ lọc qua khoá `shell` (tham số `t` tuỳ chọn, mặc định tiếng Việt)
import { shellT, type ShellT } from './i18n-core.js';

export interface SavedView { name: string; search: string }
export type SavedViewsValue = Record<string, { views: SavedView[] }>;
export const SAVED_VIEW_MAX = 20;
export const SAVED_VIEW_NAME_MAX = 60;

const isView = (x: unknown): x is SavedView => !!x && typeof x === 'object' && typeof (x as SavedView).name === 'string' && typeof (x as SavedView).search === 'string';
/** Bộ lọc đã lưu của một màn; giá trị hỏng / lạ ⇒ danh sách rỗng (không vỡ màn). */
export function savedViewsOf(value: unknown, screen: string): SavedView[] {
  const v = value && typeof value === 'object' ? (value as Record<string, unknown>)[screen] : undefined;
  const list = v && typeof v === 'object' ? (v as { views?: unknown }).views : undefined;
  return Array.isArray(list) ? list.filter(isView) : [];
}

/** Chuỗi so sánh: bỏ "?", bỏ con trỏ trang, sắp khoá theo chuẩn listUrl (cùng bộ lọc khác thứ tự ⇒ bằng nhau). */
export function normSearch(search: string, meta: ScreenMeta): string {
  const st = parseListUrl(search, meta);
  return listUrl({ q: st.q, filters: st.filters, sort: st.sort, cursor: '' }).replace(/^\?/, '');
}

/** Lỗi tên (rỗng, quá dài) hoặc null. */
export function viewNameError(name: string, t: ShellT = shellT): string | null {
  const n = name.trim();
  if (!n) return t('views.name_missing');
  if (n.length > SAVED_VIEW_NAME_MAX) return t('views.name_too_long', { max: SAVED_VIEW_NAME_MAX });
  return null;
}

/** Thêm / thay (cùng tên ⇒ thay, không phân biệt hoa thường) bộ lọc đang xem; quá trần ⇒ lỗi, không bỏ âm thầm bộ lọc cũ. */
export function withView(value: unknown, screen: string, name: string, search: string, t: ShellT = shellT): { value: SavedViewsValue } | { error: string } {
  const bad = viewNameError(name, t); if (bad) return { error: bad };
  const n = name.trim();
  const base: SavedViewsValue = value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as SavedViewsValue) } : {};
  const cur = savedViewsOf(base, screen);
  const same = cur.findIndex((x) => x.name.toLowerCase() === n.toLowerCase());
  if (same < 0 && cur.length >= SAVED_VIEW_MAX) return { error: t('views.too_many', { max: SAVED_VIEW_MAX }) };
  const views = same < 0 ? [...cur, { name: n, search }] : cur.map((x, i) => (i === same ? { name: n, search } : x));
  return { value: { ...base, [screen]: { views } } };
}

/** Bỏ một bộ lọc theo tên. */
export function withoutView(value: unknown, screen: string, name: string): SavedViewsValue {
  const base: SavedViewsValue = value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as SavedViewsValue) } : {};
  return { ...base, [screen]: { views: savedViewsOf(base, screen).filter((x) => x.name !== name) } };
}

/** Bộ lọc đã lưu trùng với trạng thái đang xem (để hiện "★ Bộ lọc của tôi: <tên>"). */
export function currentView(views: SavedView[], search: string, meta: ScreenMeta): SavedView | undefined {
  const now = normSearch(search, meta);
  return views.find((x) => normSearch(x.search, meta) === now);
}
