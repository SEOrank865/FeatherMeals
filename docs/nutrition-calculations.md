# FeatherMeals nutrition math

These are planning estimates for the recipes added or replaced in this change. They are not a lab assay of a dried bag, and they are not a medical recommendation.

## How the numbers were built

- Energy, protein, fat, carbohydrate, fiber, and water come from USDA FoodData Central, per 100 g.
- Where the API returned energy in kilojoules (SR Legacy `Energy` that matched the kJ figure, about 4.184 times the published kcal), kilocalories are `kJ / 4.184`.
- Chicken breast uses Foundation FDC 2646170, Energy (Atwater General Factors), already in kcal.
- Carrots (FDC 170393), whole raw egg (FDC 171287), canned coconut milk (FDC 170173), smooth peanut butter (FDC 174266), and black pepper (FDC 170931) are the published SR Legacy per-100 g figures. The FoodData Central demo key returned HTTP 429 before those five records could be re-downloaded in this session; the figures were checked against public mirrors of those FDC ids.
- Coconut milk fiber is not reported on FDC 170173, and chicken gravy mix fiber is not reported on FDC 171567, so fiber for those ingredients is treated as 0.
- Salt adds pack weight and no calories.
- Foods marked dried: packed grams = start grams × (1 − water%) / 0.95. The 0.95 is a 5% residual moisture target. Calories stay with the food; drying removes water, not the macros. Leaching into cooking water is not subtracted.
- Foods marked packed as-is (instant rice, spices, oil, peanut butter, milk powder, Parmesan, dry rice noodles, brown sugar, stuffing mix, chicken gravy mix, instant potato flakes) are not dried further. Their bag weight is the weight you measure.
- Lean ground beef is the exception. Nutrients use pan-broiled 93% lean beef, FDC 174753, on a cooked weight of 75% of the raw weight. That 75% is a planning yield so the calories follow the cooked meat after grease is blotted, not a guarantee your pan will hit it. Weigh the cooked beef and scale the row if you are far off. Dry weight uses the cooked meat's water percentage.
- Each recipe page lists a two-serving batch. This file's tables are one serving. Double a row for the batch.
- Calories per ounce use 28.3495 g = 1 oz.

Kitchen-test every recipe before publishing it as trail-ready. Dry times and finished weights move with the dehydrator, the humidity, and how thin the food is spread.

The meal planner's ingredient form toggle uses the same 5% residual moisture. How raw, cooked, and dehydrated figures are chosen is written in [dehydrated-basis.md](dehydrated-basis.md). The published recipe pages above are unchanged.

## Chicken Burrito Bowl

One serving. Water on trail: 1 cup (240 ml) boiling water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boneless skinless chicken breast | 2646170 | 140.0 | dried to ~5% water | 74.78 | 37.2 | 148.4 | 31.53 | 2.71 | 0.00 | 0.00 |
| Instant white rice, dry | 169709 | 60.0 | packed as-is | 8.38 | 60.0 | 228.2 | 4.69 | 0.56 | 49.39 | 1.14 |
| Cooked black beans, no salt added | 173735 | 120.0 | dried to ~5% water | 65.74 | 43.3 | 158.3 | 10.63 | 0.65 | 28.45 | 10.44 |
| Cheddar cheese | 328637 | 20.0 | dried to ~5% water | 36.60 | 13.3 | 81.7 | 4.66 | 6.80 | 0.49 | 0.00 |
| Jarred salsa | 746777 | 60.0 | dried to ~5% water | 89.30 | 6.8 | 17.5 | 0.86 | 0.11 | 4.04 | 1.08 |
| Green bell pepper | 170427 | 40.0 | dried to ~5% water | 93.89 | 2.6 | 8.0 | 0.34 | 0.07 | 1.86 | 0.68 |
| Onion | 170000 | 30.0 | dried to ~5% water | 89.11 | 3.4 | 11.9 | 0.33 | 0.03 | 2.80 | 0.51 |
| Chili powder | 171319 | 1.5 | packed as-is | 10.75 | 1.5 | 4.2 | 0.20 | 0.21 | 0.75 | 0.52 |
| Ground cumin | 170923 | 0.6 | packed as-is | 8.06 | 0.6 | 2.2 | 0.11 | 0.13 | 0.27 | 0.06 |
| Garlic powder | 171325 | 0.8 | packed as-is | 6.45 | 0.8 | 2.7 | 0.13 | 0.01 | 0.58 | 0.07 |
| Salt | — | 1.2 | packed as-is | 0.00 | 1.2 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| Olive oil, packed separately | 171413 | 4.0 | packed as-is | 0.00 | 4.0 | 35.4 | 0.00 | 4.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **174.7** | **698.6** | **53.50** | **15.29** | **88.63** | **14.51** |

