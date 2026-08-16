import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renders the warning variant with a class distinct from the default/primary variant", () => {
    render(<Badge variant="warning">Warning</Badge>);
    const badge = screen.getByText("Warning");
    expect(badge.className).toContain("bg-warning/20");
    expect(badge.className).toContain("text-warning");
    expect(badge.className).not.toContain("bg-primary");
  });

  it("renders the ok variant with a class distinct from both warning and expired", () => {
    render(<Badge variant="ok">OK</Badge>);
    const badge = screen.getByText("OK");
    expect(badge.className).toContain("bg-ok/15");
    expect(badge.className).toContain("text-ok");
  });

  it("renders the expired variant unchanged (destructive-based)", () => {
    render(<Badge variant="expired">Expired</Badge>);
    const badge = screen.getByText("Expired");
    expect(badge.className).toContain("bg-destructive/20");
    expect(badge.className).toContain("text-destructive");
  });
});
