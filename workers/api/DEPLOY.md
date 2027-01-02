# Part 1 · Accounts

Use a new D1 database named feathermeals-accounts bound as DB, separate from meals.
Set its UUID in wrangler.toml. Run from workers/api after approval.

1. Register a Google web OAuth client with callback https://api.feathermeals.com/google
   and configure GOOGLE_CLIENT_ID. Set GOOGLE_SECRET using Wrangler secrets.
2. Create a managed Turnstile widget for feathermeals.com. Set TURNSTILE_SITE_KEY
   and secret TURNSTILE_SECRET. Use Resend for transactional mail. Add feathermeals.com
   under Domains. Copy the exact DKIM TXT record (resend._domainkey), SPF TXT
   and MX records for the send subdomain from Resend into Cloudflare DNS.
   Keep existing inbound MX records. Check DMARC at _dmarc and verify domain
   status before sending from hello@feathermeals.com. Create a sending-only
   key for this domain and run wrangler secret put RESEND_API_KEY.
   Google consent requires openid and email. Register https://feathermeals.com
   as the web origin and publish the consent screen after testing.
3. Apply schema.sql with wrangler d1 execute feathermeals-accounts --remote --file schema.sql.
   Run wrangler deploy for api.feathermeals.com before releasing the static files.
   Do not enable request body or query logging. Test both sign-in methods, sign-out,
   recovery from another browser and deletion with test accounts before launch.
4. For local checks install miniflare@3.20250718.3 in a temporary directory.
   Set NODE_PATH to its node_modules and run node test.cjs. All providers are mocked.

Private autosaves use session and origin checks, not interactive posting challenges.
Use a fresh database for this draft. Each trip and recipe has its own ID.
Sync merges by updated_at (Unix milliseconds). Null data is a deletion marker.
Legacy undated imports start at 1 so dated account items win. Requests are
limited to 1 MB. Sign-in links work once on any device for 15 minutes.
Sign out on shared devices. Deletion cannot clear other devices' local storage.

## Part 2 · Community

Apply this cumulative schema before updating the same Worker. Reuse DB,
Turnstile and the Part 1 bindings. Release community.html and community.js
with the updated static pages. Nutrition tags are computed from submitted
builder estimates per serving. High protein means at least 20 g, low carb
at most 20 g, high calorie at least 600 kcal. These are browsing filters,
not independently verified nutrition claims. Diet labels are self-reported.
The public directory returns up to 100 recent meals per search.

## Part 3 · Moderation

Reapply schema.sql on the same DB to create flags and fixes. Reuse email and
Turnstile configuration. Set OWNER_KEY_SHA256 to the same lowercase SHA-256
hex digest used for owner access to click stats. The stats-only key cannot
list reports. Publish the updated private dashboard and moderation.js together.
A signed-in safety report hides immediately. Guest reports are visible for review but
only distinct accounts count toward the three-report threshold. Republishing
clears reports and fix requests. If mail fails the request stays recorded.
Check the dashboard and retry delivery. Use a test mailbox for staging.

## Part 4 — Optional ratings and comments

Leave FEEDBACK_ENABLED = "false" at launch. Apply schema.sql again for the
unique rating index, target index and parent cleanup trigger. No new secrets
or bindings. Deploy the API before the static files. Only after approval,
set the Worker variable to the string "true" and redeploy. Returning to
"false" disables public reads and writes without destroying review records.
Feedback uses the existing moderation queue, reports and account deletion.
Run python tools/feedback_pages.py --update from the repository root when
adding recipes. It derives the Worker allowlist and page wiring from recipes.html.
Run python tools/check_feedback.py, then node workers/api/test.cjs and
TEST_ENABLED=1 node workers/api/test.cjs with Miniflare 3 installed.

## Ingredient requests

For an existing database, apply the additive migration before deploying the Worker and builder.
Run from workers/api after approval.

    npx wrangler d1 execute feathermeals-accounts --remote --file=migrations/001_ingredient_requests.sql

New databases use schema.sql. The request queue reuses Turnstile and the existing owner key.
Marking a request Added records the decision only. Update the USDA-backed library separately.