- Dry weight: 174.7 g (6.16 oz).
- 113.4 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 1397 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:
- Chicken, breast, boneless, skinless, raw (FDC 2646170): kcal/100 g = 106.03. 140 g × 106.03 / 100 = 148.4 kcal. Bag weight = 140 × (1 − 74.78/100) / 0.95 = 37.2 g.

## Lentil Curry

One serving. Water on trail: 1¼ cups (300 ml) boiling water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dry lentils | 174284 | 80.0 | dried to ~5% water | 7.82 | 77.6 | 286.4 | 19.13 | 1.74 | 50.48 | 8.64 |
| Instant white rice, dry | 169709 | 45.0 | packed as-is | 8.38 | 45.0 | 171.1 | 3.52 | 0.42 | 37.04 | 0.85 |
| Unsweetened canned coconut milk | 170173 | 70.0 | dried to ~5% water | 72.88 | 20.0 | 137.9 | 1.41 | 14.93 | 1.97 | 0.00 |
| Carrot | 170393 | 40.0 | dried to ~5% water | 88.29 | 4.9 | 16.4 | 0.37 | 0.10 | 3.83 | 1.12 |
| Onion | 170000 | 30.0 | dried to ~5% water | 89.11 | 3.4 | 11.9 | 0.33 | 0.03 | 2.80 | 0.51 |
| Curry powder | 170924 | 2.2 | packed as-is | 8.80 | 2.2 | 7.1 | 0.31 | 0.31 | 1.23 | 1.17 |
| Garlic powder | 171325 | 0.8 | packed as-is | 6.45 | 0.8 | 2.7 | 0.13 | 0.01 | 0.58 | 0.07 |
| Ground cumin | 170923 | 0.4 | packed as-is | 8.06 | 0.4 | 1.5 | 0.07 | 0.09 | 0.18 | 0.04 |
| Chili powder | 171319 | 0.4 | packed as-is | 10.75 | 0.4 | 1.1 | 0.05 | 0.06 | 0.20 | 0.14 |
| Salt | — | 1.4 | packed as-is | 0.00 | 1.4 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **156.2** | **636.2** | **25.33** | **17.68** | **98.31** | **12.55** |

- Dry weight: 156.2 g (5.51 oz).
- 115.5 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 1272 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:
- Lentils, pink or red, raw (FDC 174284): kcal/100 g = 358.03. 80 g × 358.03 / 100 = 286.4 kcal. Bag weight = 80 × (1 − 7.82/100) / 0.95 = 77.6 g. The recipe lets you choose red, yellow, green, or brown lentils; the printed serving stays on this red-lentil row so the 636 kcal total does not move.

## Beef & Potato Hash

One serving. Water on trail: 1 cup plus 1 tablespoon (260 ml) boiling water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 93% lean ground beef | 174753 | 170.0 | cooked at 75% yield, then dried | 65.29 | 46.6 | 231.6 | 32.59 | 10.21 | 0.08 | 0.00 |
| Potato, skin on | 170026 | 220.0 | dried to ~5% water | 79.25 | 48.1 | 169.3 | 4.51 | 0.20 | 38.48 | 4.62 |
| Onion | 170000 | 40.0 | dried to ~5% water | 89.11 | 4.6 | 15.9 | 0.44 | 0.04 | 3.74 | 0.68 |
| Green bell pepper | 170427 | 35.0 | dried to ~5% water | 93.89 | 2.3 | 7.0 | 0.30 | 0.06 | 1.62 | 0.59 |
| Paprika | 171329 | 1.2 | packed as-is | 11.24 | 1.2 | 3.4 | 0.17 | 0.15 | 0.65 | 0.42 |
| Garlic powder | 171325 | 0.8 | packed as-is | 6.45 | 0.8 | 2.7 | 0.13 | 0.01 | 0.58 | 0.07 |
| Black pepper | 170931 | 0.3 | packed as-is | 12.46 | 0.3 | 0.8 | 0.03 | 0.01 | 0.19 | 0.08 |
| Salt | — | 1.3 | packed as-is | 0.00 | 1.3 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| Olive oil, packed separately | 171413 | 4.0 | packed as-is | 0.00 | 4.0 | 35.4 | 0.00 | 4.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **109.1** | **466.0** | **38.17** | **14.68** | **45.34** | **6.46** |

