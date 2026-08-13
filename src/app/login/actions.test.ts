import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSignInWithPassword = vi.fn();
const mockRedirect = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { signInWithPassword: mockSignInWithPassword },
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

describe("signIn", () => {
  beforeEach(() => {
    mockSignInWithPassword.mockReset();
    mockRedirect.mockReset();
  });

  it("returns a validation error when email or password is missing", async () => {
    const { signIn } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "");
    formData.set("password", "");

    const result = await signIn(formData);

    expect(result).toEqual({ error: "Enter both email and password." });
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
  });

  it("returns an error when Supabase rejects the credentials", async () => {
    mockSignInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });
    const { signIn } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "admin@transportledger.test");
    formData.set("password", "wrong-password");

    const result = await signIn(formData);

    expect(result).toEqual({ error: "Invalid email or password." });
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects to /entries on successful sign-in", async () => {
    mockSignInWithPassword.mockResolvedValue({ error: null });
    const { signIn } = await import("./actions");
    const formData = new FormData();
    formData.set("email", "admin@transportledger.test");
    formData.set("password", "correct-password");

    await signIn(formData);

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "admin@transportledger.test",
      password: "correct-password",
    });
    expect(mockRedirect).toHaveBeenCalledWith("/entries");
  });
});
