import { useMeQuery } from "../api/api";

/** The signed-in user, or null. `checking` is true until the first answer. */
export function useSession() {
  const { data, isLoading, isError, error } = useMeQuery();
  const signedOut = isError && error?.status === 401;
  return {
    user: data ?? null,
    // "Checking" means no answer has arrived yet. RTK keeps the last error
    // while it refetches, so a refetch after a 401 does not count as checking
    // and guarded pages (with their form state) stay mounted.
    checking: isLoading && !error,
    // A network failure is not the same as being signed out.
    unreachable: isError && !signedOut,
  };
}

/** Only allow same-site relative paths as a post-login destination. */
export function safeNext(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/reports";
  }
  return value;
}
