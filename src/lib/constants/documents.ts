export const DOC_PARTITIONS_TABLE = "doc_partitions";
export const DOC_COLUMNS_TABLE = "doc_columns";
export const DOC_ROWS_TABLE = "doc_rows";
export const APP_SETTINGS_TABLE = "app_settings";
export const WARN_DAYS_SETTING_KEY = "warn_days";
export const DEFAULT_WARN_DAYS = 30;
export const SET_DOC_ROW_VALUE_RPC = "set_doc_row_value";

export const UPDATE_DOC_CELL_ACTION_LOG_LABEL = "update_doc_cell";
export const UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL = "update_doc_row_ignore_age";

export const DOC_COLUMN_TYPES = ["text", "number", "date"] as const;
export type DocColumnTypeValue = (typeof DOC_COLUMN_TYPES)[number];

export const DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY = "name";
export const DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL = "Name";
export const DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE: DocColumnTypeValue = "text";

export const ADD_DOC_COLUMN_ERROR_BLANK_LABEL = "Column label cannot be blank.";
export const ADD_DOC_COLUMN_ERROR_INVALID_TYPE = "Column type must be text, number, or date.";
export const ADD_DOC_COLUMN_ERROR_EMPTY_KEY =
  "This label doesn't contain any letters or numbers. Choose a different label.";
export const ADD_DOC_COLUMN_ERROR_WRITE_FAILED = "Could not add the column. Please try again.";
export const ADD_DOC_COLUMN_ACTION_LOG_LABEL = "add_doc_column";
export function buildAddDocColumnDuplicateError(label: string): string {
  return `A column named "${label}" already exists in this partition.`;
}

export const ADD_DOC_ROW_ERROR_WRITE_FAILED = "Could not add the row. Please try again.";
export const ADD_DOC_ROW_ACTION_LOG_LABEL = "add_doc_row";

export const ADD_DOC_ROW_DIALOG_TITLE = "Add row";
export const ADD_DOC_ROW_DIALOG_SUBMIT_LABEL = "Add row";
export const ADD_DOC_ROW_DIALOG_CANCEL_LABEL = "Cancel";

export const ADD_DOC_PARTITION_ERROR_BLANK_NAME = "Partition name cannot be blank.";
export const ADD_DOC_PARTITION_ERROR_WRITE_FAILED = "Could not add the partition. Please try again.";
export const ADD_DOC_PARTITION_ACTION_LOG_LABEL = "add_doc_partition";

export const DELETE_DOC_ROW_ERROR_WRITE_FAILED = "Could not delete the row. Please try again.";
export const DELETE_DOC_ROW_ACTION_LOG_LABEL = "delete_doc_row";

export const DELETE_DOC_COLUMN_ERROR_WRITE_FAILED = "Could not delete the column. Please try again.";
export const DELETE_DOC_COLUMN_ACTION_LOG_LABEL = "delete_doc_column";

export const DELETE_DOC_PARTITION_ERROR_WRITE_FAILED = "Could not delete the partition. Please try again.";
export const DELETE_DOC_PARTITION_ACTION_LOG_LABEL = "delete_doc_partition";

export const DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX = "docs-visible-columns";
export const DOC_COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
export const DOC_COLUMNS_POPOVER_TITLE = "Visible columns";
export const DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL = "Select all";
export const DOC_COLUMNS_POPOVER_ADD_COLUMN_LABEL = "Add column…";

export const DOC_PARTITIONS_POPOVER_TRIGGER_LABEL = "+ Partition";
export const DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL = "Add partition";

export const DOC_MANAGE_COLUMNS_BUTTON_LABEL = "Manage Columns";
export const DOC_MANAGE_PARTITIONS_BUTTON_LABEL = "Manage Partitions";
export const DOC_MANAGE_COLUMNS_DIALOG_TITLE = "Manage columns";
export const DOC_MANAGE_PARTITIONS_DIALOG_TITLE = "Manage partitions";
export const DOC_MANAGE_DIALOG_CLOSE_LABEL = "Close";
export const DOC_MANAGE_DIALOG_EMPTY_MESSAGE = "Nothing to manage yet.";
