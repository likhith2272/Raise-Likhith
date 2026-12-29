# Automatic cloud sync for raise Likhith

## Before enabling sync

1. Open the tracker in the Chrome profile and at the address that already shows your history. For this project that may be http://127.0.0.1:5501/index.html. A new Vercel URL, localhost instead of 127.0.0.1, or another port has separate browser storage.
2. In **Profile → Export backup**, download the JSON and keep it outside the project. Check that the file has your expected activities, records and journal entries. Keep the original browser data until recovery is verified.
3. Open the updated app on that same address. Close other tracker tabs, then reload twice if it still shows the older manual cloud controls.

## Supabase Free setup

1. Sign in at [Supabase](https://supabase.com/dashboard). Use a Free organization. Create a project named raise-likhith, generate a strong database password, save it privately, and select a nearby region. If you already have a manual tracker backup, use the **same project and account**. No paid add-ons, custom SMTP, card, or external scheduler are needed for this personal setup.
2. Open **SQL Editor → New query**. Copy the entire contents of [supabase.sql](supabase.sql), paste and run it. This creates the sync tables and RPC, enables Row Level Security, and keeps any old manual snapshot read-only. Run it only in your tracker project. The script can be rerun. Leave the Data API enabled for the public schema.
3. In **Authentication → Providers** (or **Sign In / Providers**) enable Email, allow sign-ups for your first account, and keep email confirmation enabled. Under **Authentication → URL Configuration**, set Site URL to your stable HTTPS Vercel URL, or http://127.0.0.1:5501 while developing locally. Add your other exact app URL to Redirect URLs if needed. Use a URL you control.
4. This app already includes the project URL and public key in defaultCloud in app.js. Only if changing projects, from **Connect** copy the project URL (https://YOUR-REF.supabase.co) and the **publishable key** (sb_publishable_...). Never enter a database password, secret key, or service-role key into this app.
5. Open **Profile → Cloud settings** in the original tracker. Leave **Connection settings** collapsed unless changing projects. Create an account with the email belonging to your Supabase organization team and a unique password of at least eight characters. The built-in email service only sends to project team addresses and is rate limited. Confirm the email and return to the original tracker to **Sign in**. Existing users should sign in directly. For personal use, disable new sign-ups after creating your account.
6. Export JSON if you have not already done so. Choose **Enable automatic sync** and confirm the account. Wait for **Synced** and the last cloud backup timestamp. Untouched sample data waits for the first change if the cloud is also empty. A pending, offline or conflict message means the latest changes are not yet confirmed.
7. In a different browser profile or on another device, open **Profile ? Cloud settings**, sign in and enable automatic sync without editing the starter activities. Check an old activity, journal entry and monthly report before clearing anything. Keep a separate JSON copy.
8. For Vercel Hobby, deploy this folder as a static personal project with the Other preset, no build or install commands, and the root output folder. Keep sync.js and the updated sw.js in the deployment. No environment variables or backend functions are required. Sign in and enable sync on Vercel after syncing the original browser. Set the final Site URL in Supabase.

## Sync and recovery

- Changes save locally first. Sync runs shortly after saves, on reconnect, on focus, and every two minutes while visible. Reopen the tracker to send pending changes after closing it. Never clear browser data with unsynced changes. A different origin must be linked separately.
- Activity definitions, order, records, journal entries, profile fields, photo and settings sync. Reports and streaks are computed locally. Notification receipts, login sessions and permission choices remain device-specific. Browser storage contains private data. Signing out leaves local records available. Use a separate browser profile for another account.
- Changes to separate entries merge. Concurrent edits to the same entry pause sync. Open Cloud settings, download both JSON files (allow multiple downloads if prompted), inspect them and choose which side wins for the listed conflicts. Other independent changes still merge. If a stale revision is rejected, use Sync now. An expired session may require signing out and signing in again.
- **Recovery versions** downloads JSON for the selected revision. The old manual backup is also downloadable if present. To restore locally, export current JSON, pause sync, then use **Profile → Import backup**. Imports replace local state and pause sync. Verify the result before re-enabling. Re-enabling merges with cloud data, so absent records do not delete cloud entries. Use Keep device edits for conflicts you intend to restore.
- The database retains up to 30 recent revisions per user using reverse changes, with an 8 MiB undo budget plus the newest change if oversized. Frequent saves can shorten the recovery window. This is not a separate disaster-recovery service. Keep dated JSON exports offline. Monitor database and egress usage in the Supabase dashboard. Free projects may pause after a week of inactivity. Resume a paused project in the dashboard, then use Sync now.
- If the browser reports full storage, export JSON immediately. The app uses localStorage for your tracker and IndexedDB for a sync baseline. The cloud cannot increase the browser's local quota.

## Verification

Run `node --test tests/*.test.cjs` on Node 22. Optional integration checks use @electric-sql/pglite and fake-indexeddb installed outside the site and on NODE_PATH. Run `node tests/supabase.integration.cjs` and `node tests/sync.integration.cjs`. They simulate Supabase Auth identity and RPC transport against local PostgreSQL. No credentials are needed.

[Supabase Free limits](https://supabase.com/pricing) · [Default email restrictions](https://supabase.com/docs/guides/auth/auth-smtp) · [API keys](https://supabase.com/docs/guides/getting-started/api-keys) · [Email sign-in](https://supabase.com/docs/guides/auth/passwords) · [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)
