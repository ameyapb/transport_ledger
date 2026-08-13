import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPageClient } from "./settings-page-client";

describe("SettingsPageClient", () => {
  it("shows the Toll-Eligible Locations tab's values by default", () => {
    render(
      <SettingsPageClient
        tollEligibleLocations={[{ id: "1", value: "IOCL MUMBAI" }]}
        tollEligibleTenders={[]}
        products={[]}
        loadingPartyNames={[]}
        drivers={[]}
        canManage
      />,
    );

    expect(screen.getByText("IOCL MUMBAI")).toBeInTheDocument();
  });

  it("switches to the Products tab's values on click", async () => {
    const user = userEvent.setup();
    render(
      <SettingsPageClient
        tollEligibleLocations={[]}
        tollEligibleTenders={[]}
        products={[{ id: "1", value: "Diesel" }]}
        loadingPartyNames={[]}
        drivers={[]}
        canManage
      />,
    );

    await user.click(screen.getByRole("tab", { name: "Products" }));

    expect(screen.getByText("Diesel")).toBeInTheDocument();
  });

  it("switches to the Drivers tab's values on click", async () => {
    const user = userEvent.setup();
    render(
      <SettingsPageClient
        tollEligibleLocations={[]}
        tollEligibleTenders={[]}
        products={[]}
        loadingPartyNames={[]}
        drivers={[{ id: "1", value: "RAM SHARMA" }]}
        canManage
      />,
    );

    await user.click(screen.getByRole("tab", { name: "Drivers" }));

    expect(screen.getByText("RAM SHARMA")).toBeInTheDocument();
  });
});
