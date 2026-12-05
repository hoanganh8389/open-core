// [2026-11-29 09:13 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 / R-UX-14 — DashboardScreen theo mockup d1 / d3 chủ duyệt 2026-11-29
/**
 * Màn Tổng quan chung cho mọi app dùng Open Silk. App chỉ KHAI thẻ; màn lo tải, bốn trạng thái và bố cục:
 *
 *   import { DashboardScreen, type DashboardCard } from '@bizcity/web-shell/dashboard';
 *   const cards: DashboardCard[] = [
 *     { key: 'doanh-thu', title: 'Doanh thu tuần', kind: 'kpi', action: 'ban-hang.bao-cao.tuan', value: (d) => tien(d.total), delta: (d) => ({ text: '▲ 12%', tone: 'up' }) },
 *     { key: 'viec', title: 'Việc của tôi', kind: 'list', action: 'core.task.mine', rows: (d) => d.items.map(…), empty: 'Không còn việc nào' },
 *     { key: 'tuan', title: 'Doanh thu 12 tuần', kind: 'bars', action: 'ban-hang.bao-cao.12-tuan', bars: (d) => d.weeks.map(…) },
 *   ];
 *   <DashboardScreen title="Chào Lan" cards={cards} call={call} />
 *
 * Luật (R-UX-14, bizcity_ux@1):
 *   - mỗi thẻ gọi action của nó RIÊNG: một thẻ lỗi / không quyền không làm trắng thẻ khác;
 *   - đủ bốn trạng thái (R-UX-5): đang tải · rỗng (câu + gợi ý) · lỗi (câu + "Cách sửa" + mã) · không có quyền;
 *   - thẻ số (kpi) xếp hàng đầu, thẻ còn lại chia lưới bên dưới; điện thoại: một cột (CSS của app theo tiền tố bz-).
 * Mọi đọc qua `call(actionId, input)` của app; không fetch riêng. className tiền tố `bz-`.
 */
import { useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { viewState, type ViewState } from './model.js';
// [2026-12-03 12:04 AM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-2 — chữ của màn Tổng quan (bốn trạng thái, nút Nạp lại) qua useT (khoá `dash.*`, `state.*`)
import { useT } from './i18n.js';
import { TrustBadge } from './trust.js';
import type { TrustStatus } from './trust-model.js';

type Data = any;
type Tone = 'up' | 'down' | 'flat';
type Err = { code?: string; message?: string; details?: { remedy?: { hint?: string } } };

interface CardBase { key: string; title: string; action: string; input?: Record<string, unknown>; note?: string }
// [2026-12-02 07:10 PM Johnny Chu - Chu Hoàng Anh] S007-③ — tham số thứ hai `meta` (phong bì danh sách: total, sums…): thẻ số đếm bằng `count=exact` của action list. Thêm tham số, không đổi tham số cũ.
export interface KpiCard extends CardBase { kind: 'kpi'; value: (d: Data, meta?: Data) => string; delta?: (d: Data, meta?: Data) => { text: string; tone?: Tone } | undefined; evidence?: KpiEvidence }
// [2026-12-05 06:52 PM Johnny Chu - Chu Hoàng Anh] DT-UI-1 — thẻ số có nguồn (D-DT-6, DTUI-04/05): app khai NGHĨA của số và NGUỒN; trạng thái KHÔNG do app đặt — lấy từ `trust` của DashboardScreen (nguồn phép kiểm), thiếu ⇒ "Chưa kiểm chứng".
export interface KpiEvidence {
  /** Nghĩa của số, phân biệt các loại giá trị (vd "Giá mua đã nhập — không phải giá trị hiện tại"). */
  semantic?: string;
  /** Nguồn dữ liệu, người đọc hiểu được (vd "danh sách tài sản đang theo dõi"). */
  source: string;
  /** Liên kết tới nguồn / ngăn bằng chứng. */
  href?: string;
}
export interface ListCard extends CardBase { kind: 'list'; rows: (d: Data) => { label: string; tag?: string; tone?: 'ok' | 'warn' | 'bad'; meta?: string; href?: string }[]; empty?: string }
export interface BarsCard extends CardBase { kind: 'bars'; bars: (d: Data) => { label: string; value: number }[]; empty?: string }
export type DashboardCard = KpiCard | ListCard | BarsCard;

/** Kết quả đã tải của một thẻ: dữ liệu (phần `data` của phong bì action) hoặc lỗi. */
export type CardResult = { data: Data; meta?: Data } | { error: Err };

/** Hàm thuần: trạng thái của một thẻ. Không có kết quả ⇒ đang tải; lỗi quyền ⇒ forbidden; kpi luôn "ready" khi có dữ liệu. */
export function cardState(card: DashboardCard, r: CardResult | undefined): ViewState {
  if (!r) return 'loading';
  if ('error' in r) return viewState({ error: r.error });
  if (card.kind === 'kpi') return r.data == null ? 'empty' : 'ready';
  const rows = card.kind === 'list' ? card.rows(r.data) : card.bars(r.data);
  return viewState({ rows });
}

function CardState({ state, card, error }: { state: ViewState; card: DashboardCard; error?: Err }): ReactElement | null {
  const { t } = useT();
  if (state === 'loading') return <div className="bz-state bz-loading" role="status" aria-busy="true"><span className="bz-skeleton" /></div>;
  if (state === 'forbidden') return <div className="bz-state bz-forbidden" role="alert">{t('dash.forbidden')}</div>;
  if (state === 'error') {
    const hint = error?.details?.remedy?.hint;
    return (
      <div className="bz-state bz-error" role="alert">
        <b>{error?.message ?? t('dash.load_failed')}</b>
        {hint ? <span>{t('dash.hint', { hint })}</span> : <span>{t('dash.hint_default')}</span>}
        {error?.code ? <code className="bz-code">{error.code}</code> : null}
      </div>
    );
  }
  if (state === 'empty') return <div className="bz-state bz-empty">{card.kind !== 'kpi' && card.empty ? card.empty : t('state.empty')}</div>;
  return null;
}

function Body({ card, data, meta }: { card: DashboardCard; data: Data; meta?: Data }): ReactElement {
  if (card.kind === 'kpi') {
    const d = card.delta?.(data, meta);
    return <div className="bz-kpi"><div className="bz-kpi-value">{card.value(data, meta)}</div>{d ? <span className={`bz-delta bz-${d.tone ?? 'flat'}`}>{d.text}</span> : null}</div>;
  }
  if (card.kind === 'list') {
    return (
      <ul className="bz-dash-list">
        {card.rows(data).map((r, i) => (
          <li key={i}>
            {r.tag ? <span className={`bz-tag bz-${r.tone ?? 'muted'}`}>{r.tag}</span> : null}
            {r.href ? <a href={r.href}>{r.label}</a> : <span>{r.label}</span>}
            {r.meta ? <span className="bz-meta">{r.meta}</span> : null}
          </li>
        ))}
      </ul>
    );
  }
  // [2026-11-29 10:26 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — ảnh chụp mã thật lộ lỗi: nhãn cột tràn đáy thẻ ⇒ cột nằm trong vùng riêng, nhãn ở dưới, trong thẻ
  const bars = card.bars(data);
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="bz-bars" role="img" aria-label={`${card.title}: ${bars.map((b) => `${b.label} ${b.value}`).join(', ')}`}>
      {bars.map((b, i) => (
        <div key={i} className={`bz-bar${i === bars.length - 1 ? ' bz-current' : ''}`}>
          <span className="bz-bar-fill"><i style={{ height: `${Math.round((b.value / max) * 100)}%` }} /></span>
          <small>{b.label}</small>
        </div>
      ))}
    </div>
  );
}

