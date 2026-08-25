export const TRASH_SOURCE_SHIPMENT = "shipment" as const;
export const TRASH_SOURCE_STATEMENT = "statement" as const;
export const TRASH_SOURCE_DOC = "doc" as const;

export const TRASH_SOURCES = [TRASH_SOURCE_SHIPMENT, TRASH_SOURCE_STATEMENT, TRASH_SOURCE_DOC] as const;
export type TrashSource = (typeof TRASH_SOURCES)[number];

export const TRASH_SOURCE_LABELS: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: "Entry",
  [TRASH_SOURCE_STATEMENT]: "Statement of Bills",
  [TRASH_SOURCE_DOC]: "Document",
};

export const RESTORE_TRASH_ITEM_ACTION_LOG_LABEL = "restore_trash_item";
export const PURGE_TRASH_ITEM_ACTION_LOG_LABEL = "purge_trash_item";

export const TRASH_ERROR_UNKNOWN_SOURCE = "Unknown trash item source.";
export const RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED = "Could not restore this item. Please try again.";
export const PURGE_TRASH_ITEM_ERROR_WRITE_FAILED = "Could not permanently delete this item. Please try again.";

export const RESTORE_TRASH_ITEM_SUCCESS_MESSAGE = "Item restored";
export const PURGE_TRASH_ITEM_SUCCESS_MESSAGE = "Item permanently deleted";
export const RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE = "Items restored";
export const PURGE_TRASH_ITEMS_SUCCESS_MESSAGE = "Items permanently deleted";

export const TRASH_PAGE_TITLE = "Trash";
export const TRASH_PAGE_EMPTY_STATE_MESSAGE = "Nothing in Trash.";
export const TRASH_TABLE_SELECT_ALL_LABEL = "Select all";
export const TRASH_TABLE_RESTORE_LABEL = "Restore";
export const TRASH_TABLE_DELETE_PERMANENTLY_LABEL = "Delete Permanently";
export const TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX = "This will permanently delete";
export const TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX = ". This cannot be undone.";

export const TRASH_BULK_ACTION_BAR_RESTORE_LABEL = "Restore selected";
export const TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL = "Delete Permanently selected";
export function buildTrashBulkSelectionLabel(count: number): string {
  return `${count} selected`;
}
