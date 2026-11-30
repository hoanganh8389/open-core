// [2026-11-30 07:12 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — kiểu ref + cờ masked / readOnly theo hợp đồng PHASE-005 · 40 §2b: ô chọn tải lười theo action list,
//   ô chỉ đọc / bị che khoá và KHÔNG gửi lại (gửi lại giá trị đã che ⇒ máy chủ từ chối cả lệnh); giao diện không tự kiểm quyền
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const W = await import('../dist/index.js');
const ref = { entity: 'nhan-vien', list: 'nhan-vien.list', get: 'nhan-vien.get', value: 'id', display: 'name' };
const fields = [
  { name: 'nguoiDuyet', kind: 'ref', label: 'Người duyệt', required: true, ref },
  { name: 'luong', kind: 'money', label: 'Lương', required: false, scale: 0, masked: true, readOnly: true },
  { name: 'phongBan', kind: 'text', label: 'Phòng ban', required: true, readOnly: true },
  { name: 'lyDo', kind: 'text', label: 'Lý do', required: true },
];
const meta = { key: 'don-nghi', entity: 'x', class: 'x', label: 'Đơn nghỉ', views: ['form', 'detail'], list: null, form: { fields },
  detail: { action: 'don-nghi.get', activities: false }, actions: [{ id: 'don-nghi.update', verb: 'update', label: 'Sửa' }], bulk: [], import: null, export: null };

test('formInput: bỏ ô readOnly / masked và ô rỗng — không gửi giá trị đã che (máy chủ sẽ từ chối cả lệnh)', () => {
  const values = { nguoiDuyet: 'nv-7', luong: '•••', phongBan: 'Kho', lyDo: 'Ốm', ghiChu: '' };
  assert.deepEqual(W.formInput(fields, values), { nguoiDuyet: 'nv-7', lyDo: 'Ốm' });
});

test('validateForm: ô chỉ đọc không kiểm (kể cả bắt buộc); ref bắt buộc chưa chọn ⇒ lỗi có cách sửa', () => {
  const e = W.validateForm(fields, { nguoiDuyet: '', lyDo: 'Ốm' });
  assert.deepEqual(Object.keys(e), ['nguoiDuyet']);
  assert.match(e.nguoiDuyet, /bắt buộc — Cách sửa/);
  assert.deepEqual(W.validateForm(fields, { nguoiDuyet: 'nv-7', lyDo: 'Ốm' }), {});
});

test('FormSheet: ô che / chỉ xem bị khoá + có nhãn; ô ref là nút "Chọn…", không tải danh sách trước khi mở', () => {
  const calls = [];
  const call = async (id, input) => { calls.push([id, input]); return { data: [] }; };
  const out = renderToStaticMarkup(h(W.FormSheet, { meta, call, mode: 'edit', id: '1', initialValues: { nguoiDuyet: 'nv-7', luong: '•••', phongBan: 'Kho', lyDo: 'Ốm' } }));
  assert.match(out, /Lương<span class="bz-hint"> · đã che<\/span>/);
  assert.match(out, /Phòng ban<span class="bz-hint"> · chỉ xem<\/span>/, 'bắt buộc nhưng chỉ đọc ⇒ không có dấu *');
  assert.match(out, /id="bz-f-luong" type="text" inputMode="decimal" autoComplete="off" readonly=""/);
  assert.match(out, /id="bz-f-phongBan" type="text" readonly=""/);
  assert.match(out, /<button type="button" id="bz-f-nguoiDuyet" aria-expanded="false">Chọn…<\/button>/);
  assert.ok(!calls.some(([id]) => id === 'nhan-vien.list'), 'tải lười: chưa mở ô thì chưa gọi list');
});

test('RefPicker mở: danh sách theo nhãn display, chọn theo value; ô bị khoá thì không có nút chọn', () => {
  const call = async () => ({ data: [] });
  const open = renderToStaticMarkup(h(W.RefPicker, { target: ref, value: 'nv-2', call, onChange() {}, initialOptions: [{ id: 'nv-1', name: 'Lan' }, { id: 'nv-2', name: 'Minh' }] }));
  assert.match(open, /role="listbox" aria-label="Chọn nhan-vien"/);
  assert.match(open, /<li role="option" aria-selected="false"><button type="button">Lan<\/button><\/li><li role="option" aria-selected="true"><button type="button">Minh<\/button>/);
  const locked = renderToStaticMarkup(h(W.RefPicker, { target: ref, value: 'nv-2', call, disabled: true, onChange() {} }));
  assert.ok(!locked.includes('Chọn…') && !locked.includes('listbox'));
  assert.ok(locked.includes('title="nv-2"'), 'chưa đọc nhãn ⇒ hiện mã');
});

test('DetailScreen: trường ref hiện qua RefLabel (nhãn đọc bằng ref.get, chưa có ⇒ mã); RefLabel có sẵn nhãn thì dùng', () => {
  const det = renderToStaticMarkup(h(W.DetailScreen, { meta, call: async () => ({}), id: '1', initial: { id: '1', nguoiDuyet: 'nv-7', luong: '•••', phongBan: 'Kho', lyDo: 'Ốm' } }));
  assert.match(det, /<dd><span class="bz-ref-label" title="nv-7">nv-7<\/span><\/dd>/);
  assert.ok(det.includes('<dd>•••</dd>'), 'giá trị đã che hiện đúng như máy chủ trả');
  assert.equal(renderToStaticMarkup(h(W.RefLabel, { target: ref, id: 'nv-7', call: async () => ({}), initial: 'Minh' })), '<span class="bz-ref-label" title="nv-7">Minh</span>');
});
