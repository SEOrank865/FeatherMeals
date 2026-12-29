(async function () {
  if (document.readyState === "loading") await new Promise(resolve=>document.addEventListener("DOMContentLoaded",resolve,{once:true}));
  const rows = (await (await fetch("data/site-recipes.json")).json()).recipes.filter(r=>r.status!=="draft" && !r.draft && r.grams>0 && r.kcal>0);
  const id = location.pathname.split("/").pop();
  const box = document.createElement("div");
  box.className = "fm-box";
  const density = (r) => Math.round((28.3495 * r.kcal) / r.grams) + " kcal/oz";
  if (id === "recipes.html") {
    const host = document.querySelector(".recipe-filters");
    host.id = "recipe-filters";
    host.querySelector(".container").append(box);
    box.innerHTML =
      '<label>Find a recipe<input type="search" placeholder="Try chicken"></label><label>Trail method<select><option value="">Any method</option></select></label><label>Minimum kcal/oz<input type="number" min="0" placeholder="Any"></label><span role="status"></span>';
    const [q, how, min] = box.querySelectorAll("input,select");
    for (const m of new Set(rows.map((r) => r.method)))
      how.add(new Option(m, m));
    const cards = [...document.querySelectorAll(".recipe-card")].map((c) => {
      const r = rows.find((r) => c.querySelector('a[href="' + r.href + '"]'));
      if (r) {
        const p = document.createElement("p");
        p.className = "fm-detail";
        p.textContent =
          r.method + " · " + r.grams + " g packed · " + density(r);
        c.querySelector(".recipe-content a").before(p);
      }
      return [c, r];
    });
    function filter() {
      const cat =
        document.querySelector(".filter-btn.active")?.dataset.filter || "all";
      for (const [c, r] of cards)
        c.hidden = !(
          (cat === "all" || c.dataset.category.split(" ").includes(cat)) &&
          (!how.value || how.value === r?.method) &&
          (!min.value ||
            r && Math.round((r.kcal * 28.3495) / r.grams) >= Number(min.value)) &&
          c.textContent.toLowerCase().includes(q.value.trim().toLowerCase())
        );
      box.querySelector("span").textContent =
        cards.filter(([c]) => !c.hidden).length + " recipes";
    }
    box.oninput = filter;
    host.addEventListener("click", () => queueMicrotask(filter));
    filter();
    return;
  }
  const r = rows.find((r) => r.href === id);
  if (!r) return;
  const heading = [...document.querySelectorAll("h2")].find(
    (h) => h.textContent.trim() === "Ingredients",
  );
  if (!heading) return;
  heading.after(box);
  box.innerHTML =
    "<details><summary>Scale the batch · " +
    r.method +
    " · " +
    density(r) +
    "</summary><p>1×, 2× and 4× scale the packing list and totals only. The original ingredients and instructions below stay unchanged. Check optional extras and seasonings separately.</p><div></div><strong></strong><ul></ul></details>";
  function show(n) {
    const count = n * r.batch;
    box.querySelector("strong").textContent =
      count +
      (r.batch === 8 ? " bites" : count === 1 ? " serving" : " servings") +
      " · " +
      r.grams * count +
      " g packed · " +
      r.kcal * count +
      " kcal";
    box.querySelector("ul").replaceChildren(
      ...r.items.map(([name, g, u]) => {
        let li = document.createElement("li");
        li.textContent =
          (g
            ? Number((g * count).toFixed(2)) + " " + u + " "
            : "Check recipe · ") + name;
        return li;
      }),
    );
    for (let b of box.querySelectorAll("button"))
      b.setAttribute("aria-pressed", b.textContent === n + "×");
  }
  for (let n of [1, 2, 4]) {
    let b = document.createElement("button");
    b.textContent = n + "×";
    b.onclick = () => show(n);
    box.querySelector("div").append(b);
  }
  show(1);
})().catch(() =>
  console.warn("Recipe tools unavailable. Use the printed recipe."),
);
