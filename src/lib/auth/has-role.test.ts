import { describe, expect, it } from "vitest";
import { hasRole } from "./has-role";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

describe("hasRole", () => {
  it("returns false when the profile is null", () => {
    expect(hasRole(null, [USER_ROLE_ADMIN])).toBe(false);
  });

  it("returns true when the profile's role is in the allowed list", () => {
    expect(hasRole({ id: "u1", role: USER_ROLE_ADMIN }, [USER_ROLE_ADMIN, USER_ROLE_USER])).toBe(true);
  });

  it("returns false when the profile's role is not in the allowed list", () => {
    expect(hasRole({ id: "u1", role: USER_ROLE_OTHER }, [USER_ROLE_ADMIN, USER_ROLE_USER])).toBe(false);
  });
});
