import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_USER } from "@/lib/constants/auth";

const mockGetDocPartitionsWithData = vi.fn();
vi.mock("@/lib/supabase/queries/documents", () => ({
  getDocPartitionsWithData: () => mockGetDocPartitionsWithData(),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/add-doc-partition", () => ({
  addDocPartition: vi.fn().mockResolvedValue({ success: true, partitionId: "new-p" }),
}));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: vi.fn().mockResolvedValue({ success: true, rowId: "new" }) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn().mockResolvedValue({ success: true, columnId: "new" }) }));
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe("DocumentsPage", () => {
  beforeEach(() => {
    mockGetDocPartitionsWithData.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockGetDocPartitionsWithData.mockResolvedValue({
      partitions: [
        {
          id: "p1",
          name: "Vehicle Documents",
          sortOrder: 1,
          ageColumn: "regDate",
          columns: [{ id: "c1", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 }],
          rows: [{ id: "r1", values: { registrationNo: "MH04KF8754" }, ignoreAge: false }],
        },
      ],
      warnDays: 30,
    });
  });

  it(
    "renders the fetched partition's data",
    async () => {
      const { default: DocumentsPage } = await import("./page");
      render(await DocumentsPage());

      expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
    },
    15000,
  );

  it(
    "renders editable cells for a 'user' role",
    async () => {
      const { default: DocumentsPage } = await import("./page");
      render(await DocumentsPage());
      const user = userEvent.setup();

      await user.click(screen.getByText("MH04KF8754"));

      expect(screen.getByDisplayValue("MH04KF8754")).toBeInTheDocument();
    },
    15000,
  );
});
