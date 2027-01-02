/* FeatherMeals meal planner.
   Calorie math matches the previous planner:
   Mifflin-St Jeor BMR, times an activity multiplier, plus hiking calories.
   Hiking uses body weight plus pack weight, 55 kcal per mile scaled to 150 lb,
   and 10 kcal per 100 ft of gain scaled the same way, then a temperature factor.
*/
(function () {
    const memberName = (h,i) => h?.nickname || "Hiker " + (i+1);
    function dateFor(i,start=plan.start) {
        if (!start) return "";
        const date = new Date(start+"T00:00:00Z");
        date.setUTCDate(date.getUTCDate()+i);
        return date.toISOString().split("T")[0];
    }
    function dayTitle(i,start=plan.start) {
        const date = dateFor(i,start);
        return "Day "+(i+1)+(date ? " · "+new Date(date+"T00:00:00Z").toLocaleDateString("en-US",
            {weekday:"short",month:"short",day:"numeric",timeZone:"UTC"}) : "");
    }
    function personal(h,day) {
        const n=window.featherDayNeed(h,day);
        return n && h.target && day.miles != null ? {...n,group:h.target} : n;
    }
    function dayNeed(profile, day) {
        const needs = (profile.hikers || [profile]).map(h => personal(h, day));
        if (needs.some(n => !n)) return null;
        const sum = key => needs.reduce((total, n) => total + n[key], 0);
        return {bmr:sum("bmr"), maintenance:sum("maintenance"), group:sum("group"),
            detail:needs.map((n,i) => memberName(profile.hikers[i],profile.index ?? i) + " · " + n.group.toLocaleString() + " kcal").join(", ")};
    }
    const RESIDUAL = 0.05;
    const STORAGE_PLAN = "feathermeals-plan-v1";
    const STORAGE_RECIPES = "feathermeals-custom-recipes-v1";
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
    const foodById = new Map();
    const foodIndex = new Map();
    let siteRecipes = [];
    let customRecipes = loadJson(STORAGE_RECIPES, []);
    let plan = loadJson(STORAGE_PLAN, null);
    if (!plan || !Array.isArray(plan.days) || !plan.days.length) {
        plan = { days: [{ miles: 12, elevation: null, pack: 30, temp: 70, meals: [] }], draft: { servings: 1, lines: [] }, view: "dehydrated", elevationVersion: 2 };
    }
    if (!plan.draft) plan.draft = { servings: 1, lines: [] };
    if (plan.view !== "raw" && plan.view !== "cooked" && plan.view !== "dehydrated") plan.view = "dehydrated";
    // Older plans gave every day a 1,500 ft default. Clear that legacy default once.
    if (plan.elevationVersion !== 2) {
        plan.days.forEach(d => {
            if (Number(d.elevation) === 1500 || d.elevation == null) {
                d.elevation = null;
                delete d.elevationManual;
            }
        });
        plan.elevationVersion = 2;
    }
    migrateBeefIds();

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
            profile: profileForm ? readProfile() : plan.profile,
            start:plan.start, days: plan.days, elevationVersion: 2,
            draft: plan.draft,
            view: plan.view
        };
        localStorage.setItem(STORAGE_PLAN, JSON.stringify(data));
        window.dispatchEvent(new Event("fm-save"));
    }

    function saveRecipes() {
        localStorage.setItem(STORAGE_RECIPES, JSON.stringify(customRecipes));
        window.dispatchEvent(new Event("fm-save"));
    }

    function readProfile() {
        if (!profileForm) {
            return plan.profile || { sex: "female", age: 0, weightLb: 0, heightIn: 0, activity: "moderate", people: 1 };
        }
        const hikers = Array.from(profileForm.querySelectorAll("fieldset"), row => {
            const f = row.elements;
            return {nickname:f.nickname.value.trim(),target:f.target.validity.valid && +f.target.value || null,sex:f.sex.value, age:+f.age.value, weightLb:+f.weight.value,
                heightIn:+f.height.value, activity:f.activity.value, people:1};
        });
        return {...hikers[0], people:hikers.length, hikers};
    }

    const addHiker = document.getElementById("add-hiker");
    const hikerButtonText=count=>count===1?"Add a second hiker":count===2?"Add a third hiker":"Add another hiker";
    const firstLegend=(h,i)=>i===0?(h.nickname?h.nickname+" (you)":"You"):memberName(h,i);
    const template = profileForm?.querySelector("fieldset").cloneNode(true);
    function setHikers(hikers) {
        profileForm.querySelectorAll("fieldset").forEach(row => row.remove());
        hikers.forEach((h,i) => {
            const row = template.cloneNode(true);
            row.querySelector("legend").textContent = firstLegend(h,i);
            const fields = {nickname:h.nickname,target:h.target,sex:h.sex, age:h.age, weight:h.weightLb, height:h.heightIn, activity:h.activity};
            for (const [key,value] of Object.entries(fields)) {
                if (value != null) row.elements[key].value = value;
            }
            if (hikers.length > 1) row.append(el("button",{type:"button",text:"Remove " + memberName(h,i),"aria-label":"Remove "+memberName(h,i),onclick:()=>{
                if(plan.days.some(d=>d.meals.some(m=>m.member===i)) && !confirm("Remove this hiker and their meals from every day?")) return;
                plan.days.forEach(d=>{
                    d.meals=d.meals.filter(m=>m.member!==i);
                    d.meals.forEach(m=>{if(m.member>i)m.member--;});
                });
                member=0;
                setHikers(readProfile().hikers.filter((_,j)=>j!==i));
                profileForm.dispatchEvent(new Event("input"));
            }}));
            const nameInput=row.elements.nickname;
            nameInput.previousSibling.textContent=i===0?"Your name (optional)":"Name (optional)";
            if(i===0)nameInput.placeholder="Your name";
            else nameInput.removeAttribute("placeholder");
            addHiker.before(row);
        });
        addHiker.textContent=hikerButtonText(hikers.length);
        addHiker.disabled = hikers.length >= 12;
    }
    addHiker?.addEventListener("click",()=>{
        setHikers([...readProfile().hikers, {}]);
        profileForm.dispatchEvent(new Event("input"));
        addHiker.previousElementSibling.elements.sex.focus();
    });

    function packedGrams(food, grams, mode) {
        if (mode === "pack" || food.asIs) return grams;
        const water = food.per100g.water;
        return grams * (1 - water / 100) / (1 - RESIDUAL);
    }

    function toDry(per100) {
        const solids = 1 - per100.water / 100;
        if (solids <= 0.001) return Object.assign({}, per100);
        const factor = (1 - RESIDUAL) / solids;
        const round = (n) => Math.round(n * 100) / 100;
        return {
            kcal: round(per100.kcal * factor),
            protein: round(per100.protein * factor),
            fat: round(per100.fat * factor),
            carbohydrate: round(per100.carbohydrate * factor),
            fiber: round(per100.fiber * factor),
            water: RESIDUAL * 100
        };
    }

    function nutrientsFor(food, view) {
        if (food.asIs) {
            return { per100g: food.per100g, note: "Packed as you buy it." };
        }
        if (view === "dehydrated") {
            const wet = (food.cooked && food.cooked.per100g) || food.per100g;
            const from = food.cooked ? "cooked" : (food.basis || "listed");
            return { per100g: toDry(wet), note: "Estimated at 5% water left, from the " + from + " USDA row." };
        }
        if (view === "raw" && food.raw) {
            return { per100g: food.raw.per100g, note: "USDA raw, FDC " + food.raw.fdcId + "." };
        }
        if (view === "raw" && food.basis === "raw") {
            return { per100g: food.per100g, note: "USDA raw, FDC " + (food.fdcId || "—") + "." };
        }
        if (view === "cooked" && food.cooked) {
            return { per100g: food.cooked.per100g, note: "USDA cooked, FDC " + food.cooked.fdcId + "." };
        }
        if (view === "cooked" && food.basis === "cooked") {
            return { per100g: food.per100g, note: "USDA cooked, FDC " + (food.fdcId || "—") + "." };
        }
        const shown = food.basis === "cooked" ? "cooked" : "raw";
        return {
            per100g: food.per100g,
            note: "No separate USDA " + view + " row. Showing the " + shown + " record per 100 g."
        };
    }

    // Legacy "dry" meant cook and dry the entered starting weight.
    // An explicit saved view identifies the weight basis on newer lines.
    function weightBasis(line, view) {
        return line?.legacyBasis || line?.view || view;
    }

    function lineTotals(food, grams, line, view) {
        if (line && (line.mode === "pack" || (line.mode === "dry" && !weightBasis(line, view)))) {
            const factor = grams / 100;
            const p = food.per100g;
            return {
                kcal: p.kcal * factor,
                protein: p.protein * factor,
                fat: p.fat * factor,
                carb: p.carbohydrate * factor,
                fiber: p.fiber * factor,
                packed: packedGrams(food, grams, line.mode),
                formGrams: grams
            };
        }
        const chosen = weightBasis(line, view) || plan.view || "dehydrated";
        const info = nutrientsFor(food, chosen);
        const factor = grams / 100;
        const p = info.per100g;
        let packed = grams;
        if (!food.asIs && chosen !== "dehydrated") {
            const solids = 1 - p.water / 100;
            if (solids > 0.001) packed = grams * solids / (1 - RESIDUAL);
        }
        return {
            kcal: p.kcal * factor,
            protein: p.protein * factor,
            fat: p.fat * factor,
            carb: p.carbohydrate * factor,
            fiber: p.fiber * factor,
            packed: packed,
            formGrams: grams
        };
    }

    function migrateLine(line) {
        if (!line) return false;
        if (line.ingredientId !== "beef_raw" && line.ingredientId !== "beef_cooked") return false;
        line.legacyBasis = line.ingredientId === "beef_raw" ? "raw" : "cooked";
        line.ingredientId = "beef";
        return true;
    }

    function migrateBeefIds() {
        let recipesChanged = false;
        customRecipes.forEach((recipe) => {
            (recipe.lines || []).forEach((line) => {
                if (migrateLine(line)) recipesChanged = true;
            });
        });
        if (recipesChanged) saveRecipes();
        (plan.draft.lines || []).forEach((line) => {
            migrateLine(line);
        });
    }

    function findFood(line) {
        const id = line && line.ingredientId;
        const legacy = line && line.legacyBasis;
        const food = foodById.get(id);
        if (!food) return null;
        if (legacy === "raw" && food.raw) {
            return Object.assign({}, food, {
                per100g: food.raw.per100g,
                usdaName: food.raw.usdaName,
                fdcId: food.raw.fdcId,
                basis: "raw"
            });
        }
        return food;
    }

    function identity(food, view) {
        if (view === "raw" && food.raw) return { usdaName: food.raw.usdaName, fdcId: food.raw.fdcId };
        if ((view === "cooked" || view === "dehydrated") && food.cooked) {
            return { usdaName: food.cooked.usdaName, fdcId: food.cooked.fdcId };
        }
        return { usdaName: food.usdaName, fdcId: food.fdcId };
    }

    function sumLines(lines, view) {
        const total = { kcal: 0, protein: 0, fat: 0, carb: 0, fiber: 0, packed: 0, formGrams: 0 };
        (lines || []).forEach((line) => {
            const food = findFood(line);
            if (!food || !(line.grams > 0)) return;
            const part = lineTotals(food, line.grams, line, view || (line.mode ? undefined : "dehydrated"));
            Object.keys(total).forEach((key) => {
                total[key] += part[key];
            });
        });
        return total;
    }

    function recipePerServing(recipe) {
        const batch = sumLines(recipe.lines, recipe.view);
        const servings = Math.max(1, recipe.servings || 1);
        const packed = batch.packed / servings;
        const kcal = batch.kcal / servings;
        const formGrams = batch.formGrams / servings;
        return {
            kcal,
            grams: packed,
            formGrams,
            protein: batch.protein / servings,
            fat: batch.fat / servings,
            carb: batch.carb / servings,
            fiber: batch.fiber / servings,
            kcalPerOz: packed > 0 ? kcal / (packed / 28.3495) : 0,
            kcalPerOzForm: formGrams > 0 ? kcal / (formGrams / 28.3495) : 0
        };
    }

    function weightText(grams) {
        if (window.featherUnits) return window.featherUnits.formatWeight(grams);
        return (Math.round(grams * 10) / 10) + " g";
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
        if(tag==="button" && /^(Remove|Delete|Clear)/.test(attrs?.text))node.classList.add("pl-remove");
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
        if (!readout) return;
        const profile = readProfile();
        readout.replaceChildren();
        if (!profile.sex || !profile.age || !profile.weightLb || !profile.heightIn) {
            readout.appendChild(el("p", { text: "Add sex, age, weight, and height to see a calorie estimate." }));
            return;
        }
        const total = dayNeed(profile, {});
        if (!total) { readout.textContent="Complete each hiker’s details."; return; }
        const {bmr: base, maintenance} = total;
        const peopleLabel = profile.people === 1 ? "1 person" : profile.people + " people";
        [
            ["Group BMR", base + " kcal", "Mifflin-St Jeor, before activity or miles"],
            ["Group daily base", maintenance + " kcal", "BMR × activity. Hiking is added on each day."],
            ["People", peopleLabel, "Totals include each hiker’s individual estimate."]
        ].forEach(([title, value, note]) => {
            readout.appendChild(el("div", {}, [
                el("span", { text: title }),
                el("strong", { text: value }),
                el("span", { text: note })
            ]));
        });
    }

    function siteMeal(m) {
        const href = m.href === 'red-lentil-curry.html' ? 'lentil-curry.html' : m.href;
        const ref = m.ref === 'site:red-lentil-curry' ? 'site:lentil-curry' : m.ref;
        return siteRecipes.find(r => r.href === href || 'site:'+r.id === ref);
    }
    function refreshSavedSiteMeals() {
        if (!plan || !Array.isArray(plan.days)) return;
        let changed = false;
        plan.days.forEach((day) => {
            (day.meals || []).forEach((meal) => {
                const recipe = siteMeal(meal);
                if (!recipe) return;
                const href = recipe.href || "";
                const ref = "site:" + recipe.id;
                if (meal.name !== recipe.name || meal.href !== href || meal.ref !== ref) {
                    meal.name = recipe.name;
                    meal.href = href;
                    meal.ref = ref;
                    changed = true;
                }
            });
        });
        if (changed) savePlan();
    }
    function usable(r) {
        return r && !r.draft && r.status !== 'draft' && r.grams > 0 && r.kcal > 0;
    }
    function excluded(m) {
        return (m.href || m.ref?.startsWith('site:')) && !usable(siteMeal(m));
    }
    function mealFacts(m) {
        if (excluded(m)) return 'Unavailable · excluded from totals';
        return (siteMeal(m)?.method || 'Custom') + ' · ' +
            (m.grams > 0 ? Math.round(28.3495*m.kcal/m.grams)+' kcal/oz' : 'Check weight');
    }
    function communityLink(c) {
        return "https://feathermeals.com/community.html?id="+encodeURIComponent(c.id);
    }
    function communityInfo(c) {
        if (!c) return [];
        return ["Community recipe: shared by a user and not tested or reviewed by FeatherMeals.",
            "Follow USDA food-safety guidance when drying and storing food. https://www.fsis.usda.gov/",
            communityLink(c),"Per serving: "+c.ingredients.join(", "),c.steps,c.tags.join(", "),
            c.diets.length?"Per the creator: "+c.diets.join(", "):""].filter(Boolean);
    }
    function communityDetails(c,compact=false) {
        const section=el("section",{className:"fm-note"});
        section.style.overflowWrap="anywhere";
        const [warning,usda,url,...details]=communityInfo(c);
        section.append(el("p",{text:warning}),el("a",{text:usda,href:"https://www.fsis.usda.gov/"}),
            el("p",{},[el("a",{text:url,href:url})]));
        if (!compact) for (const text of details) section.append(el("p",{text}));
        return section;
    }
    function packing(labels, saved) {
        const out = document.getElementById('fm-result');
        out.replaceChildren();
        const groceries = new Map(), notes = new Set();
        const fmt = n => Number(n.toFixed(2));
        const aliases = {
            'boneless skinless chicken breast':'Chicken breast', '93% lean ground beef':'Lean ground beef (93%)',
            'potato, skin on':'Potato', 'cheddar cheese':'Cheddar', 'ground cumin':'Cumin',
            'olive oil, packed separately':'Olive oil', 'instant white rice, dry':'Instant white rice',
            'cooked black beans, no salt added':'Black beans', 'dry lentils':'Lentils', 'dry red lentils':'Lentils',
            'jarred salsa':'Salsa', 'unsweetened canned coconut milk':'Coconut milk (canned)',
            'tamari soy sauce':'Soy sauce (tamari)', 'dry rice noodles, the thin kind':'Rice noodles',
            'smooth peanut butter':'Peanut butter', 'nonfat dry milk':'Milk powder',
            'grated parmesan':'Parmesan', 'beef jerky, chopped':'Beef jerky', 'almonds, chopped':'Almonds',
            'small dry pasta (ditalini or stars)':'Pasta', 'chopped walnuts':'Walnuts', 'chopped dates':'Dates'
        };
        function add(map,name,qty,unit) {
            if (!(qty>0)) { notes.add('Check recipe for '+name); return; }
            const key=name.toLowerCase();
            if (!map.has(key)) map.set(key,{name,amounts:{}});
            const amounts=map.get(key).amounts;
            amounts[unit]=(amounts[unit]||0)+qty;
        }
        function item(name,qty,unit,dry,id) {
            name=aliases[name.toLowerCase()]||name;
            if (name.startsWith('Baking mix (')) name='Baking mix';
            const buy = name === 'Black beans' ? 'Canned black beans (drained weight)'
                : ['Pinto beans','Kidney beans','Chickpeas','White beans (navy)'].includes(name)
                    ? name + ' (cooked, drained weight)'
                    : name === 'Refried beans' ? name + ' (cooked weight)' : name;
            add(groceries,buy,qty,unit);
            if (id==='egg-potato-scramble' && ['Large eggs','Cheddar'].includes(name)) {
                notes.add('Check the egg and cheese methods separately before packing.');
            }
        }
        function custom(recipe,scale) {
            for (const line of recipe.lines) {
                const f=findFood(line);
                if (!f) {notes.add('Missing ingredient. Check '+(recipe.name||'builder'));continue;}
                let g=line.grams*scale;
                const view = weightBasis(line, recipe.view) ||
                    (line.mode === 'dry' ? f.basis : recipe === plan.draft ? plan.view : 'dehydrated');
                if (!f.asIs && line.mode !== "pack" && view==='dehydrated') {
                    const water=(f.cooked?.per100g||f.per100g).water;
                    g=g*(1-RESIDUAL)/(1-water/100);
                }
                const cooked= !f.asIs && line.mode !== "pack" && view!=='raw' && f.cooked;
                if(cooked && f.raw) g*= (100-f.cooked.per100g.water)/(100-f.raw.per100g.water);
                item(f.name,g,'g',!f.asIs && line.mode!=='pack');
            }
        }
        if(builderForm) custom(saved||plan.draft,1);
        else plan.days.forEach((day,index)=>day.meals.forEach(m=>{
            const r=siteMeal(m), n=m.servings;
            if(excluded(m)){notes.add('Excluded · '+m.name);return;}
            if(labels) {
                const tag=el('section',{className:'fm-label'});
                const water=r?.water.replace(/([0-9.]+)(?:–([0-9.]+))? ml/g,(_,a,b)=>fmt(a*n)+(b?'–'+fmt(b*n):'')+' ml');
                const date=el('input',{type:'date',value:m.dried||''});
                date.onchange=()=>{m.dried=date.value;savePlan();};
                tag.append(el('strong',{text:dayTitle(index)+' · '+memberName(readProfile().hikers[m.member],m.member)+' · '+m.name}),
                    el('p',{text:n+(n===1?' serving':' servings')+' · '+(m.grams>0 ? fmt(n*m.grams)+' g' : 'Weight not entered')+' · '+Math.round(n*m.kcal)+' kcal'}),
                    el('p',{text:'Water · '+(water||'________ ml')}),
                    el('p',{text:'Steep / cook · '+(r?.rest||'________ min')}),
                    el('label',{text:'Date dried '},[date]));
                if (m.community) tag.append(communityDetails(m.community,true));
                out.append(tag);
            } else if(m.community) {
                out.append(el("strong",{text:m.name+" · "+n+" servings"}),communityDetails(m.community));
            } else if(m.ref==="manual") {
                notes.add(dayTitle(index)+" · Buy "+n+(n===1?" serving":" servings")+" of "+m.name);
            } else if(r) {
                for(const [name,g,u,dry] of r.items) item(name,g*n,u,dry,r.id);
            } else {
                const matches=customRecipes.filter(c=>m.ref?'custom:'+c.id===m.ref:c.name===m.name);
                if(matches.length===1) custom(matches[0],n/matches[0].servings);
                else notes.add('Check saved ingredients for '+m.name);
            }
        }));
        function list(title,map) {
            if (!map.size) return;
            const ul=el('ul');
            for (const {name,amounts} of [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))) {
                ul.append(el('li',{text:name+' · '+Object.entries(amounts).map(([u,g])=>fmt(g)+' '+u).join(' + ')}));
            }
            out.append(el('h3',{text:title}),ul);
        }
        if (!labels && groceries.size) {
            out.append(el('p',{text:'Buy these amounts before drying. Allow extra for trim. Estimates use edible weights, drained beans and the builder’s moisture model. Add volume and weight portions separately.'}));
            list('Shopping list',groceries);
        }
        for(const text of notes) out.append(el('p',{text}));
        if (!out.children.length) {out.textContent=builderForm?'Add an ingredient first.':'Add a meal first.';return;}
        const print=el('button',{type:'button',text:'Print or save PDF'});
        print.onclick=()=>{
            const copy=out.cloneNode(true);
            copy.className='fm-box fm-target';
            copy.querySelector('button').remove();
            copy.querySelectorAll('input').forEach((d,i)=>d.replaceWith(out.querySelectorAll('input')[i].value||'____________'));
            document.body.append(copy);
            document.body.classList.add('fm-print');
            window.addEventListener('afterprint',()=>{copy.remove();document.body.classList.remove('fm-print');},{once:true});
            window.print();
        };
        out.append(print);
    }
    document.getElementById('fm-shop')?.addEventListener('click',()=>packing(false));
    document.getElementById('fm-label')?.addEventListener('click',()=>packing(true));

    const thumbnails = {
        "chicken-burrito-bowl.html": "images/dan-edwards-KwnMOxpHLE4-unsplash-800.jpg",
        "thanksgiving-casserole.html": "images/photo-1557786372-6523bff1f99b-800.jpg",
        "beef-potato-hash.html": "images/m-b-Tr-faG4v38w-unsplash-800.jpg",
        "creamy-mushroom-pasta.html": "images/neom-0SUho_B0nus-unsplash-800.jpg",
        "thai-peanut-noodles.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash-800.jpg",
        "egg-potato-scramble.html": "images/dariusz-sankowski-3OiYMgDKJ6k-unsplash-800.jpg",
        "red-lentil-curry.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash-800.jpg",
        "lentil-curry.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash-800.jpg",
        "power-oatmeal.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash-800.jpg",
        "coffee-cake.html": "images/dan-edwards-KwnMOxpHLE4-unsplash-800.jpg",
        "backcountry-egg-salad-wrap.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash-800.jpg",
        "backcountry-wraps.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash-800.jpg",
        "trail-mac-cheese.html": "images/dan-edwards-KwnMOxpHLE4-unsplash-800.jpg",
        "trail-mix-energy-bites.html": "images/marissa-grootes-ck0i9Dnjtj0-unsplash-800.jpg",
        "quinoa-breakfast-bowl.html": "images/alina-fedorchenko-8YbwaNCRexI-unsplash-800.jpg",
        "southwest-zucchini-rice-bowl.html": "images/m-b-Tr-faG4v38w-unsplash-800.jpg",
        "ridgeline-smoky-bbq-trail-sauce.html": "images/dariusz-sankowski-3OiYMgDKJ6k-unsplash-800.jpg"
};
    function mealOptions() {
        const options = [el("option", { value: "", text: "Add a meal…" })];
        const groups = [
            ["FeatherMeals recipes", siteRecipes.filter(usable).map((recipe) => ({ id: "site:" + recipe.id, name: recipe.name }))],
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
            const recipe = siteRecipes.find((item) => item.id === id || (id === "red-lentil-curry" && item.id === "lentil-curry"));
            if (!recipe) return null;
            return { name: recipe.name, kcal: recipe.kcal, grams: recipe.grams, href: recipe.href || "" };
        }
        const recipe = customRecipes.find((item) => item.id === id);
        if (!recipe) return null;
        const per = recipePerServing(recipe);
        return { name: recipe.name, kcal: per.kcal, grams: per.grams, href: "" };
    }

    function mealWeight(meal) {
        return meal.grams > 0 ? weightText(meal.grams * meal.servings) : "Weight not entered";
    }

    function weightSummary(meals, metric = false) {
        const active = meals.filter(m => !excluded(m));
        const known = active.filter(m => m.grams > 0);
        const grams = known.reduce((sum, m) => sum + m.grams * m.servings, 0);
        const missing = known.length < active.length;
        const amount = missing && !known.length ? "Unknown" :
            metric ? Math.round(grams) + " g" : weightText(grams);
        return amount + (missing ? " (excludes meals without a weight)" : "");
    }

    function tripWeight(metric = false) {
        return weightSummary(plan.days.flatMap(day => day.meals), metric);
    }

    function dayBalance(mealCount, need, eaten, carried, gap) {
        if (!mealCount) {
            return {
                text: "No meals added yet. Add a recipe or a custom meal to compare this day.",
                className: "balance"
            };
        }
        return {
            text: need
                ? "Planned " + Math.round(eaten).toLocaleString() + " kcal and " + carried + ". Balance " + (gap >= 0 ? "+" : "") + Math.round(gap).toLocaleString() + " kcal."
                : "Planned " + Math.round(eaten).toLocaleString() + " kcal and " + carried + ". Fill in your body stats to compare.",
            className: !need ? "balance" : gap < -100 ? "balance short" : gap > 100 ? "balance over" : "balance ok"
        };
    }

    let activePicker;
    document.addEventListener("pointerdown", event => {
        if (activePicker && !activePicker.node.contains(event.target)) activePicker.close();
    });
    const dateInput=document.getElementById("trip-date");
    const view=document.getElementById("plan-view"), picker=document.getElementById("member-view");
    let member=0;
    plan.days.forEach(d=>d.meals.forEach(m=>m.member ??= 0));
    if(dateInput) {
        dateInput.value=plan.start||"";
        dateInput.onchange=()=>{if(dateInput.validity.valid){plan.start=dateInput.value; savePlan(); render();}};
        view.onchange=()=>render();
        picker.onchange=()=>{member=+picker.value; render();};
    }
    function options(profile) {
        return profile.hikers.map((h,i)=>el("option",{value:i,text:memberName(h,i)}));
    }
    function visibleDay(day) {
        return view.value==="day" ? day : {...day,meals:day.meals.filter(m=>m.member===member)};
    }
    function packageDirectory(index,addPackage) {
        const root = el("details",{className:"package-directory"});
        const search = el("input",{type:"search",maxlength:150,placeholder:"Brand, meal or UPC"});
        const prefix = "package-"+index+"-";
        search.id = prefix+"search";
        const status = el("p",{role:"status","aria-live":"polite"});
        const list = el("div",{className:"package-results"});
        const button = (text,onclick) => el("button",{type:"button",className:"btn btn-small",text,onclick});
        const offline = "The directory is unavailable. You can still enter a custom meal above.";
        async function request(path, options) {
            const response = await fetch("https://meals.feathermeals.com/meals" + path,{
                ...options,referrerPolicy:"no-referrer",signal:AbortSignal.timeout(6000)
            });
            const data = await response.json();
            if (!response.ok) {
                if (response.status < 500 && data.error) throw Object.assign(new Error(data.error,{cause:"validation"}),{existing:data.existing,field:data.field});
                throw new Error();
            }
            return data;
        }
        const message = err => err.cause === "validation" ? err.message : offline;
        function result(meal) {
            const title = meal.brand + " — " + meal.name;
            const row = el("div",{className:"package-row"});
            const report = button("Report",async () => {
                if (!confirm("Report "+title+" for incorrect details or spam?")) return;
                report.disabled = true;
                try {
                    await request("/"+meal.id+"/report",{method:"POST"});
                    report.textContent = "Reported";
                    status.textContent = "Thanks for reporting " + title + ".";
                } catch (err) {
                    report.disabled = false;
                    status.textContent = message(err);
                }
            });
            report.className = "package-report";
            const add = button("Add to day",()=>addPackage(title,meal));
            add.classList.add("btn-primary");
            add.setAttribute("aria-describedby",prefix+"hint");
            for (const control of [report,add]) control.setAttribute("aria-label",control.textContent+" · "+title);
            const facts = [meal.type,meal.calories && meal.calories+" cal",meal.grams && meal.grams+" g",
                meal.water_ml && meal.water_ml+" ml water",
                meal.servings && meal.servings+(meal.servings===1?" serving":" servings"),
                meal.protein && meal.protein+" g protein"].filter(Boolean);
            const actions = el("div",{className:"package-actions"});
            actions.append(report,add);
            row.append(el("span",{className:"package-brand",text:meal.brand}),
                el("strong",{text:meal.name}),el("div",{className:"package-facts"},facts.map(text=>el("span",{text}))),actions);
            if (meal.gtin) row.querySelector(".package-brand").append(el("span",{
                text:" · UPC ✓",title:meal.gtin,"aria-label":"Barcode "+meal.gtin
            }));
            return row;
        }
        const knownBrands = new Map();
        let timer, revision = 0;
        function lookup(published=null) {
            clearTimeout(timer);
            const current = ++revision;
            list.replaceChildren();
            status.className = "";
            status.textContent = published ? "Published. Refreshing meals…" : "Searching…";
            timer = setTimeout(async () => {
                if (!root.isConnected || !root.open) return;
                try {
                    let rows = await request("?q="+encodeURIComponent(search.value.trim()));
                    if (current !== revision) return;
                    if (published) rows = [published,...rows.filter(item=>item.id!==published.id)];
                    for (const row of rows) knownBrands.set(row.brand.toLowerCase(),row.brand);
                    const query = search.value.trim();
                    const success = "Published! Your meal is now in the list.";
                    status.textContent = published ? success : rows.length ?
                        rows.length+(rows.length===1?" meal":" meals") :
                        query ? "No matches for ‘"+query+"’. Try a brand name, or add it below." :
                            "No meals yet. Be the first to add one.";
                    let shown = 0;
                    const more = button("Show more",()=>showBatch(true));
                    function showBatch(focus) {
                        const cards = rows.slice(shown,shown+6).map(result);
                        shown += cards.length;
                        more.remove();
                        list.append(...cards);
                        if (shown < rows.length) list.append(more);
                        if (focus) cards[0].querySelector(".btn-primary").focus();
                    }
                    showBatch(false);
                    if (published) list.firstElementChild.classList.add("package-new");
                } catch (err) {
                    if (current !== revision) return;
                    status.className = "package-notice";
                    status.textContent = (published ? "Published! Your meal is now in the list. " : "")+message(err);
                    if (published) list.replaceChildren(result(published));
                }
            },published ? 0 : 300);
        }
        search.oninput = () => lookup();
        root.ontoggle = () => { if (root.open) lookup(); };
        const contribute = el("div",{id:prefix+"entry",hidden:"",className:"package-entry"});
        const toggle = button("Can't find it? Add a meal",()=>{
            contribute.hidden = !contribute.hidden;
            toggle.textContent = contribute.hidden ? "Can't find it? Add a meal" : "Close";
            toggle.setAttribute("aria-expanded",String(!contribute.hidden));
            resetPreview();
            if (contribute.hidden) return;
            const query = search.value.trim();
            if (query && !barcode.value && !brand.value && !mealName.value) {
                if (MealBarcode.normalize(query).gtin) barcode.value = query;
                else if (knownBrands.has(query.toLowerCase())) brand.value = knownBrands.get(query.toLowerCase());
                else mealName.value = query.slice(0,95);
            }
            (Array.from(form.elements).find(field=>field.required && !field.value) || barcode).focus();
            preview();
        });
        toggle.setAttribute("aria-controls",contribute.id);
        toggle.setAttribute("aria-expanded","false");
        const form = el("form",{className:"package-form",novalidate:""});
        const number = (min,max,step=1) => ({type:"number",min,max,step});
        const types = ["Breakfast","Lunch","Dinner","Snack","Dessert","Other"];
        const inputs = [
            ["gtin","UPC / barcode (optional)",{type:"text",inputmode:"numeric",maxlength:48}],
            ["brand","Brand",{maxlength:50}],["name","Meal name",{maxlength:95}],
            ["type","Meal type"],["servings","Servings",number(0.25,20,"any")],
            ["calories","Calories",number(1,10000),"cal"],
            ["protein","Protein (optional)",number(0,500,"any"),"g"],
            ["grams","Package weight",number(1,2000,"any"),"g"],
            ["water_ml","Water",number(0,5000),"ml"],
        ];
        const checks = [];
        for (const [name,label,attrs,unit] of inputs) {
            const id = prefix+name;
            const control = name === "type" ? el("select",{name},types.map(text=>el("option",{text}))) :
                el("input",{name,required:name==="protein" || name==="gtin"?null:"",...attrs});
            control.id = id;
            const error = el("small",{id:id+"-error",className:"package-error"});
            control.setAttribute("aria-describedby",error.id);
            const wrap = el("div",{className:"package-control"},[control]);
            if (unit) {
                wrap.append(el("span",{id:id+"-unit",text:unit}));
                control.setAttribute("aria-describedby",id+"-unit "+error.id);
            }
            if (name==="gtin") {
                wrap.append(el("small",{id:id+"-hint",text:"The number under the barcode on the package"}));
                control.setAttribute("aria-describedby",id+"-hint "+error.id);
                error.setAttribute("aria-live","polite");
            }
            form.append(el("div",{className:name==="gtin"?"package-wide":""},
                [el("label",{for:id,text:label}),wrap,error]));
            function validate() {
                let problem = control.validationMessage;
                if (control.required && !control.value.trim() && !control.validity.badInput) {
                    problem = {
                        brand:"Enter the brand.", name:"Enter the meal name.",
                        servings:"Enter the number of servings in the package.",
                        calories:"Enter calories for the whole package.",
                        grams:"Enter the package weight in grams.",
                        water_ml:"Enter water in ml, or 0 if none is needed.",
                    }[name];
                }
                if (name==="gtin") {
                    const code = MealBarcode.normalize(control.value);
                    problem = code.error || "";
                }
                if (!problem && name==="protein" && form.elements.grams.value &&
                        control.valueAsNumber > form.elements.grams.valueAsNumber)
                    problem = "Protein cannot exceed package weight.";
                error.textContent = problem;
                control.setAttribute("aria-invalid",String(!!problem));
                return problem ? control : null;
            }
            control.oninput = () => { if (name==="gtin" || error.textContent) validate(); };
            checks.push(validate);
        }
        const submit = el("button",{text:"Publish meal",className:"btn btn-primary btn-small"});
        const feedback = el("div",{role:"status"});
        const barcode = form.elements.namedItem("gtin");
        const brand = form.elements.namedItem("brand");
        const mealName = form.elements.namedItem("name");
        const notice = el("div",{className:"package-wide package-preview","aria-live":"polite"});
        form.firstElementChild.after(notice);
        let generation = 0, pending, lastCheck = "", publishing = false;
        function resetPreview() {
            ++generation;
            clearTimeout(pending);
            lastCheck = "";
            notice.replaceChildren();
            submit.disabled = publishing;
        }
        async function preview() {
            clearTimeout(pending);
            if (contribute.hidden || publishing) return;
            const params = new URLSearchParams();
            if (MealBarcode.normalize(barcode.value).gtin)
                params.set("gtin",barcode.value.replace(/[ -]/g,""));
            if (brand.value.trim() && mealName.value.trim()) {
                params.set("brand",brand.value.trim());
                params.set("name",mealName.value.trim());
            }
            const key = params.toString();
            if (!key || key===lastCheck) return;
            lastCheck = key;
            const current = ++generation;
            try {
                const {existing,suggestions} = await request("/check?"+key);
                if (current!==generation || !root.isConnected) return;
                if (existing) {
                    const close = button("Close form",()=>{toggle.click();toggle.focus();});
                    close.className = "package-report";
                    notice.append(el("strong",{text:"This product is already listed"}),result(existing),close);
                    submit.disabled = true;
                } else if (suggestions?.length) {
                    notice.append(el("strong",{text:"Is it one of these?"}),...suggestions.slice(0,3).map(result));
                }
            } catch {
                // An offline preview must not prevent the authoritative submit check.
                if (current===generation) lastCheck = "";
            }
        }
        for (const input of [barcode,brand,mealName]) {
            input.addEventListener("input",()=>{
                resetPreview();
                if (barcode.value || input===barcode) pending = setTimeout(preview,400);
            });
            input.addEventListener("blur",preview);
        }
        form.prepend(feedback);
        form.append(submit);
        form.onsubmit = async e => {
            e.preventDefault();
            if (submit.disabled) return;
            feedback.textContent = "";
            const invalid = checks.map(check=>check()).find(Boolean);
            if (invalid) { invalid.focus(); return; }
            const data = Object.fromEntries(new FormData(form));
            for (const input of form.querySelectorAll('input[type="number"]'))
                data[input.name] = input.value === "" ? null : input.valueAsNumber;
            publishing = true;
            resetPreview();
            feedback.textContent = "Saving…";
            try {
                const meal = await request("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
                form.reset();
                contribute.hidden = true;
                toggle.setAttribute("aria-expanded","false");
                toggle.textContent = "Can't find it? Add a meal";
                search.value = meal.name;
                search.focus();
                feedback.textContent = "";
                lookup(meal);
            } catch (err) {
                if (err.existing) {
                    ++revision;
                    clearTimeout(timer);
                    feedback.textContent = "";
                    search.value = err.existing.gtin;
                    status.className = "";
                    status.textContent = err.message;
                    const card = result(err.existing);
                    list.replaceChildren(card);
                    card.classList.add("package-new");
                    card.querySelector(".btn-primary").focus();
                    return;
                }
                if (err.field==="gtin") {
                    feedback.textContent = "";
                    form.elements.gtin.setAttribute("aria-invalid","true");
                    document.getElementById(prefix+"gtin-error").textContent = err.message;
                    form.elements.gtin.focus();
                    return;
                }
                feedback.textContent = message(err);
                feedback.setAttribute("tabindex","-1");
                feedback.focus();
            }
            finally { publishing = false; submit.disabled = false; }
        };
        contribute.append(el("h4",{text:"Add a meal"}),
            el("p",{text:"Enter totals for the whole package (if the label lists 2 servings, double the per-serving numbers)."}),
            el("p",{text:"Entries are public right away, so please skip personal details."}),form);
        root.append(el("summary",{text:"Find a prepackaged meal"}),el("p",{text:
            "Search store-bought meals other hikers have added. Double-check the numbers against your package."}),
            el("label",{for:search.id,text:"Search by brand, meal name or UPC"}),el("div",{className:"package-search"},[search]),
            el("small",{id:prefix+"hint",text:"Add to day counts the whole pouch for the selected hiker."}),
            status,list,toggle,contribute);
        return root;
    }

    function renderDays() {
        activePicker?.close();
        if (!daysEl) return;
        const profile = readProfile();
        const single=view.value==="member";
        picker.parentElement.hidden=!single;
        picker.replaceChildren(...options(profile));
        if(member>=profile.people)member=0;
        picker.value=member;
        profileForm.querySelectorAll("fieldset").forEach((row,i)=>{
            row.querySelector("legend").textContent=firstLegend(profile.hikers[i],i);
            const remove=row.querySelector("button");
            if(remove){
                remove.textContent="Remove "+memberName(profile.hikers[i],i);
                remove.setAttribute("aria-label",remove.textContent);
            }
        });
        daysEl.replaceChildren();
        plan.days.forEach((source, index) => {
            const day=visibleDay(source);
            const need = dayNeed(view.value==="member" ? {hikers:[profile.hikers[member]],index:member} : profile, day);
            const eaten = day.meals.filter(m=>!excluded(m)).reduce((sum, meal) => sum + meal.kcal * meal.servings, 0);
            const carried = weightSummary(day.meals);
            const target = need ? need.group : 0;
            const gap = eaten - target;
            const card = el("article", { id:"day-"+index, className: "planner-card" });
            const title = el("h3", { text: dayTitle(index)+(single?" · "+memberName(profile.hikers[member],member):"") });
            const mileage=el("strong",{id:"distance-"+index,text:day.miles+" mi"});
            mileage.className="pl-pill";
            title.style.fontFamily = "var(--font-heading)";
            const remove = el("button", {
                className: "btn btn-outline btn-small",
                type: "button",
                text: "Remove day", "aria-label":"Remove "+dayTitle(index),
                onclick: () => {
                    plan.days.splice(index, 1);
                    if (!plan.days.length) plan.days.push(blankDay());
                    savePlan();
                    render();
                }
            });
            if (plan.days.length === 1) remove.disabled = true;
            card.appendChild(el("div", { className: "day-head" }, [title, mileage, remove]));

            const inputs = el("div", { className: "field-row" });
            inputs.appendChild(field("Miles", dayField(index, "miles", day.miles, { min: "0", step: "0.01" })));
            inputs.appendChild(field("Elevation gain (ft)", dayField(index, "elevation", day.elevation ?? "", { min: "0", step: "1", placeholder:"—", "aria-describedby":"day-"+index+"-elevation-hint" })));
            inputs.appendChild(field("Pack weight (lb)", dayField(index, "pack", day.pack, { min: "0", step: "1" })));
            inputs.appendChild(field("Temperature (°F)", dayField(index, "temp", day.temp, { step: "1" })));
            card.appendChild(inputs);
            const gainHint=elevationHint(source);
            const gainNote=el("p",{className:"hint",id:"day-"+index+"-elevation-hint",text:gainHint});
            gainNote.hidden=!gainHint;
            card.appendChild(gainNote);

            const peopleLabel = view.value==="member" || profile.people === 1 ? "1 person" : profile.people + " people";
            const needText = need
                ? need.detail + ". Total for " + peopleLabel + " · " + need.group.toLocaleString() + " kcal."
                : "Add sex, age, weight, and height to compare this day.";
            card.appendChild(el("p", { className: "hint", id: "day-" + index + "-need", text: needText }));

            const owner=el("select",{className:"meal-owner"},options(profile));
            owner.value=member;
            owner.onchange=()=>{member=+owner.value; daysEl.querySelectorAll(".meal-owner").forEach(box=>box.value=member);};
            day.meals.forEach((meal, mealIndex) => {
                const row = el("div", { className: "meal-row" });
                if(thumbnails[meal.href])row.append(el("img",{src:thumbnails[meal.href],width:56,height:56,alt:"",loading:"lazy"}));
                const name = meal.href
                    ? el("a", { href: meal.href, text: meal.name })
                    : el("span", { text: meal.name });
                row.appendChild(el("div", {}, [el("strong",{text:memberName(profile.hikers[meal.member],meal.member)}),el("br"),name, el("br"), el("small", { className: "fm-detail", text: mealFacts(meal) })]));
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
                row.appendChild(el("span", { className: "meal-stats", id: "day-" + index + "-meal-" + mealIndex + "-stats", text: excluded(meal) ? "—" : Math.round(meal.kcal * meal.servings) + " kcal · " + mealWeight(meal) }));
                row.appendChild(el("button", {
                    className: "btn btn-outline btn-small",
                    type: "button",
                    text: "Remove", "aria-label":"Remove "+meal.name,
                    onclick: () => {
                        source.meals.splice(source.meals.indexOf(meal),1);
                        savePlan();
                        render();
                    }
                }));
                card.appendChild(row);
                if (meal.community) card.append(communityDetails(meal.community));
            });

            const add = el("div", { className: "meal-add" });
            const select = el("select", { "aria-label": "Meal to add on day " + (index + 1) }, mealOptions());
            const servings = el("input", { type: "number", value: "1", min: "0.25", step: "0.25", "aria-label": "Servings to add" });
            const search = el("input", {type:"search",placeholder:"Search meals or ingredients"});
            const results = el("div", {className:"meal-results",id:"matches-"+index,role:"listbox","aria-label":"Meal matches"});
            search.setAttribute("role","combobox");
            search.setAttribute("aria-autocomplete","list");
            search.setAttribute("aria-controls",results.id);
            search.setAttribute("aria-expanded","false");
            const closeMatches = () => {
                if (activePicker?.node === picker) activePicker = null;
                results.replaceChildren();
                search.setAttribute("aria-expanded","false");
            };
            const showMatches = () => {
                activePicker?.close();
                activePicker = {node:picker, close:closeMatches};
                search.setAttribute("aria-expanded","true");
                results.replaceChildren();
                const q = search.value.trim().toLowerCase();
                for (const opt of select.options) {
                    if (!opt.value) continue;
                    const [kind,id] = opt.value.split(":");
                    const names = kind === "site" ? siteRecipes.find(r=>r.id===id)?.items?.map(i=>i[0])
                        : customRecipes.find(r=>r.id===id)?.lines.flatMap(l => {
                            const food = findFood(l);
                            return [food?.name, ...(food?.aliases || [])];
                        });
                    const searchable = normalizeFood([opt.text, ...(names || [])].join(" "));
                    if (!normalizeFood(q).split(" ").every(term => searchable.includes(term))) continue;
                    const item = lookupMeal(opt.value);
                    const photo = thumbnails[siteRecipes.find(r=>r.id===id)?.href];
                    results.append(el("button",{type:"button",role:"option",tabindex:"-1",text:opt.text+" · "+Math.round(item.kcal)+" kcal · "+mealWeight({...item, servings:1}),
                        onclick:()=>{search.focus(); select.value=opt.value; search.value=opt.text; closeMatches();}}));
                    if (photo) results.lastChild.prepend(el("img",{src:photo,alt:"",loading:"lazy"}));
                }
                if (!results.children.length) results.textContent="No matches. Enter a custom meal below.";
            };
            const picker = el("div",{className:"meal-picker"},[field("Find a meal",search),results]);
            search.oninput = () => { select.value=""; showMatches(); };
            search.onfocus = search.onclick = showMatches;
            picker.addEventListener("focusout", e => {
                if (!picker.contains(e.relatedTarget)) closeMatches();
            });
            picker.onkeydown = e => {
                if(e.key==="Enter" && e.target===search && results.firstElementChild){
                    e.preventDefault();
                    results.firstElementChild.click();
                }
                if (e.key==="Escape") { e.preventDefault(); search.focus(); closeMatches(); }
                if (e.key==="ArrowDown" || e.key==="ArrowUp") {
                    e.preventDefault();
                    if (!activePicker || activePicker.node !== picker) showMatches();
                    const next=e.key==="ArrowDown" ?
                        (e.target===search?results.firstElementChild:e.target.nextElementSibling || results.firstElementChild) :
                        (e.target===search?results.lastElementChild:e.target.previousElementSibling || results.lastElementChild);
                    if (next) next.focus();
                }
            };
            if(!single && profile.people>1)add.append(field("Add meals for",owner));
            add.appendChild(picker);
            add.appendChild(field("Servings", servings));
            add.appendChild(el("button", {
                className: "btn btn-primary btn-small",
                type: "button",
                text: "Add meal",
                onclick: () => {
                    const found = lookupMeal(select.value);
                    if (!found) return;
                    source.meals.push({member:+owner.value,
                        ref: select.value,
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
            const manual = el("form",{className:"manual-meal"});
            const name = el("input",{required:"",maxlength:150,pattern:".*\\S.*"});
            const kcal = el("input",{type:"number",min:1,max:100000,step:"any",required:""});
            const grams = el("input",{type:"number",min:0,max:100000,step:"any"});
            manual.append(field("Meal name",name),field("Calories",kcal),field("Packed grams (optional)",grams),
                el("button",{className:"btn btn-primary btn-small",text:"Add custom meal"}));
            manual.onsubmit = e => {
                e.preventDefault();
                source.meals.push({member:+owner.value,ref:"manual",name:name.value.trim(),kcal:+kcal.value,grams:grams.value ? +grams.value : null,servings:1,href:""});
                savePlan();
                render();
            };
            card.append(el("details",{},[el("summary",{text:"Enter a custom meal"}),manual,
                el("small",{text:"Use your label for one serving. Weight totals exclude meals without a weight."})]));
            card.append(packageDirectory(index,(name,meal) => {
                source.meals.push({member:+owner.value,ref:"manual",name,kcal:meal.calories,
                    grams:meal.grams,servings:1,href:""});
                savePlan();
                render();
                document.querySelectorAll(".package-directory > summary")[index]?.focus();
            }));

            card.append(communityDay(index,meal=>{
                source.meals.push({member:+owner.value,ref:"manual",name:"Community · "+meal.title,
                    kcal:meal.kcal,grams:meal.grams,servings:1,href:"",community:meal});
                savePlan();
                render();
            }));
            const balanceState = dayBalance(day.meals.length, need, eaten, carried, gap);
            card.appendChild(el("p", { className: balanceState.className, id: "day-" + index + "-balance", text: balanceState.text }));
            daysEl.appendChild(card);
        });
        renderSummary();
        renderTripArticles();
    }

    function renderSummary(){
        const box=document.getElementById("trip-summary"), profile=readProfile();
        const days=plan.days, meals=days.flatMap(d=>d.meals).filter(m=>!excluded(m));
        const fmt=n=>Math.round(n).toLocaleString();
        function metrics(label,items,targets,href,group=false){
            const target=targets.every(Number.isFinite)?targets.reduce((a,b)=>a+b,0):0;
            let calories=0, grams=0, weighed=0;
            for(const m of items){
                calories+=m.kcal*m.servings;
                if(m.grams>0){ grams+=m.grams*m.servings; weighed+=m.kcal*m.servings; }
            }
            const row=el("div",{className:"pl-metrics"},[
                el(href?"a":"strong",{text:label,href}),
                el("div",{text:fmt(calories)+" / "+(target?fmt(target):"—")+" kcal"}),
                target?el("progress",{className:calories<target*.95?"short":calories>target*1.05?"over":"ok",max:target,value:Math.min(calories,target),"aria-label":label+" calories"}):null,
                el("small",{text:(items.length && !grams?"Unknown weight":weightText(grams))+" · "+(grams?fmt(weighed*28.3495/grams):"—")+" kcal/oz"})
            ]);
            if(group){
                row.classList.add("pl-kpis");
                const meter=row.querySelector("progress");
                row.replaceChildren(el("div",{text:"Calories / target"},[
                    el("strong",{text:fmt(calories)+" / "+(target?fmt(target):"—")})
                ]));
                row.append(el("div",{id:"trip-weight",text:"Food weight"},[el("strong",{text:tripWeight()})]),
                    el("div",{text:"kcal/oz"},[el("strong",{text:grams?fmt(weighed*28.3495/grams):"—"})]));
                if(meter)row.append(meter);
            }
            return row;
        }
        box.replaceChildren(el("h2",{text:"Trip summary"}),
            el("p",{text:days.length+(days.length===1?" day · ":" days · ")+days.reduce((n,d)=>n+(d.miles||0),0).toFixed(1)+" mi · "+profile.people+(profile.people===1?" hiker":" hikers")}),
            metrics("Group · planned / target",meals,days.map(d=>dayNeed(profile,d)?.group),null,true),
            el("h3",{text:"By hiker"}));
        profile.hikers.forEach((h,i)=>box.append(metrics(memberName(h,i),meals.filter(m=>m.member===i),days.map(d=>personal(h,d)?.group))));
        box.append(el("h3",{text:"By day"}));
        days.forEach((d,i)=>{
            box.append(metrics(dayTitle(i),d.meals.filter(m=>!excluded(m)),[dayNeed(profile,d)?.group],"#day-"+i));
            document.getElementById("distance-"+i).textContent=(d.miles??"—")+" mi";
        });
        box.append(el("small",{text:"Weight and density include only meals with a known weight."}));
    }

    function elevationHint(day) {
        if(day.elevationManual)return "Manual elevation gain. Clear this field to use the route again.";
        if(window.trailElevation?.isLoading(day))return "Loading elevation…";
        if(day.elevation==null)return "Add a route for elevation, or enter the gain yourself.";
        return "";
    }
    function updateElevationHint(index) {
        const hint=document.getElementById("day-"+index+"-elevation-hint");
        if(hint){hint.textContent=elevationHint(plan.days[index]);hint.hidden=!hint.textContent;}
    }

    function dayField(index, key, value, attrs) {
        const input = numInput(value, Object.assign({ id: "day-" + index + "-" + key }, attrs));
        input.addEventListener("input", () => {
            const next = parseLoose(input.value);
            if(key==="elevation"){
                const day=plan.days[index];
                if(input.value.trim()===""){day.elevation=null;delete day.elevationManual;}
                else{
                    if(next===null)return;
                    day.elevation=next;
                    day.elevationManual=true;
                }
                savePlan();
                refreshDayMath(index);
                updateElevationHint(index);
                return;
            }
            if (next === null) return;
            plan.days[index][key] = next;
            savePlan();
            refreshDayMath(index);
        });
        input.addEventListener("blur", () => {
            const next = parseLoose(input.value);
            if(key==="elevation"){
                const day=plan.days[index];
                if(next===null){
                    delete day.elevationManual;
                    day.elevation=window.trailElevation?.gainFor(day) ?? null;
                }else{
                    // Leaving an automatically calculated field must not make it manual.
                    if(next!==day.elevation)day.elevationManual=true;
                    day.elevation=next;
                }
                input.value=day.elevation==null?"":String(day.elevation);
                savePlan();
                refreshDayMath(index);
                updateElevationHint(index);
                return;
            }
            const fallback = key === "temp" ? 70 : 0;
            plan.days[index][key] = next === null ? fallback : next;
            input.value = String(plan.days[index][key]);
            savePlan();
            refreshDayMath(index);
        });
        return input;
    }

    function refreshDayMath(index) {
        document.getElementById("fm-result")?.replaceChildren();
        const profile = readProfile();
        const day = visibleDay(plan.days[index]);
        if (!day) return;
        const need = dayNeed(view.value==="member" ? {hikers:[profile.hikers[member]],index:member} : profile, day);
        const eaten = day.meals.filter(m=>!excluded(m)).reduce((sum, meal) => sum + meal.kcal * meal.servings, 0);
        const carried = weightSummary(day.meals);
        const target = need ? need.group : 0;
        const gap = eaten - target;
        const peopleLabel = view.value==="member" || profile.people === 1 ? "1 person" : profile.people + " people";
        document.getElementById("distance-"+index).textContent=day.miles+" mi";
        const needEl = document.getElementById("day-" + index + "-need");
        if (needEl) {
            needEl.textContent = need
                ? need.detail + ". Total for " + peopleLabel + " · " + need.group.toLocaleString() + " kcal."
                : "Add sex, age, weight, and height to compare this day.";
        }
        day.meals.forEach((meal, mealIndex) => {
            const stats = document.getElementById("day-" + index + "-meal-" + mealIndex + "-stats");
            if (stats) stats.textContent = excluded(meal) ? "—" : Math.round(meal.kcal * meal.servings) + " kcal · " + mealWeight(meal);
        });
        renderSummary();
        const balance = document.getElementById("day-" + index + "-balance");
        if (!balance) return;
        const balanceState = dayBalance(day.meals.length, need, eaten, carried, gap);
        balance.textContent = balanceState.text;
        balance.className = balanceState.className;
        renderTripArticles();
    }

    function blankDay() {
        return { miles: 12, elevation: null, pack: 30, temp: 70, meals: [] };
    }

    function viewLabel(view) {
        if (view === "raw") return "Raw";
        if (view === "cooked") return "Cooked";
        return "Dehydrated";
    }

    function renderView() {
        document.querySelectorAll("[data-view]").forEach((button) => {
            const on = button.getAttribute("data-view") === plan.view;
            button.classList.toggle("is-on", on);
            button.setAttribute("aria-pressed", on ? "true" : "false");
        });
        const note = document.getElementById("view-note");
        if (!note) return;
        if (plan.view === "dehydrated") {
            note.textContent = "Grams are the dried weight, with about 5% water left. Oils, nut butters, powders, spices, and foods that are already dry stay at the weight you type.";
        } else if (plan.view === "raw") {
            note.textContent = "Grams are raw weight. The bag weight below is the dried estimate of that amount. Foods with no raw USDA row keep their listed record and say so in the table.";
        } else {
            note.textContent = "Grams are cooked weight. The bag weight below is the dried estimate of that amount. Foods with no cooked USDA row keep their listed record and say so in the table.";
        }
    }

    function macroText(part) {
        if (!part) {
            return { kcal: "—", protein: "—", fat: "—", carb: "—", fiber: "—" };
        }
        return {
            kcal: String(Math.round(part.kcal)),
            protein: part.protein.toFixed(1),
            fat: part.fat.toFixed(1),
            carb: part.carb.toFixed(1),
            fiber: part.fiber.toFixed(1)
        };
    }

    function paintLineMacros(index, food, grams, line) {
        const part = food && grams > 0 ? lineTotals(food, grams, line, plan.view) : null;
        const text = macroText(part);
        ["kcal", "protein", "fat", "carb", "fiber"].forEach((key) => {
            const cell = document.getElementById("builder-" + key + "-" + index);
            if (cell) cell.textContent = text[key];
        });
    }

    function renderBuilder() {
        if (!builderLines) return;
        builderLines.replaceChildren();
        const draft = plan.draft;
        const amountName = window.featherUnits ? window.featherUnits.amountLabel() : "Amount (g)";
        const newAmountLabel = document.getElementById("new-amount-label");
        if (newAmountLabel && newAmountLabel.firstChild) newAmountLabel.firstChild.textContent = amountName + " ";
        if (!draft.lines.length) {
            builderLines.appendChild(el("p", { className: "hint", text: "Add an ingredient to see the recipe table." }));
            renderBuilderTotals();
            renderGuides();
            return;
        }
        const table = el("table", { className: "recipe-table" });
        table.appendChild(el("thead", {}, [el("tr", {}, [
            el("th", { text: "Ingredient" }),
            el("th", { text: amountName }),
            el("th", { text: "kcal" }),
            el("th", { text: "Protein g" }),
            el("th", { text: "Fat g" }),
            el("th", { text: "Carb g" }),
            el("th", { text: "Fiber g" }),
            el("th", { text: "" })
        ])]));
        const body = el("tbody");
        draft.lines.forEach((line, index) => {
            const food = findFood(line);
            const shown = window.featherUnits ? window.featherUnits.displayNumber(line.grams) : String(line.grams);
            const grams = numInput(shown, { id: "builder-grams-" + index, "aria-label": amountName + " for " + (food ? food.name : "ingredient") });
            const paint = () => paintLineMacros(index, food, line.grams, line);
            // Display rounding must never change the stored weight on its own.
            let originalText = grams.value;
            let originalGrams = line.grams;
            grams.addEventListener("input", () => {
                const next = parseLoose(grams.value);
                if (next === null || next < 0) return;
                line.grams = grams.value === originalText ? originalGrams :
                    (window.featherUnits ? window.featherUnits.toGrams(next) : next);
                paint();
                renderBuilderTotals();
            });
            grams.addEventListener("blur", () => {
                if (grams.value === originalText) return;
                const next = parseLoose(grams.value);
                if (next === null || next < 0) line.grams = 0;
                grams.value = window.featherUnits ? window.featherUnits.displayNumber(line.grams) : String(line.grams);
                originalText = grams.value;
                originalGrams = line.grams;
                paint();
                renderBuilderTotals();
            });
            const basis = el("select", {"aria-label": "Form of " + (food?.name || "ingredient")});
            for (const v of ["dehydrated","raw","cooked"]) {
                basis.append(el("option", {value:v, text:viewLabel(v)}));
            }
            basis.value = weightBasis(line, plan.view);
            basis.onchange = () => {
                line.view = basis.value;
                delete line.legacyBasis;
                delete line.mode;
                render();
            };
            const info = food ? nutrientsFor(food,basis.value).note : "";
            const row = el("tr", {}, [
                el("td", { text: food ? food.name : "Missing ingredient" }, [basis,el("small",{text:info})]),
                el("td", {}, [grams]),
                el("td", { id: "builder-kcal-" + index }),
                el("td", { id: "builder-protein-" + index }),
                el("td", { id: "builder-fat-" + index }),
                el("td", { id: "builder-carb-" + index }),
                el("td", { id: "builder-fiber-" + index }),
                el("td", {}, [el("button", {
                    className: "btn btn-outline btn-small",
                    type: "button",
                    text: "Remove", "aria-label":"Remove "+(food?.name || "ingredient"),
                    onclick: () => {
                        draft.lines.splice(index, 1);
                        render();
                    }
                })])
            ]);
            Array.from(row.cells).forEach((cell,i)=>{
                const heading=table.rows[0].cells[i];
                heading.scope="col";
                cell.dataset.label=heading.textContent;
            });
            body.appendChild(row);
        });
        table.appendChild(body);
        builderLines.appendChild(table);
        draft.lines.forEach((line, index) => {
            paintLineMacros(index, findFood(line), line.grams, line);
        });
        renderBuilderTotals();
        renderGuides();
    }

    let pickedId = "";
    let guideArticles = [];

    function normalizeFood(text) {
        return text.toLowerCase().replace(/[-(),\s]+/g, " ").trim();
    }

    // Common staples should precede foods that merely contain them.
    const staples = {
        rice: ["rice_white", "rice_brown", "rice_instant"],
        milk: ["milk", "fdc_171274", "fdc_170846", "coconut", "fdc_2629367"],
        eggs: ["egg", "egg_powder"]
    };

    function suggestions(text) {
        const query = normalizeFood(text);
        if (!query) return [];
        const terms = query.split(" ");
        const preferred = Object.hasOwn(staples, query) ? staples[query] : [];
        const hits = [], fallback = [];
        for (const food of ingredients) {
            const { names, words, description } = foodIndex.get(food.id);
            const priority = preferred.indexOf(food.id);
            let rank;
            if (priority >= 0) rank = priority;
            else if (names.includes(query)) rank = 10;
            else if (terms.every(term => words.has(term))) rank = 20;
            else if (terms.every(term => names.some(name => name.includes(term)))) rank = 30;
            else {
                // USDA descriptions can mention unrelated brands or excluded ingredients.
                if (!hits.length && fallback.length < 8 && terms.every(term => description.includes(term))) {
                    fallback.push(food);
                }
                continue;
            }
            if (priority < 0 && food.id.startsWith("fdc_")) rank++;
            hits.push({ food, rank });
        }
        if (!hits.length) return fallback;
        return hits.sort((a, b) => a.rank - b.rank).slice(0, 8).map(hit => hit.food);
    }

    function renderSuggest() {
        const box = document.getElementById("ingredient-search");
        const list = document.getElementById("ingredient-suggest");
        if (!box || !list) return;
        const query = box.value.trim().toLowerCase();
        list.replaceChildren();
        if (!query) {
            list.hidden = true;
            box.setAttribute("aria-expanded", "false");
            return;
        }
        const hits = suggestions(query);
        if (!hits.length) {
            list.hidden = false;
            box.setAttribute("aria-expanded", "true");
            const empty = el("li", { className: "suggest-empty" });
            empty.append(el("button", { type: "button", className: "request-link",
                text: "Can't find it? Suggest an ingredient", onclick: () => document.getElementById("suggest-ingredient").click() }));
            list.append(empty);
            return;
        }
        hits.forEach((food) => {
            const item = el("li", { role: "option" });
            const button = el("button", { type: "button", className: "suggest-hit", "data-id": food.id });
            button.appendChild(el("strong", { text: food.name }));
            button.appendChild(el("span", { className: "usda-name", text: food.usdaName || "" }));
            button.addEventListener("click", () => {
                pickedId = food.id;
                box.value = food.name;
                list.hidden = true;
                box.setAttribute("aria-expanded", "false");
                const amount = document.getElementById("new-amount");
                if (amount) amount.focus();
            });
            item.appendChild(button);
            list.appendChild(item);
        });
        list.hidden = false;
        box.setAttribute("aria-expanded", "true");
    }

    function guidesForLines(lines) {
        if (!lines || !lines.length || !guideArticles.length) return [];
        const tags = new Set();
        lines.forEach((line) => {
            const food = findFood(line);
            (food && food.tags || []).forEach((tag) => tags.add(tag));
        });
        return guideArticles.filter((article) => {
            const need = article.tags || [];
            if (need.indexOf("always") !== -1) return true;
            return need.some((tag) => tags.has(tag));
        });
    }

    function recipeHints(recipe) {
        const hints = [
            "Each amount uses the form listed for that ingredient.",
            "Calories and macros are estimates from USDA rows for those amounts.",
            "Dehydrated weights assume about 5% water left unless the food is already dry. Weigh a real dried batch before a long trip."
        ];
        guidesForLines(recipe.lines).forEach((article) => {
            hints.push(article.title + (article.blurb ? ": " + article.blurb : ""));
        });
        return hints;
    }

    function renderGuides() {
        const host = document.getElementById("recipe-guides");
        if (!host) return;
        host.replaceChildren();
        const lines = (plan.draft && plan.draft.lines) || [];
        const picks = guidesForLines(lines);
        if (!picks.length) return;
        host.appendChild(el("h2", { id: "guides-heading", text: "Helpful guides for this recipe" }));
        const photos={
            "article-is-the-feathermeals-method-worth-it.html": "images/pexels-39060103-800.jpg",
            "article-water-treatment.html": "images/pexels-4015175-800.jpg",
            "article-first-night-dinner.html": "images/pexels-4909104-800.jpg",
            "article-trail-meal-portions.html": "images/pexels-9629960-800.jpg",
            "article-dehydrate-eggs.html": "images/pexels-4110225-800.jpg",
            "article-rice-or-instant.html": "images/pexels-36346840-800.jpg",
            "article-dehydrate-chicken.html": "images/pexels-8250430-800.jpg",
            "article-maltodextrin-sauces.html": "images/pexels-5855238-800.jpg",
            "article-cheese-on-the-trail.html": "images/pexels-36570893-800.jpg",
            "article-plan-calories-and-weight.html": "images/pexels-9629915-800.jpg",
            "article-rehydrate-trail-meals.html": "images/pexels-9508457-800.jpg",
            "article-daily-hike-length.html": "images/pexels-15882637-800.jpg",
            "article-heavy-elevation-gain.html": "images/pexels-15605681-800.jpg",
            "article-hiking-in-large-groups.html": "images/pexels-20315033-800.jpg",
            "article-ultralight-backpacking.html": "images/pexels-14897550-800.jpg"
};
        const list = el("ul", { className: "trip-photos" });
        picks.forEach((article) => {
            const item = el("li");
            const link=el("a",{href:article.href});
            if(photos[article.href])link.append(el("img",{src:photos[article.href],alt:"",loading:"lazy"}));
            link.append(el("strong",{text:article.title}));
            item.append(link);
            if (article.blurb) item.appendChild(el("p", { className: "hint", text: article.blurb }));
            list.appendChild(item);
        });
        host.appendChild(list);
    }

    function tripDetailsEntered() {
        try {
            return Boolean(localStorage.getItem(STORAGE_PLAN));
        } catch (err) {
            return false;
        }
    }

    function tripArticlePicks() {
        if (!tripDetailsEntered() || !guideArticles.length || !plan || !Array.isArray(plan.days)) return [];
        const profile = readProfile();
        const days = plan.days;
        const dayCount = days.length;
        const people = Math.max(1, Number(profile.people) || 1);
        const maxMiles = days.reduce((max, day) => Math.max(max, Number(day.miles) || 0), 0);
        const totalMiles = days.reduce((sum, day) => sum + (Number(day.miles) || 0), 0);
        const maxClimb = days.reduce((max, day) => Math.max(max, Number(day.elevation) || 0), 0);
        const minPack = days.reduce((min, day) => Math.min(min, Number(day.pack) || 30), 30);
        const wanted = [];
        const add = (id) => {
            if (wanted.indexOf(id) === -1) wanted.push(id);
        };
        add("plan");
        add("rehydrate");
        add("water-treatment");
        add("first-night-dinner");
        if (people > 1) add("trail-meal-portions");
        if (dayCount >= 2 || maxMiles >= 10 || totalMiles >= 16) add("hike-length");
        if (maxClimb >= 2000) add("elevation");
        if (people >= 3) add("groups");
        if (minPack > 0 && minPack <= 25) add("ultralight");
        if (dayCount >= 3) add("cheese");
        return wanted.map((id) => guideArticles.find((article) => article.id === id)).filter(Boolean);
    }

    function renderTripArticles() {
        const host = document.getElementById("trip-articles");
        if (!host) return;
        const picks = tripArticlePicks();
        host.replaceChildren();
        if (!picks.length) {
            host.hidden = true;
            return;
        }
        host.hidden = false;
        const days = plan.days.length;
        const people = Math.max(1, Number(readProfile().people) || 1);
        const miles = plan.days.reduce((sum, day) => sum + (Number(day.miles) || 0), 0);
        host.appendChild(el("h2", { id: "trip-articles-heading", text: "Helpful Hints for this Trip" }));
        host.appendChild(el("p", {
            className: "hint",
            text: days + (days === 1 ? " day" : " days") + ", " + miles + " miles total, " + people + (people === 1 ? " person" : " people") + ". These notes match the trip as it stands now."
        }));
        const photos={
            "article-is-the-feathermeals-method-worth-it.html": "images/pexels-39060103-800.jpg",
            "article-water-treatment.html": "images/pexels-4015175-800.jpg",
            "article-first-night-dinner.html": "images/pexels-4909104-800.jpg",
            "article-trail-meal-portions.html": "images/pexels-9629960-800.jpg",
            "article-dehydrate-eggs.html": "images/pexels-4110225-800.jpg",
            "article-rice-or-instant.html": "images/pexels-36346840-800.jpg",
            "article-dehydrate-chicken.html": "images/pexels-8250430-800.jpg",
            "article-maltodextrin-sauces.html": "images/pexels-5855238-800.jpg",
            "article-cheese-on-the-trail.html": "images/pexels-36570893-800.jpg",
            "article-plan-calories-and-weight.html": "images/pexels-9629915-800.jpg",
            "article-rehydrate-trail-meals.html": "images/pexels-9508457-800.jpg",
            "article-daily-hike-length.html": "images/pexels-15882637-800.jpg",
            "article-heavy-elevation-gain.html": "images/pexels-15605681-800.jpg",
            "article-hiking-in-large-groups.html": "images/pexels-20315033-800.jpg",
            "article-ultralight-backpacking.html": "images/pexels-14897550-800.jpg"
};
        const list = el("ul", { className: "trip-photos" });
        picks.forEach((article) => {
            const item = el("li");
            const link=el("a",{href:article.href});
            if(photos[article.href])link.append(el("img",{src:photos[article.href],alt:"",loading:"lazy"}));
            link.append(el("strong",{text:article.title}));
            item.append(link);
            if (article.blurb) item.appendChild(el("p", { className: "hint", text: article.blurb }));
            list.appendChild(item);
        });
        host.appendChild(list);
    }

    function renderBuilderTotals() {
        document.getElementById("fm-result")?.replaceChildren();
        if (!builderTotals) return;
        const draft = plan.draft;
        const per = recipePerServing({
            lines: draft.lines,
            servings: Math.max(1, draft.servings || 1),
            view: plan.view
        });
        builderTotals.replaceChildren();
        if(!draft.lines.length){
            builderTotals.textContent="Add an ingredient to see nutrition and packed weight.";
            return;
        }
        builderTotals.append(el("div",{className:"pl-metrics"},[
            el("strong",{text:Math.round(per.kcal)+" kcal"}),
            el("div",{text:weightText(per.grams)+" packed · "+Math.round(per.kcalPerOz)+" kcal/oz"})
        ]));
        const table = el("table", { className: "totals-table" });
        table.appendChild(el("thead", {}, [el("tr", {}, [
            el("th", { text: "Per serving" }),
            el("th", { text: "Amount" })
        ])]));
        const body = el("tbody");
        const rows = [];
        if (Math.abs(per.grams - per.formGrams) > 0.5) {
            rows.push(["Weight as entered", weightText(per.formGrams)]);
            rows.push(["Calories per ounce as entered", String(Math.round(per.kcalPerOzForm))]);
        }
        rows.push(
            ["Protein", per.protein.toFixed(1) + " g"],
            ["Fat", per.fat.toFixed(1) + " g"],
            ["Carbohydrate", per.carb.toFixed(1) + " g"],
            ["Fiber", per.fiber.toFixed(1) + " g"]
        );
        rows.forEach(([name, value]) => {
            body.appendChild(el("tr", {}, [el("td", { text: name }), el("td", { text: String(value) })]));
        });
        table.appendChild(body);
        builderTotals.appendChild(table);
    }

    const panel = document.getElementById("share-panel");
    function showShare(title, message) {
      panel.hidden = false;
      panel.replaceChildren(el("h2", { text: title }), el("p", { text: message }));
      panel.append(
        el("button", {
          type: "button",
          text: "Close",
          onclick: () => (panel.hidden = true),
        }),
      );
      panel.tabIndex=-1;
      panel.focus({preventScroll:true});
      panel.scrollIntoView({ block: "center" });
    }

    function shareLink(recipe) {
      const recipes = recipe ? [recipe] : [];
      try {
        const payload = { kind: recipe ? "recipe" : "trip" };
        if (!recipe) {
          if (!profileForm.reportValidity()) return;
          payload.hikers = readProfile().hikers;
          payload.start=plan.start;
          payload.people = payload.hikers.length;
          payload.days = plan.days.map((d) => [
            d.miles,
            d.elevation,
            d.pack,
            d.temp,
            d.meals.map((m) => {
              const site = siteMeal(m);
              if (m.ref === "manual") return [[m.name,m.kcal,m.grams,...(m.community?[m.community]:[])],m.servings,m.member];
              if (site) return [site.id, m.servings,m.member];
              const choices = customRecipes.filter((r) =>
                m.ref ? m.ref === "custom:" + r.id : m.name === r.name,
              );
              if (choices.length !== 1)
                throw Error(
                  "A custom meal is missing or ambiguous. Add it again before sharing.",
                );
              if (!recipes.includes(choices[0])) recipes.push(choices[0]);
              return [recipes.indexOf(choices[0]), m.servings,m.member];
            }),
            ...(d.elevationManual ? [true] : []),
          ]);
        }
        payload.recipes = recipeData(recipes);
        const hash = "#fm1=" + encodeURIComponent(JSON.stringify(payload));
        parseShare(hash);
        const url = location.origin + location.pathname + hash;
        showShare(
          "Share a copy",
          recipe ? "Anyone with this link can read the included meals." :
            "Anyone with this link can read all meals, names, dates, targets and each hiker’s sex, age, height, weight and activity level. Only share with their permission.",
        );
        const input = el("textarea", { readonly: "", "aria-label": "Share link" });
        input.value = url;
        const copy = el("button", {
          type: "button",
          text: "Copy link",
          onclick: async () => {
            input.select();
            try {
              await navigator.clipboard.writeText(url);
              copy.textContent = "Copied";
            } catch {
              copy.textContent = "Select and copy the link above";
            }
          },
        });
        panel.append(input, copy);
      } catch (e) {
        showShare("Could not share", e.message);
      }
    }

    function parseShare(hash, fileData) {
      function fail(message) {
        throw Error(message);
      }
      function check(ok, message) {
        if (!ok) fail(message);
      }
      function num(n, label, min, max) {
        check(Number.isFinite(n), label + " is not a number.");
        if (min != null && n < min)
          fail(label + " must be at least " + min + ".");
        if (max != null && n > max)
          fail(label + " must be at most " + max + ".");
        return n;
      }
      function list(a, label) {
        check(Array.isArray(a), label + " is missing or unreadable.");
        return a;
      }
      function basis(v, label) {
        check(
          v == null || ["raw", "cooked", "dehydrated"].includes(v),
          label + " is not a recognized ingredient form.",
        );
        return v;
      }
      check(
        hash.length <= 64000,
        "This share link is too long to open (over 64,000 characters).",
      );
      let data;
      try {
        data = fileData ?? JSON.parse(decodeURIComponent(hash.slice(5)));
      } catch {
        fail("This share link is incomplete or could not be decoded.");
      }
      check(
        data && typeof data === "object",
        "This share link is incomplete or could not be decoded.",
      );
      check(
        data.kind === (builderForm ? "recipe" : "trip"),
        builderForm
          ? "This link is not a shared recipe."
          : "This link is not a shared trip.",
      );
      const copies = list(data.recipes, "Shared recipes").map(
        ([name, servings, view, lines], recipeIndex) => {
          const recipeLabel = "Recipe " + (recipeIndex + 1);
          check(
            typeof name === "string" && name.trim() && name.length <= 200,
            recipeLabel + " needs a name of 1 to 200 characters.",
          );
          check(
            list(lines, recipeLabel + " ingredients").length,
            recipeLabel + " has no ingredients.",
          );
          return {
            id: uid(),
            name,
            servings: num(servings, recipeLabel + " servings", 1),
            view: basis(view, recipeLabel + " form"),
            createdAt: new Date().toISOString(),
            lines: lines.map(([ingredientId, grams, mode, v, legacyBasis], lineIndex) => {
              const lineLabel =
                recipeLabel + " ingredient " + (lineIndex + 1);
              check(
                foodById.has(ingredientId),
                lineLabel + " is not in the ingredient library.",
              );
              check(
                mode == null || mode === "pack" || mode === "dry",
                lineLabel + " has an unrecognized packing mode.",
              );
              return {
                ingredientId,
                grams: num(grams, lineLabel + " grams", 0.001),
                mode,
                view: basis(v, lineLabel + " form"),
                legacyBasis: basis(legacyBasis, lineLabel + " saved form"),
              };
            }),
          };
        },
      );
      if (builderForm) {
        check(fileData || copies.length === 1, "A recipe link must contain exactly one recipe.");
        return { copies };
      }
      const people = num(data.people, "Group size", 1);
      check(Number.isInteger(people) && people <= 12, "Choose between 1 and 12 hikers.");
      let hikers;
      if (data.hikers !== undefined) {
        const rows = list(data.hikers, "Hikers");
        check(rows.length === people, "Hiker count does not match the group size.");
        hikers = rows.map(h => {
          check(h && ["female","male"].includes(h.sex) &&
            ["sedentary","light","moderate","very","extra"].includes(h.activity),
            "Invalid hiker profile.");
          const integer = (value, label, low, high) => {
            check(Number.isInteger(value), label + " must be a whole number.");
            return num(value, label, low, high);
          };
          check(h.nickname==null || typeof h.nickname==="string" && h.nickname.length<=40,"Invalid name.");
          return {nickname:h.nickname?.trim(),target:h.target==null?null:num(h.target,"Target",1,100000),sex:h.sex, activity:h.activity, people:1,
            age:integer(h.age,"Age",15,100), heightIn:integer(h.heightIn,"Height",48,84),
            weightLb:integer(h.weightLb,"Weight",70,400)};
        });
      }
      const start=data.start??"";
      check(typeof start==="string" && (!start || /^\d{4}-\d{2}-\d{2}$/.test(start) && Number.isFinite(Date.parse(start)) && dateFor(0,start)===start),"Invalid start date.");
      const days = list(data.days, "Trip days");
      check(days.length, "This trip link has no days.");
      return {
        copies,
        people, hikers, start,
        days: days.map((day, dayIndex) => {
          const dayLabel = "Day " + (dayIndex + 1);
          check(
            Array.isArray(day) && day.length >= 5,
            dayLabel + " is incomplete.",
          );
          const [miles, elevation, pack, temp, meals] = day;
          return {
            miles: num(miles, dayLabel + " miles"),
            elevation: elevation===null ? null : num(elevation, dayLabel + " elevation"),
            ...(elevation!==null && day[5]===true ? {elevationManual:true} : {}),
            pack: num(pack, dayLabel + " pack weight"),
            temp: num(temp, dayLabel + " temperature"),
            meals: list(meals, dayLabel + " meals").map((meal, mealIndex) => {
              const mealLabel = dayLabel + " meal " + (mealIndex + 1);
              check(
                Array.isArray(meal) && meal.length >= 2,
                mealLabel + " is incomplete.",
              );
              const [key, count, member=0] = meal;
              check(Number.isInteger(member) && member>=0 && member<people,"Invalid meal owner.");
              const servings = num(count, mealLabel + " servings", 0.25);
              if (Array.isArray(key)) {
                const [name, kcal, grams, community] = key;
                if (community) {
                  check(typeof community.id==="string" && /^[a-zA-Z0-9-]{1,80}$/.test(community.id)
                    && typeof community.steps==="string" && community.steps.length<=4000
                    && [community.ingredients,community.tags,community.diets].every(a=>Array.isArray(a)
                      && a.length<=100 && a.every(x=>typeof x==="string" && x.length<=180)), "Invalid community recipe.");
                }
                check(
                  typeof name === "string" && name.trim() && name.length <= 150,
                  mealLabel + " needs a name of 1 to 150 characters.",
                );
                return {
                  member, ref: "manual",
                  name,
                  kcal: num(kcal, mealLabel + " calories", 1, 100000),
                  grams:
                    grams == null
                      ? null
                      : num(grams, mealLabel + " packed grams", 0, 100000),
                  servings,
                  community, href: "",
                };
              }
              if (typeof key === "string") {
                check(
                  siteRecipes.some((r) => r.id === key || (key === "red-lentil-curry" && r.id === "lentil-curry")),
                  mealLabel + " refers to a recipe that is not on this site.",
                );
                return {
                  ...lookupMeal("site:" + key),
                  member, ref: "site:" + key,
                  servings,
                };
              }
              check(
                Number.isInteger(key) && !!copies[key],
                mealLabel + " refers to a shared recipe that is missing.",
              );
              const r = copies[key],
                per = recipePerServing(r);
              return {
                member, ref: "custom:" + r.id,
                name: r.name,
                grams: per.grams,
                kcal: per.kcal,
                href: "",
                servings,
              };
            }),
          };
        }),
      };
    }

    function setupSharing() {
      const trip = document.getElementById("share-trip");
      if (trip) trip.onclick = () => shareLink();
      if (!location.hash.startsWith("#fm1=")) return;
      const shareFlag = "fm-share-recipes:" + location.hash;
      const flagGet = () => {
        try {
          return sessionStorage.getItem(shareFlag) === "1";
        } catch {
          return false;
        }
      };
      const flagSet = (on) => {
        try {
          if (on) sessionStorage.setItem(shareFlag, "1");
          else sessionStorage.removeItem(shareFlag);
        } catch {}
      };
      let recipesWrittenForShare = flagGet();
      try {
        const { copies, days, people, hikers, start } = parseShare(location.hash);
        const showPreview = () => {
        showShare(
          days ? "Shared trip" : "Shared recipe",
          days
            ? people +
                " people · " +
                days.length +
                (" days. Import replaces your trip days and " + (hikers ? "all hiker profiles." : "group size. Existing hikers keep their details."))
            : "Save a separate copy to your browser. Your existing recipes stay in place.",
        );
        days?.forEach((d, i) =>
          panel.append(
            el("p", {
              text:
                dayTitle(i,start) +
                " · " +
                d.miles +
                " mi · " +
                (d.elevation==null ? "Elevation unknown · " : d.elevation + " ft gain · ") +
                d.meals.map((m) => memberName(hikers?.[m.member],m.member)+" · "+m.name + " × " + m.servings).join(", "),
            }),
          ),
        );
        copies.forEach((r) =>
          panel.append(
            el("p", {
              text:
                r.name +
                " · " +
                r.servings +
                " servings · " +
                r.lines
                  .map(
                    (l) =>
                      findFood(l).name +
                      " " +
                      l.grams +
                      " g (" +
                      (l.mode === "pack"
                        ? "packed"
                        : weightBasis(l, r.view) || findFood(l).basis) +
                      ")",
                  )
                  .join(", "),
            }),
          ),
        );
        const importButton = el("button", {
            type: "button",
            text: days
              ? "Replace my trip and add recipe copies"
              : "Save recipe copy",
            onclick: () => {
              if (
                days &&
                !confirm(
                  hikers ? "Replace your saved trip and all hiker profiles?" : "Replace your saved trip days and group size with this trip?",
                )
              )
                return;
              const previousRecipes = customRecipes.slice();
              const previousDays = plan.days, previousStart=plan.start;
              const previousPeople = profileForm
                ? readProfile().hikers
                : null;
              const previousRecipesJson = localStorage.getItem(STORAGE_RECIPES);
              const previousPlanJson = localStorage.getItem(STORAGE_PLAN);
              const restoreValue = (storageKey, previous) => {
                try {
                  if (previous == null) localStorage.removeItem(storageKey);
                  else localStorage.setItem(storageKey, previous);
                  return localStorage.getItem(storageKey) === previous;
                } catch {
                  return false;
                }
              };
              try {
                if (!recipesWrittenForShare) {
                  customRecipes = previousRecipes.concat(copies);
                  saveRecipes();
                  recipesWrittenForShare = copies.length > 0;
                  if (recipesWrittenForShare) flagSet(true);
                }
                if (days) {
                  plan.days = days; dateInput.value=plan.start=start; member=0;
                  setHikers(hikers || Array.from({length:people},(_,i)=>previousPeople[i] || {}));
                  savePlan();
                }
                flagSet(false);
                history.replaceState(null, "", location.pathname);
                render();
                showShare(
                  "Saved on this device",
                  days ? "Your trip is ready." : "See Your recipes below.",
                );
              } catch (err) {
                const recipesUnchanged =
                  localStorage.getItem(STORAGE_RECIPES) === previousRecipesJson;
                const planUnchanged =
                  !days || localStorage.getItem(STORAGE_PLAN) === previousPlanJson;
                const recipesRestored = recipesUnchanged
                  ? true
                  : recipesWrittenForShare
                    ? restoreValue(STORAGE_RECIPES, previousRecipesJson)
                    : true;
                const planRestored = planUnchanged
                  ? true
                  : days
                    ? restoreValue(STORAGE_PLAN, previousPlanJson)
                    : true;
                if (recipesRestored) {
                  customRecipes = previousRecipes;
                  recipesWrittenForShare = false;
                  flagSet(false);
                } else {
                  customRecipes = loadJson(STORAGE_RECIPES, previousRecipes);
                  recipesWrittenForShare = true;
                  flagSet(true);
                }
                if (planRestored) {
                  plan.days = previousDays; plan.start=previousStart; if(dateInput)dateInput.value=previousStart||"";
                  if (profileForm && previousPeople != null)
                    setHikers(previousPeople);
                } else if (days) {
                  const storedPlan = loadJson(STORAGE_PLAN, null);
                  if (storedPlan && Array.isArray(storedPlan.days))
                    plan.days = storedPlan.days;
                }
                render();
                if (recipesRestored && planRestored) {
                  showShare(
                    "Could not save this import",
                    "Browser storage is full or unavailable. The shared recipes were not saved, and your trip was not replaced. Nothing from this link was kept, so you can retry after freeing space.",
                  );
                } else {
                  showShare(
                    "Could not finish this import",
                    (recipesRestored
                      ? "The shared recipes were not saved. "
                      : "The shared recipes were saved on this device. ") +
                      (days
                        ? planRestored
                          ? "Your trip was not replaced. "
                          : "Your trip may have changed. "
                        : "") +
                      "Retrying will not add another copy of those recipes.",
                  );
                }
                panel.append(importButton);
              }
            },
          });
        panel.append(importButton);
        };
        showPreview();
      } catch (err) {
        showShare(
          "Could not open this link",
          (err && err.message
            ? err.message + " "
            : "Check that the entire link was copied and the ingredient library loaded. ") +
            "Nothing was imported.",
        );
      }
    }

    function recipeData(recipes) {
        return recipes.map((r) => [
          r.name,
          r.servings,
          r.view,
          r.lines.map((l) => [
            l.ingredientId,
            l.grams,
            l.mode,
            l.view,
            l.legacyBasis,
          ]),
        ]);
    }
    function backup(recipes) {
        const data={format:"FeatherMeals/1",kind:"recipe",recipes:recipeData(recipes)};
        download("feathermeals-recipes.json",JSON.stringify(data),"application/json");
    }
    on("backup","click",()=>backup(customRecipes));
    on("restore","change",async e=>{
        const input=e.target, file=input.files[0], status=document.getElementById("backup-status");
        if(!file)return;
        try {
            if(file.size>5000000)throw Error("Choose a file under 5 MB.");
            const data=JSON.parse(await file.text());
            if(data?.format!=="FeatherMeals/1" || !Array.isArray(data.recipes) || !data.recipes.length)
                throw Error("Choose a FeatherMeals recipe backup.");
            if(!ingredients.length)throw Error("Wait for the ingredient library to load.");
            for(const row of data.recipes) {
                if(!Array.isArray(row) || row.length!==4 || !Array.isArray(row[3]) ||
                   row[1]>100000 || row[3].some(line=>!Array.isArray(line) || line.length!==5 || line[1]>1e9))
                    throw Error("Check the recipe and ingredient values.");
            }
            const {copies}=parseShare("",data);
            const key=r=>JSON.stringify([r.name.trim().toLowerCase(),r.servings,r.lines.map(l=>
                [l.ingredientId,l.grams,weightBasis(l,r.view),l.mode??null]).sort()]);
            const seen=new Set(customRecipes.map(key));
            const additions=copies.filter(r=>{
                const id=key(r);
                if(seen.has(id))return false;
                seen.add(id);
                return true;
            });
            const combined=customRecipes.concat(additions);
            localStorage.setItem(STORAGE_RECIPES,JSON.stringify(combined));
        window.dispatchEvent(new Event("fm-save"));
            customRecipes=combined;
            renderSaved();
            status.textContent="Added "+additions.length+" recipe copies. Your originals are unchanged."+
                (copies.length>additions.length?" Skipped "+(copies.length-additions.length)+" already saved.":"");
        } catch(err) {
            status.textContent="Import failed. "+err.message;
        } finally { input.value=""; }
    });

    function renderSaved() {
        if (!savedList) return;
        savedList.replaceChildren();
        document.getElementById("backup").disabled=!customRecipes.length;
        if (!customRecipes.length) {
            savedList.appendChild(el("p", { className: "hint", text: "No saved recipes yet. Build one above." }));
            return;
        }
        customRecipes.forEach((recipe) => {
            const per = recipePerServing(recipe);
            const row = el("div", { className: "meal-row" });
            row.appendChild(el("strong", { text: recipe.name }));
            row.appendChild(el("span", { text: Math.round(per.kcal) + " kcal · " + weightText(per.grams) }));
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
            row.append(el("button",{className:"btn btn-outline btn-small",type:"button",text:"Share recipe",onclick:()=>shareLink(recipe)}));
            row.append(el("button",{className:"btn btn-outline btn-small",type:"button",text:"Shopping list",onclick:()=>{packing(false,recipe);document.getElementById("fm-result").scrollIntoView();}}));
            row.append(el("button",{className:"btn btn-outline btn-small",type:"button",text:"Download JSON",onclick:()=>backup([recipe])}));
            savedList.appendChild(row);
        });
    }

    function foodDetail(food, view) {
        const current = identity(food, view || (plan && plan.view) || "dehydrated");
        const bits = [current.usdaName || food.name];
        if (current.fdcId) bits.push("FDC " + current.fdcId);
        if (food.raw && food.raw.fdcId && food.raw.fdcId !== current.fdcId) bits.push("raw FDC " + food.raw.fdcId);
        if (food.cooked && food.cooked.fdcId && food.cooked.fdcId !== current.fdcId) bits.push("cooked FDC " + food.cooked.fdcId);
        if (food.note) bits.push(food.note);
        return bits.join(". ");
    }

    function indexFood(food) {
        const names = [food.name, ...(food.aliases || [])].map(normalizeFood);
        const description = normalizeFood([
            ...names, food.usdaName,
            food.raw?.usdaName, food.cooked?.usdaName
        ].filter(Boolean).join(" "));
        const words = new Set(names.join(" ").split(" "));
        foodIndex.set(food.id, { names, words, description });
        foodById.set(food.id, food);
    }

    function renderLibrary() {
        if (!libraryBody) return;
        const query = (librarySearch && librarySearch.value || "").trim().toLowerCase();
        libraryBody.replaceChildren();
        ingredients.filter(food => foodIndex.get(food.id).description.includes(normalizeFood(query))).forEach((food) => {
            const info = nutrientsFor(food, plan.view);
            const who = identity(food, plan.view);
            const p = info.per100g;
            const nameCell = el("td");
            nameCell.appendChild(el("div", { text: food.name }));
            const detail = el("div", { className: "usda-name", text: (who.usdaName || "") + (who.fdcId ? " · FDC " + who.fdcId : "") });
            detail.title = foodDetail(food, plan.view);
            nameCell.appendChild(detail);
            if (info.note) nameCell.appendChild(el("div", { className: "usda-name", text: info.note }));
            libraryBody.appendChild(el("tr", {}, [
                nameCell,
                el("td", { text: food.category }),
                el("td", { text: String(Math.round(p.kcal)) }),
                el("td", { text: Number(p.protein).toFixed(1) }),
                el("td", { text: Number(p.fat).toFixed(1) }),
                el("td", { text: Number(p.carbohydrate).toFixed(1) }),
                el("td", { text: p.water == null ? "—" : Number(p.water).toFixed(1) })
            ]));
        });
    }

    function render() {
        document.getElementById("fm-result")?.replaceChildren();
        const active = document.activeElement;
        const activeId = active && active.id ? active.id : "";
        const caret = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
        renderReadout();
        renderDays();
        renderTripArticles();
        renderView();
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

    function csvCell(value) {
        const text = String(value ?? "").replace(/^\s*[=+@-]/,m=>typeof value==="string"?"'"+m:m);
        if (/[",\n]/.test(text)) return '"' + text.replaceAll('"', '""') + '"';
        return text;
    }

    function ascii(text) {
        return String(text == null ? "" : text).replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
    }

    function pdfEscape(text) {
        return ascii(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    }

    function wrapText(text, width) {
        const words = ascii(text).split(" ").filter(Boolean);
        if (!words.length) return [""];
        const lines = [];
        let cur = "";
        words.forEach((word) => {
            const next = cur ? cur + " " + word : word;
            if (next.length > width && cur) {
                lines.push(cur);
                cur = word;
            } else cur = next;
        });
        if (cur) lines.push(cur);
        return lines;
    }

    function makePdf(blocks) {
        const pages = [[]];
        blocks.forEach((block) => {
            wrapText(block, 90).forEach((line) => {
                if (pages[pages.length - 1].length >= 46) pages.push([]);
                pages[pages.length - 1].push(line);
            });
        });
        const objs = [];
        objs[1] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
        const pageIds = [];
        pages.forEach((lines, index) => {
            const commands = ["BT", "/F1 11 Tf", "14 TL", "48 750 Td"];
            lines.forEach((line, i) => {
                if (i) commands.push("T*");
                commands.push("(" + pdfEscape(line) + ") Tj");
            });
            commands.push("ET");
            const stream = commands.join("\n");
            const contentId = 4 + index * 2;
            const pageId = contentId + 1;
            objs[contentId] = "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream";
            objs[pageId] = "<< /Type /Page /Parent 3 0 R /MediaBox [0 0 612 792] /Contents " + contentId + " 0 R /Resources << /Font << /F1 1 0 R >> >> >>";
            pageIds.push(pageId);
        });
        objs[3] = "<< /Type /Pages /Kids [" + pageIds.map((id) => id + " 0 R").join(" ") + "] /Count " + pages.length + " >>";
        objs[2] = "<< /Type /Catalog /Pages 3 0 R >>";
        let body = "%PDF-1.4\n";
        const offsets = [0];
        for (let i = 1; i < objs.length; i += 1) {
            offsets[i] = body.length;
            body += i + " 0 obj\n" + objs[i] + "\nendobj\n";
        }
        const xref = body.length;
        body += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
        for (let i = 1; i < objs.length; i += 1) {
            body += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
        }
        body += "trailer\n<< /Size " + objs.length + " /Root 2 0 R >>\nstartxref\n" + xref + "\n%%EOF";
        return new TextEncoder().encode(body);
    }

    function downloadBytes(filename, bytes, type) {
        const blob = new Blob([bytes], { type: type });
        const url = URL.createObjectURL(blob);
        const link = el("a", { href: url, download: filename });
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function eachExportDay(profile, visit) {
        if(view.value==="member"){
            profile.hikers.forEach((h,i)=>plan.days.forEach((day,index)=>
                visit({...day,meals:day.meals.filter(m=>m.member===i)},index,i)));
        } else plan.days.forEach((day,index)=>visit(day,index,null));
    }

    function planCsv() {
        const profile = readProfile();
        const rows=["day,miles,elevation_ft,pack_lb,temp_f,needed_kcal,meal,servings,meal_kcal,meal_grams,weight_note,date,member,target_kcal,community_recipe"];
        const write=values=>rows.push(values.concat(values.length===14?[""]:[]).map(csvCell).join(","));
        eachExportDay(profile,(day,index,who)=>{
            const need=who===null?dayNeed(profile,day):personal(profile.hikers[who],day);
            profile.hikers.forEach((h,i)=>{
                if(who!==null && who!==i)return;
                const meals=day.meals.filter(m=>m.member===i && !excluded(m));
                if(!meals.length)meals.push(null);
                meals.forEach(m=>write([index+1,day.miles,day.elevation,day.pack,day.temp,need?.group,
                    m?.name,m?.servings,m?Math.round(m.kcal*m.servings):"",
                    m?.grams>0?Math.round(m.grams*m.servings):"",m && !m.grams?"Weight not entered":"",
                    dateFor(index),memberName(h,i),personal(h,day)?.group,communityInfo(m?.community).join(" | ")]));
            });
            write([index+1,"","","","","","Day food weight","","","",weightSummary(day.meals,true),dateFor(index),who===null?"":memberName(profile.hikers[who],who),""]);
        });
        write(["","","","","","","Trip food weight","","","",tripWeight(true),"","",""]);
        return rows.join("\n");
    }

    function planPdfBlocks() {
        const profile = readProfile();
        const blocks = [
            "FeatherMeals trip plan",
            "Exported " + new Date().toLocaleString(),
            ""
        ];
        if (profile && profile.age && profile.weightLb && profile.heightIn) {
            profile.hikers.forEach((h,i)=>blocks.push(memberName(h,i)+" · "+h.sex+", age "+h.age+", "+h.weightLb+" lb, "+h.heightIn+" in, "+h.activity));
            const sample = dayNeed(profile, plan.days[0] || blankDay());
            if (sample) blocks.push("BMR " + Math.round(sample.bmr) + " kcal. Daily base before hiking " + Math.round(sample.maintenance) + " kcal.");
        }
        eachExportDay(profile,(day,index,who)=> {
            const need = who===null ? dayNeed(profile,day) : personal(profile.hikers[who],day);
            blocks.push("");
            blocks.push((who===null?"":memberName(profile.hikers[who],who)+" - ")+dayTitle(index));
            profile.hikers.forEach((h,i)=>(who===null || who===i) && blocks.push(memberName(h,i)+" target: "+(personal(h,day)?.group??"unknown")+" kcal"));
            blocks.push(day.miles + " miles, " + (day.elevation==null?"elevation unknown":day.elevation + " ft gain") + ", pack " + day.pack + " lb, " + day.temp + " F");
            if (need) blocks.push((who===null ? "Needed for the group: " : "Needed for " + memberName(profile.hikers[who],who) + ": ") + Math.round(need.group) + " kcal");
            if (!day.meals.length) blocks.push("No meals added.");
            day.meals.forEach((meal) => {
                if (excluded(meal)) return;
                blocks.push(memberName(profile.hikers[meal.member],meal.member)+" - "+meal.name + ": " + meal.servings + " serving" + (meal.servings === 1 ? "" : "s") + ", " + Math.round(meal.kcal * meal.servings) + " kcal, " + (meal.grams > 0 ? Math.round(meal.grams * meal.servings) + " g packed" : "Weight not entered"));
                blocks.push(...communityInfo(meal.community));
            });
            blocks.push("Day food weight: " + weightSummary(day.meals,true));
        });
        blocks.push("Trip food weight: " + tripWeight(true));
        blocks.push("");
        blocks.push("Hiking calories use Mifflin-St Jeor, then miles and elevation on body weight plus pack weight. Weigh a real dried batch before a long trip.");
        return blocks;
    }

    function recipeRows(recipe) {
        const view = recipe.view || "dehydrated";
        return (recipe.lines || []).map((line) => {
            const food = findFood(line);
            if (!food) return null;
            const part = lineTotals(food, line.grams, line, line.mode ? recipe.view : view);
            const form = line.mode === "pack" ? "as packed" : line.mode === "dry" ? "cook and dry" : viewLabel(weightBasis(line, view));
            const cited = identity(food, weightBasis(line, view));
            return { food, part, form, usdaName: cited.usdaName, fdcId: cited.fdcId };
        }).filter(Boolean);
    }

    function recipesCsv() {
        const rows = ["recipe,servings,ingredient,amount,kcal,protein_g,fat_g,carb_g,fiber_g"];
        customRecipes.forEach((recipe) => {
            recipeRows(recipe).forEach((row) => {
                rows.push([
                    recipe.name,
                    recipe.servings,
                    row.food.name,
                    weightText(row.part.formGrams),
                    Math.round(row.part.kcal),
                    row.part.protein.toFixed(1),
                    row.part.fat.toFixed(1),
                    row.part.carb.toFixed(1),
                    row.part.fiber.toFixed(1)
                ].map(csvCell).join(","));
            });
        });
        if (customRecipes.length) {
            rows.push("");
            rows.push("recipe,hint");
            customRecipes.forEach((recipe) => {
                recipeHints(recipe).forEach((hint) => {
                    rows.push([recipe.name, hint].map(csvCell).join(","));
                });
            });
        }
        return rows.join("\n");
    }

    function recipesPdfBlocks() {
        if (!customRecipes.length) return ["FeatherMeals recipes", "No saved recipes yet."];
        const blocks = ["FeatherMeals recipes", "Exported " + new Date().toLocaleString()];
        customRecipes.forEach((recipe) => {
            const per = recipePerServing(recipe);
            blocks.push("");
            blocks.push(recipe.name);
            blocks.push(recipe.servings + " serving" + (recipe.servings === 1 ? "" : "s") + ". Per serving: " + Math.round(per.kcal) + " kcal, " + per.protein.toFixed(1) + " g protein, " + per.fat.toFixed(1) + " g fat, " + per.carb.toFixed(1) + " g carbohydrate, " + per.fiber.toFixed(1) + " g fiber.");
            blocks.push("Ingredient | Amount | kcal | Protein g | Fat g | Carb g | Fiber g");
            recipeRows(recipe).forEach((row) => {
                const text = macroText(row.part);
                blocks.push([
                    row.food.name,
                    weightText(row.part.formGrams),
                    text.kcal,
                    text.protein,
                    text.fat,
                    text.carb,
                    text.fiber
                ].join(" | "));
            });
            blocks.push("Helpful hints");
            recipeHints(recipe).forEach((hint) => {
                blocks.push("- " + hint);
            });
        });
        return blocks;
    }

    function on(id, event, fn) {
        const node = document.getElementById(id);
        if (node) node.addEventListener(event, fn);
    }

    on("add-day", "click", () => {
        const previous = plan.days[plan.days.length - 1];
        const nextDay={
            miles: previous.miles,
            elevation: null,
            pack: previous.pack,
            temp: previous.temp,
            meals: []
        };
        plan.days.push(nextDay);
        window.trailElevation?.addDay(nextDay);
        savePlan();
        render();
    });

    on("download-plan-csv", "click", () => {
        download("feathermeals-meal-plan.csv", planCsv(), "text/csv");
    });
    on("download-plan-pdf", "click", () => {
        downloadBytes("feathermeals-meal-plan.pdf", makePdf(planPdfBlocks()), "application/pdf");
    });
    on("download-recipes-csv", "click", () => {
        download("feathermeals-custom-recipes.csv", recipesCsv(), "text/csv");
    });
    on("download-recipes-pdf", "click", () => {
        downloadBytes("feathermeals-custom-recipes.pdf", makePdf(recipesPdfBlocks()), "application/pdf");
    });
    document.querySelectorAll("[data-view]").forEach((button) => {
        button.addEventListener("click", () => {
            plan.draft.lines.forEach(line => line.view ||= plan.view);
            plan.view = button.getAttribute("data-view");
            savePlan();
            render();
        });
    });

    on("add-ingredient", "click", () => {
        if (!plan.draft) return;
        const box = document.getElementById("ingredient-search");
        const typed = box ? box.value.trim().toLowerCase() : "";
        let food = foodById.get(pickedId);
        if (!food && typed) {
            food = suggestions(typed)[0];
        }
        if (!food) {
            setLibraryStatus("Pick an ingredient from the search list first.");
            return;
        }
        const amount = document.getElementById("new-amount");
        const shown = amount ? parseLoose(amount.value) : 50;
        const grams = shown !== null && shown >= 0 ? (window.featherUnits ? window.featherUnits.toGrams(shown) : shown) : 50;
        plan.draft.lines.push({ ingredientId: food.id, grams: grams, view: plan.view });
        pickedId = "";
        if (box) box.value = "";
        const list = document.getElementById("ingredient-suggest");
        if (list) list.hidden = true;
        setLibraryStatus("");
        render();
    });

    if (builderForm) builderForm.addEventListener("keydown", (event) => {
        if(event.target.id==="ingredient-search" || event.target.closest(".suggest-hit")){
            const input=document.getElementById("ingredient-search");
            const menu=document.getElementById("ingredient-suggest");
            if(event.key==="Escape"){
                event.preventDefault();
                input.focus();
                menu.hidden=true;
                input.setAttribute("aria-expanded","false");
                return;
            }
            if(["ArrowDown","ArrowUp"].includes(event.key)){
                event.preventDefault();
                if(menu.hidden)renderSuggest();
                const hits=Array.from(menu.querySelectorAll("button"));
                const current=hits.indexOf(event.target);
                const next=event.key==="ArrowDown"?current+1:current<1?hits.length-1:current-1;
                if(hits.length)hits[next%hits.length].focus();
                return;
            }
        }
        if (event.key !== "Enter") return;
        const id = event.target && event.target.id;
        if (id !== "ingredient-search" && id !== "new-amount") return;
        event.preventDefault();
        const box = document.getElementById("ingredient-search");
        const typed = box ? box.value.trim().toLowerCase() : "";
        const exact = ingredients.find((item) => item.name.toLowerCase() === typed);
        const list = document.getElementById("ingredient-suggest");
        if (exact) {
            pickedId = exact.id;
            if (box) box.value = exact.name;
            if (list) list.hidden = true;
        } else {
            const first = list && !list.hidden ? list.querySelector(".suggest-hit") : null;
            if (first) {
                pickedId = first.getAttribute("data-id") || "";
                const label = first.querySelector("strong");
                if (box && label) box.value = label.textContent;
                list.hidden = true;
            }
        }
        const add = document.getElementById("add-ingredient");
        if (add) add.click();
    });

    if (builderForm) builderForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const name = new FormData(builderForm).get("recipe-name");
        const servings = Math.max(1, Number(new FormData(builderForm).get("recipe-servings")) || 1);
        if (!name || !plan.draft.lines.length) return;
        if (document.getElementById("share-community").checked) {
            const per=recipePerServing({...plan.draft,servings,view:plan.view});
            const items=plan.draft.lines.map(line=>findFood(line).name+" · "+
                Number((line.grams/servings).toFixed(2))+" g ("+weightBasis(line,plan.view)+")");
            if (!await publishRecipe(per,items)) return;
        }
        customRecipes.push({
            id: uid(),
            name: String(name),
            servings,
            view: plan.view || "dehydrated",
            lines: plan.draft.lines.map((line) => ({
                ingredientId: line.ingredientId,
                view: weightBasis(line, plan.view),
                grams: line.grams
            })),
            createdAt: new Date().toISOString()
        });
        plan.draft = { servings: 1, lines: [] };
        pickedId = "";
        builderForm.reset();
        const pending = document.getElementById("new-amount");
        if (pending && window.featherUnits) pending.value = window.featherUnits.displayNumber(50);
        const suggest = document.getElementById("ingredient-suggest");
        if (suggest) suggest.hidden = true;
        saveRecipes();
        render();
    });

    if (builderForm) builderForm.addEventListener("input", () => {
        plan.draft.servings = Math.max(1, Number(new FormData(builderForm).get("recipe-servings")) || 1);
        renderBuilderTotals();
    });

    if (profileForm) profileForm.addEventListener("input", () => {
        savePlan();
        renderReadout();
        renderDays();
        renderTripArticles();
    });

    if (librarySearch) librarySearch.addEventListener("input", renderLibrary);
    const ingredientSearch = document.getElementById("ingredient-search");
    const requestDialog = document.getElementById("ingredient-request");
    if (requestDialog) {
        let requestGeneration = 0;
        const form = requestDialog.querySelector("form");
        const send = form.querySelector('[type="submit"]');
        const close = form.querySelector('[type="button"]');
        const status = form.querySelector('[role="status"]');
        document.getElementById("suggest-ingredient").onclick = openIngredientRequest;
        close.onclick = () => requestDialog.close();
        function openIngredientRequest() {
            requestGeneration++;
            form.reset();
            send.disabled = false;
            status.textContent = "";
            form.elements.namedItem("name").value = ingredientSearch.value.trim().slice(0, 100);
            document.getElementById("ingredient-suggest").hidden = true;
            ingredientSearch.setAttribute("aria-expanded", "false");
            requestDialog.showModal();
        }
        form.onsubmit = async event => {
            event.preventDefault();
            if (send.disabled) return;
            send.disabled = true;
            const current = requestGeneration;
            status.textContent = "Sending…";
            try {
                await FMAccount.post("/ingredient-requests", Object.fromEntries(new FormData(form)));
                if (!requestDialog.open || current !== requestGeneration) return;
                form.reset();
                status.textContent = "Thanks, we'll look into adding it.";
                close.focus();
            } catch (error) {
                if (!requestDialog.open || current !== requestGeneration) return;
                status.textContent = error.message || "Please try again later.";
            } finally {
                if (current === requestGeneration) send.disabled = false;
            }
        };
    }
    if (ingredientSearch) {
        ingredientSearch.addEventListener("input", () => {
            pickedId = "";
            renderSuggest();
        });
        ingredientSearch.addEventListener("focus", () => {
            if (ingredientSearch.value.trim()) renderSuggest();
        });
    }
    let amountUnit = window.featherUnits ? window.featherUnits.mode() : "metric";
    const initialAmount = document.getElementById("new-amount");
    if (initialAmount && window.featherUnits) initialAmount.value = window.featherUnits.displayNumber(50);
    if (window.featherUnits) window.featherUnits.onChange(function () {
        const next = window.featherUnits.mode();
        if (next === amountUnit) return;
        const pending = document.getElementById("new-amount");
        if (pending) {
            const text = String(pending.value).trim();
            const shown = parseLoose(text.endsWith(".") ? text.slice(0, -1) : text);
            if (shown !== null && shown >= 0) {
                const grams = amountUnit === "imperial" ? shown * 28.349523125 : shown;
                pending.value = window.featherUnits.displayNumber(grams);
            }
        }
        amountUnit = next;
        render();
    });

    function applySavedProfile() {
        if (!plan || !plan.profile || !profileForm) return;
        const p = plan.profile;
        // Earlier builder-only saves used an empty profile. Keep form defaults.
        if (!p.hikers && !p.age && !p.weightLb && !p.heightIn) return;
        setHikers(p.hikers?.length ? p.hikers : Array(Math.min(12, Math.max(1, +p.people || 1))).fill(p));
    }

    function setLibraryStatus(message, retry) {
        const status = document.getElementById("library-status");
        if (!status) return;
        status.replaceChildren();
        if (message) status.appendChild(document.createTextNode(message));
        if (retry) {
            const button = el("button", { className: "btn btn-outline btn-small", type: "button", text: "Try again" });
            button.addEventListener("click", loadData);
            status.appendChild(document.createTextNode(" "));
            status.appendChild(button);
        }
    }

    function fetchJson(url) {
        return fetch(url).then((response) => {
            if (!response.ok) throw new Error(url);
            return response.json();
        });
    }

    function loadData() {
        const jobs = [];
        if (builderForm || daysEl) {
            setLibraryStatus("Loading the ingredient library…");
            jobs.push(fetchJson("data/ingredients.json").then((library) => {
                if (!library || !Array.isArray(library.ingredients)) throw new Error("ingredients");
                ingredients = library.ingredients;
                ingredients.forEach(indexFood);
                setLibraryStatus("");
            }).catch(() => {
                ingredients = [];
                setLibraryStatus("The ingredient library did not load. It is a separate file, data/ingredients.json, and the page can try again.", true);
                if (daysEl && !builderForm) {
                    daysEl.appendChild(el("p", { className: "hint", text: "Custom recipes need the ingredient library, and that file did not load. FeatherMeals recipes can still be added." }));
                }
            }));
            if (builderForm || daysEl) {
                jobs.push(fetchJson("data/articles.json").then((catalog) => {
                    guideArticles = (catalog && catalog.articles) || [];
                }).catch(() => {
                    guideArticles = [];
                }));
            }
        }
        if (daysEl) {
            jobs.push(fetchJson("data/site-recipes.json").then((catalog) => {
                siteRecipes = catalog.recipes || [];
            }).catch(() => {
                siteRecipes = [];
                if (daysEl) daysEl.appendChild(el("p", { text: "The recipe list did not load, so meals cannot be added yet." }));
            }));
        }
        Promise.all(jobs).then(() => {
            if (!plan || !Array.isArray(plan.days)) {
                plan = { days: [blankDay()], draft: { servings: 1, lines: [] }, view: "dehydrated" };
            }
            if (!plan.draft) plan.draft = { servings: 1, lines: [] };
            if (plan.view !== "raw" && plan.view !== "cooked" && plan.view !== "dehydrated") plan.view = "dehydrated";
            applySavedProfile();
            refreshSavedSiteMeals();
            setupSharing();
            if (daysEl) window.trailElevation=window.setupTrails?.(plan, blankDay, () => { savePlan(); render(); });
            render();
            if (builderForm && ingredientSearch) {
                const id = new URLSearchParams(location.search).get("ingredient");
                const food = foodById.get(id);
                if (food) {
                    pickedId = food.id;
                    ingredientSearch.value = food.name;
                    ingredientSearch.focus({preventScroll: true});
                    renderSuggest();
                }
            }
        });
    }

    window.addEventListener("hashchange", () => {
        if (location.hash.startsWith("#fm1=")) setupSharing();
        else panel.hidden = true;
    });
    loadData();
})();
