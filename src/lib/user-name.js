/**
 * The name shown for a signed-in account: the name the player picked when
 * registering, then the provider name (Google), then the given fallback.
 */
export function displayName(user, fallback = "لاعب") {
  const name = String(user?.display_name || user?.full_name || "").trim();
  return name || fallback;
}