import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocumentAlertBanner } from "./document-alert-banner";
import { DOCUMENT_ALERT_DISMISSED_STORAGE_KEY } from "@/lib/constants/documents-ui";

describe("DocumentAlertBanner", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    cleanup();
  });

  it("renders nothing when both counts are zero", () => {
    const { container } = render(<DocumentAlertBanner expiredCount={0} warningCount={0} warnDays={30} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders the copy template and a View Documents link when counts are non-zero", () => {
    render(<DocumentAlertBanner expiredCount={2} warningCount={3} warnDays={30} />);

    expect(screen.getByText(/2 expired/i)).toBeInTheDocument();
    expect(screen.getByText(/3 renewing within 30 days/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view documents/i })).toHaveAttribute("href", "/documents");
  });

  it("hides the banner after Dismiss is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));

    expect(screen.queryByText(/2 expired/i)).not.toBeInTheDocument();
  });

  it("stays hidden across a remount with the same dismissed counts", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    unmount();

    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    expect(screen.queryByText(/2 expired/i)).not.toBeInTheDocument();
  });

  it("reappears after remount when the counts changed since dismissal", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    unmount();

    render(<DocumentAlertBanner expiredCount={3} warningCount={0} warnDays={30} />);

    expect(screen.getByText(/3 expired/i)).toBeInTheDocument();
  });

  it("writes the dismissed pair to sessionStorage under the documented key", async () => {
    const user = userEvent.setup();
    render(<DocumentAlertBanner expiredCount={1} warningCount={4} warnDays={15} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));

    expect(window.sessionStorage.getItem(DOCUMENT_ALERT_DISMISSED_STORAGE_KEY)).toBe(
      JSON.stringify({ expiredCount: 1, warningCount: 4 }),
    );
  });

  it("renders with destructive styling when expiredCount is greater than zero", () => {
    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);
    const banner = screen.getByText(/expired/i).closest("div[class*='border-b']");
    expect(banner?.className).toContain("bg-destructive/10");
  });

  it("renders with warning styling when expiredCount is zero and only warnings exist", () => {
    render(<DocumentAlertBanner expiredCount={0} warningCount={5} warnDays={30} />);
    const banner = screen.getByText(/renewing/i).closest("div[class*='border-b']");
    expect(banner?.className).toContain("bg-warning/10");
    expect(banner?.className).not.toContain("bg-destructive");
  });
});
