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
