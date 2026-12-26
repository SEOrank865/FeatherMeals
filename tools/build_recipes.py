#!/usr/bin/env python3
"""Build original FeatherMeals recipe pages and the USDA math notes.

Energy values captured from the FoodData Central API as kilojoules are
converted with USDA's factor, 1 kcal = 4.184 kJ. Foods the demo key
rate-limited are the published SR Legacy per-100 g figures cited by FDC id.
"""

from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://seorank865.github.io/FeatherMeals"
KJ_PER_KCAL = 4.184
RESIDUAL_MOISTURE = 0.05  # dried food is called done at about 5% water left

# name, fdc, energy_kind, energy, protein, fat, carb, fiber, water
# energy_kind "kj" or "kcal"
RAW = {
    "chicken_raw": ("Chicken, breast, boneless, skinless, raw", 2646170, "kcal", 106.034, 22.525, 1.934, 0.0, 0.0, 74.78),
    "rice_instant": ("Rice, white, long-grain, precooked or instant, enriched, dry", 169709, "kj", 1591.0, 7.82, 0.94, 82.32, 1.9, 8.38),
    "beans": ("Beans, black, mature seeds, cooked, boiled, without salt", 173735, "kj", 552.0, 8.86, 0.54, 23.71, 8.7, 65.74),
    "cheddar": ("Cheese, cheddar", 328637, "kj", 1710.0, 23.3, 34.0, 2.44, 0.0, 36.6),
    "salsa": ("Sauce, salsa, ready-to-serve", 746777, "kj", 122.0, 1.44, 0.19, 6.74, 1.8, 89.3),
    "pepper": ("Peppers, sweet, green, raw", 170427, "kj", 84.0, 0.86, 0.17, 4.64, 1.7, 93.89),
    "onion": ("Onions, raw", 170000, "kj", 166.0, 1.1, 0.1, 9.34, 1.7, 89.11),
    "chili": ("Spices, chili powder", 171319, "kj", 1179.0, 13.46, 14.28, 49.7, 34.8, 10.75),
    "cumin": ("Spices, cumin seed", 170923, "kj", 1567.0, 17.81, 22.27, 44.24, 10.5, 8.06),
    "garlic": ("Spices, garlic powder", 171325, "kj", 1386.0, 16.55, 0.73, 72.73, 9.0, 6.45),
    "oil": ("Oil, olive, salad or cooking", 171413, "kj", 3699.0, 0.0, 100.0, 0.0, 0.0, 0.0),
    "lentils": ("Lentils, pink or red, raw", 174284, "kj", 1498.0, 23.91, 2.17, 63.1, 10.8, 7.82),
    "coconut": ("Nuts, coconut milk, canned (liquid expressed from grated meat and water)", 170173, "kcal", 197.0, 2.02, 21.33, 2.81, 0.0, 72.88),
    "curry": ("Spices, curry powder", 170924, "kj", 1359.0, 14.29, 14.01, 55.83, 53.2, 8.8),
    "beef_raw": ("Beef, ground, 93% lean meat / 7% fat, raw", 173110, "kj", 637.0, 20.85, 7.0, 0.0, 0.0, 71.72),
    "beef_cooked": ("Beef, ground, 93% lean meat / 7% fat, patty, cooked, pan-broiled", 174753, "kj", 760.0, 25.56, 8.01, 0.06, 0.0, 65.29),
    "potato": ("Potatoes, flesh and skin, raw", 170026, "kj", 322.0, 2.05, 0.09, 17.49, 2.1, 79.25),
    "paprika": ("Spices, paprika", 171329, "kj", 1181.0, 14.14, 12.89, 53.99, 34.9, 11.24),
    "peppercorn": ("Spices, pepper, black", 170931, "kcal", 251.0, 10.39, 3.26, 63.95, 25.3, 12.46),
    "pasta": ("Pasta, dry, enriched", 169736, "kj", 1553.0, 13.04, 1.51, 74.67, 3.2, 9.9),
    "mushroom": ("Mushrooms, white, raw", 169251, "kj", 93.0, 3.09, 0.34, 3.26, 1.0, 92.45),
    "milk": ("Milk, dry, nonfat, instant, with added vitamin A and vitamin D", 171272, "kj", 1499.0, 35.1, 0.72, 52.19, 0.0, 3.96),
    "parmesan": ("Cheese, parmesan, grated", 171247, "kj", 1757.0, 28.42, 27.84, 13.91, 0.0, 22.65),
    "noodles": ("Rice noodles, dry", 169742, "kj", 1523.0, 5.95, 0.56, 80.18, 1.6, 11.91),
    "pb": ("Peanut butter, smooth style, with salt", 174266, "kcal", 598.0, 22.21, 51.36, 22.31, 5.0, 1.23),
    "tamari": ("Soy sauce made from soy (tamari)", 174278, "kj", 251.0, 10.51, 0.1, 5.57, 0.8, 66.0),
    "lime": ("Lime juice, raw", 168156, "kj", 104.0, 0.42, 0.07, 8.42, 0.4, 90.79),
    "sugar": ("Sugars, brown", 168833, "kj", 1590.0, 0.12, 0.0, 98.09, 0.0, 1.34),
    "egg": ("Egg, whole, raw, fresh", 171287, "kcal", 143.0, 12.56, 9.51, 0.72, 0.0, 76.15),
    "carrot": ("Carrots, raw", 170393, "kcal", 41.0, 0.93, 0.24, 9.58, 2.8, 88.29),
    "salt": ("Salt, table (no energy; counted for pack weight only)", 0, "kcal", 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
}


def per100(key: str) -> dict:
    name, fdc, kind, energy, protein, fat, carb, fiber, water = RAW[key]
    kcal = energy if kind == "kcal" else energy / KJ_PER_KCAL
    return {
        "key": key,
        "name": name,
        "fdc": fdc,
        "kind": kind,
        "energy_raw": energy,
        "kcal": kcal,
        "protein": protein,
        "fat": fat,
        "carb": carb,
        "fiber": fiber,
        "water": water,
    }


def line(food_key: str, grams_per_serving: float, mode: str, label: str, measure: str) -> dict:
    food = per100(food_key)
    return {
        "food": food,
        "grams": grams_per_serving,
        "mode": mode,  # dry, pack, beef
        "label": label,
        "measure": measure,
    }


def scale(food: dict, grams: float) -> dict:
    f = grams / 100.0
    return {
        "kcal": food["kcal"] * f,
        "protein": food["protein"] * f,
        "fat": food["fat"] * f,
        "carb": food["carb"] * f,
        "fiber": food["fiber"] * f,
    }


def dry_weight(grams: float, water_pct: float) -> float:
    solids = grams * (1 - water_pct / 100.0)
    return solids / (1 - RESIDUAL_MOISTURE)


def cost_line(item: dict) -> dict:
    food = item["food"]
    grams = item["grams"]
    if item["mode"] == "beef":
        cooked_g = grams * 0.75
        cooked = per100("beef_cooked")
        nutrients = scale(cooked, cooked_g)
        packed = dry_weight(cooked_g, cooked["water"])
        basis = (
            f"{grams:.0f} g raw × 0.75 planning yield = {cooked_g:.1f} g pan-broiled, "
            f"then dried. Nutrients use cooked FDC {cooked['fdc']}, not the raw row."
        )
        water_note = cooked["water"]
    elif item["mode"] == "dry":
        nutrients = scale(food, grams)
        packed = dry_weight(grams, food["water"])
        basis = f"Dried from {grams:.0f} g. Nutrients follow that weight before drying."
        water_note = food["water"]
    else:
        nutrients = scale(food, grams)
        packed = grams
        basis = "Packed as-is. Not run through the dehydrator."
        water_note = food["water"]
    return {
        **item,
        "nutrients": nutrients,
        "packed": packed,
        "basis": basis,
        "water_note": water_note,
    }


SERVINGS = 2

RECIPES = [
    {
        "slug": "chicken-burrito-bowl",
        "title": "Chicken Burrito Bowl",
        "category": "Dinner",
        "cuisine": "Mexican",
        "badges": ["High Protein", "Trail Dinner"],
        "image": "images/dan-edwards-KwnMOxpHLE4-unsplash.jpg",
        "image_w": 1600,
        "image_h": 1066,
        "alt": "Cast-iron skillet of sausage and zucchini cooking over a campfire",
        "caption": "Camp-skillet photo for atmosphere. It is not this burrito bowl. Put a picture of your own dried batch here after you cook it.",
        "description": "A dehydrated chicken burrito bowl built from cooked breast, instant rice, black beans, a dried salsa sheet, and a little cheddar, with the oil kept in a separate trail packet.",
        "subtitle": "Rice, beans, and chicken that taste like dinner at a picnic table, dried at home so the bag is the light part.",
        "yield": "2 servings",
        "prep_iso": "PT45M",
        "cook_iso": "PT15M",
        "total_iso": "PT9H",
        "prep_label": "45 min hands-on",
        "dry_label": "7–9 hr drying",
        "trail_label": "15 min on trail",
        "difficulty": "Moderate",
        "diet": "",
        "water_ml": 240,
        "water_text": "1 cup (240 ml) boiling water per serving",
        "cold_soak": "Cold soak is a backup, not the best bowl. Use the same 1 cup of cool water, tuck the bag somewhere warm, and wait 45–60 minutes. Eat it as soon as the rice gives. Do not let a meat meal sit in the sun.",
        "shelf": "The dried chicken, rice, beans, vegetables, and salsa sheet keep for a few months in a mylar bag with an oxygen absorber, stored cool and dark. That is a planning estimate, not a lab test. The cheddar shortens it: two to three weeks in a pack that does not bake in a car, or swap in the same weight of freeze-dried cheddar for a longer trip. Keep the olive oil packet out of the bag until you pack for the hike.",
        "keywords": "dehydrated chicken burrito bowl, backpacking burrito, homemade freeze dried alternative",
        "related": [
            ("lentil-curry.html", "Lentil Curry"),
            ("beef-potato-hash.html", "Beef & Potato Hash"),
            ("thai-peanut-noodles.html", "Thai Peanut Noodles"),
        ],
        "about": [
            "This is the meal the site is built around: a bowl you would eat at a table, taken apart so it can ride in a stuff sack. Chicken, rice, and beans do the work. The salsa is dried into a sheet so you are not carrying a leaking jar, and the cheddar goes on as a crumble, not a greasy sauce.",
            "It is not the lightest dinner in the pack. A spoon of real cheese and a teaspoon of olive oil are there on purpose. If the day is long and cold, that is the point.",
        ],
        "highlights": [
            ("Real chicken, not a TVP stand-in", "Breast cooked to 165°F before it ever sees the dryer."),
            ("Oil stays in a packet", "The dried bag stays leaner, and the oil still shows up in the bowl."),
            ("One pot, or a freezer bag", "Boiling water and a long spoon. No second pan."),
        ],
        "ingredients": [
            line("chicken_raw", 140, "dry", "Boneless skinless chicken breast", "140 g raw"),
            line("rice_instant", 60, "pack", "Instant white rice, dry", "about ⅓ cup"),
            line("beans", 120, "dry", "Cooked black beans, no salt added", "about ½ cup"),
            line("cheddar", 20, "dry", "Cheddar cheese", "a heaping tablespoon, shredded"),
            line("salsa", 60, "dry", "Jarred salsa", "about ¼ cup"),
            line("pepper", 40, "dry", "Green bell pepper", "a few strips"),
            line("onion", 30, "dry", "Onion", "a small wedge"),
            line("chili", 1.5, "pack", "Chili powder", "about ½ teaspoon"),
            line("cumin", 0.6, "pack", "Ground cumin", "about ¼ teaspoon"),
            line("garlic", 0.8, "pack", "Garlic powder", "about ¼ teaspoon"),
            line("salt", 1.2, "pack", "Salt", "about ¼ teaspoon"),
            line("oil", 4, "pack", "Olive oil, packed separately", "scant 1 teaspoon"),
        ],
        "home_steps": [
            ("Cook the chicken through", "Pat the breast dry. Cook it in a bare nonstick pan, or poach it, until the center hits 165°F (74°C) on an instant-read thermometer. Rest it, then pull it into shreds no thicker than a pencil. Leave the oil out of this step."),
            ("Cook the beans if they are not already", "If you are starting from dried beans, boil them until they smash easily under a fork. Canned beans that you have rinsed work too; weigh them after rinsing. Spread them so they are not in a mound."),
            ("Dry the salsa, pepper, and onion", "Spread the salsa in a thin sheet on a liner. Slice the pepper and onion paper-thin. Dry vegetables and salsa at 135°F (57°C). The salsa is done when the sheet cracks instead of smearing, usually 6–8 hours. The vegetables are done when a cooled piece snaps."),
            ("Dry the chicken and the beans hotter", "Move the meat and beans to trays in a thin layer. Run the dehydrator at 145°F (63°C). Start checking at 6 hours. A cooled shred should snap, not bend, and a bean broken in half should show no dark, cool center. Expect 6–9 hours. Do not raise the heat to rush the middle; the outside case-hardens and traps water."),
            ("Dry the cheddar last and short", "Shred the cheddar and scatter it so the strands do not touch. Dry at 135°F until the pieces are hard chips, often 4–6 hours. If the shreds weld into an oily puddle, the pile was too thick. Fat left in a puddle will not dry; blot it and accept a shorter shelf life, or switch that portion to freeze-dried cheddar."),
            ("Pack it so the dry parts stay dry", "For each serving, bag the rice, dried chicken, dried beans, dried vegetables, salsa broken into chips, spices, and salt. Put the cheddar in a small paper or parchment fold inside the bag if the trip is longer than a weekend, so any leftover oil does not soften the chicken. Tape a 1-teaspoon olive oil packet to the outside. Label the bag with the water amount."),
        ],
        "pack_steps": [
            "One serving is one bag plus its oil packet. A two-serving cook is two bags in one pot if you want to share a spoon.",
            "Write the water line on the bag before you leave the kitchen. On a cold morning you will not remember which dinner wanted a full cup.",
            "The instant rice is still uncooked dry rice. It does not go through the dehydrator.",
        ],
        "trail_steps": [
            ("Add the water", "Boil 1 cup (240 ml) of water per serving. Stir the dry bag into the pot, or pour the water into the bag if you use a freezer-bag cozy. Add the oil."),
            ("Wait, then judge the rice", "Cover and wait 12–15 minutes. The rice should be soft all the way through and the chicken should have swollen back to shreds. If the center is still chalky, add 2 tablespoons of water, stir, and give it 3 more minutes."),
            ("Salt at the bowl, not in the pot", "Taste before you add anything else. The salsa sheet is already salty. More salt on top of a dry mistake is how trail dinners get harsh."),
        ],
        "tips": [
            ("Keep the chicken in shreds", "Cubes look tidy and then dry on the outside while the core stays leathery. Shreds finish together."),
            ("Rinse canned beans", "The brine they sit in is salt you did not measure. Rinse, drain, weigh, then dry."),
            ("Skip the flour tortilla", "A tortilla in this bag goes stale and heavy. If you want crunch, a small handful of corn chips can ride in a separate sack for day 1 or 2."),
        ],
        "safety": [
            "Cook poultry to 165°F (74°C) in the kitchen before drying. The dehydrator is not a substitute for that cook.",
            "Dry the cooked chicken at 145°F (63°C). A piece that still bends after it cools is not done; put the tray back.",
            "Cheese and olive oil go rancid faster than rice and beans. For trips past a few weeks, leave the fresh cheddar out and use freeze-dried cheddar, and keep the oil packet in the food bag you are eating this week.",
            "Rehydrate with water you would drink. Eat the bowl once it is ready. Do not save a half-eaten meat meal for later in the day.",
        ],
    },
    {
        "slug": "lentil-curry",
        "title": "Lentil Curry",
        "category": "Dinner",
        "cuisine": "Indian",
        "badges": ["Vegetarian", "Cold-soak friendly"],
        "image": "images/alina-fedorchenko-8YbwaNCRexI-unsplash.jpg",
        "image_w": 1600,
        "image_h": 1067,
        "alt": "Landscape photo used as the curry page backdrop",
        "caption": "This photo is scenery, not the curry. Replace it with your pot once you have cooked the recipe.",
        "description": "A vegetarian backpacking curry of lentils cooked and dried at home, with instant rice and coconut milk dried into a spiced sheet so it reheats with 1¼ cups of water.",
        "subtitle": "A thick, coconut-scented lentil pot for cold camps. The coconut is dried from the can, not scooped from a jar of sweetened cream.",
        "yield": "2 servings",
        "prep_iso": "PT40M",
        "cook_iso": "PT12M",
        "total_iso": "PT8H30M",
        "prep_label": "40 min hands-on",
        "dry_label": "6–8 hr drying",
        "trail_label": "12 min on trail",
        "difficulty": "Easy",
        "diet": "https://schema.org/VegetarianDiet",
        "water_ml": 300,
        "water_text": "1¼ cups (300 ml) boiling water per serving",
        "cold_soak": "This one will cold-soak if the lentils were cooked fully at home. Stir in 1¼ cups of cool water per serving, wait 30 minutes, stir again, and give split red or yellow lentils another 15 if they still have a raw dot in the center. Whole green or brown lentils often need a longer soak, closer to an hour, and they will not soften if they went into the dryer undercooked. It will not be as silky as the hot version.",
        "shelf": "Without cheese or fresh oil, this is the keeper of the set. Sealed in mylar with an oxygen absorber and kept cool, plan on several months. A zip bag in a cupboard is a few weeks. Check the coconut sheet: if it smells like old oil, compost it.",
        "keywords": "dehydrated lentil curry, vegetarian backpacking dinner, coconut lentil trail meal, green lentils, brown lentils, red lentils",
        "related": [
            ("chicken-burrito-bowl.html", "Chicken Burrito Bowl"),
            ("thai-peanut-noodles.html", "Thai Peanut Noodles"),
            ("creamy-mushroom-pasta.html", "Creamy Mushroom Pasta"),
        ],
        "about": [
            "Use the lentils you already buy. Split red or yellow lentils cook faster, about 15–20 minutes, and slump into a creamier, thicker curry. Whole green or brown lentils take longer, about 25–35 minutes, and hold their shape for a heartier bowl. Either way, cook them fully at home before you dry them. The body of the sauce is a thin sheet of canned coconut milk dried with the curry spices, so you are not depending on a mystery tub of coconut milk powder.",
            "There is a little instant rice in the bag for bulk. Leave it out if you want a stricter dal and you do not mind a hungrier hour later.",
        ],
        "highlights": [
            ("Coconut from the can", "Dried into a sheet so the fat is real coconut, measured."),
            ("No meat to babysit", "Vegetable drying temperature is enough."),
            ("Hot water or a cold soak", "The lentils are already cooked once at home. Whole lentils need to be fully tender before they dry."),
        ],
        "ingredients": [
            line("lentils", 80, "dry", "Dry lentils", "your choice of red, yellow, green, or brown; about ⅓ cup plus a spoon"),
            line("rice_instant", 45, "pack", "Instant white rice, dry", "about ¼ cup"),
            line("coconut", 70, "dry", "Unsweetened canned coconut milk", "about ¼ cup plus a spoon"),
            line("carrot", 40, "dry", "Carrot", "a small carrot, sliced thin"),
            line("onion", 30, "dry", "Onion", "a small wedge"),
            line("curry", 2.2, "pack", "Curry powder", "about 1 teaspoon"),
            line("garlic", 0.8, "pack", "Garlic powder", "about ¼ teaspoon"),
            line("cumin", 0.4, "pack", "Ground cumin", "a pinch over ⅛ teaspoon"),
            line("chili", 0.4, "pack", "Chili powder", "a pinch"),
            line("salt", 1.4, "pack", "Salt", "about ¼ teaspoon"),
        ],
        "home_steps": [
            ("Simmer the lentils", "Rinse the lentils until the water runs mostly clear. Cover them with plenty of unsalted water. Split red or yellow lentils usually need 15–20 minutes; cook them until they slump and thicken the pot, without turning them into a smooth puree. Whole green or brown lentils usually need 25–35 minutes; cook them until a lentil mashes easily and has no chalky or pale center. Whole lentils that are only half-cooked stay hard after drying and come back poorly on trail. Drain them well."),
            ("Cook the coconut down to a paintable sauce", "Stir the coconut milk with the curry powder, cumin, garlic powder, and chili in a small pan. Simmer 3–4 minutes until it is a thick paste you can spread. Do not use sweetened cream of coconut. That is a dessert product and it dries sticky."),
            ("Load the trays", "Spread the lentils, the coconut paste, the thin carrot coins, and the onion so nothing is stacked. The coconut paste wants a liner or it will drip through the mesh."),
            ("Dry and test", "Set the dehydrator to 135°F (57°C). The coconut sheet is done when it flexes once and then cracks, often around 6 hours. Lentils are done when a cooled spoonful rattles, not clumps, and a crushed lentil is dry in the middle. Whole green or brown lentils need that same test: a cooled lentil that still feels dense in the middle is not ready for the bag. Onions and carrots should snap. Give the batch 6–8 hours and rotate trays if your machine has a hot spot."),
            ("Bag it", "Break the coconut sheet into chips so it does not land as one chewy tile. Mix lentils, coconut chips, vegetables, instant rice, and salt. One bag per serving. The rice stays raw and dry; do not cook it first or you will dry it twice for no gain."),
        ],
        "pack_steps": [
            "Each serving is its own bag. The coconut chips belong in the bag, not in a side packet, because they need the soak to melt.",
            "If you are packing for a week, an oxygen absorber in a mylar bag beats a thin sandwich bag. Coconut fat is the ingredient that ages first.",
        ],
        "trail_steps": [
            ("Pour and stir", "Add 1¼ cups (300 ml) of boiling water per serving. Stir so the coconut chips are not stuck to the bottom in a lump."),
            ("Rest", "Cover 10–12 minutes. Stir once halfway. Split red or yellow lentils usually thicken in that window. Whole green or brown lentils may want 3 more minutes; they should be tender, not chalky. The curry should look thick, not like soup and not like damp gravel."),
            ("Fix the texture", "Too thick: a spoon of water. Too thin: wait three more minutes with the lid off. Salt only after that. Cold-soak directions are in the note under the steps."),
        ],
        "tips": [
            ("Pick the lentil for the bowl you want", "Split red or yellow lentils cook in about 15–20 minutes and make a creamier, thicker curry. Whole green or brown lentils take about 25–35 minutes and keep more of their shape. Cook whole lentils until they mash under a spoon before you dry them, or they stay hard on trail."),
            ("Taste the curry powder at home", "A mild jar and a hot jar are not the same teaspoon. Cook one serving in your kitchen pot before you trust a week of bags."),
            ("A lime wedge is optional weight", "If you have a lemon or lime packet you already carry for water, a drop at the end wakes the coconut up."),
        ],
        "safety": [
            "This pot has no meat and no fresh dairy. The risk is under-dried lentils that mold in the bag. If a cooled lentil bends or feels cool in the center, it is not done. Whole green or brown lentils also have to be fully tender before drying; a firm center will not finish cooking in the dehydrator or in a short trail soak.",
            "Coconut milk is high in fat. Fat does not mold the way wet vegetables do, but it does go stale. Smell the sheet before a long trip.",
            "Use unsweetened canned coconut milk. Sweetened cream of coconut is a different food and will not match these numbers.",
            "Cold-soaked or hot, boil or treat the water first if the source is not one you already trust to drink.",
        ],
    },
    {
        "slug": "beef-potato-hash",
        "title": "Beef & Potato Hash",
        "category": "Dinner",
        "cuisine": "American",
        "badges": ["High Protein", "Hot water only"],
        "image": "images/m-b-Tr-faG4v38w-unsplash.jpg",
        "image_w": 1600,
        "image_h": 800,
        "alt": "Wide landscape photo used on the hash page",
        "caption": "Scenery only. The hash itself should get a photo after you kitchen-test it.",
        "description": "A dehydrated hash of 93% lean ground beef, cooked to 160°F and blotted, with dried potatoes, onion, and paprika. Olive oil rides along in a separate packet.",
        "subtitle": "Skillet hash without the skillet weight: lean beef and potatoes dried hard, then brought back with boiling water.",
        "yield": "2 servings",
        "prep_iso": "PT50M",
        "cook_iso": "PT18M",
        "total_iso": "PT10H",
        "prep_label": "50 min hands-on",
        "dry_label": "8–10 hr drying",
        "trail_label": "18 min on trail",
        "difficulty": "Moderate",
        "diet": "",
        "water_ml": 260,
        "water_text": "1 cup plus 1 tablespoon (260 ml) boiling water per serving",
        "cold_soak": "Do not cold-soak this one. Beef that sits in cold water rehydrates poorly and spends too long in the temperature range where you would not leave a leftover on the counter.",
        "shelf": "Truly dry, blotted beef in mylar with an oxygen absorber is a few-months food if the bag stays cool. Grease you failed to blot cuts that short. The oil packet is for the week you are walking, not for the cupboard all winter. Weigh a test batch: the calorie math assumes a 75% cooked yield from the raw beef.",
        "keywords": "dehydrated beef potato hash, lean ground beef backpacking meal, trail hash",
        "related": [
            ("chicken-burrito-bowl.html", "Chicken Burrito Bowl"),
            ("egg-potato-scramble.html", "Egg & Potato Scramble"),
            ("creamy-mushroom-pasta.html", "Creamy Mushroom Pasta"),
        ],
        "about": [
            "Hash earns its place because potatoes and lean beef are ordinary grocery food, and they dry honestly if you keep the fat low. Ninety-three percent lean is the starting point. Fattier beef looks juicy in the pan and then weeps in the dehydrator. The bowl is not as dense as a nut-butter dinner. On a big mile day, eat it and then a handful of whatever fat you already carry.",
            "The numbers treat the beef as pan-broiled and blotted, at a planning yield of three-quarters of the raw weight. Your pan will not hit that on the nose. Weigh the cooked, blotted beef once. If you are far from 75%, the bag is still safe to eat; the calorie line on the label is the thing to rewrite.",
        ],
        "highlights": [
            ("93% lean, then blotted", "Fat left in the pan is fat that will not dry."),
            ("Potatoes for bulk", "Dried thin, they come back without a second fry."),
            ("Hot water only", "This is a boiled-water dinner, not a cold soak."),
        ],
        "ingredients": [
            line("beef_raw", 170, "beef", "93% lean ground beef", "about 6 oz raw"),
            line("potato", 220, "dry", "Potato, skin on", "one medium potato"),
            line("onion", 40, "dry", "Onion", "a few thin slices"),
            line("pepper", 35, "dry", "Green bell pepper", "a few strips"),
            line("paprika", 1.2, "pack", "Paprika", "about ½ teaspoon"),
            line("garlic", 0.8, "pack", "Garlic powder", "about ¼ teaspoon"),
            line("peppercorn", 0.3, "pack", "Black pepper", "a few grinds"),
            line("salt", 1.3, "pack", "Salt", "about ¼ teaspoon"),
            line("oil", 4, "pack", "Olive oil, packed separately", "scant 1 teaspoon"),
        ],
        "home_steps": [
            ("Brown the beef and take its temperature", "Cook the beef in a nonstick pan without adding oil, breaking it into pieces the size of peas. It is done when a thermometer in the thickest crumble reads 160°F (71°C) and no pink remains. Tilt the pan and blot the meat on a towel or paper until the towel stops picking up shine."),
            ("Cook the potato just through", "Dice the potato into pieces no bigger than a fingernail, skin on if you like the fiber. Boil until a piece is tender but not falling into mash, then drain and pat dry. Mashed potato dries into a horn that never rehydrates evenly."),
            ("Dry the meat at the meat setting", "Spread the blotted beef in a layer one crumble deep. Dry at 145°F (63°C). At 7 hours, cool a spoonful. The pieces should snap and a broken crumble should be the same color through the middle. Plan on 8–10 hours. Any bead of fat on the tray goes back to the towel, not into the bag."),
            ("Dry the vegetables milder", "Potatoes, onion, and pepper go on their own trays at 135°F (57°C) until a cooled potato cube snaps or, if it is a little leathery, shows no moist line when you break it. Often 7–9 hours."),
            ("Bag without the oil", "Mix beef, potatoes, onion, pepper, paprika, garlic, pepper, and salt. The olive oil goes in a separate packet taped to the bag. Label it: 1 cup plus 1 tablespoon (260 ml) boiling water, 18 minutes, add oil."),
        ],
        "pack_steps": [
            "One bag per serving, oil packet on the outside.",
            "If your cooked beef weighed much more or less than about 128 g per serving after blotting, write the real weight on the bag and treat the printed calories as a starting estimate.",
        ],
        "trail_steps": [
            ("Boil, then cover", "Add 1 cup plus 1 tablespoon (260 ml) of boiling water per serving and the oil. Stir so the potato cubes are all wet."),
            ("Give the potatoes the full time", "Cover 15–18 minutes. Potatoes are the slow part. The beef will look done first. Wait for a potato center that yields to a spoon."),
            ("Do not save leftovers", "Eat it while it is hot. If the pot is too dry at minute 15, add 2 tablespoons of water. If it is soupy, simmer one minute with the lid off."),
        ],
        "tips": [
            ("Pea-sized crumbles", "A meatball dries into a marble with a damp heart. Break the beef up while it fries."),
            ("Salt the bag, not the boil", "Potato water you throw out takes salt with it. The salt in this recipe is in the dry mix."),
            ("A fried egg on day 2", "If you are carrying the scramble from this site for breakfast, a spoon of dried egg on the hash is a fair trade. Cook that idea at home before you count on it."),
        ],
        "safety": [
            "Ground beef must reach 160°F (71°C) before drying. Color is a weak test. Use a thermometer.",
            "Use 93% lean or leaner. Higher fat stays soft, smells stale early, and keeps the center from drying.",
            "Dry beef at 145°F (63°C). Vegetables can sit at 135°F on another tray.",
            "No cold soak. Rehydrate with boiling water and eat it promptly.",
            "The 75% yield is a planning figure so the calories have a cooked-beef basis. Your kitchen scale is the correction.",
        ],
    },
    {
        "slug": "creamy-mushroom-pasta",
        "title": "Creamy Mushroom Pasta",
        "category": "Dinner",
        "cuisine": "Italian",
        "badges": ["Vegetarian", "Comfort"],
        "image": "images/neom-0SUho_B0nus-unsplash.jpg",
        "image_w": 1600,
        "image_h": 1067,
        "alt": "Landscape photo used on the mushroom pasta page",
        "caption": "Not a photo of the pasta. Swap it for your own bowl when you test the batch.",
        "description": "Small pasta boiled a minute shy of tender, dried, and bagged with dried mushrooms, nonfat milk powder, and a little Parmesan for a one-pot trail skillet.",
        "subtitle": "A pot of mushrooms and pasta that turns creamy from milk powder, not from a pouch of cheese sauce.",
        "yield": "2 servings",
        "prep_iso": "PT40M",
        "cook_iso": "PT12M",
        "total_iso": "PT8H",
        "prep_label": "40 min hands-on",
        "dry_label": "6–8 hr drying",
        "trail_label": "12 min on trail",
        "difficulty": "Easy",
        "diet": "https://schema.org/VegetarianDiet",
        "water_ml": 300,
        "water_text": "1¼ cups (300 ml) boiling water per serving",
        "cold_soak": "Cold water leaves this pasta chalky in the middle. Use boiling water.",
        "shelf": "Milk powder and a small amount of Parmesan are the fragile pieces. In mylar with an oxygen absorber, plan on one to two months and shorter if the bag lives in a hot trunk. For a thru-hike resupply you will not eat for many weeks, leave the Parmesan out and add it fresh in town.",
        "keywords": "dehydrated mushroom pasta, backpacking creamy pasta, milk powder trail dinner",
        "related": [
            ("thai-peanut-noodles.html", "Thai Peanut Noodles"),
            ("lentil-curry.html", "Lentil Curry"),
            ("chicken-burrito-bowl.html", "Chicken Burrito Bowl"),
        ],
        "about": [
            "The creaminess here is nonfat milk powder blooming in hot water, with Parmesan for the salty edge. That is a different dinner from a mac-and-cheese pouch, and it is one you can make from a mushroom carton and a box of small pasta.",
            "Boil the pasta short on purpose. The dehydrator does not finish the cooking. The trail soak does. Pasta boiled to mush dries into tiles.",
        ],
        "highlights": [
            ("Pasta boiled shy of done", "The second soften happens in camp."),
            ("Nonfat milk powder", "Lower fat than a cheese sauce, and it actually dries."),
            ("Mushrooms for the chew", "Sliced thin, they shrink to almost nothing and come back."),
        ],
        "ingredients": [
            line("pasta", 100, "dry", "Small dry pasta (ditalini or stars)", "about 1 cup dry"),
            line("mushroom", 110, "dry", "White mushrooms", "a small handful, sliced thin"),
            line("milk", 24, "pack", "Nonfat dry milk", "about 3 tablespoons"),
            line("parmesan", 12, "pack", "Grated Parmesan", "about 2 tablespoons"),
            line("onion", 20, "dry", "Onion", "a thin slice or two"),
            line("garlic", 0.8, "pack", "Garlic powder", "about ¼ teaspoon"),
            line("peppercorn", 0.2, "pack", "Black pepper", "a grind"),
            line("salt", 1.0, "pack", "Salt", "a scant ¼ teaspoon"),
        ],
        "home_steps": [
            ("Boil the pasta short", "Salt a pot of water and boil the pasta until it is still firm at the center, about a minute under the box time. Drain, rinse with a little cool water so the pieces do not glue, and shake the colander hard."),
            ("Slice the mushrooms thin", "Cut them so you can almost see through a slice. A thick slice dries on the rim and stays wet in the gills. Spread them with the onion. No oil in the pan; oil on mushrooms keeps them leathery."),
            ("Dry", "Pasta, mushrooms, and onion go in at 135°F (57°C). Pasta is done when a cooled piece snaps cleanly, often 5–7 hours. Mushrooms are done when they are crisp chips, often 6–8 hours. If the pasta welds into a sheet, you did not shake it dry enough before the tray; break it up and keep going."),
            ("Bag the powder on top", "Put pasta, mushrooms, onion, garlic, pepper, and salt in the bag. Nest the milk powder and Parmesan in a tiny twist of paper if you are worried about clumps, or stir them through. They are already dry. Do not dehydrate the milk powder; it is already the dried ingredient."),
        ],
        "pack_steps": [
            "One serving per bag. Milk powder clumps if the bag is left open in a damp tent, so close it.",
            "Parmesan is the fatty note. For a long cache, pack the pasta and mushrooms now and add the cheese when you pick the bag up.",
        ],
        "trail_steps": [
            ("Boiling water, then a stir at the start", "Add 1¼ cups (300 ml) of boiling water per serving. Stir immediately so the milk powder does not sit in a dry pocket and turn grainy."),
            ("Ten to twelve minutes", "Cover. At 10 minutes the pasta should be tender and the mushrooms soft. The pot should look like a loose cream, not a broth."),
            ("Adjust once", "Grainy sauce: a spoon of water and a hard stir. Soup: two more minutes uncovered. Pepper is already in the bag."),
        ],
        "tips": [
            ("Small shapes only", "Penne and spaghetti take longer and dry in awkward sticks. Stars, ditalini, or broken small elbows fit the tray and the soak."),
            ("Do not use whole milk powder if you want the longer keep", "It works, and it is richer, and the fat shortens the shelf life. The math on this page is the nonfat kind."),
            ("A handful of spinach", "If you dry a few leaves next to the mushrooms, they weigh almost nothing. They are not in the calorie line."),
        ],
        "safety": [
            "There is no meat. The safety work is dryness and the dairy.",
            "Nonfat milk powder is the right dairy for a bag you will carry. Do not dehydrate fluid milk for this recipe; it is fussier and easier to under-dry.",
            "Parmesan still contains fat. Smell it if the bag has been warm. Sharp or painty means throw it out.",
            "Boiling water only. A cold soak will not finish pasta that was deliberately undercooked.",
        ],
    },
    {
        "slug": "thai-peanut-noodles",
        "title": "Thai Peanut Noodles",
        "category": "Dinner",
        "cuisine": "Thai",
        "badges": ["Vegetarian", "Cold-soak friendly"],
        "image": "images/marissa-grootes-ck0i9Dnjtj0-unsplash.jpg",
        "image_w": 1600,
        "image_h": 2416,
        "alt": "Portrait landscape photo used on the peanut noodle page",
        "caption": "Trail scenery, not the noodles. Use your own photo after a kitchen test.",
        "description": "Dry rice noodles with a peanut-tamari sauce, lime, and thin dried vegetables. The noodles cold-soak, and the peanut butter stays a paste so you stir it in after the ribbons go clear.",
        "subtitle": "Rice noodles and a peanut sauce you can eat from the pot or from a cold-soaked bag on a long ridge.",
        "yield": "2 servings",
        "prep_iso": "PT35M",
        "cook_iso": "PT15M",
        "total_iso": "PT7H",
        "prep_label": "35 min hands-on",
        "dry_label": "5–7 hr drying",
        "trail_label": "15 min hot, or 40 min cold",
        "difficulty": "Easy",
        "diet": "https://schema.org/VegetarianDiet",
        "water_ml": 240,
        "water_text": "1 cup (240 ml) water per serving",
        "cold_soak": "Cold soak is a real option here. Cover the dry noodles and vegetables with 1 cup of cool treated water. Wait 25 minutes, stir, then mash in the peanut paste and wait 10 more minutes. If the noodles are still white in the center, give them water and time, not a boil you do not have.",
        "shelf": "The dried noodles and vegetables keep well. Peanut butter is half oil. In the same bag it perfumes everything and ages faster, so the paste lives in a small leakproof tube or jar you finish over a couple of weeks. The dried tamari-lime sheet can stay with the noodles for a few months in mylar.",
        "keywords": "dehydrated thai peanut noodles, cold soak backpacking noodles, peanut sauce trail dinner",
        "related": [
            ("lentil-curry.html", "Lentil Curry"),
            ("creamy-mushroom-pasta.html", "Creamy Mushroom Pasta"),
            ("chicken-burrito-bowl.html", "Chicken Burrito Bowl"),
        ],
        "about": [
            "Thin rice noodles do not need a precook. They go clear in hot water, and they will do it in cold water if you are out of fuel. The sauce is split on purpose: peanut butter stays a paste you stir in at the end, and the tamari, lime, and sugar are dried into a sheet so you are not carrying a bottle of soy up a pass.",
            "Stir the paste in only after the noodles have relaxed. Peanut fat smeared on stiff noodles coats them and the middles stay raw.",
        ],
        "highlights": [
            ("Noodles that cold-soak", "Useful when the wind says no stove."),
            ("Peanut butter added last", "The fat does not seal the noodles shut."),
            ("Soy and lime dried at home", "No leaky mini-bottle of tamari."),
        ],
        "ingredients": [
            line("noodles", 80, "pack", "Dry rice noodles, the thin kind", "80 g"),
            line("pb", 32, "pack", "Smooth peanut butter", "about 2 tablespoons"),
            line("tamari", 8, "dry", "Tamari soy sauce", "about 1½ teaspoons"),
            line("lime", 8, "dry", "Lime juice", "about 1½ teaspoons"),
            line("carrot", 40, "dry", "Carrot", "a small carrot, in matchsticks"),
            line("pepper", 30, "dry", "Green bell pepper", "a few matchsticks"),
            line("sugar", 6, "pack", "Brown sugar", "about 1 teaspoon"),
            line("garlic", 0.8, "pack", "Garlic powder", "about ¼ teaspoon"),
            line("chili", 0.5, "pack", "Chili powder", "a pinch"),
            line("salt", 0.3, "pack", "Salt", "a small pinch; the tamari is already salty"),
        ],
        "home_steps": [
            ("Make the salty sheet", "Stir the tamari, lime juice, brown sugar, garlic powder, and chili in a small pan just until the sugar dissolves. Spread it thin on a liner. Dry at 135°F (57°C) until it is a brittle, dark sheet, often 4–6 hours. Break it into chips."),
            ("Dry the vegetables", "Cut carrot and pepper into matchsticks. Same temperature, until they snap. Often 6–7 hours."),
            ("Do not dry the peanut butter", "Leave it as paste. Drying it makes a hard tile that melts back slowly and sticks to noodles too early. Pack 32 g per serving, about two tablespoons, in a small jar or a sturdy tube you can share across dinners."),
            ("Bag the dry half", "Noodles, vegetable matchsticks, tamari-lime chips, and the pinch of salt go in the meal bag. The peanut butter does not. Break the rice noodles so they fit the bag; long ribbons poke holes."),
        ],
        "pack_steps": [
            "Noodle bag plus a dab of peanut butter you can measure. If several dinners share one tube, mark 2 tablespoons (32 g) on a piece of tape so you do not spend the whole tube on night one.",
            "Tamari in this recipe is the wheat-style soy sauce in the USDA row we used (tamari). If your bottle lists wheat and that matters for you, read the label. The grams stay the same.",
        ],
        "trail_steps": [
            ("Soak the noodles naked", "Add 1 cup (240 ml) of boiling water to the noodle bag only. No peanut butter yet. Cover 8–10 minutes, until the ribbons are clear and soft."),
            ("Then the paste", "Stir the peanut butter into the hot noodles with the tamari-lime chips. The chips dissolve as you stir. Wait 2 minutes and taste."),
            ("Loosen if you need to", "A spoon of water if the sauce is concrete. These noodles also cold-soak; use the cold-soak note if the stove stays packed."),
        ],
        "tips": [
            ("Thin noodles, not pad thai width", "The wide belts need more time than a cold soak wants to give them."),
            ("Sugar in the sheet, not in camp", "Brown sugar in a zip bag turns into a rock. It is already in the dried sauce."),
            ("Chili is a pinch on purpose", "You can carry a second pinch in a straw if you like it hotter. The printed bowl is warm, not a dare."),
        ],
        "safety": [
            "No meat and no dairy. Peanut butter is the high-fat ingredient. Keep it in the tube you will finish, not in a summer cache for next year.",
            "Peanut allergy: this dinner is not a maybe. Label the bag in large letters if you cook for a group.",
            "The tamari-lime sheet should be brittle. A bendy sheet still has water and can mold.",
            "Cold-soak water still has to be water you treated. The soak is not a purification step.",
        ],
    },
    {
        "slug": "egg-potato-scramble",
        "title": "Egg & Potato Scramble",
        "category": "Breakfast",
        "cuisine": "American",
        "badges": ["Breakfast", "Hot water only"],
        "image": "images/dariusz-sankowski-3OiYMgDKJ6k-unsplash.jpg",
        "image_w": 1600,
        "image_h": 1200,
        "alt": "Notebook, camera, and map on a wooden table",
        "caption": "A desk photo, not breakfast. Replace it when you have dried a batch of this scramble.",
        "description": "Two eggs scrambled firm and dried to a sandy crumble, with dried potatoes, a little cheddar, and paprika. Hot water only, eaten as soon as it thickens.",
        "subtitle": "A skillet breakfast dried into crumbs and potato dice, ready when the first pot of water is.",
        "yield": "2 servings",
        "prep_iso": "PT40M",
        "cook_iso": "PT12M",
        "total_iso": "PT8H30M",
        "prep_label": "40 min hands-on",
        "dry_label": "6–8 hr drying",
        "trail_label": "12 min on trail",
        "difficulty": "Moderate",
        "diet": "",
        "water_ml": 240,
        "water_text": "1 cup (240 ml) boiling water per serving",
        "cold_soak": "Do not cold-soak the eggs. They turn rubbery and they sit too long in a cool bag. This breakfast wants boiling water and a prompt spoon.",
        "shelf": "Home-dried eggs are a short-keep food: two to four weeks in mylar, cool and dry, and less if the pack is hot. If you need a breakfast that waits in a resupply box for months, use about 38 g of commercial dried whole egg per serving in place of the three fresh eggs and redo the calorie line from that jar. The potato and vegetables outlast the eggs.",
        "keywords": "dehydrated egg potato scramble, backpacking breakfast eggs, dried scrambled eggs",
        "related": [
            ("beef-potato-hash.html", "Beef & Potato Hash"),
            ("power-oatmeal.html", "Power Oatmeal"),
            ("chicken-burrito-bowl.html", "Chicken Burrito Bowl"),
        ],
        "about": [
            "Dried eggs have a bad reputation because people dry them glossy and thick. Scramble them until the shine is gone, spread them thin, and they come back as a soft crumble instead of a pencil eraser. The potato is the part that makes it breakfast instead of a salty snack.",
            "There is already a sweet oat breakfast on this site. This one is the savory morning, for the day you do not want cinnamon.",
        ],
        "highlights": [
            ("Eggs cooked firm first", "The dryer is not where you finish a wet scramble."),
            ("A little cheddar, not a blanket", "Enough to taste, not enough to grease the tray."),
            ("Pairs with the hash spices", "Paprika and potato, so the shopping list overlaps."),
        ],
        "ingredients": [
            line("egg", 150, "dry", "Whole eggs", "3 large eggs, about 150 g cracked"),
            line("potato", 180, "dry", "Potato", "one medium-small potato"),
            line("onion", 30, "dry", "Onion", "a small wedge"),
            line("pepper", 25, "dry", "Green bell pepper", "a short strip"),
            line("cheddar", 15, "dry", "Cheddar cheese", "about 1 tablespoon, shredded"),
            line("paprika", 0.8, "pack", "Paprika", "about ¼ teaspoon"),
            line("garlic", 0.6, "pack", "Garlic powder", "a scant ¼ teaspoon"),
            line("peppercorn", 0.2, "pack", "Black pepper", "a grind"),
            line("salt", 1.2, "pack", "Salt", "about ¼ teaspoon"),
        ],
        "home_steps": [
            ("Scramble until the shine is gone", "Beat the eggs. Cook them in a nonstick pan without oil, stirring, until they are firm curds and no liquid runs when you tilt the pan. A thermometer in the curds should read at least 160°F (71°C). Glossy, custardy eggs dry into rubber."),
            ("Dice and boil the potato", "Small dice, boiled until just tender, drained, and patted dry. Same idea as the hash: mash dries badly."),
            ("Dry eggs hotter than vegetables", "Spread the egg crumble one curd deep and the cheddar shreds so they barely touch. Dry at 145°F (63°C). The egg is done when the crumble is sandy and a piece crushed in your fingers does not smear, often 5–7 hours. Cheddar is done when the shreds are hard chips. If the cheese melts into a sheet, the layer was too heavy; chip it apart and keep drying."),
            ("Dry potatoes, onion, and pepper at 135°F", "They share a tray. Done when a cooled potato piece snaps or breaks without a wet line. Often 7–8 hours."),
            ("Bag and label the short date", "Mix everything, including paprika, garlic, pepper, and salt. Write the dry date on the bag. This is not the dinner you bury in a cache until August unless you switch to commercial dried egg."),
        ],
        "pack_steps": [
            "One serving per bag. Keep it in the part of the pack that is not against your back on the hottest day, if you have a choice.",
            "If you swap commercial dried egg, match the weight of your dried crumble from a test batch, or use about 38 g of dried whole egg in place of the three fresh eggs and recompute. The potato side of the recipe does not change.",
        ],
        "trail_steps": [
            ("Boiling water over the crumble", "Add 1 cup (240 ml) of boiling water per serving. Stir. The egg should look like a soft scramble within a few minutes, and the potato needs the rest of the time."),
            ("Ten to twelve minutes covered", "Taste a potato cube. If it is still hard, add a spoon of water and wait three minutes. The eggs will not get more done with extra time; they were cooked at home."),
            ("Eat it then", "This is not a meal that rides in a pocket until second breakfast. Finish the pot."),
        ],
        "tips": [
            ("Nonstick, no oil", "Oil in the scramble makes the dryer work harder and the shelf life shorter. The cheddar is the fat in this bag."),
            ("Sandy, not powdered", "You do not need to mill the eggs to dust. Crumble is enough, and dust sticks to the bag."),
            ("A hot sauce packet", "If you already carry one, it belongs here more than on the oatmeal."),
        ],
        "safety": [
            "Cook eggs until the curds are firm and at least 160°F (71°C) before they go on a tray.",
            "Dry the cooked eggs at 145°F (63°C), the same idea as cooked meat, until they are sandy and do not smear.",
            "Home-dried eggs are a short-storage food. Commercial dried egg is the better choice for a box that sits in a post office.",
            "Cheddar has the same caution as the burrito bowl: a few weeks, cool and dry, or use freeze-dried cheddar.",
            "No cold soak. Boiling water, then eat.",
        ],
    },
]


def fmt_g(value: float) -> str:
    if abs(value - round(value)) < 0.05:
        return f"{value:.0f}"
    return f"{value:.1f}"


def analyze(recipe: dict) -> dict:
    rows = [cost_line(item) for item in recipe["ingredients"]]
    totals = {"kcal": 0.0, "protein": 0.0, "fat": 0.0, "carb": 0.0, "fiber": 0.0, "packed": 0.0}
    for row in rows:
        for key in ("kcal", "protein", "fat", "carb", "fiber"):
            totals[key] += row["nutrients"][key]
        totals["packed"] += row["packed"]
    ounces = totals["packed"] / 28.3495
    totals["ounces"] = ounces
    totals["kcal_per_oz"] = totals["kcal"] / ounces if ounces else 0
    return {"rows": rows, "per": totals}


def batch_grams(grams: float) -> str:
    total = grams * SERVINGS
    return fmt_g(total)


def e(text: str) -> str:
    return html.escape(text, quote=True)


def json_ld(recipe: dict, stats: dict) -> str:
    per = stats["per"]
    ingredients = []
    for row in stats["rows"]:
        ingredients.append(
            f"{batch_grams(row['grams'])} g {row['label']} ({row['measure']} per serving)"
        )
    steps = []
    for group_name, key in (
        ("Home prep", "home_steps"),
        ("Packing", "pack_steps"),
        ("On the trail", "trail_steps"),
    ):
        block = recipe[key]
        if key == "pack_steps":
            for i, text in enumerate(block, 1):
                steps.append({
                    "@type": "HowToStep",
                    "name": f"Packing {i}",
                    "text": text,
                })
        else:
            for title, text in block:
                steps.append({
                    "@type": "HowToStep",
                    "name": title,
                    "text": text,
                })
    image = f"{SITE}/{recipe['image']}"
    data = {
        "@context": "https://schema.org",
        "@type": "Recipe",
        "name": recipe["title"],
        "image": [image],
        "author": {"@type": "Organization", "name": "FeatherMeals"},
        "publisher": {"@type": "Organization", "name": "FeatherMeals", "url": SITE + "/"},
        "datePublished": "2026-12-14",
        "description": recipe["description"],
        "recipeYield": recipe["yield"],
        "recipeCategory": recipe["category"],
        "recipeCuisine": recipe["cuisine"],
        "keywords": recipe["keywords"],
        "prepTime": recipe["prep_iso"],
        "cookTime": recipe["cook_iso"],
        "totalTime": recipe["total_iso"],
        "recipeIngredient": ingredients,
        "recipeInstructions": steps,
        "nutrition": {
            "@type": "NutritionInformation",
            "servingSize": "1 serving",
            "calories": f"{per['kcal']:.0f} calories",
            "proteinContent": f"{per['protein']:.1f} g",
            "fatContent": f"{per['fat']:.1f} g",
            "carbohydrateContent": f"{per['carb']:.1f} g",
            "fiberContent": f"{per['fiber']:.1f} g",
        },
    }
    if recipe["diet"]:
        data["suitableForDiet"] = recipe["diet"]
    return json.dumps(data, indent=2)


NAV = """
    <a class="skip-link" href="#content">Skip to content</a>
    <script src="site-chrome.js"></script>
"""
FOOTER = '<script src="site-chrome.js"></script>'


def head(recipe: dict, stats: dict) -> str:
    per = stats["per"]
    url = f"{SITE}/{recipe['slug']}.html"
    title = f"{recipe['title']} - FeatherMeals"
    desc = recipe["description"]
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <link rel="icon" type="image/svg+xml" href="feather.svg">
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{e(title)}</title>
    <meta name="description" content="{e(desc)}">
    <link rel="canonical" href="{url}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="FeatherMeals">
    <meta property="og:title" content="{e(title)}">
    <meta property="og:description" content="{e(desc)}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="{SITE}/feather-share.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{e(title)}">
    <meta name="twitter:description" content="{e(desc)}">
    <meta name="twitter:image" content="{SITE}/feather-share.png">
    <link rel="stylesheet" href="fonts.css">
    <link rel="stylesheet" href="styles.css">
    <script type="application/ld+json">
{json_ld(recipe, stats)}
    </script>
</head>
"""


ICON_PATHS = {
    "clock": '<circle cx="12" cy="12" r="8.25"/><path d="M12 7.5V12l3.2 2"/>',
    "weight": '<path d="M8.2 8.2h7.6l1.7 11.3H6.5L8.2 8.2z"/><path d="M9.4 8.2a2.6 2.6 0 1 1 5.2 0"/>',
    "fire": '<path d="M12 3.5c1.8 2.4 2.2 4.2 1.4 6.1 1.7-.4 3.4.6 4.1 2.4.9 2.3-.1 5.1-2.4 6.4A6.4 6.4 0 0 1 5.6 16c-.8-2.2.1-4.5 1.8-5.7.4 1.6 1.5 2.5 2.7 2.6C9.4 10.4 10.2 7.4 12 3.5z"/>',
    "signal": '<path d="M5 16.5v3"/><path d="M9.5 13v6.5"/><path d="M14 9.5V19.5"/><path d="M18.5 6v13.5"/>',
    "utensils": '<path d="M8 3.5v7.2c0 1.3-.9 2.3-2 2.3S4 12 4 10.7V3.5"/><path d="M6 13v7.5"/><path d="M16.5 3.5c2.2 1.4 3.2 3.6 3.2 6.2 0 2.2-1.2 3.6-3.2 4.1V20.5"/>',
    "mountain": '<path d="m3.5 18.5 6.2-10 3.1 4.6 2.1-2.8 5.6 8.2H3.5z"/>',
    "balance-scale": '<path d="M12 4.5v15"/><path d="M7 19.5h10"/><path d="M5 8.5h14"/><path d="M5 8.5 2.8 14h4.4L5 8.5z"/><path d="M19 8.5 16.8 14h4.4L19 8.5z"/>',
    "check": '<path d="M5 12.5 9.5 17 19 7.5"/>',
}


def icon(name: str) -> str:
    return (
        f'<svg class="icon icon-{name}" viewBox="0 0 24 24" width="1em" height="1em" '
        f'focusable="false" aria-hidden="true">{ICON_PATHS[name]}</svg>'
    )


def steps_html(pairs) -> str:
    parts = ['<div class="instructions">']
    for i, (title, text) in enumerate(pairs, 1):
        parts.append(
            f"""<div class="instruction-step"><div class="step-number">{i}</div><div class="step-content"><h3>{e(title)}</h3><p>{e(text)}</p></div></div>"""
        )
    parts.append("</div>")
    return "\n".join(parts)


def page(recipe: dict, stats: dict) -> str:
    per = stats["per"]
    badges = "".join(f'<span class="recipe-badge">{e(b)}</span>' for b in recipe["badges"])
    ingredients = []
    for row in stats["rows"]:
        ingredients.append(
            f"<li><strong>{batch_grams(row['grams'])} g</strong> {e(row['label'])} "
            f"<span class=\"ingredient-note\">({e(row['measure'])} per serving)</span></li>"
        )
    highlights = []
    for title, text in recipe["highlights"]:
        highlights.append(
            f'<div class="highlight-item">{icon("check")}<div><strong>{e(title)}</strong><p>{e(text)}</p></div></div>'
        )
    tips = []
    for title, text in recipe["tips"]:
        tips.append(f'<div class="tip-card"><h3>{e(title)}</h3><p>{e(text)}</p></div>')
    safety = "".join(f"<li>{e(item)}</li>" for item in recipe["safety"])
    about = "".join(f"<p>{e(p)}</p>" for p in recipe["about"])
    packing = "".join(f"<li>{e(p)}</li>" for p in recipe["pack_steps"])
    related = []
    for href, name in recipe["related"]:
        related.append(
            f'<article class="related-card"><h3>{e(name)}</h3><a class="btn btn-outline" href="{href}">View Recipe</a></article>'
        )
    macro_rows = []
    for row in stats["rows"]:
        n = row["nutrients"]
        macro_rows.append(
            "<tr>"
            f"<td>{e(row['label'])}</td>"
            f"<td>{fmt_g(row['grams'])} g</td>"
            f"<td>{fmt_g(row['packed'])} g</td>"
            f"<td>{n['kcal']:.0f}</td>"
            f"<td>{n['protein']:.1f}</td>"
            f"<td>{n['fat']:.1f}</td>"
            f"<td>{n['carb']:.1f}</td>"
            "</tr>"
        )
    return head(recipe, stats) + f"""
<body>
{NAV}
    <header class="recipe-hero">
        <div class="recipe-hero-image">
            <img src="{recipe['image']}" alt="{e(recipe['alt'])}" width="{recipe['image_w']}" height="{recipe['image_h']}" fetchpriority="high">
            <div class="recipe-hero-overlay">
                <div class="container">
                    <div class="recipe-hero-content">
                        <div class="recipe-badges">{badges}</div>
                        <h1 class="recipe-title">{e(recipe['title'])}</h1>
                        <p class="recipe-subtitle">{e(recipe['subtitle'])}</p>
                        <div class="recipe-stats">
                            <span>{icon("clock")} {e(recipe['trail_label'])}</span>
                            <span>{icon("weight")} {per['packed']:.0f} g dry</span>
                            <span>{icon("fire")} {per['kcal']:.0f} cal</span>
                            <span>{icon("signal")} {e(recipe['difficulty'])}</span>
                        </div>
                        <p class="photo-caption">{e(recipe['caption'])}</p>
                    </div>
                </div>
            </div>
        </div>
    </header>
    <main id="content" class="recipe-main">
        <div class="container">
            <div class="recipe-layout">
                <aside class="recipe-sidebar">
                    <div class="recipe-info-card">
                        <h2>Recipe Details</h2>
                        <div class="info-item">{icon("utensils")}<div><strong>Servings</strong><p>{e(recipe['yield'])}. Numbers in the sidebar are for one serving.</p></div></div>
                        <div class="info-item">{icon("clock")}<div><strong>Home prep</strong><p>{e(recipe['prep_label'])}, then {e(recipe['dry_label'])} of mostly unattended drying.</p></div></div>
                        <div class="info-item">{icon("mountain")}<div><strong>On trail</strong><p>{e(recipe['trail_label'])}</p></div></div>
                        <div class="info-item">{icon("weight")}<div><strong>Dry weight</strong><p>{per['packed']:.0f} g ({per['ounces']:.1f} oz) per serving</p></div></div>
                        <div class="info-item">{icon("fire")}<div><strong>Calories</strong><p>{per['kcal']:.0f} kcal per serving</p></div></div>
                        <div class="info-item">{icon("balance-scale")}<div><strong>Calories per ounce</strong><p>{per['kcal_per_oz']:.0f} kcal/oz</p></div></div>
                    </div>
                    <div class="recipe-info-card">
                        <h2>Per serving</h2>
                        <div class="info-item"><div><strong>Protein</strong><p>{per['protein']:.0f} g</p></div></div>
                        <div class="info-item"><div><strong>Carbohydrate</strong><p>{per['carb']:.0f} g</p></div></div>
                        <div class="info-item"><div><strong>Fat</strong><p>{per['fat']:.0f} g</p></div></div>
                        <div class="info-item"><div><strong>Fiber</strong><p>{per['fiber']:.0f} g</p></div></div>
                        <p>Estimates from USDA FoodData Central. The gram-by-gram math is in the repository file <code>docs/nutrition-calculations.md</code>.</p>
                    </div>
                </aside>
                <div class="recipe-content">
                    <div class="kitchen-note">
                        <strong>Kitchen-test this before you trust it on a trip.</strong>
                        <p>Dry times move with the machine, the humidity, and how thin you spread the food. Cook one serving at home, weigh the dried bag, and rewrite the label if your weight is far from {per['packed']:.0f} g.</p>
                    </div>
                    <section class="recipe-section">
                        <h2>About This Recipe</h2>
                        {about}
                        <div class="recipe-highlights">{''.join(highlights)}</div>
                    </section>
                    <section class="recipe-section">
                        <h2>Ingredients</h2>
                        <p>The list is the full two-serving batch. The note after each line is one serving, which is also the amount behind the calorie math. The table below is one serving only. Start weight is the kitchen weight you measure before cooking or drying. In the bag is the dried or packed weight for that same serving. Those two columns differ when water is removed.</p>
                        <ul class="ingredients-list">{''.join(ingredients)}</ul>
                    </section>
                    <section class="recipe-section">
                        <h2>Home Prep and Drying</h2>
                        {steps_html(recipe['home_steps'])}
                    </section>
                    <section class="recipe-section">
                        <h2>Packing</h2>
                        <ul class="notes-list">{packing}</ul>
                    </section>
                    <section class="recipe-section">
                        <h2>Trail Rehydration</h2>
                        <p>Water for one serving: {e(recipe['water_text'])}. For both servings in one pot, double it.</p>
                        {steps_html(recipe['trail_steps'])}
                        <div class="safety-note"><strong>Cold soak.</strong> <p>{e(recipe['cold_soak'])}</p></div>
                    </section>
                    <section class="recipe-section">
                        <h2>Food Safety</h2>
                        <ul class="notes-list">{safety}</ul>
                    </section>
                    <section class="recipe-section">
                        <h2>Tips</h2>
                        <div class="tips-grid">{''.join(tips)}</div>
                    </section>
                    <section class="recipe-section">
                        <h2>Storage and Shelf Life</h2>
                        <p>{e(recipe['shelf'])}</p>
                    </section>
                    <section class="recipe-section">
                        <h2>Per-Serving Math</h2>
                        <p>Packed weight assumes dried foods are finished at about 5% water left. Salt is weight only. Full working, including each FDC id, is in the nutrition notes.</p>
                        <div class="table-wrap">
                        <table class="nutrition-table">
                            <thead><tr><th>Ingredient</th><th>Start weight, 1 serving</th><th>In the bag, 1 serving</th><th>kcal</th><th>Protein g</th><th>Fat g</th><th>Carb g</th></tr></thead>
                            <tbody>
                            {''.join(macro_rows)}
                            <tr><th>Per serving</th><th></th><th>{per['packed']:.0f} g</th><th>{per['kcal']:.0f}</th><th>{per['protein']:.1f}</th><th>{per['fat']:.1f}</th><th>{per['carb']:.1f}</th></tr>
                            </tbody>
                        </table>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    </main>
    <section class="related-recipes">
        <div class="container">
            <h2>You Might Also Like</h2>
            <div class="related-grid">{''.join(related)}</div>
        </div>
    </section>
    <script src="units.js"></script>
    <script src="script.js"></script>
    <script src="portion.js"></script>
    {FOOTER}
</body>
</html>
"""


def markdown(analyzed: list[tuple[dict, dict]]) -> str:
    lines = []
    lines.append("# FeatherMeals nutrition math")
    lines.append("")
    lines.append("These are planning estimates for the recipes added or replaced in this change. They are not a lab assay of a dried bag, and they are not a medical recommendation.")
    lines.append("")
    lines.append("## How the numbers were built")
    lines.append("")
    lines.append("- Energy, protein, fat, carbohydrate, fiber, and water come from USDA FoodData Central, per 100 g.")
    lines.append("- Where the API returned energy in kilojoules (SR Legacy `Energy` that matched the kJ figure, about 4.184 times the published kcal), kilocalories are `kJ / 4.184`.")
    lines.append("- Chicken breast uses Foundation FDC 2646170, Energy (Atwater General Factors), already in kcal.")
    lines.append("- Carrots (FDC 170393), whole raw egg (FDC 171287), canned coconut milk (FDC 170173), smooth peanut butter (FDC 174266), and black pepper (FDC 170931) are the published SR Legacy per-100 g figures. The FoodData Central demo key returned HTTP 429 before those five records could be re-downloaded in this session; the figures were checked against public mirrors of those FDC ids.")
    lines.append("- Coconut milk fiber is not reported on FDC 170173, so fiber for that ingredient is treated as 0.")
    lines.append("- Salt adds pack weight and no calories.")
    lines.append("- Foods marked dried: packed grams = start grams × (1 − water%) / 0.95. The 0.95 is a 5% residual moisture target. Calories stay with the food; drying removes water, not the macros. Leaching into cooking water is not subtracted.")
    lines.append("- Foods marked packed as-is (instant rice, spices, oil, peanut butter, milk powder, Parmesan, dry rice noodles, brown sugar) are not dried further. Their bag weight is the weight you measure.")
    lines.append("- Lean ground beef is the exception. Nutrients use pan-broiled 93% lean beef, FDC 174753, on a cooked weight of 75% of the raw weight. That 75% is a planning yield so the calories follow the cooked meat after grease is blotted, not a guarantee your pan will hit it. Weigh the cooked beef and scale the row if you are far off. Dry weight uses the cooked meat's water percentage.")
    lines.append("- Each recipe page lists a two-serving batch. This file's tables are one serving. Double a row for the batch.")
    lines.append("- Calories per ounce use 28.3495 g = 1 oz.")
    lines.append("")
    lines.append("Kitchen-test every recipe before publishing it as trail-ready. Dry times and finished weights move with the dehydrator, the humidity, and how thin the food is spread.")
    lines.append("")
    for recipe, stats in analyzed:
        per = stats["per"]
        lines.append(f"## {recipe['title']}")
        lines.append("")
        lines.append(f"One serving. Water on trail: {recipe['water_text']}.")
        lines.append("")
        lines.append("| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |")
        lines.append("| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
        for row in stats["rows"]:
            food = row["food"]
            n = row["nutrients"]
            if row["mode"] == "beef":
                fdc = per100("beef_cooked")["fdc"]
                mode = "cooked at 75% yield, then dried"
                water = per100("beef_cooked")["water"]
            else:
                fdc = food["fdc"] or "—"
                mode = "dried to ~5% water" if row["mode"] == "dry" else "packed as-is"
                water = food["water"]
            lines.append(
                f"| {row['label']} | {fdc} | {row['grams']:.1f} | {mode} | {water:.2f} | {row['packed']:.1f} | {n['kcal']:.1f} | {n['protein']:.2f} | {n['fat']:.2f} | {n['carb']:.2f} | {n['fiber']:.2f} |"
            )
        lines.append(
            f"| **Per serving** |  |  |  |  | **{per['packed']:.1f}** | **{per['kcal']:.1f}** | **{per['protein']:.2f}** | **{per['fat']:.2f}** | **{per['carb']:.2f}** | **{per['fiber']:.2f}** |"
        )
        lines.append("")
        lines.append(f"- Dry weight: {per['packed']:.1f} g ({per['ounces']:.2f} oz).")
        lines.append(f"- {per['kcal_per_oz']:.1f} kcal per ounce.")
        lines.append(f"- Two-serving batch is double every start weight. Batch calories are about {per['kcal']*2:.0f} kcal if both servings are eaten.")
        lines.append("")
        lines.append("Worked example for the first dried or cooked row, so the formula is visible:")
        sample = stats["rows"][0]
        if sample["mode"] == "beef":
            cooked = per100("beef_cooked")
            cooked_g = sample["grams"] * 0.75
            lines.append(
                f"- Raw beef {sample['grams']:.0f} g × 0.75 = {cooked_g:.1f} g cooked. "
                f"kcal = {cooked['kcal']:.2f} × {cooked_g:.1f} / 100 = {sample['nutrients']['kcal']:.1f}. "
                f"Bag weight = {cooked_g:.1f} × (1 − {cooked['water']:.2f}/100) / 0.95 = {sample['packed']:.1f} g."
            )
        elif sample["mode"] == "dry":
            food = sample["food"]
            lines.append(
                f"- {food['name']} (FDC {food['fdc']}): kcal/100 g = {food['kcal']:.2f}. "
                f"{sample['grams']:.0f} g × {food['kcal']:.2f} / 100 = {sample['nutrients']['kcal']:.1f} kcal. "
                f"Bag weight = {sample['grams']:.0f} × (1 − {food['water']:.2f}/100) / 0.95 = {sample['packed']:.1f} g."
            )
        lines.append("")
    lines.append("## Source notes")
    lines.append("")
    lines.append("| Key | FoodData Central description | FDC id | Energy handling |")
    lines.append("| --- | --- | ---: | --- |")
    for key in RAW:
        food = per100(key)
        if food["fdc"] == 0:
            handling = "Ignored for nutrients"
        elif food["kind"] == "kj":
            handling = f"API energy {food['energy_raw']:.0f} kJ ÷ 4.184 = {food['kcal']:.2f} kcal/100 g"
        else:
            handling = f"{food['kcal']:.3f} kcal/100 g as published"
        lines.append(f"| {key} | {food['name']} | {food['fdc'] or '—'} | {handling} |")
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    analyzed = []
    summary = {}
    for recipe in RECIPES:
        stats = analyze(recipe)
        analyzed.append((recipe, stats))
        path = ROOT / f"{recipe['slug']}.html"
        if recipe["slug"] not in {"egg-potato-scramble", "backcountry-egg-salad-wrap", "thanksgiving-casserole"}:
            path.write_text(page(recipe, stats), encoding="utf-8")
        per = stats["per"]
        summary[recipe["slug"]] = {
            "kcal": round(per["kcal"]),
            "packed_g": round(per["packed"]),
            "ounces": round(per["ounces"], 2),
            "kcal_per_oz": round(per["kcal_per_oz"]),
            "protein": round(per["protein"], 1),
            "fat": round(per["fat"], 1),
            "carb": round(per["carb"], 1),
            "fiber": round(per["fiber"], 1),
        }
        print(
            f"{recipe['slug']}: {per['kcal']:.0f} kcal, {per['packed']:.0f} g, "
            f"{per['kcal_per_oz']:.0f} kcal/oz, P{per['protein']:.0f} F{per['fat']:.0f} C{per['carb']:.0f}"
        )
    docs = ROOT / "docs"
    docs.mkdir(exist_ok=True)
    (docs / "nutrition-calculations.md").write_text(markdown(analyzed), encoding="utf-8")
    (docs / "recipe-stats.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("wrote docs/nutrition-calculations.md")


if __name__ == "__main__":
    main()
