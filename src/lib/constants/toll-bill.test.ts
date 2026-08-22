import { describe, expect, it } from "vitest";
import { buildTollBillLineItemPaymentDetails } from "./toll-bill";

describe("buildTollBillLineItemPaymentDetails", () => {
  it("builds 'Challan {challanNo}' when a challan number is present", () => {
    expect(buildTollBillLineItemPaymentDetails("CH-1002")).toBe("Challan CH-1002");
  });

  it("builds 'Challan ' with a trailing space when the challan number is blank", () => {
    expect(buildTollBillLineItemPaymentDetails("")).toBe("Challan ");
  });

  it("trims the challan number before building the label", () => {
    expect(buildTollBillLineItemPaymentDetails("  CH-9  ")).toBe("Challan CH-9");
  });
});
