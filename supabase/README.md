# Supabase migration

The initial schema migration is in `migrations/20261205220000_initial_schema.sql`.

The owner-only administrator rule is in `migrations/20261205230000_admin_only_bootstrap.sql`.

## Apply the baseline

1. Open the Supabase project dashboard for project `ehyyemuqestmivczfkel`.
2. Open **SQL Editor** and create a new query.
3. Copy the complete contents of the migration file from this branch and run it.
4. Confirm the query completes without errors.
5. Run the complete SQL in `migrations/20261205230000_admin_only_bootstrap.sql` as a second query. This makes `yujiohh123@gmail.com` the only administrator and demotes any other app user to the regular-user role.
6. In **Table Editor**, verify that all 26 application tables exist.

The migration creates the application schema, indexes, update timestamps, auth-user bootstrap trigger, initial RLS rules, and 18 foreign-key constraints. It does not import Base44 records, migrate existing passwords/sessions, or switch the running application to Supabase. The migration plan is intentionally **not to import any existing player accounts or player data**. The only legacy identity to provision as administrator is `yujiohh123@gmail.com`; create/sign in that account through Supabase Auth, then the owner-only migration assigns its admin role. All other people will register as new users after cutover.

## Security model in this baseline

- Raw game-state tables are private by default. They can contain hidden roles, secret answers, private hands, and team-only chat.
- Published active challenges are readable by anonymous and authenticated visitors.
- Users can read their own linked application-user record.
- Administrative access is based on the server-managed `app_users.role` field, not user-editable auth metadata. Only `yujiohh123@gmail.com` is assigned the admin role by the owner-only migration and auth-user trigger.
- Realtime publication is intentionally not enabled for raw game tables. Add sanitized broadcasts/views only after reviewing each payload.

## Important compatibility note

Legacy Base44 IDs are stored as text so an import can preserve identifiers. The auth link is kept separately in `app_users.auth_user_id`. During the account migration, map each legacy user ID to its Supabase Auth UUID without changing existing foreign-key identifiers in game records.

Do not put a Supabase service-role/secret key in this repository or in any `VITE_*` variable. Use the publishable key in browser code; keep server secrets in Cloudflare Pages secrets.

## Application connection bootstrap (migration phase 2)

The application now includes a Supabase JS client and request middleware:

- `src/lib/supabase-client.js` creates a browser singleton and a request-scoped server client.
- `src/lib/supabase-middleware.js` forwards the browser's Supabase access token, verifies it with `auth.getUser()`, and exposes a request-scoped client to server functions.
- Server database requests use the visitor JWT and the publishable key. RLS is the authorization boundary; the service-role key is deliberately not used.

Configure these **build-time public variables** in Cloudflare Pages for the migration branch:

- `VITE_SUPABASE_URL=https://ehyyemuqestmivczfkel.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY=<your current publishable key>`

Both values are public browser configuration. Never add a service-role/secret key to either variable or to Git.

This bootstrap is additive: the existing Base44 middleware, authentication provider, and Base44-backed server functions remain active until each feature is ported and tested. Do not switch the global middleware or remove the Base44 Vite plugin yet.

A server function being ported should explicitly include both middlewares, in this order:

```js
import { createServerFn } from "@tanstack/react-start";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";

export const example = createServerFn({ method: "POST" })
  .middleware([supabaseMiddleware, requireSupabaseUser])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("player_profiles")
      .select("id, display_name, xp, level")
      .eq("user_id", context.user.id)
      .maybeSingle();

    if (error) throw error;
    return data;
  });
```

Do not copy this example into production without matching the app's identity mapping: legacy Base44 user IDs are text, while Supabase Auth user IDs are UUIDs. The profile migration must resolve that mapping before applying user-owned filters.

## Supabase Auth setup for the next cutover stage

Before switching the existing auth UI:

1. In Supabase **Authentication → URL Configuration**, set the production Site URL and add the deployed Pages URL plus local development URL to Redirect URLs.
2. In **Authentication → Providers**, enable Email. Configure email confirmation and an OTP email template that sends a 6-digit code; the current registration screen must be ported to Supabase's `verifyOtp({ type: "signup" })` flow before cutover.
3. Enable Google only after its OAuth client and callback URL are configured in both Google Cloud and Supabase. The helper redirects back to the existing `/login` route.
4. Configure the desired TOTP policy in **Authentication → Multi-Factor Authentication**. TOTP helper methods are present. SMS MFA additionally requires a supported phone/SMS provider and project configuration; it is not enabled by this code alone.
5. Keep the existing Base44 auth UI/provider active until login, registration, email confirmation, OAuth, recovery, MFA enrollment/challenge, logout, and protected-route behavior have all been ported and tested.

The staged files `src/lib/SupabaseAuthContext.jsx` and `src/lib/supabase-auth.js` are not wired into the root provider or existing auth pages yet. This is intentional: changing the provider before all auth entry points are migrated would lock out existing users.


## Verified-owner hardening and first profile slice

The next additive migration is `migrations/20261205240000_supabase_auth_and_profile_security.sql`.

Apply it after the first two migrations. It:
- makes the admin predicate require both the server-managed `app_users.role='admin'` and the verified canonical owner email;
- synchronizes the owner role when Supabase confirms or changes an Auth email;
- reconciles already-created Auth users;
- adds own-row RLS for player profiles and read-only own match history;
- limits client profile writes to `display_name`, `avatar_url`, and `last_seen_at`, while XP, levels, match statistics, streaks, and achievements remain server-managed.

