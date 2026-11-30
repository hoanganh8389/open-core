// [2026-11-30 07:54 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — nối ES module ⇒ React 18 UMD (window.React) cho trang chạy thử không bundler (ADR-0005: app tự bundle; app mẫu không có bundler)
const R = globalThis.React;
export default R;
export const { Children, Component, Fragment, StrictMode, createContext, createElement, forwardRef, isValidElement, memo,
  useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } = R;
