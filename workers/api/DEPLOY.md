# Part 1 · Accounts

Use a new D1 database named feathermeals-accounts bound as DB, separate from meals.
Set its UUID in wrangler.toml. Run from workers/api after approval.

1. Register a Google web OAuth client with callback https://api.feathermeals.com/google
   and configure GOOGLE_CLIENT_ID. Set GOOGLE_SECRET using Wrangler secrets.
2. Create a managed Turnstile widget for feathermeals.com. Set TURNSTILE_SITE_KEY
   and secret TURNSTILE_SECRET. Verify the feathermeals.com sender on Resend and
   set secret EMAIL_KEY. The mail function isolates this provider.
3. Apply schema.sql with wrangler d1 execute feathermeals-accounts --remote --file schema.sql.
   Run wrangler deploy for api.feathermeals.com before releasing the static files.
   Do not enable request body or query logging. Test both sign-in methods, sign-out,
   recovery from another browser and deletion with test accounts before launch.
4. For local checks install miniflare@3.20250718.3 in a temporary directory.
   Set NODE_PATH to its node_modules and run node test.cjs. All providers are mocked.

Private autosaves use session and origin checks, not interactive posting challenges.
Workspaces are browser snapshots with a 1 MB request limit. Restore from Account.
Sign out on shared devices. Deletion cannot clear other devices' local storage.
