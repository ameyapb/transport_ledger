export type TollBillLineItemDiff = {
  insertIds: string[];
  updateIds: string[];
  removeIds: string[];
};

export function diffTollBillLineItems(
  previousLineItemIds: string[],
  currentLineItems: { id: string }[],
): TollBillLineItemDiff {
  const previousIdSet = new Set(previousLineItemIds);
  const currentIdSet = new Set(currentLineItems.map((item) => item.id));

  const insertIds = currentLineItems.filter((item) => !previousIdSet.has(item.id)).map((item) => item.id);
  const updateIds = currentLineItems.filter((item) => previousIdSet.has(item.id)).map((item) => item.id);
  const removeIds = previousLineItemIds.filter((id) => !currentIdSet.has(id));

  return { insertIds, updateIds, removeIds };
}
