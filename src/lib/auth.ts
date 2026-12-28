export function safeNextPath(
  value: string | null | undefined,
  fallback = "/cortex",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const parsed = new URL(value, "https://cortex.local");
    if (parsed.origin !== "https://cortex.local") return fallback;
    if (parsed.pathname === "/login" || parsed.pathname === "/register") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "Invalid login credentials": "The email or password is incorrect.",
  "Email not confirmed":
    "Please confirm your email address using the link we sent before signing in.",
  "User already registered":
    "An account already exists with this email address. Sign in instead.",
  "Password should be at least 6 characters":
    "Use a password with at least 8 characters, including upper and lower case letters and a number.",
  "Email rate limit exceeded":
    "Too many email attempts. Wait a moment and try again.",
};

export function friendlyAuthError(message: string): string {
  return AUTH_ERROR_MESSAGES[message] ?? message;
}
