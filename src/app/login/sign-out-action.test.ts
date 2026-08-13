import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSignOut = vi.fn();
const mockRedirect = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { signOut: mockSignOut },
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

describe("signOut", () => {
  beforeEach(() => {
    mockSignOut.mockReset();
    mockRedirect.mockReset();
  });

  it("clears the session and redirects to /login", async () => {
    mockSignOut.mockResolvedValue({ error: null });
    const { signOut } = await import("./sign-out-action");

    await signOut();

    expect(mockSignOut).toHaveBeenCalled();
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