The additive server-function slice is in `src/lib/supabase-profile-fns.js`:
- `claimSupabaseOwner`
- `getMySupabaseProfile`
- `updateMySupabaseProfile`

These functions explicitly use the Supabase request middleware and visitor JWT. They are **not wired into the current root provider, profile page, or admin route yet**. The Base44-backed versions remain active until the rest of the game, room, party, squad, AI, and admin server operations have equivalent Supabase implementations and tests. Do not switch the root auth provider as part of this partial slice.

The profile functions assume the new Supabase identity UUID is the owner key in `player_profiles.user_id`; no Base44 identity mapping or historical data import is performed.

- `src/lib/SupabaseAuthContext.jsx` now resolves a Supabase session into the app-facing user shape by reading the caller's own `app_users` and `player_profiles` rows. It never trusts auth metadata for the admin role. This provider remains staged and is not yet mounted by `src/routes/__root.jsx`.


## Server-side privileged database foundation

`src/lib/supabase-admin.server.js` provides a server-only Supabase client factory for the staged game-data port.

- It reads `SUPABASE_SECRET_KEY` from the Cloudflare Workers runtime binding (`cloudflare:workers`), at function-call time.
- It uses the public project URL but never reads or exposes the secret through a `VITE_*` variable.
- It creates a non-persistent client; it does not reuse a visitor session.
- The secret key bypasses RLS. **Do not call this factory until the server handler has authenticated the caller and checked room membership, role, ownership, and action-specific permissions.** Do not return raw rows containing private game state to clients.

The current auth bootstrap creates `app_users.id = auth.users.id::text`, and the profile migration keys new `player_profiles.user_id` values to that same UUID string. This is the canonical app identity for newly registered Supabase users. Keep the separate `auth_user_id` relation for verified authentication; do not trust a client-supplied user ID.

This is only the privileged client foundation. Existing Base44 server functions and the global Base44 auth provider remain active. No game function has been switched, and no production cutover is implied by this file.


## Base44 Entity compatibility surface (staged)

`src/lib/supabase-entity-adapter.server.js` maps all 26 legacy entity names to Supabase tables and implements the methods used by current server functions: `filter`, `list`, `get`, `create`, `update`, `delete`, `bulkCreate`, `bulkUpdate`, and `deleteMany`. It supports the filter operators found in the app, including `$in` and scalar comparisons.

The adapter requires a context produced by `supabaseMiddleware` followed by `requireSupabaseUser`, and verifies that the application identity is linked to the verified Auth UUID. It still bypasses RLS internally. This identity gate is not permission to perform arbitrary entity operations: every server function must preserve its ownership, room membership, host/referee/admin checks and sanitize its response.

**Not yet wired:** game, party, squad, bot, referee, saboteur, chat, profile, and admin functions still use Base44. Do not replace their `db(context)` helpers wholesale until each route has been ported and its authorization and response shape reviewed. The global auth provider remains unchanged.

## Current room/game migration boundary (verified on 2026-12-06)

The Supabase room/game layer is still an additive staging area, not the active gameplay backend.

### Supabase functions that currently exist

- `src/lib/supabase-room-fns.js`
  - `getSupabaseRoomLobby`: authenticated room-member snapshot with an explicit public player/room projection.
  - `findSupabaseActiveRoom`: finds a recent waiting/playing room for the verified caller.
- `src/lib/supabase-chat-fns.js`
  - Room chat and party chat list/send functions.
  - Human membership checks exclude bot seats where the legacy data may have a null `is_bot` value.
- `src/lib/supabase-profile-fns.js`
  - Own-profile read/update, owner claim, and synchronization of profile changes to the canonical `app_users` identity and that player's seats in waiting rooms.

### Still Base44-backed

The active game route `src/routes/_authed/room.$roomId.jsx` still imports room actions from `game-fns.js`, `bot-fns.js`, and `referee-fns.js`; its live state hook `src/components/game/useRoomState.js` still uses the Base44 client and `getRoomState`. The active room chat component `src/components/game/RoomChat.jsx` still imports `listMessages` and `sendMessage` from `chat-fns.js`.

The core room engine currently contains the following Base44 operations with no equivalent Supabase gameplay implementation wired into the route: room creation/join/leave, team movement/captain assignment, team randomization, challenge preparation/start, answer submission, power usage, round advancement, match finalization/results/progression, bot lifecycle, and referee actions. Party gameplay is also still in `party-fns.js`.

### Required safe cutover order

1. Port room reads/state first, including the complete sanitized state contract used by lobby, round, referee, and results views. Preserve hidden-role and answer secrecy.
2. Port room mutations as a coordinated server-side set: create/join/leave, host/team management, bot/referee operations, start, submissions, powers, round progression, and match completion. Preserve the existing rules and scoring behavior.
3. Port room chat and replace the active chat caller only after membership, team scope, message shape, and finished-room read-only behavior match.
4. Port party gameplay and its chat separately; do not conflate party rooms with standard rooms.
5. Run behavior and authorization tests for both ordinary players and administrators before changing the root auth provider or removing Base44 dependencies.

**Important product rule:** admin access to question/game management tables is for administrators to inspect and manage content and monitor games. It is not a player-access gate. A normal authenticated player must still be able to create/join/play an available game under the room's normal membership and game rules. Do not require admin privileges to read or play an available challenge.

No gameplay cutover is performed by this documentation update. The Base44 route/provider remain active until the coordinated implementation above is complete.

