import { describe, expect, it } from "vitest";
import { diffTollBillLineItems } from "./diff-toll-bill-line-items";

describe("diffTollBillLineItems", () => {
  it("classifies all current line items as inserts when there were no previous ones", () => {
    const result = diffTollBillLineItems([], [{ id: "a" }, { id: "b" }]);
    expect(result).toEqual({ insertIds: ["a", "b"], updateIds: [], removeIds: [] });
  });

  it("classifies all previous line items as removes when the form now has none", () => {
    const result = diffTollBillLineItems(["a", "b"], []);
    expect(result).toEqual({ insertIds: [], updateIds: [], removeIds: ["a", "b"] });
  });

  it("classifies an id present in both as an update, not an insert or remove", () => {
    const result = diffTollBillLineItems(["a"], [{ id: "a" }]);
    expect(result).toEqual({ insertIds: [], updateIds: ["a"], removeIds: [] });
  });

  it("handles a mix of kept, added, and removed line items in one call", () => {
    const result = diffTollBillLineItems(["a", "b", "c"], [{ id: "a" }, { id: "c" }, { id: "d" }]);
    expect(result.updateIds.sort()).toEqual(["a", "c"]);
    expect(result.insertIds).toEqual(["d"]);
    expect(result.removeIds).toEqual(["b"]);
  });

  it("never classifies the same id into more than one bucket", () => {
    const result = diffTollBillLineItems(["a", "b"], [{ id: "a" }, { id: "b" }]);
    expect(result.insertIds).toEqual([]);
    expect(result.removeIds).toEqual([]);
    expect(result.updateIds.sort()).toEqual(["a", "b"]);
  });
});
