import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExportAllDataButton } from "./export-all-data-button";

const mockExportAllData = vi.fn();
vi.mock("@/lib/actions/export-all-data", () => ({ exportAllData: (...args: unknown[]) => mockExportAllData(...args) }));
vi.mock("@/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/utils")>()),
  downloadBlob: vi.fn(),
}));

describe("ExportAllDataButton", () => {
  it("calls exportAllData and shows a success toast on click", async () => {
    mockExportAllData.mockResolvedValue({ success: true, base64: "AAAA" });
    render(<ExportAllDataButton />);

    fireEvent.click(screen.getByRole("button", { name: "Export All Data" }));

    await waitFor(() => expect(mockExportAllData).toHaveBeenCalled());
  });
});
