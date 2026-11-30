// [2026-11-30 07:54 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — nối react/jsx-runtime ⇒ React.createElement (dist của web-shell biên dịch JSX theo kiểu "react-jsx")
const R = globalThis.React;
export const Fragment = R.Fragment;
const props = (p, key) => {
  const { children: _c, ...rest } = p ?? {};
  return key === undefined ? rest : { ...rest, key };
};
/** Một con (hoặc không có con). */
export function jsx(type, p, key) {
  return p && 'children' in p ? R.createElement(type, props(p, key), p.children) : R.createElement(type, props(p, key));
}
/** Nhiều con tĩnh (mảng) — trải ra để React không đòi key cho từng con. */
export function jsxs(type, p, key) {
  return R.createElement(type, props(p, key), ...(Array.isArray(p.children) ? p.children : [p.children]));
}
