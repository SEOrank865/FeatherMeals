/* FeatherMeals meal planner.
   Calorie math matches the previous planner:
   Mifflin-St Jeor BMR, times an activity multiplier, plus hiking calories.
   Hiking uses body weight plus pack weight, 55 kcal per mile scaled to 150 lb,
   and 10 kcal per 100 ft of gain scaled the same way, then a temperature factor.
*/
(function () {
    const RESIDUAL = 0.05;
    const STORAGE_PLAN = "feathermeals-plan-v1";
    const STORAGE_RECIPES = "feathermeals-custom-recipes-v1";
    const ACTIVITY = {
        sedentary: 1.2,
        light: 1.375,
        moderate: 1.55,
        very: 1.725,
        extra: 1.9
    };

    const profileForm = document.getElementById("profile-form");
    const daysEl = document.getElementById("days");
    const builderForm = document.getElementById("builder-form");
    const builderLines = document.getElementById("builder-lines");
    const builderTotals = document.getElementById("builder-totals");
    const savedList = document.getElementById("saved-recipes");
    const libraryBody = document.getElementById("library-body");
    const librarySearch = document.getElementById("library-search");
    const readout = document.getElementById("readout");

    let ingredients = [];
    let siteRecipes = [];
    let customRecipes = loadJson(STORAGE_RECIPES, []);
    let plan = loadJson(STORAGE_PLAN, null);
    if (!plan || !Array.isArray(plan.days) || !plan.days.length) {
        plan = { days: [{ miles: 12, elevation: 1500, pack: 30, temp: 70, meals: [] }], draft: { servings: 1, lines: [] } };
    }
    if (!plan.draft) plan.draft = { servings: 1, lines: [] };

    function loadJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            return fallback;
        }
    }

    function savePlan() {
        const data = {
            profile: readProfile(),
            days: plan.days
        };
        localStorage.setItem(STORAGE_PLAN, JSON.stringify(data));
    }

    function saveRecipes() {
        localStorage.setItem(STORAGE_RECIPES, JSON.stringify(customRecipes));
    }

    function bmr(weightLb, heightIn, age, sex) {
        const weightKg = weightLb * 0.453592;
        const heightCm = heightIn * 2.54;
        const base = (10 * weightKg) + (6.25 * heightCm) - (5 * age);
        return Math.round(sex === "male" ? base + 5 : base - 161);
    }

    function hikingCalories(miles, elevationFt, totalWeightLb, tempF) {
        const scale = totalWeightLb / 150;
        const distance = miles * 55 * scale;
        const climb = (elevationFt / 100) * 10 * scale;
        let temp = 1;
        if (tempF < 32) temp = 1.15;
        else if (tempF < 40) temp = 1.1;
        else if (tempF > 90) temp = 1.08;
        else if (tempF > 85) temp = 1.05;
        return Math.round((distance + climb) * temp);
    }

    function readProfile() {
        const data = new FormData(profileForm);
        return {
            sex: data.get("sex") || "female",
            age: Number(data.get("age")) || 0,
            weightLb: Number(data.get("weight")) || 0,
            heightIn: Number(data.get("height")) || 0,
            activity: data.get("activity") || "moderate",
            people: Math.max(1, Number(data.get("people")) || 1)
        };
    }

    function dayNeed(profile, day) {
        if (!profile.sex || !profile.age || !profile.weightLb || !profile.heightIn) {
            return null;
        }
        const maintenance = Math.round(bmr(profile.weightLb, profile.heightIn, profile.age, profile.sex) * (ACTIVITY[profile.activity] || 1.2));
        const hike = hikingCalories(day.miles || 0, day.elevation || 0, profile.weightLb + (day.pack ?? 30), day.temp ?? 70);
        const one = maintenance + hike;
        return {
            bmr: bmr(profile.weightLb, profile.heightIn, profile.age, profile.sex),
            maintenance,
            hike,
            one,
            group: one * profile.people
        };
    }

    function packedGrams(food, grams, mode) {
        if (mode === "pack") return grams;
        const water = food.per100g.water;
        return grams * (1 - water / 100) / (1 - RESIDUAL);
    }

    function lineTotals(food, grams, mode) {
        const factor = grams / 100;
        const p = food.per100g;
        return {
            kcal: p.kcal * factor,
            protein: p.protein * factor,
            fat: p.fat * factor,
            carb: p.carbohydrate * factor,
            fiber: p.fiber * factor,
            packed: packedGrams(food, grams, mode)
        };
    }

    function sumLines(lines) {
        const total = { kcal: 0, protein: 0, fat: 0, carb: 0, fiber: 0, packed: 0 };
        lines.forEach((line) => {
            const food = ingredients.find((item) => item.id === line.ingredientId);
            if (!food || !(line.grams > 0)) return;
            const part = lineTotals(food, line.grams, line.mode || food.defaultMode);
            Object.keys(total).forEach((key) => {
                total[key] += part[key];
            });
        });
        return total;
    }

    function recipePerServing(recipe) {
        const batch = sumLines(recipe.lines);
        const servings = Math.max(1, recipe.servings || 1);
        const packed = batch.packed / servings;
        const kcal = batch.kcal / servings;
        return {
            kcal,
            grams: packed,
            protein: batch.protein / servings,
            fat: batch.fat / servings,
            carb: batch.carb / servings,
            fiber: batch.fiber / servings,
            kcalPerOz: packed > 0 ? kcal / (packed / 28.3495) : 0
        };
    }

    function uid() {
        return Math.random().toString(36).slice(2, 10);
    }

    function el(tag, attrs, children) {
        const node = document.createElement(tag);
        Object.entries(attrs || {}).forEach(([key, value]) => {
            if (key === "className") node.className = value;
            else if (key === "text") node.textContent = value;
            else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
            else if (value !== null && value !== undefined) node.setAttribute(key, value);
        });
        (children || []).forEach((child) => {
            if (child) node.appendChild(child);
        });
        return node;
    }

    function field(labelText, control) {
        const label = el("label", { text: labelText });
        label.appendChild(control);
        return label;
    }

    function parseLoose(raw) {
        const text = String(raw);
        if (text === "" || text === "-" || text === "." || text === "-." || text.endsWith(".")) return null;
        const number = Number(text);
        return Number.isFinite(number) ? number : null;
    }

    function numInput(value, attrs) {
        return el("input", Object.assign({ type: "text", inputmode: "decimal", value: String(value) }, attrs || {}));
    }

    function renderReadout() {
        const profile = readProfile();
        readout.replaceChildren();
        if (!profile.sex || !profile.age || !profile.weightLb || !profile.heightIn) {
            readout.appendChild(el("p", { text: "Add sex, age, weight, and height to see a calorie estimate." }));
            return;
        }
        const base = bmr(profile.weightLb, profile.heightIn, profile.age, profile.sex);
        const maintenance = Math.round(base * (ACTIVITY[profile.activity] || 1.2));
        const peopleLabel = profile.people === 1 ? "1 person" : profile.people + " people";
        [
            ["BMR", base + " kcal", "Mifflin-St Jeor, before activity or miles"],
            ["Daily base", maintenance + " kcal", "BMR × activity. Hiking is added on each day."],
            ["People", peopleLabel, "Each day multiplies that person's total by this count."]
        ].forEach(([title, value, note]) => {
            readout.appendChild(el("div", {}, [
                el("span", { text: title }),
                el("strong", { text: value }),
                el("span", { text: note })
            ]));
        });
    }

    function mealOptions() {
        const options = [el("option", { value: "", text: "Add a meal…" })];
        const groups = [
            ["FeatherMeals recipes", siteRecipes.map((recipe) => ({ id: "site:" + recipe.id, name: recipe.name }))],
            ["Your recipes", customRecipes.map((recipe) => ({ id: "custom:" + recipe.id, name: recipe.name }))]
        ];
        groups.forEach(([label, items]) => {
            if (!items.length) return;
            const group = el("optgroup", { label: label });
            items.forEach((item) => group.appendChild(el("option", { value: item.id, text: item.name })));
            options.push(group);
        });
        return options;
    }

    function lookupMeal(ref) {
        const [kind, id] = ref.split(":");
        if (kind === "site") {
            const recipe = siteRecipes.find((item) => item.id === id);
            if (!recipe) return null;
            return { name: recipe.name, kcal: recipe.kcal, grams: recipe.grams, href: recipe.href || "" };
        }
        const recipe = customRecipes.find((item) => item.id === id);
        if (!recipe) return null;
        const per = recipePerServing(recipe);
        return { name: recipe.name, kcal: per.kcal, grams: per.grams, href: "" };
    }

    function renderDays() {
        const profile = readProfile();
        daysEl.replaceChildren();
        plan.days.forEach((day, index) => {
            const need = dayNeed(profile, day);
            const eaten = day.meals.reduce((sum, meal) => sum + meal.kcal * meal.servings, 0);
            const carried = day.meals.reduce((sum, meal) => sum + meal.grams * meal.servings, 0);
            const target = need ? need.group : 0;
            const gap = eaten - target;
            const card = el("article", { className: "planner-card" });
            const title = el("h3", { text: "Day " + (index + 1) });
            title.style.fontFamily = "var(--font-heading)";
            const remove = el("button", {
                className: "btn btn-outline btn-small",
                type: "button",
                text: "Remove day",
                onclick: () => {
                    plan.days.splice(index, 1);
                    if (!plan.days.length) plan.days.push(blankDay());
                    savePlan();
                    render();
                }
            });
            if (plan.days.length === 1) remove.disabled = true;
            card.appendChild(el("div", { className: "day-head" }, [title, remove]));

            const inputs = el("div", { className: "field-row" });
            inputs.appendChild(field("Miles", dayField(index, "miles", day.miles, { min: "0", step: "0.1" })));
            inputs.appendChild(field("Elevation gain (ft)", dayField(index, "elevation", day.elevation, { min: "0", step: "100" })));
            inputs.appendChild(field("Pack weight (lb)", dayField(index, "pack", day.pack, { min: "0", step: "1" })));
            inputs.appendChild(field("Temperature (°F)", dayField(index, "temp", day.temp, { step: "1" })));
            card.appendChild(inputs);

            const peopleLabel = profile.people === 1 ? "1 person" : profile.people + " people";
            const needText = need
                ? "One person needs about " + need.one.toLocaleString() + " kcal (" + need.maintenance.toLocaleString() + " base + " + need.hike.toLocaleString() + " hiking). For " + peopleLabel + " with this profile: " + need.group.toLocaleString() + " kcal."
                : "Add sex, age, weight, and height to compare this day.";
            card.appendChild(el("p", { className: "hint", id: "day-" + index + "-need", text: needText }));

            day.meals.forEach((meal, mealIndex) => {
                const row = el("div", { className: "meal-row" });
                const name = meal.href
                    ? el("a", { href: meal.href, text: meal.name })
                    : el("span", { text: meal.name });
                row.appendChild(name);
                const servingsInput = numInput(meal.servings, { id: "day-" + index + "-meal-" + mealIndex + "-servings", min: "0.25", step: "0.25" });
                servingsInput.addEventListener("input", () => {
                    const next = parseLoose(servingsInput.value);
                    if (next === null || next < 0.25) return;
                    day.meals[mealIndex].servings = next;
                    savePlan();
                    refreshDayMath(index);
                });
                servingsInput.addEventListener("blur", () => {
                    const next = parseLoose(servingsInput.value);
                    day.meals[mealIndex].servings = next !== null && next >= 0.25 ? next : 1;
                    servingsInput.value = String(day.meals[mealIndex].servings);
                    savePlan();
                    refreshDayMath(index);
                });
                row.appendChild(field("Servings", servingsInput));
                row.appendChild(el("span", { className: "meal-stats", id: "day-" + index + "-meal-" + mealIndex + "-stats", text: Math.round(meal.kcal * meal.servings) + " kcal · " + Math.round(meal.grams * meal.servings) + " g" }));
                row.appendChild(el("button", {
                    className: "btn btn-outline btn-small",
                    type: "button",
                    text: "Remove",
                    onclick: () => {
                        day.meals.splice(mealIndex, 1);
                        savePlan();
                        render();
                    }
                }));
                card.appendChild(row);
            });

            const add = el("div", { className: "meal-add" });
            const select = el("select", { "aria-label": "Meal to add on day " + (index + 1) }, mealOptions());
            const servings = el("input", { type: "number", value: "1", min: "0.25", step: "0.25", "aria-label": "Servings to add" });
            add.appendChild(select);
            add.appendChild(servings);
            add.appendChild(el("button", {
                className: "btn btn-primary btn-small",
                type: "button",
                text: "Add meal",
                onclick: () => {
                    const found = lookupMeal(select.value);
                    if (!found) return;
                    day.meals.push({
                        name: found.name,
                        kcal: found.kcal,
                        grams: found.grams,
                        href: found.href,
                        servings: Math.max(0.25, Number(servings.value) || 1)
                    });
                    savePlan();
                    render();
                }
            }));
            card.appendChild(add);

            const balanceText = need
                ? "Planned " + Math.round(eaten).toLocaleString() + " kcal and " + Math.round(carried) + " g. Balance " + (gap >= 0 ? "+" : "") + Math.round(gap).toLocaleString() + " kcal."
                : "Planned " + Math.round(eaten).toLocaleString() + " kcal. Fill in your body stats to compare.";
            const balanceClass = !need ? "balance" : gap < -100 ? "balance short" : gap > 100 ? "balance over" : "balance ok";
            card.appendChild(el("p", { className: balanceClass, id: "day-" + index + "-balance", text: balanceText }));
            daysEl.appendChild(card);
        });
    }

    function dayField(index, key, value, attrs) {
        const input = numInput(value, Object.assign({ id: "day-" + index + "-" + key }, attrs));
        input.addEventListener("input", () => {
            const next = parseLoose(input.value);
            if (next === null) return;
            plan.days[index][key] = next;
            savePlan();
            refreshDayMath(index);
        });
        input.addEventListener("blur", () => {
            const next = parseLoose(input.value);
            const fallback = key === "temp" ? 70 : 0;
            plan.days[index][key] = next === null ? fallback : next;
            input.value = String(plan.days[index][key]);
            savePlan();
            refreshDayMath(index);
        });
        return input;
    }

    function refreshDayMath(index) {
        const profile = readProfile();
        const day = plan.days[index];
        if (!day) return;
        const need = dayNeed(profile, day);
        const eaten = day.meals.reduce((sum, meal) => sum + meal.kcal * meal.servings, 0);
        const carried = day.meals.reduce((sum, meal) => sum + meal.grams * meal.servings, 0);
        const target = need ? need.group : 0;
        const gap = eaten - target;
        const peopleLabel = profile.people === 1 ? "1 person" : profile.people + " people";
        const needEl = document.getElementById("day-" + index + "-need");
        if (needEl) {
            needEl.textContent = need
                ? "One person needs about " + need.one.toLocaleString() + " kcal (" + need.maintenance.toLocaleString() + " base + " + need.hike.toLocaleString() + " hiking). For " + peopleLabel + " with this profile: " + need.group.toLocaleString() + " kcal."
                : "Add sex, age, weight, and height to compare this day.";
        }
        day.meals.forEach((meal, mealIndex) => {
            const stats = document.getElementById("day-" + index + "-meal-" + mealIndex + "-stats");
            if (stats) stats.textContent = Math.round(meal.kcal * meal.servings) + " kcal · " + Math.round(meal.grams * meal.servings) + " g";
        });
        const balance = document.getElementById("day-" + index + "-balance");
        if (!balance) return;
        balance.textContent = need
            ? "Planned " + Math.round(eaten).toLocaleString() + " kcal and " + Math.round(carried) + " g. Balance " + (gap >= 0 ? "+" : "") + Math.round(gap).toLocaleString() + " kcal."
            : "Planned " + Math.round(eaten).toLocaleString() + " kcal. Fill in your body stats to compare.";
        balance.className = !need ? "balance" : gap < -100 ? "balance short" : gap > 100 ? "balance over" : "balance ok";
    }

    function blankDay() {
        return { miles: 12, elevation: 1500, pack: 30, temp: 70, meals: [] };
    }

    function renderBuilder() {
        builderLines.replaceChildren();
        const draft = plan.draft;
        draft.lines.forEach((line, index) => {
            const row = el("div", { className: "builder-line" });
            const select = el("select", { "aria-label": "Ingredient" });
            ingredients.forEach((food) => {
                const option = el("option", { value: food.id, text: food.name });
                if (food.id === line.ingredientId) option.selected = true;
                select.appendChild(option);
            });
            select.addEventListener("change", () => {
                line.ingredientId = select.value;
                const food = ingredients.find((item) => item.id === line.ingredientId);
                line.mode = food ? food.defaultMode : "pack";
                render();
            });
            const grams = numInput(line.grams, { min: "0", step: "1", "aria-label": "Grams", id: "builder-grams-" + index });
            grams.addEventListener("input", () => {
                const next = parseLoose(grams.value);
                if (next === null || next < 0) return;
                line.grams = next;
                renderBuilderTotals();
            });
            grams.addEventListener("blur", () => {
                const next = parseLoose(grams.value);
                line.grams = next !== null && next >= 0 ? next : 0;
                grams.value = String(line.grams);
                renderBuilderTotals();
            });
            const mode = el("select", { "aria-label": "How it is packed" }, [
                el("option", { value: "dry", text: "Cook and dry" }),
                el("option", { value: "pack", text: "Pack as-is" })
            ]);
            mode.value = line.mode;
            mode.addEventListener("change", () => {
                line.mode = mode.value;
                renderBuilderTotals();
            });
            row.appendChild(select);
            row.appendChild(grams);
            row.appendChild(mode);
            row.appendChild(el("button", {
                className: "btn btn-outline btn-small",
                type: "button",
                text: "Remove",
                onclick: () => {
                    draft.lines.splice(index, 1);
                    render();
                }
            }));
            builderLines.appendChild(row);
        });
        renderBuilderTotals();
    }

    function renderBuilderTotals() {
        const draft = plan.draft;
        const per = recipePerServing({ lines: draft.lines, servings: Math.max(1, draft.servings || 1) });
        builderTotals.replaceChildren();
        const table = el("table", { className: "totals-table" });
        const headRow = el("tr", {}, [
            el("th", { text: "Per serving" }),
            el("th", { text: "Amount" })
        ]);
        table.appendChild(el("thead", {}, [headRow]));
        const body = el("tbody");
        [
            ["Calories", Math.round(per.kcal) + " kcal"],
            ["Dry or packed weight", per.grams.toFixed(1) + " g (" + (per.grams / 28.3495).toFixed(2) + " oz)"],
            ["Calories per ounce", Math.round(per.kcalPerOz)],
            ["Protein", per.protein.toFixed(1) + " g"],
            ["Fat", per.fat.toFixed(1) + " g"],
            ["Carbohydrate", per.carb.toFixed(1) + " g"],
            ["Fiber", per.fiber.toFixed(1) + " g"]
        ].forEach(([name, value]) => {
            body.appendChild(el("tr", {}, [el("td", { text: name }), el("td", { text: String(value) })]));
        });
        table.appendChild(body);
        builderTotals.appendChild(table);
    }

    function renderSaved() {
        savedList.replaceChildren();
        if (!customRecipes.length) {
            savedList.appendChild(el("p", { className: "hint", text: "No saved recipes yet. Build one above. Recipes stay in this browser until you download them." }));
            return;
        }
        customRecipes.forEach((recipe) => {
            const per = recipePerServing(recipe);
            const row = el("div", { className: "meal-row" });
            row.appendChild(el("strong", { text: recipe.name }));
            row.appendChild(el("span", { text: Math.round(per.kcal) + " kcal · " + per.grams.toFixed(0) + " g" }));
            row.appendChild(el("span", { text: recipe.servings + " serving" + (recipe.servings === 1 ? "" : "s") }));
            row.appendChild(el("button", {
                className: "btn btn-outline btn-small",
                type: "button",
                text: "Delete",
                onclick: () => {
                    customRecipes = customRecipes.filter((item) => item.id !== recipe.id);
                    saveRecipes();
                    render();
                }
            }));
            savedList.appendChild(row);
        });
    }

    function renderLibrary() {
        const query = (librarySearch.value || "").trim().toLowerCase();
        libraryBody.replaceChildren();
        ingredients.filter((food) => !query || food.name.toLowerCase().includes(query) || food.category.toLowerCase().includes(query)).forEach((food) => {
            const p = food.per100g;
            libraryBody.appendChild(el("tr", {}, [
                el("td", { text: food.name }),
                el("td", { text: food.fdcId ? String(food.fdcId) : "—" }),
                el("td", { text: food.category }),
                el("td", { text: food.defaultMode === "dry" ? "Dry" : "As-is" }),
                el("td", { text: String(p.kcal) }),
                el("td", { text: String(p.protein) }),
                el("td", { text: String(p.fat) }),
                el("td", { text: String(p.carbohydrate) }),
                el("td", { text: String(p.water) })
            ]));
        });
    }

    function render() {
        const active = document.activeElement;
        const activeId = active && active.id ? active.id : "";
        const caret = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
        renderReadout();
        renderDays();
        renderBuilder();
        renderSaved();
        renderLibrary();
        if (!activeId) return;
        const next = document.getElementById(activeId);
        if (!next) return;
        next.focus();
        if (caret !== null && next.setSelectionRange) {
            next.setSelectionRange(caret, caret);
        }
    }

    function download(filename, text, type) {
        const blob = new Blob([text], { type: type });
        const url = URL.createObjectURL(blob);
        const link = el("a", { href: url, download: filename });
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function planExport() {
        const profile = readProfile();
        return {
            exportedAt: new Date().toISOString(),
            profile,
            formula: "Mifflin-St Jeor BMR × activity, plus hiking calories on body weight + pack weight.",
            days: plan.days.map((day, index) => {
                const need = dayNeed(profile, day);
                return {
                    day: index + 1,
                    miles: day.miles,
                    elevationGainFt: day.elevation,
                    packLb: day.pack,
                    tempF: day.temp,
                    caloriesOnePerson: need ? need.one : null,
                    caloriesGroup: need ? need.group : null,
                    meals: day.meals
                };
            })
        };
    }

    function planCsv() {
        const profile = readProfile();
        const rows = ["day,miles,elevation_ft,pack_lb,temp_f,needed_kcal,meal,servings,meal_kcal,meal_grams"];
        plan.days.forEach((day, index) => {
            const need = dayNeed(profile, day);
            if (!day.meals.length) {
                rows.push([index + 1, day.miles, day.elevation, day.pack, day.temp, need ? need.group : "", "", "", "", ""].join(","));
            }
            day.meals.forEach((meal) => {
                rows.push([
                    index + 1,
                    day.miles,
                    day.elevation,
                    day.pack,
                    day.temp,
                    need ? need.group : "",
                    '"' + meal.name.replaceAll('"', '""') + '"',
                    meal.servings,
                    Math.round(meal.kcal * meal.servings),
                    Math.round(meal.grams * meal.servings)
                ].join(","));
            });
        });
        return rows.join("\n");
    }

    document.getElementById("add-day").addEventListener("click", () => {
        const previous = plan.days[plan.days.length - 1];
        plan.days.push({
            miles: previous.miles,
            elevation: previous.elevation,
            pack: previous.pack,
            temp: previous.temp,
            meals: []
        });
        savePlan();
        render();
    });

    document.getElementById("download-plan-json").addEventListener("click", () => {
        download("feathermeals-meal-plan.json", JSON.stringify(planExport(), null, 2), "application/json");
    });
    document.getElementById("download-plan-csv").addEventListener("click", () => {
        download("feathermeals-meal-plan.csv", planCsv(), "text/csv");
    });
    document.getElementById("download-recipes").addEventListener("click", () => {
        download("feathermeals-custom-recipes.json", JSON.stringify(customRecipes, null, 2), "application/json");
    });

    document.getElementById("add-ingredient").addEventListener("click", () => {
        const first = ingredients[0];
        if (!first || !plan.draft) return;
        plan.draft.lines.push({
            ingredientId: first ? first.id : "",
            grams: 50,
            mode: first ? first.defaultMode : "pack"
        });
        render();
    });

    builderForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const name = new FormData(builderForm).get("recipe-name");
        const servings = Math.max(1, Number(new FormData(builderForm).get("recipe-servings")) || 1);
        if (!name || !plan.draft.lines.length) return;
        customRecipes.push({
            id: uid(),
            name: String(name),
            servings,
            lines: plan.draft.lines.map((line) => ({
                ingredientId: line.ingredientId,
                grams: line.grams,
                mode: line.mode
            })),
            createdAt: new Date().toISOString()
        });
        plan.draft = { servings: 1, lines: [] };
        builderForm.reset();
        saveRecipes();
        render();
    });

    builderForm.addEventListener("input", () => {
        plan.draft.servings = Math.max(1, Number(new FormData(builderForm).get("recipe-servings")) || 1);
        renderBuilderTotals();
    });

    profileForm.addEventListener("input", () => {
        savePlan();
        renderReadout();
        renderDays();
    });

    librarySearch.addEventListener("input", renderLibrary);

    function applySavedProfile() {
        if (!plan || !plan.profile) return;
        const fields = {
            sex: plan.profile.sex,
            age: plan.profile.age,
            weight: plan.profile.weightLb,
            height: plan.profile.heightIn,
            activity: plan.profile.activity,
            people: plan.profile.people
        };
        Object.entries(fields).forEach(([name, value]) => {
            const input = profileForm.elements[name];
            if (input && value !== undefined && value !== null) input.value = value;
        });
    }

    Promise.all([
        fetch("data/ingredients.json").then((response) => response.json()),
        fetch("data/site-recipes.json").then((response) => response.json())
    ]).then(([library, catalog]) => {
        ingredients = library.ingredients;
        siteRecipes = catalog.recipes;
        if (!plan || !Array.isArray(plan.days)) {
            plan = { days: [blankDay()], draft: { servings: 1, lines: [] } };
        }
        if (!plan.draft) plan.draft = { servings: 1, lines: [] };
        applySavedProfile();
        render();
    }).catch(() => {
        daysEl.appendChild(el("p", { text: "The ingredient library did not load. Serve this site from a folder so data/ingredients.json can be fetched." }));
    });
})();
