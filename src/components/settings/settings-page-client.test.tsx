import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPageClient } from "./settings-page-client";

describe("SettingsPageClient", () => {
  it("shows the Products tab's values by default", () => {
    render(
      <SettingsPageClient
        products={[{ id: "1", value: "Diesel" }]}
        loadingPartyNames={[]}
        drivers={[]}
        canManage
      />,
    );

    expect(screen.getByText("Diesel")).toBeInTheDocument();
  });

  it("switches to the Loading Party Names tab's values on click", async () => {
    const user = userEvent.setup();
    render(
      <SettingsPageClient
        products={[]}
        loadingPartyNames={[{ id: "1", value: "PARTY A" }]}
        drivers={[]}
        canManage
      />,
    );

    await user.click(screen.getByRole("tab", { name: "Loading Party Names" }));

    expect(screen.getByText("PARTY A")).toBeInTheDocument();
  });

  it("switches to the Drivers tab's values on click", async () => {
    const user = userEvent.setup();
    render(
      <SettingsPageClient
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
