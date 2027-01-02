(() => {
    const {request,post}=FMAccount;
    const byId=id=>document.getElementById(id);
    function node(tag,text,props={}) {
        const item=document.createElement(tag);
        item.textContent=text;
        return Object.assign(item,props);
    }
    function disclaimer() {
        const note=node("p","Community recipe: shared by a FeatherMeals user and not tested or reviewed by FeatherMeals. Follow ",{className:"fm-note"});
        note.append(node("a","USDA food-safety guidance",{href:"https://www.fsis.usda.gov/"})," when drying and storing food.");
        return note;
    }
    const query=new URLSearchParams(location.search);
    function card(meal,add,detail=false) {
        const article=node("article","",{className:"fm-community"});
        const title=node(detail?"h1":"h3","");
        title.append(node("a",meal.title,{href:"community.html?id="+encodeURIComponent(meal.id)}));
        article.append(title,node("small","By "+meal.display),node("p",meal.description),
            node("p",meal.kcal+" cal · "+meal.grams+" g packed · "+meal.protein+" g protein · "+meal.carb+" g carbs per serving"));
        if (meal.tags.length) article.append(node("p",meal.tags.join(" · ")));
        if (meal.diets.length) article.append(node("p",meal.diets.join(" · ")+" (per the creator)"));
        if (detail) {
            document.title=meal.title+" | FeatherMeals";
            const list=node("ul","");
            list.append(...meal.ingredients.map(i=>node("li",i)));
            article.append(node("h2","Ingredients for one serving"),list,node("h2","Directions"),node("p",meal.steps,{className:"fm-steps"}));
        }
        article.append(add ? node("button","Add to day",{type:"button",className:"btn btn-primary",onclick:()=>add(meal)}) :
            node("a","Use in Trip Planner",{className:"btn btn-outline",href:"meal-planning.html?community="+encodeURIComponent(meal.id)+"#days"}));
        article.append(fmFlag(meal.id));
        if (detail) window.fmFeedback(article,"community:"+meal.id);
        return article;
    }
    function directory(container,add,id,detail=false) {
        const results=node("div",""), search=node("input","",{type:"search",placeholder:"Search community meals"});
        search.setAttribute("aria-label","Search community meals");
        container.append(disclaimer());
        const tag=node("select","");
        tag.setAttribute("aria-label","Filter community meals by tag");
        tag.append(new Option("All tags",""));
        for (const value of ["High protein","Low carb","High calorie","Vegetarian","Vegan","Gluten-free","Dairy-free"])
            tag.append(new Option(value,value));
        if (!detail) container.append(search,tag);
        container.append(results);
        let revision=0,timer;
        async function load(filter) {
            const current=++revision;
            results.textContent="Looking up meals…";
            try {
                const rows=await request("/community?"+filter);
                if (current!==revision) return;
                results.replaceChildren(...rows.map(meal=>card(meal,add,detail)));
                if (!rows.length) results.textContent="No community meals found.";
            } catch { if (current===revision) results.textContent="Community meals are unavailable right now."; }
        }
        tag.onchange=search.oninput=()=>{
            clearTimeout(timer);
            timer=setTimeout(()=>load("q="+encodeURIComponent(search.value)+"&tag="+encodeURIComponent(tag.value)),350);
        };
        load(id?"id="+encodeURIComponent(id):"");
    }
    window.communityDay=(index,add)=>{
        const details=node("details","",{className:"fm-panel"});
        const id=query.get("community");
        const section=node("div","");
        details.append(node("summary","Community meals"),section);
        details.ontoggle=()=>{if(details.open && !section.children.length) directory(section,add,id);};
        if (id && !index) details.open=true;
        return details;
    };
    const filter=byId("meal-source"), area=byId("community-list");
    if (filter) {
        filter.value=query.get("source")==="community"?"community":"all";
        filter.onchange=()=>{
            for (const item of document.querySelectorAll(".recipe-filters,#our-meals")) item.hidden=filter.value==="community";
            area.hidden=filter.value==="ours";
            if (!area.hidden && !byId("community-results").children.length) directory(byId("community-results"));
        };
        filter.onchange();
    }
    if (byId("community-detail") && query.has("edit")) fmEdit(byId("community-detail"),query.get("edit"));
    else if (byId("community-detail")) directory(byId("community-detail"),null,query.get("id")||"missing",true);
    const share=byId("share-community");
    if (share) {
        const fields=byId("share-fields");
        share.onchange=()=>{fields.hidden=fields.disabled=!share.checked;};
        window.publishRecipe=async (per,ingredients)=>{
            const status=byId("share-status");
            try {
                status.textContent="Checking your recipe…";
                const data=new FormData(byId("builder-form"));
                const {id}=await post("/community",{
                    title:data.get("public-title"),description:data.get("description"),steps:data.get("steps"),
                    diets:data.getAll("diet"),ingredients,kcal:Math.round(per.kcal),grams:Math.round(per.grams),
                    protein:Math.round(per.protein*10)/10,carb:Math.round(per.carb*10)/10
                });
                status.replaceChildren(node("a","View your shared meal",{href:"community.html?id="+id}));
                fields.hidden=fields.disabled=true;
                return true;
            } catch (e) {status.textContent=e.message;return false;}
        };
    }
})();
