# FeatherMeals click counter

Anonymous aggregate click counts for feathermeals.com. Cloudflare Web Analytics counts visits, and this Worker counts clicks.

## What it stores

A D1 database named `feathermeals-clicks` (id `1c00c7e1-99a1-4fca-b663-5803dfafb38f`) with one table:

```sql
CREATE TABLE IF NOT EXISTS clicks (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  label TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, label)
);
```

Each accepted hit increments one row with an upsert. The Worker stores no IP address, user agent, cookie, or other visitor detail. Days are UTC.

## Endpoints

The Worker `feathermeals-clicks` is served at `https://clicks.feathermeals.com`.

- `POST /hit` accepts a small JSON body, or a text body of `event=...&label=...`.
  - Allowed events: `outbound`, `affiliate`, `pdf_download`, `signup`, `planner_use`, `builder_use`, `print`, `share`.
  - Labels are trimmed, limited to safe characters, and cut to 100 characters.
  - The request must come from `https://feathermeals.com`, `https://www.feathermeals.com`, or localhost, based on the Origin header, or the Referer header if Origin is missing.
  - CORS allows `https://feathermeals.com`, and localhost for testing.
  - Success returns 204.
- `GET /stats?key=<secret>` returns an HTML table of totals by event and label for the last 7 days, the last 30 days, and all time. Add `&format=json` for JSON. A missing or wrong key returns 404.

The stats key is the Worker secret `STATS_KEY`. Optionally, `/stats` also accepts an owner's key whose SHA-256 hex digest matches the Worker secret `OWNER_KEY_SHA256`. If `OWNER_KEY_SHA256` is unset, only `STATS_KEY` is accepted.

To set the owner's key, store the lowercase SHA-256 hex digest of the key (without a trailing newline) as the `OWNER_KEY_SHA256` Worker secret, for example with `npx wrangler secret put OWNER_KEY_SHA256`. Do not commit either key or its digest to the repository.

## Site side

`clicks.js` sends the hits. `site-chrome.js` loads it on every page that includes the site header and footer, so a rebuild that keeps `site-chrome.js` keeps the counter.

## Redeploy

From this folder, with Wrangler logged in to the FeatherMeals Cloudflare account:

```bash
npx wrangler deploy
```

Or upload `worker.js` as a module Worker named `feathermeals-clicks` with a D1 binding named `DB` pointing at `feathermeals-clicks`. Keep the existing `STATS_KEY` and `OWNER_KEY_SHA256` secrets. When uploading through the API, include `secret_text` in `keep_bindings`. If the secret is lost, set a new one:

```bash
npx wrangler secret put STATS_KEY
```

The custom domain `clicks.feathermeals.com` stays attached to the Worker across redeploys.


## Dashboard

GET /stats?format=json&daily=1&key=<secret> returns every daily row as day, event, label, and count.
Add from=YYYY-MM-DD and to=YYYY-MM-DD to limit the range. The hidden dashboard page uses this.
Stats responses allow CORS from https://feathermeals.com, and from localhost for testing. A wrong key still returns 404.

Page views from Cloudflare Web Analytics are not included. Creating an API token needs Account API Tokens Write, which this connection does not have.
