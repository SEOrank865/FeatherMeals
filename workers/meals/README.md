# Shared meal directory

Run commands from workers/meals. This is independent of the clicks database.
The static site contacts the service only when someone opens the directory.
Package totals include all servings. A planner addition copies the whole package
into a local custom meal, so an outage or moderation won't change saved plans.

## Local testing

Use Node 22 or newer and an isolated Miniflare installation. No Cloudflare login
or production resources are required.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" miniflare@3.20250718.3
NODE_PATH="$deps/node_modules" node test.cjs
(cd ../.. && python tools/check_meals.py)
```

The first test runs the Worker with in-memory D1. The second requires Python
Playwright and Chromium and intercepts the API at both desktop and phone widths.

## Owner deployment after review

1. Authenticate Wrangler in the FeatherMeals Cloudflare account. Run
   `npx wrangler d1 create feathermeals-meals`. Put its UUID in a local copy
   of wrangler.toml in place of the placeholder.
2. Run `npx wrangler d1 execute feathermeals-meals --remote --file schema.sql`.
   The schema starts empty. Add verified product labels through the form.
3. Generate two independent random values (at least 32 random bytes each).
   Store the owner key securely. Compute its lowercase SHA-256 hex digest
   over the exact UTF-8 key without a newline. Use
   `npx wrangler secret put OWNER_KEY_SHA256` for that digest and
   `npx wrangler secret put IP_SECRET` for the other random value.
   Allow Wrangler to create the Worker if needed. Never put secrets in Git,
   client code, query strings or logs. Leave request logging off.
4. Run `npx wrangler deploy` to bind meals.feathermeals.com. Verify the
   empty search and CORS from https://feathermeals.com before releasing the UI.
   The Worker allows that origin and localhost with an optional port. Native
   clients without an Origin header can use the same endpoints.

## API

* GET /meals?q=pasta returns up to 25 newest visible matches by brand and
  name. An empty query lists recent meals. Results include id and created_at (UTC).
* POST /meals accepts JSON up to 4096 bytes. Example test fixture only:

```json
{"brand":"Sample","name":"Pasta","type":"Dinner","calories":800,"grams":160,"water_ml":350,"servings":2,"protein":32,"gtin":"036000291452"}
```

Protein is optional in grams. The optional gtin is a string. Keep leading zeros. Types are Breakfast, Lunch, Dinner, Snack, Dessert and Other.
A valid entry is public immediately (201). Duplicate brand and name pairs,
including hidden entries, return 409. Validation failures return 400.
The filter catches common spam but does not verify nutrition.

The shared barcode.js accepts digits, spaces and dashes only and stores a
unique 14-digit string or NULL. Eight digits are checked as UPC-E first
(number system 0 or 1), then EAN-8. For eleven digits we try both a valid
leading-zero UPC-A and a computed trailing check digit. Either can identify
an existing product. New entries prefer the leading zero when valid.
UPC-A, EAN-13 and GTIN-14 require valid check digits. Invalid twelve-digit
codes are never corrected. A visible duplicate returns 409 with the existing meal.

GET /meals/check accepts optional gtin and/or brand and name. It returns
existing (a visible match or null) and suggestions (up to three same-brand
meals with overlapping name terms). This read-only preview is advisory.
The insert still enforces uniqueness. Send the original eleven digits to
preserve both interpretations during checks, searches and submissions.
Search accepts digits with spaces or dashes and matches normalized codes
or suffixes of at least five digits. Hidden records are never returned.

* POST /meals/{id}/report counts one report per address per meal. A database
  trigger hides the listing on the third distinct report. Public submissions
  and reports share 12 attempts per UTC hour per address (429). The Worker uses
  Cloudflare's connecting IP and a secret to derive a digest. Old hourly
  counters expire on the next write. Per-meal report hashes persist until
  deletion. Rotating IP_SECRET resets address matching.
* POST /meals/{id}/hide or /delete requires Authorization: Bearer followed by
  the original owner key. Inspect hidden rows in the D1 dashboard. Hiding
  preserves the duplicate block. Deleting also removes reports and permits
  resubmission. Both actions return 200 for an already absent row.
