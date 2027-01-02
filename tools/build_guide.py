"""Run python tools/build_guide.py after editing the recipe catalog or guide notes."""

import json
from packing_advice import advice
import re
import html
from pathlib import Path
from html import escape as esc

root = Path(__file__).resolve().parent.parent
base = "https://feathermeals.com/"
directory = "drying-guide.html"
library = json.loads((root / "data/ingredients.json").read_text())
veg = json.loads((root / "tools/vegetables.json").read_text())
notes = {}
for line in (root / "tools/ingredient-notes.txt").read_text().splitlines():
    key, weight, intro, text, target = line.split("|")
    assert key not in notes
    notes[key] = (int(weight), intro, text, target)
# Only ingredients with authored guide content have pages.
foods = [f for f in library["ingredients"] if f["id"] in notes or f["id"] in veg]
assert not notes.keys() & veg.keys()
assert set(notes) | set(veg) == {f["id"] for f in foods}
assert len(foods) == len(notes) + len(veg)
sources = """<p>See <a href="https://extension.missouri.edu/publications/gh1563">Missouri Extension, Table 2</a> for preparation and dehydrator times. See the <a href="https://nchfp.uga.edu/how/dry/">National Center for Home Food Preservation</a> for drying guidance. The <a href="https://extension.umn.edu/preserving-and-preparing/drying-food">Minnesota Extension oven range</a> applies to ovens only. Ovens can take two to three times as long.</p>"""
image = base + "feather-share.png"


CF_BEACON = """<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "1c052f50da124d81ae2e77067a63606e"}'></script>"""


def page(file, title, desc, body, schema):
    url = base + file
    schema.update(
        {
            "@context": "https://schema.org",
            "url": url,
            "name": title,
            "description": desc,
        }
    )
    tags = {
        "og:title": title,
        "og:type": "website" if file == directory else "article",
        "og:site_name": "FeatherMeals",
        "og:url": url,
        "og:description": desc,
        "og:image": image,
    }
    meta = "\n".join(
        f'<meta property="{k}" content="{esc(v)}">' for k, v in tags.items()
    )
    structured = json.dumps(schema, ensure_ascii=False, indent=2).replace(
        "<", r"\u003c"
    )
    (root / file).write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" href="feather.svg" type="image/svg+xml">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} | FeatherMeals</title>
<link rel="canonical" href="{url}">
<meta name="description" content="{esc(desc)}">
{meta}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="fonts.css">
<link rel="stylesheet" href="styles.css">
<script type="application/ld+json">{structured}</script>
<meta name="twitter:image" content="https://feathermeals.com/feather-share.png">
</head>
<body>
<a class="skip-link" href="#content">Skip to content</a>
<script src="site-chrome.js"></script>
<main id="content" class="fm-paper ingredient-guide">
{body}
</main>
<script src="script.js"></script>
<script src="site-chrome.js"></script>
{CF_BEACON}
</body>
</html>
""")


def related(target):
    text = (root / (target + ".html")).read_text()
    label = re.search(r"<h1[^>]*>(.*?)</h1>", text, re.S)[1]
    label = html.unescape(re.sub("<[^>]*>", "", label)).strip()
    return f'<a href="{target}.html">{esc(label)}</a>'


cards = []
links = []
categories = sorted({f["category"] for f in foods})
for f in sorted(foods, key=lambda x: (x["id"] not in veg, x["name"])):
    k = f["id"]
    name = f["name"]
    cat = f["category"]
    nutrition = f["per100g"]
    if k in veg:
        v = veg[k]
        title = v["heading"]
        slug = title.lower().replace(" ", "-")
        sample = 100
        target = v["target"]
        ratio = (100 - nutrition["water"]) / (1 - library["residualMoisture"])
        intro = v["prep"]
        desc = f"{title}. {v['timing'].split('.')[0]}. Check texture, estimate dry weight and plan how to rehydrate them."
        body = f"""<p>{intro}</p><p>Dehydrator · 140°F (60°C). {v['timing']}</p>
