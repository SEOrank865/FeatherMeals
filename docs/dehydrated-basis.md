# Dehydrated, raw, and cooked figures

The meal planner defaults to dehydrated weight. The library file is `data/ingredients.json`. Recipe pages on the site are separate and were not recalculated for this change.

## Which number you are looking at

- **Dehydrated** is the default. The gram box is the weight you expect in the bag, with about 5% water left.
- **Raw** uses a USDA raw row when this library has one. The gram box is raw weight. The planner also shows the dried bag weight of that amount.
- **Cooked** uses a USDA cooked row when this library has one. The gram box is cooked weight, and the bag weight is the dried estimate of that amount.
- If a food has no separate raw or cooked USDA row, that button keeps the row we do have and the table says so. It does not invent a cooking yield.
- Oils, nut butters, powders, spices, salt, and foods sold dry (instant rice, dry pasta, dry lentils, rice noodles, milk powder, grated Parmesan, brown sugar) are marked already dry. All three buttons show the same USDA figures. The gram box is the weight you pack.

Calories per ounce follow the form you selected. A raw ounce and a dried ounce are not the same food weight, so the calories per ounce change with the toggle. The calories in a portion stay with the food: drying removes water, not protein, fat, or carbohydrate.

## How a dehydrated figure is estimated

Residual moisture is 5% (`residualMoisture` 0.05), the same target the published recipes use.

For a food that is not already dry:

1. Start from the wet USDA row. If both raw and cooked exist, dehydration uses the cooked row, because that is the meat or vegetable you would dry. Lean ground beef is the only food in this list with both.
2. Solids fraction = 1 − (water grams per 100 g) / 100.
3. Dried grams from 100 g wet = 100 × solids fraction / 0.95.
4. Each nutrient per 100 g dried = wet nutrient per 100 g × 0.95 / solids fraction.

Example, raw chicken breast (FDC 2646170): 106.03 kcal and 74.78 g water per 100 g raw. Solids fraction is 0.2522. Dried weight of that 100 g is about 26.5 g, and 100 g dried is about 399 kcal.

Lean ground beef keeps two USDA rows: raw FDC 173110 and pan-broiled cooked FDC 174753. The friendly name is one item, Lean ground beef (93%). Dehydrated numbers come from the cooked row.

## Names

The builder and the library use a short name such as Coconut milk (canned). The USDA description and FDC id stay on the row as secondary text. Search matches the short name and the USDA description.

The old separate raw and cooked beef rows are one ingredient now.

Weigh a real dried batch before a long trip. A dehydrator, humidity, and how thin the food is spread will not hit 5% every time.
