# FeatherMeals: Backcountry meals, made at home

Static recipe site for backpackers. Plain HTML, CSS, and JavaScript, meant to be hosted on GitHub Pages.

Live site: https://seorank865.github.io/FeatherMeals/

## What is here

- Recipe pages, including six kitchen-written dehydrated meals (see below)
- A daily calorie estimate (Mifflin-St Jeor, plus miles and elevation) and a meal planner in `meal-planning.html`
- An email form that posts to the existing Google Apps Script / Google Sheet endpoint in `site-chrome.js`
- A free pantry meal plan dialog (`index.html#meal-plan`) that unlocks `downloads/feathermeals-pantry-meal-plan.pdf` after a valid email. No email provider is connected for that form yet; the empty hook is in `meal-plan-signup.js`.
- Gear placeholders, an about section on the home page, an affiliate disclosure, and a privacy policy

## Run it locally

From this folder:

```bash
python3 -m http.server 8765
```

Open http://127.0.0.1:8765/

## Recipes that still need a kitchen test

These were written for this site from USDA FoodData Central math. They have not been cooked and dried as a batch yet. Cook one serving, weigh the dry bag, and change the label if your weight is far from the printed one before you rely on it for a trip.

- Chicken Burrito Bowl
- Red Lentil Curry (the previous short version was replaced)
- Beef & Potato Hash
- Creamy Mushroom Pasta
- Thai Peanut Noodles
- Egg & Potato Scramble

Per-ingredient calorie math: `docs/nutrition-calculations.md`.

A check that the new prose does not match published recipe text: `docs/originality-check.md`.

## Owner still has to do

- GitHub Pages is already serving this repo from the `main` branch at the URL above. The path is case-sensitive: `FeatherMeals` works, `feathermeals` does not. Renaming the repository would change the public URL.
- A `.nojekyll` file is in the repo so Pages serves the files as static HTML instead of running them through Jekyll.
- Buy a domain only if you want one, then add it under the repository’s Pages settings. Nothing in the repo sets a custom domain.
- Replace the gear placeholder URLs with real affiliate links after you have Amazon, REI, Jetboil, Mountain House, and Backpacker's Pantry ids. Do not invent ids. The disclosure page explains the current state.
- Swap the landscape photos for pictures of the actual meals when you have them. Schema and social tags point at the photos that are on each page today.
- The footer email form still posts to the Google Sheet script that was already in the site. Confirm that script is still the one you want.
- The free pantry meal plan form does not send email yet. Connect a provider later in `meal-plan-signup.js` if you want the PDF mailed automatically. Do not fill in account ids, API keys, form ids, or a new Apps Script URL until that service is chosen.
- Display ads (Ezoic, Mediavine, or similar) are not installed. Update the privacy policy before you add them.
