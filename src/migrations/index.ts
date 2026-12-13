import * as migration_20261023_165324 from "./20261023_165324";
import * as migration_20261023_174312 from "./20261023_174312";
import * as migration_20261023_185244_sprint1_customers_media_product_fields from "./20261023_185244_sprint1_customers_media_product_fields";
import * as migration_20261026_224713_customer_phone from "./20261026_224713_customer_phone";
import * as migration_20261027_041746_sprint1_product_gallery from "./20261027_041746_sprint1_product_gallery";
import * as migration_20261030_120000_media_rls from "./20261030_120000_media_rls";
import * as migration_20261030_130000_last_admin_guard from "./20261030_130000_last_admin_guard";
import * as migration_20261030_131000_rate_limit from "./20261030_131000_rate_limit";
import * as migration_20261030_140000_customer_last_name from "./20261030_140000_customer_last_name";
import * as migration_20261115_120000_approved_designs from "./20261115_120000_approved_designs";
import * as migration_20261121_120000_orders_core from "./20261121_120000_orders_core";
import * as migration_20261121_140000_order_number from "./20261121_140000_order_number";
import * as migration_20261122_120000_order_number_check from "./20261122_120000_order_number_check";
import * as migration_20261126_120000_designs from "./20261126_120000_designs";
import * as migration_20261127_120000_categories from "./20261127_120000_categories";
import * as migration_20261129_120000_catalog_stock_orders from "./20261129_120000_catalog_stock_orders";
import * as migration_20261213_120000_approved_design_artwork from "./20261213_120000_approved_design_artwork";

export const migrations = [
  {
    up: migration_20261023_165324.up,
    down: migration_20261023_165324.down,
    name: "20261023_165324",
  },
  {
    up: migration_20261023_174312.up,
    down: migration_20261023_174312.down,
    name: "20261023_174312",
  },
  {
    up: migration_20261023_185244_sprint1_customers_media_product_fields.up,
    down: migration_20261023_185244_sprint1_customers_media_product_fields.down,
    name: "20261023_185244_sprint1_customers_media_product_fields",
  },
  {
    up: migration_20261026_224713_customer_phone.up,
    down: migration_20261026_224713_customer_phone.down,
    name: "20261026_224713_customer_phone",
  },
  {
    up: migration_20261027_041746_sprint1_product_gallery.up,
    down: migration_20261027_041746_sprint1_product_gallery.down,
    name: "20261027_041746_sprint1_product_gallery",
  },
  {
    up: migration_20261030_120000_media_rls.up,
    down: migration_20261030_120000_media_rls.down,
    name: "20261030_120000_media_rls",
  },
  {
    up: migration_20261030_130000_last_admin_guard.up,
    down: migration_20261030_130000_last_admin_guard.down,
    name: "20261030_130000_last_admin_guard",
  },
  {
    up: migration_20261030_131000_rate_limit.up,
    down: migration_20261030_131000_rate_limit.down,
    name: "20261030_131000_rate_limit",
  },
  {
    up: migration_20261030_140000_customer_last_name.up,
    down: migration_20261030_140000_customer_last_name.down,
    name: "20261030_140000_customer_last_name",
  },
  {
    up: migration_20261115_120000_approved_designs.up,
    down: migration_20261115_120000_approved_designs.down,
    name: "20261115_120000_approved_designs",
  },
  {
    up: migration_20261121_120000_orders_core.up,
    down: migration_20261121_120000_orders_core.down,
    name: "20261121_120000_orders_core",
  },
  {
    up: migration_20261121_140000_order_number.up,
    down: migration_20261121_140000_order_number.down,
    name: "20261121_140000_order_number",
  },
  {
    up: migration_20261122_120000_order_number_check.up,
    down: migration_20261122_120000_order_number_check.down,
    name: "20261122_120000_order_number_check",
  },
  {
    up: migration_20261126_120000_designs.up,
    down: migration_20261126_120000_designs.down,
    name: "20261126_120000_designs",
  },
  {
    up: migration_20261127_120000_categories.up,
    down: migration_20261127_120000_categories.down,
    name: "20261127_120000_categories",
  },
  {
    up: migration_20261129_120000_catalog_stock_orders.up,
    down: migration_20261129_120000_catalog_stock_orders.down,
    name: "20261129_120000_catalog_stock_orders",
  },
  {
    up: migration_20261213_120000_approved_design_artwork.up,
    down: migration_20261213_120000_approved_design_artwork.down,
    name: "20261213_120000_approved_design_artwork",
  },
];
