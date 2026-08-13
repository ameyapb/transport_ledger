export const SHIPMENTS_TABLE = "shipments";

export const NOT_AUTHORIZED_ERROR = "You are not authorized to perform this action.";
export const DELETE_SHIPMENT_ERROR_NOT_FOUND =
  "Shipment not found or already deleted.";
export const DELETE_SHIPMENT_ACTION_LOG_LABEL = "delete";

export const TOLL_ELIGIBLE_LOCATIONS_TABLE = "toll_eligible_locations";
export const TOLL_ELIGIBLE_TENDERS_TABLE = "toll_eligible_tenders";
export const PRODUCTS_TABLE = "products";
export const LOADING_PARTY_NAMES_TABLE = "loading_party_names";
export const DRIVERS_TABLE = "drivers";

export const CONFIG_LIST_TABLES = [
  TOLL_ELIGIBLE_LOCATIONS_TABLE,
  TOLL_ELIGIBLE_TENDERS_TABLE,
  PRODUCTS_TABLE,
  LOADING_PARTY_NAMES_TABLE,
  DRIVERS_TABLE,
] as const;
export type ConfigListTable = (typeof CONFIG_LIST_TABLES)[number];

export const CONFIG_LIST_ERROR_BLANK_VALUE = "Value cannot be blank.";
export const CONFIG_LIST_ERROR_DUPLICATE_VALUE = "This value already exists.";
export const CONFIG_LIST_ERROR_ADD_FAILED = "Could not add the value. Please try again.";
export const CONFIG_LIST_ERROR_DELETE_FAILED = "Could not delete the value. Please try again.";
export const CONFIG_LIST_ADD_ACTION_LOG_LABEL = "config_list_add";
export const CONFIG_LIST_DELETE_ACTION_LOG_LABEL = "config_list_delete";

export const SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION =
  "Enter at least one of Vehicle No., Shipment No., or LR No.";
export const SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO =
  "Another active shipment already uses this Shipment No.";
export const SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO = "Another active shipment already uses this LR No.";
export const SAVE_SHIPMENT_ERROR_WRITE_FAILED = "Could not save the entry. Please try again.";
export const SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE = "create";
export const SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE = "update";

export const IMPORT_SHIPMENTS_ERROR_WRITE_FAILED = "Could not import entries. Please try again.";
export const IMPORT_SHIPMENTS_ACTION_LOG_LABEL = "import";
