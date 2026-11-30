// [2026-11-30 07:40 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — nối tạm: app mẫu lấy zod / kysely theo ĐÚNG bản lõi đang dùng.
// `examples/*` chưa nằm trong workspace pnpm (pnpm-workspace.yaml là tệp chung, lane R) nên không có node_modules riêng.
// Khi có workspace: xoá tệp này, app mẫu import thẳng 'zod', 'kysely', '@bizcity/platform/…'.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const req = createRequire(new URL('../packages/platform/package.json', import.meta.url));
const load = (name) => import(pathToFileURL(req.resolve(name)).href);
export const { z } = await load('zod');
export const { sql } = await load('kysely');
// [2026-11-30 07:54 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — máy chủ chạy thử của app mẫu
export const Fastify = (await load('fastify')).default;
export const { serializerCompiler, validatorCompiler } = await load('fastify-type-provider-zod');
