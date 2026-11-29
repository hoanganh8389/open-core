// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:25 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — @bizcity/catalog: mặt tiền gói Common Catalog Modules (ADR-0002). Nạp gói = đăng ký các module con đã có mã;
//   instance chọn module con bằng catalogModule({ instance, parts }) và nối catalogMigrationSources(parts) vào runMigrations. Kế toán KHÔNG cài gói này.
import { registerCatalogPart } from './khung.js';
import { categoryPart } from './category.js';
import { itemPart } from './item.js';
import { uomPart } from './uom.js';

// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — thêm module con item + uom
registerCatalogPart(categoryPart);
registerCatalogPart(itemPart);
registerCatalogPart(uomPart);

export {
  CATALOG_KEY, CATALOG_READ, CATALOG_WRITE, CATALOG_PLAN, catalogModule, catalogMigrationSources, catalogGate, resolveCatalogParts, builtCatalogParts, resetCatalog, isCatalogPartEnabled, registerCatalogReference,
} from './khung.js';
export type { CatalogPart } from './khung.js';
export { Category, CategoryScreen, CATEGORY_KINDS, createCategory, updateCategory, archiveCategory } from './category.js';
export { Item, ItemScreen, ITEM_STATUSES, CODE_KIND_RE, createItem, updateItem, recodeItem, setItemStatus, itemCodes, addItemCode, closeItemCode, resolveItem } from './item.js';
export { setUnit, retireUnit, unitsOf } from './uom.js';
