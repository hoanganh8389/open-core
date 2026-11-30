// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:25 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — @bizcity/catalog: mặt tiền gói Common Catalog Modules (ADR-0002). Nạp gói = đăng ký các module con đã có mã;
//   instance chọn module con bằng catalogModule({ instance, parts }) và nối catalogMigrationSources(parts) vào runMigrations. Kế toán KHÔNG cài gói này.
import { registerCatalogPart } from './khung.js';
import { categoryPart } from './category.js';
import { itemPart } from './item.js';
import { uomPart } from './uom.js';
import { organizationPart } from './organization.js';
import { warehousePart } from './warehouse.js';
import { partnerPart } from './partner.js';
// [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — feed bizcity_sync@1 (đăng ký action dùng chung khi nạp)
export { syncPageAction, syncDigestAction, setFeedLag, FEED_AXES, FEED_START, FEED_LAG_SECONDS, type FeedAxis } from './feed.js';

// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — thêm module con item + uom
registerCatalogPart(categoryPart);
registerCatalogPart(itemPart);
registerCatalogPart(uomPart);
// [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — thêm cây đơn vị, kho, đối tác
registerCatalogPart(organizationPart);
registerCatalogPart(warehousePart);
registerCatalogPart(partnerPart);

export {
  CATALOG_KEY, CATALOG_READ, CATALOG_WRITE, CATALOG_PLAN, catalogModule, catalogMigrationSources, catalogGate, catalogInstance, resolveCatalogParts, builtCatalogParts, resetCatalog, isCatalogPartEnabled, registerCatalogReference,
} from './khung.js';
export type { CatalogPart } from './khung.js';
export { Category, CategoryScreen, CATEGORY_KINDS, createCategory, updateCategory, archiveCategory } from './category.js';
export { Item, ItemScreen, ITEM_STATUSES, CODE_KIND_RE, createItem, updateItem, recodeItem, setItemStatus, itemCodes, addItemCode, closeItemCode, resolveItem } from './item.js';
export { setUnit, retireUnit, unitsOf } from './uom.js';
export { OrgUnit, OrgUnitScreen, ORG_KINDS, createOrgUnit, updateOrgUnit, recodeOrgUnit, archiveOrgUnit, orgUnitCodes, resolveOrgUnit } from './organization.js';
export { Warehouse, WarehouseScreen, createWarehouse, updateWarehouse, recodeWarehouse, archiveWarehouse, warehouseCodes, resolveWarehouse } from './warehouse.js';
export { Partner, PartnerScreen, PARTNER_KINDS, createPartner, updatePartner, recodePartner, archivePartner, sameTaxPartners, partnerCodes, resolvePartner } from './partner.js';
export { newUid } from './ma.js';
