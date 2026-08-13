export const USER_ROLE_ADMIN = "admin";
export const USER_ROLE_USER = "user";
export const USER_ROLE_OTHER = "other";

export const USER_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER, USER_ROLE_OTHER] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type CurrentProfile = {
  id: string;
  role: UserRole;
};

export const PROFILES_TABLE = "profiles";

export const LOGIN_PATH = "/login";
export const DEFAULT_AUTHENTICATED_PATH = "/entries";

export const LOGIN_ERROR_INVALID_CREDENTIALS = "Invalid email or password.";
export const LOGIN_ERROR_MISSING_FIELDS = "Enter both email and password.";