- Dry weight: 109.1 g (3.85 oz).
- 121.1 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 932 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:
- Raw beef 170 g × 0.75 = 127.5 g cooked. kcal = 181.64 × 127.5 / 100 = 231.6. Bag weight = 127.5 × (1 − 65.29/100) / 0.95 = 46.6 g.

## Creamy Mushroom Pasta

One serving. Water on trail: 1¼ cups (300 ml) boiling water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Small dry pasta (ditalini or stars) | 169736 | 100.0 | dried to ~5% water | 9.90 | 94.8 | 371.2 | 13.04 | 1.51 | 74.67 | 3.20 |
| White mushrooms | 169251 | 110.0 | dried to ~5% water | 92.45 | 8.7 | 24.5 | 3.40 | 0.37 | 3.59 | 1.10 |
| Nonfat dry milk | 171272 | 24.0 | packed as-is | 3.96 | 24.0 | 86.0 | 8.42 | 0.17 | 12.53 | 0.00 |
| Grated Parmesan | 171247 | 12.0 | packed as-is | 22.65 | 12.0 | 50.4 | 3.41 | 3.34 | 1.67 | 0.00 |
| Onion | 170000 | 20.0 | dried to ~5% water | 89.11 | 2.3 | 7.9 | 0.22 | 0.02 | 1.87 | 0.34 |
| Garlic powder | 171325 | 0.8 | packed as-is | 6.45 | 0.8 | 2.7 | 0.13 | 0.01 | 0.58 | 0.07 |
| Black pepper | 170931 | 0.2 | packed as-is | 12.46 | 0.2 | 0.5 | 0.02 | 0.01 | 0.13 | 0.05 |
| Salt | — | 1.0 | packed as-is | 0.00 | 1.0 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **143.9** | **543.1** | **28.65** | **5.43** | **95.03** | **4.76** |

- Dry weight: 143.9 g (5.08 oz).
- 107.0 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 1086 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:
- Pasta, dry, enriched (FDC 169736): kcal/100 g = 371.18. 100 g × 371.18 / 100 = 371.2 kcal. Bag weight = 100 × (1 − 9.90/100) / 0.95 = 94.8 g.

## Thai Peanut Noodles

One serving. Water on trail: 1 cup (240 ml) water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Dry rice noodles, the thin kind | 169742 | 80.0 | packed as-is | 11.91 | 80.0 | 291.2 | 4.76 | 0.45 | 64.14 | 1.28 |
| Smooth peanut butter | 174266 | 32.0 | packed as-is | 1.23 | 32.0 | 191.4 | 7.11 | 16.44 | 7.14 | 1.60 |
| Tamari soy sauce | 174278 | 8.0 | dried to ~5% water | 66.00 | 2.9 | 4.8 | 0.84 | 0.01 | 0.45 | 0.06 |
| Lime juice | 168156 | 8.0 | dried to ~5% water | 90.79 | 0.8 | 2.0 | 0.03 | 0.01 | 0.67 | 0.03 |
| Carrot | 170393 | 40.0 | dried to ~5% water | 88.29 | 4.9 | 16.4 | 0.37 | 0.10 | 3.83 | 1.12 |
| Green bell pepper | 170427 | 30.0 | dried to ~5% water | 93.89 | 1.9 | 6.0 | 0.26 | 0.05 | 1.39 | 0.51 |
| Brown sugar | 168833 | 6.0 | packed as-is | 1.34 | 6.0 | 22.8 | 0.01 | 0.00 | 5.89 | 0.00 |
| Garlic powder | 171325 | 0.8 | packed as-is | 6.45 | 0.8 | 2.7 | 0.13 | 0.01 | 0.58 | 0.07 |
| Chili powder | 171319 | 0.5 | packed as-is | 10.75 | 0.5 | 1.4 | 0.07 | 0.07 | 0.25 | 0.17 |
| Salt | — | 0.3 | packed as-is | 0.00 | 0.3 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **130.1** | **538.6** | **13.58** | **17.12** | **84.34** | **4.85** |

- Dry weight: 130.1 g (4.59 oz).
- 117.4 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 1077 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:

## Egg & Potato Scramble

