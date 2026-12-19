/** Turns raw Supabase/Postgres errors into something a normal person can act on. */
export function friendlyError(
  message: string | null | undefined,
  fallback = "Something went wrong. Please try again."
): string {
  if (!message) return fallback;
  const m = message.toLowerCase();

  if (m.includes("row-level security") || m.includes("permission denied")) {
    return "You don't have permission to do that.";
  }
  if (
    m.includes("failed to fetch") ||
    m.includes("networkerror") ||
    m.includes("network request failed")
  ) {
    return "Can't reach the server. Check your internet connection and try again.";
  }
  if (m.includes("jwt") || m.includes("not authenticated") || m.includes("refresh token")) {
    return "Your session has expired. Please sign in again.";
  }
  if (m.includes("check constraint") || m.includes("violates check")) {
    return "That text is empty or too long. Please adjust it and try again.";
  }
  return fallback;
}