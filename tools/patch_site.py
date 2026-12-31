#!/usr/bin/env python3
"""Sitewide SEO, link, schema, and image fixes for the static FeatherMeals pages."""

from __future__ import annotations

import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://feathermeals.com"

DIMS = {
    "alina-fedorchenko-8YbwaNCRexI-unsplash.jpg": (1600, 1067),
    "dan-edwards-KwnMOxpHLE4-unsplash.jpg": (1600, 1066),
    "dariusz-sankowski-3OiYMgDKJ6k-unsplash.jpg": (1600, 1200),
    "marissa-grootes-ck0i9Dnjtj0-unsplash.jpg": (1600, 2416),
    "m-b-Tr-faG4v38w-unsplash.jpg": (1600, 800),
    "neom-0SUho_B0nus-unsplash.jpg": (1600, 1067),
    "photo-1557786372-6523bff1f99b.jpg": (1200, 800),
}

ALTS = {
    "alina-fedorchenko-8YbwaNCRexI-unsplash.jpg": "Outdoor landscape used as a FeatherMeals photo",
    "dan-edwards-KwnMOxpHLE4-unsplash.jpg": "Skillet of food cooking over a campfire",
    "dariusz-sankowski-3OiYMgDKJ6k-unsplash.jpg": "Notebook, camera, and map on a wooden table",
    "marissa-grootes-ck0i9Dnjtj0-unsplash.jpg": "Outdoor portrait photo used on FeatherMeals",
    "m-b-Tr-faG4v38w-unsplash.jpg": "Wide outdoor landscape photo",
    "neom-0SUho_B0nus-unsplash.jpg": "Outdoor landscape photo",
    "photo-1557786372-6523bff1f99b.jpg": "Person cooking beside an alpine lake at dusk",
}

REPLACEMENTS = {
    "recipe-power-oatmeal.html": "power-oatmeal.html",
    "recipe-backcountry-wraps.html": "backcountry-wraps.html",
    "recipe-trail-mac-cheese.html": "trail-mac-cheese.html",
    "recipe-trail-oatmeal.html": "power-oatmeal.html",
    'href="#gear"': 'href="gear.html"',
}

DESCRIPTIONS = {
    "index.html": "Dehydrated backpacking meals made from real ingredients, plus a daily calorie calculator and a Trip Planner for miles and elevation.",
    "recipes.html": "Backpacking recipes you cook and dehydrate at home: dinners, breakfasts, and snacks with weights and trail instructions.",
    "articles.html": "Notes from FeatherMeals on homemade backpacking food, cost, and cooking for the trail.",
    "meal-planning.html": "Estimate hiking calories with Mifflin-St Jeor, miles, and elevation, then compare them with the meals you plan to carry.",
    "gear.html": "Dehydrators, stoves, and trail-food brands FeatherMeals may affiliate later. Current links are placeholders with no affiliate id.",
    "power-oatmeal.html": "A sweet, high-calorie backpacking oatmeal of quick oats, milk powder, nuts, and fruit that cold-soaks or takes hot water.",
    "quinoa-breakfast-bowl.html": "A backpacking quinoa breakfast bowl you can prep at home and rehydrate on the trail.",
    "recipe-biscuits-gravy.html": "A trail biscuits and gravy breakfast with home prep and camp instructions.",
    "trail-mac-cheese.html": "Trail mac and cheese packed for backpacking, with home prep and rehydration steps.",
    "trail-mix-energy-bites.html": "No-cook energy bites for the trail, portioned for a pack.",
    "coffee-cake.html": "A small-batch trail coffee cake you can bake in camp or prep ahead.",
    "backcountry-wraps.html": "Backcountry wraps you assemble from shelf-stable fillings and eat without a stove.",
    "backcountry-egg-salad-wrap.html": "An egg salad wrap built for a backpacking lunch.",
    "southwest-zucchini-rice-bowl.html": "A southwest zucchini rice bowl dehydrated for the trail.",
    "ridgeline-smoky-bbq-trail-sauce.html": "A smoky barbecue sauce you can pack and use on trail meals.",
    "article-is-feathermeals-worth-it.html": "A look at the cost of homemade backpacking meals compared with buying them.",
}

