export const TABLE_ROW_DENSITY = {
  COMFORTABLE: "comfortable",
  COMPACT: "compact",
  ULTRA_COMPACT: "ultra-compact",
} as const;

export type TableRowDensity = (typeof TABLE_ROW_DENSITY)[keyof typeof TABLE_ROW_DENSITY];

export const TABLE_ROW_DENSITY_LABEL: Record<TableRowDensity, string> = {
  [TABLE_ROW_DENSITY.COMFORTABLE]: "Comfortable density",
  [TABLE_ROW_DENSITY.COMPACT]: "Compact density",
  [TABLE_ROW_DENSITY.ULTRA_COMPACT]: "Ultra-compact density",
};

export const TABLE_ROW_DENSITY_CELL_CLASSNAME: Record<TableRowDensity, string> = {
  [TABLE_ROW_DENSITY.COMFORTABLE]: "py-3",
  [TABLE_ROW_DENSITY.COMPACT]: "py-2 text-[12.5px]",
  [TABLE_ROW_DENSITY.ULTRA_COMPACT]: "py-1 text-[12px]",
};