<p>For a kitchen test, start with 1 part dried vegetables to {(100-ratio)/ratio:.1f} parts water by weight. That replaces the estimated moisture loss. For 10 g dried, try {10*(100-ratio)/ratio:.0f} ml. Adjust for the texture of your batch.</p>
<p><strong>Estimated yield</strong> · {ratio:.1f} g dried per 100 g starting weight.</p>
<p>{v['tip']}</p>"""
        extra = f"""<h2>What will the bag weigh?</h2>
<p>For a 250 g batch of {esc(name.lower())}, the Recipe Builder estimate is {2.5*ratio:.1f} g dried. That assumes 5% water remains and all solids stay in the batch. Trimming, blanching and moisture loss can change your result. Never use this estimate to judge safe storage.</p>
<p>Weigh the prepared pieces before drying and weigh them again once cool. Divide the dry weight by the starting weight to get your own conversion factor.</p>{sources}"""
    else:
        sample, intro, text, target = notes[k]
        slug = "ingredient-" + re.sub("[^a-z0-9]+", "-", name.lower()).strip("-")
        # Keep existing indexed URLs when a builder label changes.
        slug = {"milk": "ingredient-nonfat-milk-powder",
                "chicken_pouch": "ingredient-canned-chicken",
                "salmon": "ingredient-salmon-canned",
                "tuna": "ingredient-tuna-canned-in-water"}.get(k, slug)
        title = name + " for backpacking"
        desc = intro
        body = f"<p>{esc(intro)}</p><p>{esc(text)}</p>"
        if f["asIs"]:
            extra = f"<p>The builder counts {sample} g of {esc(name.lower())} as {sample} g in the bag. Add any packaging separately. Follow the label for storage and preparation.</p>"
        else:
            extra = f'<p>The values here use the {esc(f["basis"])} ingredient. If you choose a commercial dried substitute, use its package values. A weight estimate alone cannot establish a safe home drying method.</p>'
    if k in {"tomato","spinach","broccoli","zucchini","garlic_raw"}:
        extra += sources
    if k in {"salmon", "tuna", "chicken_pouch"}:
        desc = f"How to pack shelf-stable {name.lower()} and compare freeze-dried alternatives."
        body = "<p>Use the edible portion for nutrition and weigh the sealed pouch for your pack.</p>"
    chicken_sources = ' See the <a href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures">poultry temperature chart</a>, <a href="https://nchfp.uga.edu/how/dry/recipes/jerky/">NCHFP drying instructions for meat strips</a>, <a href="https://nchfp.uga.edu/how/dry/jerky/">NCHFP jerky storage</a> and <a href="https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/meat-fish/jerky">USDA FSIS jerky guidance</a>.' if k == "chicken_raw" else ""
    beef_storage_link = '<a href="https://nchfp.uga.edu/how/dry/jerky/">NCHFP jerky storage</a> · ' if k == "beef" else ""
    body += f"""<h2>What to pack</h2><p>{esc(advice(k, k in veg))}{chicken_sources}</p>
<p>Check <a href="https://nchfp.uga.edu/how/dry/">NCHFP drying methods</a> for tested preparation and storage instructions. A dry texture alone cannot establish shelf life.
See also {beef_storage_link}<a href="https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/meat-fish/jerky">USDA meat drying guidance</a> and the <a href="https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling">FDA safe handling guide</a>.</p>"""
    if not (root / (target + ".html")).exists():
        target = "article-plan-calories-and-weight"
    file = slug + ".html"
    assert not any(x["url"] == base + file for x in links)
    links.append(
        {
            "@type": "ListItem",
            "position": len(links) + 1,
            "name": name,
            "url": base + file,
        }
    )
    terms = [
        name,
        f["usdaName"],
        cat,
        f.get("note"),
        f.get("raw", {}).get("usdaName"),
        f.get("cooked", {}).get("usdaName"),
        title,
    ]
    search = esc(" ".join(filter(None, terms)).lower())
    cards.append(
        f"""<section class="fm-box" id="{k}" data-category="{esc(cat)}" data-search="{search}">
