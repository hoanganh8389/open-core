// [2026-11-29 09:13 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — DashboardScreen: ba loại thẻ, bốn trạng thái, thẻ lỗi không kéo thẻ khác (mockup d1 / d3 chủ duyệt)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const { DashboardScreen, cardState } = await import('../dist/dashboard.js');

const cards = [
  { key: 'dt', title: 'Doanh thu tuần', kind: 'kpi', action: 'x.dt', value: (d) => `${d.total.toLocaleString('vi-VN')} ₫`, delta: () => ({ text: '▲ 12%', tone: 'up' }) },
  { key: 'don', title: 'Đơn mới', kind: 'kpi', action: 'x.don', value: (d) => String(d.n) },
  { key: 'viec', title: 'Việc của tôi', kind: 'list', action: 'x.viec', rows: (d) => d.items.map((i) => ({ label: i.ten, tag: i.tt, tone: 'warn', meta: i.han })), empty: 'Không còn việc nào' },
  { key: 'tuan', title: 'Doanh thu 12 tuần', kind: 'bars', action: 'x.tuan', bars: (d) => d.weeks },
];
const call = async () => ({});
const ve = (initial) => renderToStaticMarkup(h(DashboardScreen, { title: 'Chào Lan', cards, call, initial }));
const the = (html, key) => { const m = new RegExp(`<section[^>]*data-card="${key}"[^>]*data-state="([a-z]+)"[^>]*>([^]*?)</section>`).exec(html); assert.ok(m, `có thẻ ${key}`); return { state: m[1], html: m[2] }; };

test('ba loại thẻ vẽ đúng: số + tăng giảm, danh sách, cột (cột cao theo tỷ lệ, cột cuối là hiện tại)', () => {
  const html = ve({
    dt: { data: { total: 128400000 } }, don: { data: { n: 214 } },
    viec: { data: { items: [{ ten: 'Đơn DB-2026-0142', tt: 'Chờ duyệt', han: 'hạn hôm nay' }] } },
    tuan: { data: { weeks: [{ label: 'T46', value: 50 }, { label: 'T47', value: 100 }] } },
  });
  assert.ok(the(html, 'dt').html.includes('128.400.000 ₫') && the(html, 'dt').html.includes('bz-up'));
  assert.ok(the(html, 'viec').html.includes('Đơn DB-2026-0142') && the(html, 'viec').html.includes('Chờ duyệt'));
  const t = the(html, 'tuan').html;
  assert.match(t, /height:50%/); assert.match(t, /bz-bar bz-current[^]*height:100%/);
  assert.match(t, /aria-label="Doanh thu 12 tuần: T46 50, T47 100"/);
  assert.ok(html.indexOf('data-card="dt"') < html.indexOf('data-card="viec"'), 'thẻ số ở hàng đầu');
});

test('bốn trạng thái: đang tải · rỗng · lỗi (câu + Cách sửa + mã) · không có quyền — và thẻ lỗi không làm hỏng thẻ khác', () => {
  const html = ve({
    don: { data: { n: 5 } },
    viec: { data: { items: [] } },
    tuan: { error: { code: 'NOT_READY', message: 'Không tải được doanh thu', details: { remedy: { hint: 'bấm Nạp lại' } } } },
    dt: { error: { code: 'FORBIDDEN', message: 'x' } },
  });
  assert.equal(the(html, 'don').state, 'ready');
  assert.equal(the(html, 'viec').state, 'empty'); assert.ok(the(html, 'viec').html.includes('Không còn việc nào'));
  const loi = the(html, 'tuan');
  assert.equal(loi.state, 'error'); assert.ok(loi.html.includes('Không tải được doanh thu') && loi.html.includes('Cách sửa: bấm Nạp lại') && loi.html.includes('NOT_READY'));
  assert.equal(the(html, 'dt').state, 'forbidden');
  assert.equal(the(ve({}), 'don').state, 'loading', 'chưa có kết quả ⇒ đang tải');
});

test('cardState thuần: lỗi không có gợi ý vẫn có câu Cách sửa mặc định', () => {
  assert.equal(cardState(cards[2], undefined), 'loading');
  assert.equal(cardState(cards[2], { error: { code: 'UNAUTHORIZED' } }), 'forbidden');
  const html = ve({ viec: { error: { message: 'Hỏng' } } });
  assert.ok(the(html, 'viec').html.includes('Cách sửa: bấm Nạp lại'));
});

// [2026-11-29 10:26 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — SC-UX-1 tự giữ: CSS của dashboard chỉ dùng token, không mã màu cứng
test('DASHBOARD_CSS: không mã hex / rgb cứng; màu đi qua var(--token)', async () => {
  const { DASHBOARD_CSS } = await import('../dist/dashboard-css.js');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(DASHBOARD_CSS), false, 'không mã hex');
  assert.equal(/\brgba?\(/.test(DASHBOARD_CSS), false, 'không rgb()');
  assert.match(DASHBOARD_CSS, /var\(--primary\)/);
  assert.match(DASHBOARD_CSS, /\.bz-footer/);
});