One serving. Water on trail: 1 cup (240 ml) boiling water per serving.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole eggs | 171287 | 150.0 | dried to ~5% water | 76.15 | 37.7 | 214.5 | 18.84 | 14.27 | 1.08 | 0.00 |
| Potato | 170026 | 180.0 | dried to ~5% water | 79.25 | 39.3 | 138.5 | 3.69 | 0.16 | 31.48 | 3.78 |
| Onion | 170000 | 30.0 | dried to ~5% water | 89.11 | 3.4 | 11.9 | 0.33 | 0.03 | 2.80 | 0.51 |
| Green bell pepper | 170427 | 25.0 | dried to ~5% water | 93.89 | 1.6 | 5.0 | 0.21 | 0.04 | 1.16 | 0.42 |
| Cheddar cheese | 328637 | 15.0 | dried to ~5% water | 36.60 | 10.0 | 61.3 | 3.50 | 5.10 | 0.37 | 0.00 |
| Paprika | 171329 | 0.8 | packed as-is | 11.24 | 0.8 | 2.3 | 0.11 | 0.10 | 0.43 | 0.28 |
| Garlic powder | 171325 | 0.6 | packed as-is | 6.45 | 0.6 | 2.0 | 0.10 | 0.00 | 0.44 | 0.05 |
| Black pepper | 170931 | 0.2 | packed as-is | 12.46 | 0.2 | 0.5 | 0.02 | 0.01 | 0.13 | 0.05 |
| Salt | — | 1.2 | packed as-is | 0.00 | 1.2 | 0.0 | 0.00 | 0.00 | 0.00 | 0.00 |
| **Per serving** |  |  |  |  | **94.8** | **436.0** | **26.80** | **19.71** | **37.89** | **5.10** |

- Dry weight: 94.8 g (3.35 oz).
- 130.3 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 872 kcal if both servings are eaten.

Worked example for the first dried or cooked row, so the formula is visible:
- Egg, whole, raw, fresh (FDC 171287): kcal/100 g = 143.00. 150 g × 143.00 / 100 = 214.5 kcal. Bag weight = 150 × (1 − 76.15/100) / 0.95 = 37.7 g.

## Thanksgiving Casserole

One serving. Water on trail: 1 1/2 cups (360 ml) boiling water per serving.

Only the chicken is dried. Stuffing mix, chicken gravy mix, and instant potato flakes are packed as you buy them. Gravy fiber is not reported on FDC 171567, so that fiber is 0. The ingredient library stores the published 354 kcal for these potato flakes. This table uses the kilojoule figure, the same conversion as the other foods here.

| Ingredient | FDC | Start g | Mode | Water % | Bag g | kcal | Protein g | Fat g | Carb g | Fiber g |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boneless skinless chicken breast | 2646170 | 140.0 | dried to ~5% water | 74.78 | 37.2 | 148.4 | 31.54 | 2.71 | 0.00 | 0.00 |
| Bread stuffing mix, dry | 174930 | 50.0 | packed as-is | 4.20 | 50.0 | 193.0 | 5.50 | 1.70 | 38.10 | 1.60 |
| Chicken gravy mix, dry | 171567 | 12.0 | packed as-is | 3.85 | 12.0 | 45.7 | 1.35 | 1.17 | 7.45 | 0.00 |
| Instant mashed potato flakes | 170445 | 60.0 | packed as-is | 6.58 | 60.0 | 212.2 | 5.00 | 0.25 | 48.70 | 3.96 |
| **Per serving** |  |  |  |  | **159.2** | **599.4** | **43.39** | **5.82** | **94.25** | **5.56** |

- Dry weight: 159.2 g (5.61 oz).
- 106.8 kcal per ounce.
- Two-serving batch is double every start weight. Batch calories are about 1199 kcal if both servings are eaten.

Worked example for the first dried row, and for one packed-as-is row, so both rules are visible:
- Chicken, breast, boneless, skinless, raw (FDC 2646170): kcal/100 g = 106.034. 140 g × 106.034 / 100 = 148.4 kcal. Bag weight = 140 × (1 − 74.78/100) / 0.95 = 37.2 g.
- Bread, stuffing, dry mix (FDC 174930): packed as-is, so the bag weight is the 50 g you weigh. kcal/100 g = 1615 kJ ÷ 4.184 = 385.99. 50 g × 385.99 / 100 = 193.0 kcal.

## Source notes

