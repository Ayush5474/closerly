/** Turns a Supabase / Postgres error into a message we can show to the user. */
export function errorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    const msg = error.message;
    if (msg === "Invalid login credentials") return "Wrong email or password.";
    if (msg.includes("User already registered"))
      return "An account with this email already exists. Please log in.";
    if (msg.toLowerCase().includes("failed to fetch"))
      return "Can't reach the server. Check your internet connection.";
    return msg;
  }
  return fallback;
}