<h2><a href="{file}">{esc(name)}</a></h2>
</section>"""
    )
    ref = (
        f'<a href="https://fdc.nal.usda.gov/food-details/{f["fdcId"]}/nutrients">USDA FoodData Central · {esc(f["usdaName"])}</a>'
        if f["fdcId"]
        else "Recipe Builder salt entry · weight only"
    )
    detail = f"""<a href="{directory}#{k}">← Ingredient guide</a>
<p class="fm-kicker">{esc(cat.upper())}</p>
<h1>{esc(title)}</h1>
{body}
{extra}
<section class="fm-box"><h2>In the Recipe Builder</h2>
<p>Example portion of {esc(name.lower())}, before any adjustments</p>
<p><strong>{sample} g</strong> · {sample*nutrition['kcal']/100:.1f} kcal · {sample*nutrition['protein']/100:.1f} g protein · {sample*nutrition['fat']/100:.1f} g fat · {sample*nutrition['carbohydrate']/100:.1f} g carbohydrate</p>
<p>{ref}</p><a href="recipe-builder.html?ingredient={k}#ingredient-search">Find {esc(name.lower())} in the Recipe Builder</a></section>
<p>Related reading · {related(target)}</p>
<p><a href="{directory}">Browse all ingredients</a> · <a href="meal-planning.html">Plan a trip</a></p>"""
    page(
        file,
        title,
        desc,
        detail,
        {
            "@type": "Article",
            "headline": title,
            "about": {"@type": "Thing", "name": name},
            "publisher": {"@type": "Organization", "name": "FeatherMeals"},
        },
    )

options = "".join(f"<option>{esc(c)}</option>" for c in categories)
body = f"""<header class="guide-heading"><p class="fm-kicker">FEATHERMEALS / FIELD NOTES</p>
<h1>Drying and packing ingredients for the trail</h1>
<p>What do you dry at home, and what goes straight into the bag? Look up any ingredient from the <a href="recipe-builder.html">Recipe Builder</a>. Select its name for portion weights, sources and meal ideas.</p></header>
<div class="fm-box guide-search">
<label>Find an ingredient<input type="search" id="veg" placeholder="Try carrots, rice or chicken"></label>
<label>Food group<select id="food-group"><option value="">All groups</option>{options}</select></label>
<p id="matches" role="status">{len(links)} ingredients</p>
</div>
<details><summary>How to read drying times and yields</summary>{sources}<p>Estimates assume 5% water remains. Weigh your finished batch. An estimated weight is no test of safe storage.</p></details>
""" + "\n".join(cards) + '\n<script src="ingredient-guide.js" defer></script>'
page(
    directory,
    "Trail ingredient guide for drying and packing",
    "Search the FeatherMeals Recipe Builder ingredients for vegetable drying times, preparation tips, packing weights and backpacking meal ideas.",
    body,
    {
        "@type": "CollectionPage",
        "mainEntity": {"@type": "ItemList", "itemListElement": links},
    },
)
sitemap = root / "sitemap.xml"
text = sitemap.read_text()
start = "<!-- Ingredient pages -->"
end = "<!-- End ingredient pages -->"
if start in text:
    before, rest = text.split(start, 1)
    after = rest.split(end, 1)[1] if end in rest else "\n</urlset>\n"
else:
    before, after = text.split("</urlset>", 1)
    after = "\n</urlset>" + after
entries = f"  <url><loc>{base}{directory}</loc></url>\n" + "".join("  <url><loc>" + item["url"] + "</loc></url>\n" for item in links)
sitemap.write_text(
    before.rstrip() + "\n  " + start + "\n" + entries + "  " + end + after
)