NOINDEX = {"pantry.html", "about.html", "meal-builder.html", "article-is-feathermeals-worth-it.html", "recipe-template.html", "article-template.html", "images.html", "404.html"}

SKIP_SCHEMA = {"recipe-template.html"}


def insert_head_tags(name: str, text: str) -> str:
    if "rel=\"canonical\"" not in text and "rel='canonical'" not in text:
        url = f"{SITE}/{name}" if name != "index.html" else f"{SITE}/"
        title = re.search(r"<title>(.*?)</title>", text, re.I | re.S)
        title_text = re.sub(r"\s+", " ", title.group(1)).strip() if title else "FeatherMeals"
        desc = DESCRIPTIONS.get(name, title_text)
        if 'name="description"' not in text and "name='description'" not in text:
            desc_tag = f'    <meta name="description" content="{escape(desc, quote=True)}">\n'
        else:
            desc_tag = ""
        robots = '    <meta name="robots" content="noindex, follow">\n' if name in NOINDEX else ""
        block = (
            f"{desc_tag}{robots}"
            f'    <link rel="canonical" href="{url}">\n'
            f'    <meta property="og:type" content="website">\n'
            f'    <meta property="og:site_name" content="FeatherMeals">\n'
            f'    <meta property="og:title" content="{escape(title_text, quote=True)}">\n'
            f'    <meta property="og:description" content="{escape(desc, quote=True)}">\n'
            f'    <meta property="og:url" content="{url}">\n'
            f'    <meta property="og:image" content="{SITE}/feather-share.png">\n'
            f'    <meta name="twitter:card" content="summary_large_image">\n'
            f'    <meta name="twitter:title" content="{escape(title_text, quote=True)}">\n'
            f'    <meta name="twitter:description" content="{escape(desc, quote=True)}">\n'
            f'    <meta name="twitter:image" content="{SITE}/feather-share.png">\n'
        )
        text = text.replace("</head>", block + "</head>", 1)
    elif name in NOINDEX and 'name="robots"' not in text:
        text = text.replace("</head>", '    <meta name="robots" content="noindex, follow">\n</head>', 1)
    prefix = "/" if name == "404.html" else ""
    tags = [
        (r'<link[^>]+rel="icon"[^>]*>', f'<link rel="icon" href="{prefix}feather.svg" type="image/svg+xml">'),
        (r'<meta[^>]+property="og:image"[^>]*>', f'<meta property="og:image" content="{SITE}/feather-share.png">'),
        (r'<meta[^>]+name="twitter:image"[^>]*>', f'<meta name="twitter:image" content="{SITE}/feather-share.png">'),
    ]
    for pattern, tag in tags:
        if re.search(pattern, text):
            text = re.sub(pattern, tag, text)
        else:
            text = text.replace("</head>", tag + "\n</head>", 1)
    return text


