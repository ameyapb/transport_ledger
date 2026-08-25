import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (table: string) => {
      if (table === "shipments") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  {
                    id: "s1",
                    deleted_at: "2026-08-20T00:00:00Z",
                    shipment_no: "SH1",
                    vehicle_no: "MH01",
                    date_of_loading: "2026-08-01",
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "statement_of_bills") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  { id: "sob1", deleted_at: "2026-08-21T00:00:00Z", bill_no: "B1", tanker_no: "TK1", party_name: "Acme" },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "doc_rows") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  { id: "d1", deleted_at: "2026-08-19T00:00:00Z", partition_id: "p1", values: { registrationNo: "MH46CU0071" } },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "doc_partitions") {
        return { select: () => ({ data: [{ id: "p1", name: "Vehicle Documents" }], error: null }) };
      }
      throw new Error(`unexpected table ${table}`);
    },
  })),
}));

describe("getTrashedItems", () => {
  it("aggregates trashed shipments, statement rows, and doc rows sorted by deletedAt descending", async () => {
    const { getTrashedItems } = await import("./trash");
    const items = await getTrashedItems();

    expect(items.map((item) => item.id)).toEqual(["sob1", "s1", "d1"]);
    expect(items[0]).toMatchObject({ source: "statement", title: "B1", subtitle: "Acme" });
    expect(items[1]).toMatchObject({ source: "shipment", title: "SH1" });
    expect(items[2]).toMatchObject({ source: "doc", title: "MH46CU0071", subtitle: "Vehicle Documents", partitionId: "p1" });
  });
});
