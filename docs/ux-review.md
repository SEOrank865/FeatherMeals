# FeatherMeals UX review

Reviewed against the site as published at main `ab3b015` (29 HTML pages). The notes below are the review findings. The last section says what this change did with them.

## Findings

### High

1. **One header and one footer.** About 14 different footers. Power Oatmeal, Backcountry Wraps, and Backcountry Egg Salad Wrap each render two. Egg Salad Wrap, Southwest Zucchini Rice Bowl, and the article template show a fake phone number and Boulder address. BBQ Trail Sauce repeats About and Privacy. Category controls on the articles page do not filter anything. Trail Coffee Cake, Power Oatmeal, Biscuits & Gravy, and the recipe template use a different menu order. The logo is not a link on 17 pages. The 404 page has no footer.
2. **Phones.** The menu does not open on Power Oatmeal, Trail Mac & Cheese, Trail Mix Energy Bites, or Quinoa Breakfast Bowl because the menu script is missing. The planner is wider than a phone, and the ingredient table does not stay inside its own box. The six newest recipes are wider than a phone. Older recipe banners push the title off the screen.
3. **Serving-size tool.** On Power Oatmeal, Backcountry Wraps, and Trail Mac & Cheese the scaler writes a weight into the wrong field, so Cook Time can show something like “5.8 oz (165g)”. The buttons are a bright blue that does not match the site.
4. **Placeholder and internal content on public pages.** Notes such as “placeholders until affiliate ids exist,” “same Mifflin-St Jeor math as before,” “what the previous planner assumed,” and links to `docs/*.md`. Photo captions that tell the owner to replace the picture. `recipe-template.html`, `article-template.html`, and `images.html` are public.
5. **Home page.** Meal planning is offered three times. “Smart Shopping Lists” is not a feature the site has. Two of the three “Latest Articles” cards are not articles. Home, Recipes, Articles, and Gear repeat the logo inside the banner.

### Medium

6. **One recipe layout.** The 16 recipes should share the newer sidebar and the same section order: About, Ingredients, Prep at home, On the trail, Tips, Storage. Amounts should be grams, with an imperial option.
7. **Recipes index.** Backcountry Egg Salad Wrap is missing. Cards, units, and badges should match.
8. **Repeated blocks.** Seven older recipes repeat the banner sentence in About. Trail Coffee Cake shows the trail steps twice and the sections are out of order. Final Trail Summary blocks, and extra prep, weight, and nutrition sections, repeat the sidebar.
9. **You Might Also Like.** BBQ Trail Sauce cards go to the recipes index instead of the recipes. Power Oatmeal recommends itself.
10. **Accessibility.** Tan buttons with white text are about 2.2:1. Newsletter email fields and the Custom serving box need labels. Skip to content on Recipes and Articles does not land on a target. Some alt text is written for the person editing the site. Trail Coffee Cake and Biscuits & Gravy point at banner images that are not in the site.

### Low

11. **Articles.** The page is built for a large catalog. There is one article.
12. **Newsletter.** Power Oatmeal and Trail Mac & Cheese have forms that reload the page. The working signup is the one already used on the home page.

## What this change implemented

- **Header and footer.** `site-chrome.js` is the only header and the only footer. It is included twice on each page: once for the menu, once for the footer. Menu order is Recipes, Meal Planner, Recipe Builder, Articles, Gear, About. The logo links home. The current page is marked the same way on every page. The 404 page uses the same chrome, with site-root links so it still works when GitHub Pages serves it for a missing path. Double footers, the fake phone block, and the extra BBQ link list are gone. The articles filters that did not filter are gone.
- **Phones.** Every published page loads the menu script. The ingredient table scrolls inside its own box. Recipe pages and the planner are allowed to shrink to the screen. On a phone the recipe title sits in the page flow instead of under a tall banner.
- **Serving scaler.** Weight is written into the weight line, not Cook Time. The blue buttons use the site green.
- **Internal notes.** Public pages no longer point at `docs/*.md`, the old planner wording, or owner-facing photo captions. Gear copy says the links are ordinary links and does not tell a developer to swap an id. The three template pages moved to `drafts/` with `noindex`, and `robots.txt` asks crawlers to skip that folder. GitHub Pages still has every file in the repo, so those drafts are not linked and are not in the sitemap, but a direct URL can still open them.
- **Home.** One button each for recipes, the meal planner, and the recipe builder. The shopping-list claim is gone. Latest Articles is the one real article. The banner logo is gone on Home, Recipes, Articles, and Gear.
- **Recipes.** Sections follow About, Ingredients, Prep at home, On the trail, Tips, Storage. Sidebars keep the servings, time, weight, and calorie facts already on the page. Ingredient amounts are grams for weight and milliliters for volume. A Grams / Ounces control on recipe pages and in the builder switches weights to oz or lb and liquids to cups or fluid ounces, and the choice is remembered. Egg salad is on the recipes index. BBQ Trail Sauce related cards open the named recipes. Power Oatmeal no longer recommends itself. Coffee cake no longer repeats the trail steps, and both missing banners use a photo already on the site.
- **Accessibility.** Primary buttons are a darker tan with white text (about 8:1). The newsletter email field and the Custom servings box have visible labels. Recipes and Articles have a Skip to content target. Alt text describes the picture.
- **Articles and newsletter.** The articles page is the one article, without the large banner or the filters. The reloading newsletter forms left with the old footers. The home signup remains, and its wording matches the privacy page: occasional updates, not a tool emailed to you.

## Builder work in the same change

- The ingredient list is `data/ingredients.json`, fetched when the builder opens, with a loading line and a retry if it fails.
- Every builder and planner input has a visible label. The amount box is “Amount (g)” or “Amount (oz).”
- “How we calculate dried values” is on the builder and can be opened. It states the USDA water method, about 5% water left, the cooked row when one exists, already-dry foods left as they are, and that the cook should weigh a real dried batch.
- The builder is `recipe-builder.html`. The old `meal-builder.html` address redirects there. The meal planner links to it, and it links back. Both are in the menu, the footer, and `sitemap.xml`.
