"""Check the builder library and alternate USDA rows without network access."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
library = json.loads((root / "data/ingredients.json").read_text())
assert library["residualMoisture"] == 0.05
categories = {"Meat", "Vegetables", "Grains", "Legumes", "Breads", "Sauces",
              "Nuts and fruit", "Sweeteners", "Spices", "Dairy and eggs", "Fats"}
ids, names, sources = set(), set(), set()


def check_source(row, packed):
    assert type(row["fdcId"]) is int and row["fdcId"] > 0, row
    assert isinstance(row["usdaName"], str) and row["usdaName"].strip(), row
    p = row["per100g"]
    assert set(p) == {"kcal", "protein", "carbohydrate", "fat", "fiber", "water"}, row
    for key, value in p.items():
        if key == "water" and packed and value is None:
            continue  # Branded labels need no moisture conversion.
        assert type(value) in (int, float) and 0 <= value <= (910 if key == "kcal" else 100), row
    assert packed or p["water"] < 100, row
    assert p["fiber"] <= p["carbohydrate"] + 1, row
    if p["protein"] + p["carbohydrate"] + p["fat"] > 105:
        assert row["fdcId"] == 2096462 and "110 g" in row.get("note", ""), row
    energy = 4 * (p["protein"] + p["carbohydrate"]) + 9 * p["fat"]
    # Total carbohydrate includes fiber. Allow label rounding and specific Atwater factors.
    tolerance = max(18, 0.20 * max(energy, p["kcal"]))
    assert energy - 4 * p["fiber"] - tolerance <= p["kcal"] <= energy + tolerance, row


for food in library["ingredients"]:
    key, name = food["id"], food["name"]
    assert re.fullmatch(r"[a-z][a-z0-9_]*", key) and key not in ids, key
    assert "," not in name, name
    assert name and name == " ".join(name.split()) and name.casefold() not in names, name
    if re.search(r"\b(milk powder|powdered milk)\b", name, re.I):
        assert name in ("Milk powder", "Coconut milk powder"), name
    assert key != "milk" or name == "Milk powder"
    assert food["category"] in categories and isinstance(food["note"], str), key
    assert food["basis"] in ("raw", "cooked", "dried"), key
    assert food["asIs"] is (food["basis"] == "dried"), key
    for values in (food["tags"], food.get("aliases", [])):
        assert isinstance(values, list) and all(isinstance(v, str) and v.strip() for v in values), key
    check_source(food, food["asIs"])
    for form in ("raw", "cooked"):
        if form in food:
            check_source(food[form], False)
    assert food["fdcId"] not in sources, key
    sources.add(food["fdcId"])
    ids.add(key)
    names.add(name.casefold())

# These authored guides also identify the original IDs used in saved plans.
original = {line.split("|")[0] for line in (root / "tools/ingredient-notes.txt").read_text().splitlines()}
original.update(json.loads((root / "tools/vegetables.json").read_text()))
assert original <= ids, original - ids
print(f"Checked {len(ids)} ingredients and {len(original)} original IDs")
