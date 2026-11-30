// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-01 12:00 AM Johnny Chu - Chu Hoàng Anh] M2 S003-12 — ui-kit của Open Silk (`@bizcity/web-shell/ui-kit`): token một nguồn + thành phần chung theo
//   bizcity_ux@1 §4 — bốn trạng thái (R-UX-5), lỗi message / hint / help_code (R-UX-6), xác nhận nói hậu quả + gõ lại (R-UX-7), nút khoá nói vì sao + cách mở
//   (R-UX-8), thông báo ngắn (R-UX-9), Esc đóng sheet (R-UX-10). Gói riêng `@bizcity/ui-kit` (PHASE-005 10-GOI) do lane R tạo, chuyển tiếp về đường này.
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { TOKENS_CSS } from './ui-kit-tokens.js';
import { UI_KIT_CSS } from './ui-kit-css.js';

export { TOKENS_CSS, TOKEN_NAMES, ACCENTS } from './ui-kit-tokens.js';
export { UI_KIT_CSS } from './ui-kit-css.js';

/** Chữ hiển thị; app đổi ngôn ngữ bằng cách truyền `text` (R-WEB-11). */
export const UI_TEXT = {
  loading: 'Đang tải…', empty: 'Chưa có dữ liệu', error: 'Không làm được', denied: 'Bạn chưa có quyền',
  hint: 'Cách sửa:', code: 'Mã', request: 'Mã yêu cầu', close: 'Đóng', cancel: 'Huỷ', confirm: 'Đồng ý',
  typeToConfirm: (w: string) => `Gõ "${w}" để xác nhận`, page: (p: number, n: number) => `Trang ${p} / ${n}`,
  prev: 'Trang trước', next: 'Trang sau', search: 'Tìm…',
};
type Text = typeof UI_TEXT;

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** Gắn token (tuỳ chọn — app đã có tokens.css thì bỏ) và CSS thành phần. Một lần mỗi trang. */
export function UiKitStyles({ tokens = true }: { tokens?: boolean }) {
  // <style>{chuỗi}</style> bị React thoát " thành &quot; khi render máy chủ ⇒ hỏng font-family; chèn chuỗi HẰNG của gói như dashboard-css (không phải dữ liệu người dùng)
  return <style data-bz="ui-kit" dangerouslySetInnerHTML={{ __html: (tokens ? TOKENS_CSS : '') + UI_KIT_CSS }} />;
}

export type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'default' | 'primary' | 'danger' | 'ghost'; size?: 'sm' | 'md'; busy?: boolean };
export function Btn({ tone = 'default', size = 'md', busy, disabled, className, type = 'button', children, ...rest }: BtnProps) {
  return <button type={type} {...rest} disabled={disabled || busy} aria-busy={busy || undefined}
    className={cx('bz-btn', tone !== 'default' && `bz-btn-${tone}`, size === 'sm' && 'bz-btn-sm', className)}>{children}</button>;
}

/** R-UX-8: nút bị khoá luôn nói vì sao và cách mở. */
export function Locked({ label, why, how }: { label: ReactNode; why: string; how: string }) {
  return <span className="bz-locked"><Btn disabled title={`${why} ${how}`}>{label}</Btn><small>{why} {how}</small></span>;
}

export function Badge({ tone, children }: { tone?: 'success' | 'warning' | 'danger' | 'info'; children?: ReactNode }) {
  return <span className={cx('bz-badge', tone && `bz-badge-${tone}`)}>{children}</span>;
}

export function Chip({ on, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return <button type="button" {...rest} className="bz-chip" aria-pressed={!!on}>{children}</button>;
}

export function Search({ value, onChange, placeholder, label, text = UI_TEXT }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string; text?: Text }) {
  return <label className="bz-search"><span aria-hidden="true">⌕</span>
    <input type="search" value={value} placeholder={placeholder ?? text.search} aria-label={label ?? placeholder ?? text.search} onChange={(e) => onChange(e.target.value)} /></label>;
}

export function Tabs({ items, value, onChange }: { items: { id: string; label: string; count?: number }[]; value: string; onChange: (id: string) => void }) {
  return <div className="bz-tabs" role="tablist">{items.map((t) => (
    <button key={t.id} type="button" role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
      {t.label}{t.count != null && <span className="bz-n">{t.count}</span>}</button>))}</div>;
}

export function Card({ children }: { children?: ReactNode }) { return <section className="bz-card">{children}</section>; }