/** Một thẻ: tự tải qua `call`, giữ lỗi của riêng nó. */
/** Dòng nguồn của thẻ số: nghĩa của số, nhãn trạng thái (từ nguồn phép kiểm, mặc định Chưa kiểm chứng), liên kết nguồn. */
function KpiEvidenceLine({ ev, status }: { ev: KpiEvidence; status?: TrustStatus }): ReactElement {
  const { t } = useT();
  return (
    <div className="bz-kpi-evidence-wrap">
      {ev.semantic ? <small className="bz-kpi-semantic">{ev.semantic}</small> : null}
      <div className="bz-kpi-evidence">
        <TrustBadge status={status ?? 'not_verified'} />
        {ev.href ? <a href={ev.href}>{t('trust.kpi.view')}</a> : <span>{t('trust.kpi.source', { source: ev.source })}</span>}
      </div>
    </div>
  );
}

export function DashboardCardView({ card, call, initial, reloadKey = 0, trust }: { card: DashboardCard; call: Call; initial?: CardResult; reloadKey?: number; trust?: TrustStatus }): ReactElement {
  const [res, setRes] = useState<CardResult | undefined>(initial);
  useEffect(() => {
    if (initial && reloadKey === 0) return;
    let live = true;
    setRes(undefined);
    call(card.action, card.input ?? {})
      .then((r) => { if (live) setRes({ data: r?.data ?? r, ...(r?.meta ? { meta: r.meta } : {}) }); })
      .catch((e) => { if (live) setRes({ error: (e?.error ?? e) as Err }); });
    return () => { live = false; };
  }, [card.action, JSON.stringify(card.input ?? {}), call, reloadKey]);
  const state = cardState(card, res);
  return (
    <section className={`bz-card bz-dash-card bz-${card.kind}-card`} data-card={card.key} data-state={state}>
      <header><h3>{card.title}</h3>{card.note ? <small>{card.note}</small> : null}</header>
      {state === 'ready' && res && 'data' in res ? <Body card={card} data={res.data} meta={res.meta} /> : <CardState state={state} card={card} error={res && 'error' in res ? res.error : undefined} />}
      {card.kind === 'kpi' && card.evidence && state === 'ready' ? <KpiEvidenceLine ev={card.evidence} status={trust} /> : null}
    </section>
  );
}

export function DashboardScreen({ title, cards, call, initial, toolbar, trust }: {
  title: string; cards: DashboardCard[]; call: Call;
  /** Kết quả sẵn theo `key` (render máy chủ / test); có thì thẻ đó không gọi action ở lần đầu. */
  initial?: Record<string, CardResult>;
  toolbar?: ReactElement;
  /** DT-UI-1: trạng thái tin cậy theo `key` của thẻ, lấy từ nguồn phép kiểm (không do app tự đặt). Thẻ có `evidence` mà không có mục ở đây ⇒ Chưa kiểm chứng. */
  trust?: Record<string, TrustStatus>;
}): ReactElement {
  const { t } = useT();
  const [reloadKey, setReloadKey] = useState(0);
  const kpis = cards.filter((c) => c.kind === 'kpi');
  const rest = cards.filter((c) => c.kind !== 'kpi');
  return (
    <main className="bz-dashboard">
      <div className="bz-head"><h1>{title}</h1>{toolbar}<button type="button" className="bz-btn" onClick={() => setReloadKey((k) => k + 1)}>{t('dash.reload')}</button></div>
      {kpis.length ? <div className="bz-kpis">{kpis.map((c) => <DashboardCardView key={c.key} card={c} call={call} initial={initial?.[c.key]} reloadKey={reloadKey} trust={trust?.[c.key]} />)}</div> : null}
      {rest.length ? <div className="bz-dash-grid">{rest.map((c) => <DashboardCardView key={c.key} card={c} call={call} initial={initial?.[c.key]} reloadKey={reloadKey} />)}</div> : null}
    </main>
  );
}