| Key | FoodData Central description | FDC id | Energy handling |
| --- | --- | ---: | --- |
| chicken_raw | Chicken, breast, boneless, skinless, raw | 2646170 | 106.034 kcal/100 g as published |
| stuffing_dry | Bread, stuffing, dry mix | 174930 | API energy 1615 kJ ÷ 4.184 = 385.99 kcal/100 g |
| gravy_chicken_dry | Gravy, chicken, dry | 171567 | API energy 1594 kJ ÷ 4.184 = 380.98 kcal/100 g. Fiber is not reported, so fiber is 0. |
| potato_flakes | Potatoes, mashed, dehydrated, flakes without milk, dry form | 170445 | API energy 1480 kJ ÷ 4.184 = 353.73 kcal/100 g |
| rice_instant | Rice, white, long-grain, precooked or instant, enriched, dry | 169709 | API energy 1591 kJ ÷ 4.184 = 380.26 kcal/100 g |
| beans | Beans, black, mature seeds, cooked, boiled, without salt | 173735 | API energy 552 kJ ÷ 4.184 = 131.93 kcal/100 g |
| cheddar | Cheese, cheddar | 328637 | API energy 1710 kJ ÷ 4.184 = 408.70 kcal/100 g |
| salsa | Sauce, salsa, ready-to-serve | 746777 | API energy 122 kJ ÷ 4.184 = 29.16 kcal/100 g |
| pepper | Peppers, sweet, green, raw | 170427 | API energy 84 kJ ÷ 4.184 = 20.08 kcal/100 g |
| onion | Onions, raw | 170000 | API energy 166 kJ ÷ 4.184 = 39.67 kcal/100 g |
| chili | Spices, chili powder | 171319 | API energy 1179 kJ ÷ 4.184 = 281.79 kcal/100 g |
| cumin | Spices, cumin seed | 170923 | API energy 1567 kJ ÷ 4.184 = 374.52 kcal/100 g |
| garlic | Spices, garlic powder | 171325 | API energy 1386 kJ ÷ 4.184 = 331.26 kcal/100 g |
| oil | Oil, olive, salad or cooking | 171413 | API energy 3699 kJ ÷ 4.184 = 884.08 kcal/100 g |
| lentils | Lentils, pink or red, raw | 174284 | API energy 1498 kJ ÷ 4.184 = 358.03 kcal/100 g |
| coconut | Nuts, coconut milk, canned (liquid expressed from grated meat and water) | 170173 | 197.000 kcal/100 g as published |
| curry | Spices, curry powder | 170924 | API energy 1359 kJ ÷ 4.184 = 324.81 kcal/100 g |
| beef_raw | Beef, ground, 93% lean meat / 7% fat, raw | 173110 | API energy 637 kJ ÷ 4.184 = 152.25 kcal/100 g |
| beef_cooked | Beef, ground, 93% lean meat / 7% fat, patty, cooked, pan-broiled | 174753 | API energy 760 kJ ÷ 4.184 = 181.64 kcal/100 g |
| potato | Potatoes, flesh and skin, raw | 170026 | API energy 322 kJ ÷ 4.184 = 76.96 kcal/100 g |
| paprika | Spices, paprika | 171329 | API energy 1181 kJ ÷ 4.184 = 282.27 kcal/100 g |
| peppercorn | Spices, pepper, black | 170931 | 251.000 kcal/100 g as published |
| pasta | Pasta, dry, enriched | 169736 | API energy 1553 kJ ÷ 4.184 = 371.18 kcal/100 g |
| mushroom | Mushrooms, white, raw | 169251 | API energy 93 kJ ÷ 4.184 = 22.23 kcal/100 g |
| milk | Milk, dry, nonfat, instant, with added vitamin A and vitamin D | 171272 | API energy 1499 kJ ÷ 4.184 = 358.27 kcal/100 g |
| parmesan | Cheese, parmesan, grated | 171247 | API energy 1757 kJ ÷ 4.184 = 419.93 kcal/100 g |
| noodles | Rice noodles, dry | 169742 | API energy 1523 kJ ÷ 4.184 = 364.01 kcal/100 g |
| pb | Peanut butter, smooth style, with salt | 174266 | 598.000 kcal/100 g as published |
| tamari | Soy sauce made from soy (tamari) | 174278 | API energy 251 kJ ÷ 4.184 = 59.99 kcal/100 g |
| lime | Lime juice, raw | 168156 | API energy 104 kJ ÷ 4.184 = 24.86 kcal/100 g |
| sugar | Sugars, brown | 168833 | API energy 1590 kJ ÷ 4.184 = 380.02 kcal/100 g |
| egg | Egg, whole, raw, fresh | 171287 | 143.000 kcal/100 g as published |
| carrot | Carrots, raw | 170393 | 41.000 kcal/100 g as published |
| salt | Salt, table (no energy; counted for pack weight only) | — | Ignored for nutrients |
