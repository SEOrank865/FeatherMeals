"""Packing choices keyed to the Recipe Builder catalog. Fail on unreviewed additions."""
choices = {}


def group(keys, text):
    for key in keys.split():
        assert key not in choices
        choices[key] = text


group("rice_instant couscous mash_potato ramen oats crackers jerky egg_powder milk",
      "Already dry. Skip the dehydrator. Check whether the package calls for cooking or just adding water. Measure a serving and copy the directions before repacking.")
group("chili salt peppercorn garlic cumin sugar paprika curry",
      "Already dry. Mix a pinch into a test serving before seasoning the entire batch. Bag strong spices separately if you want to adjust them at camp.")
group("peanuts almonds walnuts", "Already dry. Buy plain or roasted nuts and chop them just before packing. More drying won’t remove the oil. Keep a few whole for crunch.")
group("pasta noodles rice_white rice_brown quinoa",
      "Already dry, but check the cooking time. For a quicker dinner, cook until tender at home, drain well and spread in a thin layer on mesh. Break up clumps while drying until hard all the way through. Try a small batch in your trail pot first. Home cooking lets you choose the texture. Quick-cooking packets save prep time but limit your choices. For shelf-stable storage use a commercial product unless you have a tested process.")
group("beans pinto kidney white_beans chickpeas lentils split_peas refried",
      "Start with fully cooked beans or pulses. Drain and lightly mash so water can reach the centers later. Spread thinly on lined trays, dry until brittle, then crumble. Home prep lets you control the salt. Commercial instant flakes save work and usually soften faster, though they can turn a chunky stew into a purée. Use packaged instant beans for unrefrigerated storage without a tested process.")
group("cheddar parmesan", "Skip home drying. Fat stays behind and melted shreds can pool on the tray. A piece of cheese gives you the best bite but weighs more and may require chilling. Commercial freeze-dried cheese saves weight and costs more. Powder blends into sauces easily but won’t give you the same texture. Check the storage label.")
group("pb", "Skip home drying. Peanut butter is rich in oil. Carry a squeeze packet for the calories and creamy texture or buy defatted peanut powder for a lighter sauce. The powder supplies fewer calories per spoonful.")
group("oil ghee mayo coconut", "Skip home drying. You’ll keep the fat and lose little pack weight. Take a shelf-stable single portion for richness or use a commercial powdered alternative for easier mixing. Check the ingredients and calories because carriers change the recipe.")
group("tuna salmon chicken_pouch", "Choose a shelf-stable, ready-to-eat pouch sized for one meal. It weighs less than a can and packs flat afterward. Commercial freeze-dried pieces are lighter still but need water and time. Skip home drying for shelf storage.")
group("bread pita bagel tortilla_corn tortilla_flour", "Keep it soft for wraps or sandwiches. For a crunchy topping, cut plain bread into small pieces, spread in one layer and dry until crisp through the center. Purchased crackers save the work but may add salt and take up more room.")
group("raisins apricots", "Already dry when sold as dried fruit. To start fresh, wash and halve the fruit, remove pits or seeds, pretreat as directed in the fruit guide and dry in a single layer until leathery. Cool and condition before storing. Homemade pieces let you choose thickness. Store-bought fruit saves hours but may have added sugar or sulfites.")
group("egg", "Skip home drying for a shelf-stable meal. Buy commercially dried pasteurized egg and follow the cooking instructions. Ready-to-eat freeze-dried scramble costs more but saves you washing a skillet.")
group("chicken_raw", "Cook the chicken first. Check the thickest part with a thermometer for 165°F (74°C), then shred it finely. For a kitchen trial, spread the cooked shreds in one layer and set the dehydrator to 140°F (60°C), the upper end of the USDA jerky range of 130–140°F. Dry the shredded chicken thoroughly and let it cool before packing. Keep the properly dried chicken sealed in a cool, dry place. NCHFP says properly dried jerky keeps about 2 weeks at room temperature in a sealed container, and USDA FSIS says home-dried jerky keeps 1–2 months; refrigerate or freeze it for longer storage. For a lighter commercial option, pack freeze-dried cooked chicken or a sealed shelf-stable pouch.")
group("beef", "For a home trial, trim visible fat and cook first. Break beef into fine crumbles or shred chicken, blot and spread in a single layer. Follow USDA heating guidance for meat. Ground beef must reach 160°F and poultry 165°F before drying. Home prep lets you season the meat yourself. Keep properly dried beef crumbles sealed in a cool, dry place. NCHFP says properly dried jerky keeps about 2 weeks at room temperature in a sealed container, and USDA FSIS says home-dried jerky keeps 1–2 months; refrigerate or freeze it for longer storage. Commercial freeze-dried cooked meat costs more but comes with storage and rehydration directions.")
group("tamari lime", "A small sealed portion tastes bright and weighs very little. For a dry seasoning buy powder or crystals. Start with less than you think you need. Home drying a few spoonfuls of liquid leaves a sticky tray and little to pack.")
group("salsa", "For a texture test, blend a low-fat salsa, spread thinly on a lined tray and dry until it snaps. Crumble into the meal. Homemade salsa lets you choose the heat. Purchased tomato powder with chili packs easily but loses the fresh texture. Use a shelf-stable packet if you lack a tested storage method.")
group("hummus", "For a home trial blend cooked chickpeas without oil or tahini. Spread thinly on a liner, dry until brittle and grind. Add oil after rehydrating. This lets you choose the seasoning. Commercial hummus powder saves cleanup and has storage directions. Skip drying oily prepared hummus.")


def advice(key, vegetable):
    if vegetable:
        return "Dry your own to choose the cut and seasoning. Purchased flakes save prep time but give you less control over texture. Freeze-dried pieces generally soften faster and cost more. Compare dry weights, not cup measures."
    return choices[key]

vegetable_tradeoff = " Fresh produce lets you choose thickness and seasoning. Dried flakes save prep time but lose texture. Freeze-dried pieces soften quickly and usually cost more."
group("tomato", "Wash, core and slice evenly. Spread in a single layer and dry until crisp for powder. Cool before grinding." + vegetable_tradeoff)
group("spinach", "Trim and wash the leaves. Blanch in boiling water for 1 minute. Cool in ice water for the same amount of time, drain and spread in one layer. Dry at 140°F (60°C) until crisp." + vegetable_tradeoff)
group("broccoli", "Wash and quarter the stalks lengthwise. Blanch in boiling water for 2 minutes. Cool in ice water for the same amount of time, drain and spread in one layer. Dry at 140°F (60°C) until crisp." + vegetable_tradeoff)
group("zucchini", "Wash, trim and cut into ¼-inch rounds. Blanch in boiling water for 1 minute. Cool in ice water for the same amount of time, drain and spread in one layer. Dry at 140°F (60°C) until leathery to brittle." + vegetable_tradeoff)
group("garlic_raw", "Peel, slice evenly and dry on mesh until crisp. Grind only when cool. Dry separately so the rest of dinner doesn’t taste like garlic." + vegetable_tradeoff)
group("summer_sausage", "Skip the dehydrator. Choose sausage explicitly labeled shelf stable and follow its directions after opening. A small stick takes more pack weight than dry crumbles but needs no cooking water.")
