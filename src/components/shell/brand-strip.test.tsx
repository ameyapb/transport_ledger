import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrandStrip } from "./brand-strip";

const mockPathname = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
}));

describe("BrandStrip", () => {
  it("renders the MANIFEST wordmark and LEDGER badge", () => {
    mockPathname.mockReturnValue("/dashboard");
    render(<BrandStrip />);

    expect(screen.getByText("MANIFEST")).toBeInTheDocument();
    expect(screen.getByText("LEDGER")).toBeInTheDocument();
  });

  it("shows the current page title for a known nav route", () => {
    mockPathname.mockReturnValue("/entries");
    render(<BrandStrip />);

    expect(screen.getByText("Entries")).toBeInTheDocument();
  });

  it("shows the Settings title on the settings route", () => {
    mockPathname.mockReturnValue("/settings");
    render(<BrandStrip />);

    expect(screen.getByText("Settings")).toBeInTheDocument();
  });

  it("omits the page title for an unrecognized route", () => {
    mockPathname.mockReturnValue("/not-a-real-page");
    render(<BrandStrip />);

    expect(screen.getByText("MANIFEST")).toBeInTheDocument();
    expect(screen.queryByText(/dashboard|entries|settings/i)).not.toBeInTheDocument();
  });
});
