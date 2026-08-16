import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DocumentStatusSummary } from "./document-status-summary";

describe("DocumentStatusSummary", () => {
  it("renders all three counts with their labels", () => {
    render(<DocumentStatusSummary expiredCount={9} warningCount={5} okCount={29} />);

    expect(screen.getByText("9")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
    expect(screen.getByText(/renewing/i)).toBeInTheDocument();
    expect(screen.getByText(/current/i)).toBeInTheDocument();
  });

  it("renders zero counts without hiding any tile", () => {
    render(<DocumentStatusSummary expiredCount={0} warningCount={0} okCount={6} />);
    expect(screen.getAllByText("0")).toHaveLength(2);
  });
});
