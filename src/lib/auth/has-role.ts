import type { CurrentProfile, UserRole } from "@/lib/constants/auth";

export function hasRole(
  profile: CurrentProfile | null,
  allowedRoles: readonly UserRole[],
): boolean {
  if (!profile) {
    return false;
  }

  return allowedRoles.includes(profile.role);
}
