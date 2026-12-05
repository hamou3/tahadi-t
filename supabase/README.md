# Supabase migration

The initial schema migration is in `migrations/20261205220000_initial_schema.sql`.

## Apply the baseline

1. Open the Supabase project dashboard for project `ehyyemuqestmivczfkel`.
2. Open **SQL Editor** and create a new query.
3. Copy the complete contents of the migration file from this branch and run it.
4. Confirm the query completes without errors.
5. In **Table Editor**, verify that all 26 application tables exist.

The migration creates the application schema, indexes, update timestamps, auth-user bootstrap trigger, initial RLS rules, and 18 foreign-key constraints. It does not import Base44 records, migrate existing passwords/sessions, or switch the running application to Supabase.

## Security model in this baseline

- Raw game-state tables are private by default. They can contain hidden roles, secret answers, private hands, and team-only chat.
- Published active challenges are readable by anonymous and authenticated visitors.
- Users can read their own linked application-user record.
- Administrative access is based on the server-managed `app_users.role` field, not user-editable auth metadata.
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
