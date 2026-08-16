import { describe, expect, it } from "vitest";
import { slugifyColumnKey } from "./slugify-column-key";

describe("slugifyColumnKey", () => {
  it("lowercases a single word", () => {
    expect(slugifyColumnKey("Name")).toBe("name");
  });

  it("camelCases a multi-word label", () => {
    expect(slugifyColumnKey("Registration No")).toBe("registrationNo");
  });

  it("camelCases a label with three or more words", () => {
    expect(slugifyColumnKey("Date Of Commencement")).toBe("dateOfCommencement");
  });

  it("treats punctuation as a word separator", () => {
    expect(slugifyColumnKey("Policy No.")).toBe("policyNo");
  });

  it("treats numbers as part of a word, not a separator", () => {
    expect(slugifyColumnKey("RC Book 2")).toBe("rcBook2");
  });

  it("trims leading and trailing whitespace before slugifying", () => {
    expect(slugifyColumnKey("  Expiry Date  ")).toBe("expiryDate");
  });

  it("collapses runs of separators into a single word boundary", () => {
    expect(slugifyColumnKey("Reg. / Renewal Date")).toBe("regRenewalDate");
  });

  it("returns an empty string when the label has no alphanumeric content", () => {
    expect(slugifyColumnKey("---")).toBe("");
  });

  it("returns an empty string for a blank label", () => {
    expect(slugifyColumnKey("   ")).toBe("");
  });
});
