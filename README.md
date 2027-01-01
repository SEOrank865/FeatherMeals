# FeatherMeals: Backcountry meals, made at home

Static recipe site for backpackers. Plain HTML, CSS, and JavaScript, meant to be hosted on GitHub Pages.

Live site: https://feathermeals.com/

## What is here

- Recipe pages, including six kitchen-written dehydrated meals (see below)
- A daily calorie estimate (Mifflin-St Jeor, plus miles and elevation) and a meal planner in `meal-planning.html`
- An email form in `site-chrome.js` that posts to our newsletter form at [Kit](https://kit.com), our email provider
- A signup dialog (`index.html#meal-plan`, `meal-plan-signup.js`) that sends the visitor's email address to our meal plan form at Kit. The meal plan is sent only by email. `pantry-meal-plan.html` redirects to this dialog.
- Gear placeholders, an about section on the home page, an affiliate disclosure, and a privacy policy

## Email signups

Both email forms send the visitor's email address directly to [Kit](https://kit.com), our email provider. The footer form uses Kit form 10414357, and the meal plan form uses 10414362. Subscribing through either form adds the visitor to our email list at Kit, and we email them our free pantry meal plan plus occasional updates. Visitors can unsubscribe from any email we send.

## Analytics

We use Cloudflare Web Analytics, a privacy-focused service, to understand how people use our site. It does not use cookies and does not track visitors across sites. We see only aggregate visit data, such as pages viewed, referrers, countries, and device or browser type. See the [privacy policy](privacy.html) for details.

We also count clicks on links and buttons in aggregate, without cookies or any information about who clicked. The counter is the Worker in `workers/clicks/`, and `clicks.js` sends the counts.

The beacon is included before `</body>` on every public HTML page. `tools/build_guide.py`, `tools/build_recipes.py`, and `tools/patch_site.py` include it when they write pages. Files in `drafts/` are left out.

## Run it locally

From this folder:

```bash
python3 -m http.server 8765
```

Open http://127.0.0.1:8765/

## Recipes that still need a kitchen test

These were written for this site from USDA FoodData Central math. They have not been cooked and dried as a batch yet. Cook one serving, weigh the dry bag, and change the label if your weight is far from the printed one before you rely on it for a trip.

- Chicken Burrito Bowl
- Lentil Curry (the previous short version was replaced)
- Beef & Potato Hash
- Creamy Mushroom Pasta
- Thai Peanut Noodles
- Egg & Potato Scramble

Per-ingredient calorie math: `docs/nutrition-calculations.md`.

A check that the new prose does not match published recipe text: `docs/originality-check.md`.

## Owner still has to do

- GitHub Pages is already serving this repo from the `main` branch. With the custom domain above, the site is served from the root of `https://feathermeals.com/`.
- A `.nojekyll` file is in the repo so Pages serves the files as static HTML instead of running them through Jekyll.
- The `CNAME` file sets the custom domain to `feathermeals.com`. The same domain should be set under the repository’s Pages settings.
- Replace the gear placeholder URLs with real affiliate links after you have Amazon, REI, Jetboil, Mountain House, and Backpacker's Pantry ids. Do not invent ids. The disclosure page explains the current state.
- Swap the landscape photos for pictures of the actual meals when you have them. Schema and social tags point at the photos that are on each page today.
- Display ads are not installed. The privacy policy and affiliate disclosure describe planned ads. See the [ad placement plan](docs/ad-placement-plan.md) for the steps needed before enabling them.
