import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { displayName } from "@/lib/user-name";

// The single record that says who owns this app. Once written it is never
// rewritten, so deleting an account or creating a new one can never hand the
// dashboard to someone else.
const OWNER_KEY = "site-owner";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

async function loadOwner(database) {
  const rows = asList(await database.entities.SiteSettings.filter({ key: OWNER_KEY }));
  if (!rows.length) return null;
  // If two visitors ever raced on the very first sign-in, the oldest record wins.
  return [...rows].sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)))[0];
}

function matchesOwner(owner, user) {
  if (!owner) return false;
  if (owner.owner_user_id && owner.owner_user_id === user.id) return true;
  // Same verified email signing in again (for example after a re-registration).
  const ownerEmail = String(owner.owner_email || "").trim().toLowerCase();
  return !!ownerEmail && ownerEmail === String(user.email || "").trim().toLowerCase();
}

// بوابة الخادم للوظائف الإدارية: هل هذا المستخدم هو مالك الموقع؟
export async function isOwnerUser(database, user) {
  const owner = await loadOwner(database);
  if (!owner) return user?.role === "admin";
  return matchesOwner(owner, user);
}

/**
 * Called once per session from the signed-in area. The first account that signs
 * in becomes the owner and keeps the admin role; every account after it is left
 * as a regular player. Never accepts a role or a user id from the caller.
 */
export const claimOwner = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = context.getBase44().asServiceRole;

    let owner = await loadOwner(database);
    if (!owner) {
      await database.entities.SiteSettings.create({
        key: OWNER_KEY,
        owner_user_id: context.user.id,
        owner_email: context.user.email || "",
        owner_name: displayName(context.user, ""),
        claimed_at: new Date().toISOString(),
      });
      owner = await loadOwner(database);
    }

    const isOwner = matchesOwner(owner, context.user);
    let role = context.user.role;

    if (isOwner && role !== "admin") {
      await database.entities.User.update(context.user.id, { role: "admin" });
      role = "admin";
    }

    return { isOwner, role };
  });