def fonts(text: str) -> str:
    def swap(match: re.Match) -> str:
        url = match.group(1)
        if "display=swap" not in url:
            url += "&display=swap"
        return f'href="{url}"'
    text = re.sub(r'href="(https://fonts\.googleapis\.com/css2\?[^"]+)"', swap, text)
    if "fonts.googleapis.com" in text and "fonts.gstatic.com" not in text:
        pre = (
            '    <link rel="preconnect" href="https://fonts.googleapis.com">\n'
            '    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        )
        text = re.sub(r'(\s*<link[^>]+fonts\.googleapis\.com/css2)', "\n" + pre + r"\1", text, count=1)
    return text


def links(text: str) -> str:
    for old, new in REPLACEMENTS.items():
        text = text.replace(old, new)
    text = text.replace('<a href="#">Privacy Policy</a>', '<a href="privacy.html">Privacy Policy</a>')
    text = text.replace('<a href="#">Cooking Guide</a>', '<a href="articles.html">Articles</a>')
    text = text.replace('<a href="#">Nutrition Tips</a>', '<a href="meal-planning.html">Trip Planner</a>')
    text = text.replace('<a href="#">Gear Reviews</a>', '<a href="gear.html">Gear</a>')
    text = text.replace('<a href="#">Trail Recipes</a>', '<a href="recipes.html">Recipes</a>')
    text = text.replace('<a href="#">Beginner\'s Guide</a>', '<a href="articles.html">Articles</a>')
    text = text.replace('<a href="#">Nutrition Calculator</a>', '<a href="meal-planning.html">Trip Planner</a>')
    text = text.replace('<a href="#">Packing Lists</a>', '<a href="gear.html">Gear</a>')
    text = text.replace("&copy; 2024", "&copy; 2026")
    return text


def nav_and_skip(text: str) -> str:
    prefix = "/" if 'data-site-root="/"' in text else ""
    script = f'<script src="{prefix}site-chrome.js"></script>'
    # Use the same two calls as hand-authored pages. The second renders the footer.
    text = re.sub(r'<nav class="navbar".*?</nav>', script, text, flags=re.S)
    text = re.sub(r'<footer(?: [^>]*)?>.*?</footer>', script, text, flags=re.S)
    if 'class="skip-link"' not in text:
        text = text.replace("<body>", '<body>\n    <a class="skip-link" href="#content">Skip to content</a>', 1)
        if 'id="content"' not in text:
            text = text.replace("<main", '<main id="content"', 1)
            if 'id="content"' not in text:
                text = text.replace("<header", '<header id="content"', 1)
    return text


def add_local_images(text: str) -> str:
    pattern = re.compile(
        r'<(div|section)\s+class="([^"]*(?:recipe-hero-image|recipe-image|blog-image|featured-image|gear-image)[^"]*)"[^>]*style="[^"]*background-image:\s*url\([\'"]?(images/[^\'")]+)[\'"]?\)[^"]*"([^>]*)>',
        re.I,
    )

    def repl(match: re.Match) -> str:
        tag, classes, src, rest = match.group(1), match.group(2), match.group(3), match.group(4)
        filename = src.split("/")[-1]
        if filename not in DIMS:
            return match.group(0)
        w, h = DIMS[filename]
        alt = ALTS.get(filename, "FeatherMeals photo")
        loading = "eager" if "recipe-hero-image" in classes or "hero" in classes else "lazy"
        priority = ' fetchpriority="high"' if loading == "eager" else ""
        img = (
            f'<{tag} class="{classes}"{rest}>'
            f'<img class="cover-photo" src="{src}" alt="{escape(alt, quote=True)}" '
            f'width="{w}" height="{h}" loading="{loading}"{priority}>'
        )
        return img

    return pattern.sub(repl, text)


def strip_tags(value: str) -> str:
    value = re.sub(r"<[^>]+>", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def add_schema(name: str, text: str) -> str:
    if name in SKIP_SCHEMA or "application/ld+json" in text:
        return text
    if "recipe-title" not in text or "ingredients-list" not in text:
        return text
    title_m = re.search(r'class="recipe-title"[^>]*>(.*?)</h1>', text, re.S)
    title = strip_tags(title_m.group(1)) if title_m else Path(name).stem
    desc_m = re.search(r'<meta name="description" content="([^"]*)"', text)
    desc = desc_m.group(1) if desc_m else title
    ingredient_block = ""
    section = re.search(r"<h2>\s*Ingredients\s*</h2>(.*?)(?:<h2>|$)", text, re.S | re.I)
    if section:
        ingredient_block = section.group(1)
    else:
        first = re.search(r'<ul class="ingredients-list">(.*?)</ul>', text, re.S)
        ingredient_block = first.group(1) if first else ""
    skip_notes = ("storage tip", "suitable jerky", "best cheeses", "optional serving items")
    ingredients = []
    for li in re.findall(r"<li[^>]*>(.*?)</li>", ingredient_block, re.S):
        item = strip_tags(li)
        if not item or item.lower().startswith(skip_notes):
            continue
        ingredients.append(item)
    ingredients = ingredients[:40]
    steps = []
    for block in re.findall(r'class="step-content"[^>]*>\s*<h3>(.*?)</h3>\s*<p>(.*?)</p>', text, re.S):
        steps.append({
            "@type": "HowToStep",
            "name": strip_tags(block[0]),
            "text": strip_tags(block[1]),
        })
    if not ingredients or not steps:
        return text
    image_m = re.search(r'src="(images/[^"]+)"', text) or re.search(r"url\('(images/[^']+)'\)", text)
    image = f"{SITE}/{image_m.group(1)}" if image_m else f"{SITE}/feather-share.png"
    cal_m = re.search(r'(\d+)\s*cal', text, re.I)
    data = {
        "@context": "https://schema.org",
        "@type": "Recipe",
        "name": title,
        "image": [image],
        "author": {"@type": "Organization", "name": "FeatherMeals"},
        "datePublished": "2026-04-15",
        "description": desc,
        "recipeYield": "1 serving",
        "recipeIngredient": ingredients,
        "recipeInstructions": steps,
        "keywords": "backpacking, dehydrated, FeatherMeals",
    }
    if cal_m:
        data["nutrition"] = {"@type": "NutritionInformation", "calories": f"{cal_m.group(1)} calories"}
    blob = json.dumps(data, indent=2)
    text = text.replace("</head>", f'    <script type="application/ld+json">\n{blob}\n    </script>\n</head>', 1)
    return text


def hero_image(text: str) -> str:
    if "hero-photo" in text:
        return text
    if '<header class="hero">' not in text and "<header class=\"hero\">" not in text:
        # index uses <header class="hero">
        pass
    needle = '<header class="hero">'
    if needle in text and "photo-1557786372" not in text.split(needle, 1)[1][:400]:
        img = (
            '<header class="hero">\n'
            '        <img class="hero-photo" src="images/photo-1557786372-6523bff1f99b.jpg" '
            'alt="Person cooking beside an alpine lake at dusk" width="1200" height="800" fetchpriority="high">'
        )
        text = text.replace(needle, img, 1)
    return text


def sitemap() -> None:
    skip = NOINDEX | {"404.html", "red-lentil-curry.html"}
    urls = []
    for path in sorted(ROOT.glob("*.html")):
        if path.name in skip:
            continue
        loc = f"{SITE}/" if path.name == "index.html" else f"{SITE}/{path.name}"
        urls.append(f"  <url><loc>{loc}</loc></url>")
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")
    (ROOT / ".nojekyll").write_text("", encoding="utf-8")


CF_BEACON = """<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "1c052f50da124d81ae2e77067a63606e"}'></script>"""


def add_analytics(text: str) -> str:
    if "static.cloudflareinsights.com/beacon.min.js" in text:
        return text
    index = text.index("</body>")
    prefix = "" if index == 0 or text[index - 1] == "\n" else "\n"
    return text[:index] + prefix + CF_BEACON + "\n" + text[index:]


def main() -> None:
    for path in sorted(ROOT.glob("*.html")):
        text = path.read_text(encoding="utf-8")
        if 'http-equiv="refresh"' in text or path.name in {
            "article-dehydrate-eggs.html", "egg-potato-scramble.html",
            "backcountry-egg-salad-wrap.html", "thanksgiving-casserole.html"
        }:
            updated = add_analytics(text)
            if updated != text:
                path.write_text(updated, encoding="utf-8")
                print("patched", path.name)
            continue
        original = text
        text = links(text)
        text = fonts(text)
        text = insert_head_tags(path.name, text)
        text = nav_and_skip(text)
        text = add_local_images(text)
        text = add_schema(path.name, text)
        if path.name == "index.html":
            text = hero_image(text)
        text = add_analytics(text)
        if text != original:
            path.write_text(text, encoding="utf-8")
            print("patched", path.name)
        else:
            print("unchanged", path.name)
    sitemap()
    print("sitemap written")


if __name__ == "__main__":
    main()
