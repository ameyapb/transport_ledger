import { describe, expect, it } from "vitest";
import { DOCUMENT_STATUS_BADGE_VARIANT, formatDocumentAlertBannerCopy } from "./documents-ui";

describe("DOCUMENT_STATUS_BADGE_VARIANT", () => {
  it("maps every non-none status to a distinct visible badge variant", () => {
    expect(DOCUMENT_STATUS_BADGE_VARIANT.expired).toBe("expired");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.warning).toBe("warning");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.ok).toBe("ok");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.none).toBeUndefined();
  });

  it("has three distinct non-undefined variants (no accidental collision)", () => {
    const variants = [
      DOCUMENT_STATUS_BADGE_VARIANT.expired,
      DOCUMENT_STATUS_BADGE_VARIANT.warning,
      DOCUMENT_STATUS_BADGE_VARIANT.ok,
    ];
    expect(new Set(variants).size).toBe(3);
  });
});

describe("formatDocumentAlertBannerCopy", () => {
  it("uses expired-forward copy when expiredCount is greater than zero", () => {
    expect(formatDocumentAlertBannerCopy(2, 3, 30)).toBe(
      "2 expired, 3 renewing within 30 days, vehicle documents and insurance need attention",
    );
  });

  it("uses warning-only copy when expiredCount is zero and warningCount is greater than zero", () => {
    expect(formatDocumentAlertBannerCopy(0, 5, 30)).toBe(
      "5 renewing within 30 days, vehicle documents and insurance need attention",
    );
  });
});