export function Pager({ page, total, onPage, text = UI_TEXT }: { page: number; total: number; onPage: (p: number) => void; text?: Text }) {
  if (total <= 1) return null;
  return <nav className="bz-pager" aria-label={text.page(page, total)}>
    <Btn size="sm" disabled={page <= 1} aria-label={text.prev} onClick={() => onPage(page - 1)}>‹</Btn>
    <span>{text.page(page, total)}</span>
    <Btn size="sm" disabled={page >= total} aria-label={text.next} onClick={() => onPage(page + 1)}>›</Btn></nav>;
}

/** Lỗi theo phong bì lõi / R-ERROR-UX. */
export type UiError = { message: string; hint?: string; help_code?: string; code?: string; requestId?: string };

/** R-UX-5: một khối luôn ở một trong bốn trạng thái; rỗng có lý do + nút làm tiếp; lỗi có cách sửa (R-UX-6). */
export function State({ kind, title, desc, error, action, text = UI_TEXT }: {
  kind: 'loading' | 'empty' | 'error' | 'denied'; title?: string; desc?: ReactNode; error?: UiError; action?: ReactNode; text?: Text;
}) {
  if (kind === 'loading') return <div className="bz-state" role="status" aria-busy="true"><span className="bz-skeleton" /><span className="bz-skeleton" /><span>{title ?? text.loading}</span></div>;
  const head = title ?? (kind === 'error' ? error?.message ?? text.error : kind === 'denied' ? text.denied : text.empty);
  return <div className={cx('bz-state', `bz-state-${kind}`)} role={kind === 'error' ? 'alert' : undefined}>
    <h4>{head}</h4>
    {desc && <p>{desc}</p>}
    {error?.hint && <p className="bz-hint">{text.hint} {error.hint}</p>}
    {(error?.help_code || error?.code || error?.requestId) && <code>
      {[error.help_code ?? error.code, error.requestId && `${text.request} ${error.requestId}`].filter(Boolean).join(' · ')}</code>}
    {action}</div>;
}

export function Toast({ tone = 'ok', children }: { tone?: 'ok' | 'err'; children?: ReactNode }) {
  return <div className={cx('bz-toast', tone === 'err' && 'bz-toast-err')} role={tone === 'err' ? 'alert' : 'status'}>{children}</div>;
}

function useEsc(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
}

/** Sheet trượt phải (FormSheet): tiêu đề = động từ + đối tượng, lỗi trong sheet, thanh nút cố định, Esc đóng (không đóng khi đang lưu). */
export function Sheet({ open, title, onClose, error, busy, footer, children, text = UI_TEXT }: {
  open: boolean; title: string; onClose: () => void; error?: string | null; busy?: boolean; footer?: ReactNode; children?: ReactNode; text?: Text;
}) {
  useEsc(open && !busy, onClose);
  if (!open) return null;
  return <div className="bz-overlay" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <section className="bz-panel" role="dialog" aria-modal="true" aria-label={title} aria-busy={busy || undefined}>
      <header><h3>{title}</h3><Btn tone="ghost" size="sm" aria-label={text.close} disabled={busy} onClick={onClose}>✕</Btn></header>
      <div className="bz-body">{children}</div>
      <footer>{error && <span className="bz-err" role="alert">{error}</span>}{footer}</footer>
    </section></div>;
}

/** R-UX-7: xác nhận thao tác rủi ro nói HẬU QUẢ; rủi ro cao ⇒ phải gõ lại `typeToConfirm` mới bật nút. */
export function Confirm({ open, title, consequence, confirmLabel, typeToConfirm, danger = true, busy, onConfirm, onCancel, text = UI_TEXT }: {
  open: boolean; title: string; consequence: ReactNode; confirmLabel?: string; typeToConfirm?: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onCancel: () => void; text?: Text;
}) {
  const [typed, setTyped] = useState('');
  useEsc(open && !busy, onCancel);
  useEffect(() => { if (!open) setTyped(''); }, [open]);
  if (!open) return null;
  const ready = !typeToConfirm || typed.trim() === typeToConfirm;
  return <div className="bz-overlay bz-overlay-center">
    <section className="bz-panel bz-dialog" role="alertdialog" aria-modal="true" aria-label={title}>
      <header><h3>{title}</h3></header>
      <div className="bz-body"><p>{consequence}</p>
        {typeToConfirm && <label>{text.typeToConfirm(typeToConfirm)}<input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></label>}</div>
      <footer><Btn disabled={busy} onClick={onCancel}>{text.cancel}</Btn>
        <Btn tone={danger ? 'danger' : 'primary'} busy={busy} disabled={!ready} onClick={onConfirm}>{confirmLabel ?? text.confirm}</Btn></footer>
    </section></div>;
}
