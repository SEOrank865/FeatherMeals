(() => {
    const api="https://api.feathermeals.com";
    const planKey="feathermeals-plan-v1", recipesKey="feathermeals-custom-recipes-v1";
    const ownerKey="fm-account-owner";
    const byId=id=>document.getElementById(id);
    async function request(path,data) {
        const options={credentials:"include",referrerPolicy:"no-referrer"};
        if (data) Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
        const response=await fetch(api+path,options);
        const value=await response.json();
        if (!response.ok) throw Error(value.error || "Please try again.");
        return value;
    }
    let loader;
    async function verify() {
        const {siteKey}=await request("/config");
        if (!siteKey) throw Error("Security checks are unavailable.");
        loader ||= new Promise((resolve,reject)=>{
            const script=document.createElement("script");
            script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
            script.onload=resolve;
            script.onerror=()=>{loader=null;reject(Error("Security checks are unavailable."));};
            document.head.append(script);
        });
        await loader;
        const dialog=document.createElement("dialog"), target=document.createElement("div");
        const cancel=document.createElement("button");
        cancel.textContent="Cancel";
        cancel.onclick=()=>dialog.close();
        dialog.setAttribute("aria-label","Security check");
        dialog.className="fm-challenge";
        dialog.append(target,cancel);
        document.body.append(dialog);
        // Only show the dialog if Turnstile needs interaction.
        let widget;
        try {
            return await new Promise((resolve,reject)=>{
                const fail=()=>reject(Error("Security check incomplete."));
                dialog.onclose=fail;
                setTimeout(fail,60000);
                widget=turnstile.render(target,{sitekey:siteKey,size:"flexible",appearance:"interaction-only","before-interactive-callback":()=>dialog.showModal(),callback:resolve,"error-callback":fail});
            });
        } finally {
            if (widget!=null) turnstile.remove(widget);
            dialog.remove();
        }
    }
    const post=async(path,data={})=>request(path,{...data,token:await verify()});
    window.FMAccount={request,post,verify};
    function status(text) {
        const node=byId("account-status");
        if (node) node.textContent=text;
    }
    function run(fn) {
        return async event=>{
            event?.preventDefault();
            try { await fn(event); }
            catch (error) { status(error.message+" Your browser copy is unchanged."); }
        };
    }
    const stateKey="fm-sync-items", activeKey="fm-active-trip";
    const get=key=>localStorage.getItem(key);
    const readItems=()=>JSON.parse(get(stateKey)||"[]");
    const put=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
    const keyOf=item=>item.kind+":"+item.id;
    function capture(importing=false) {
        const items=new Map(readItems().map(item=>[keyOf(item),item]));
        function change(kind,id,data) {
            const key=kind+":"+id, old=items.get(key);
            if (JSON.stringify(old?.data)===JSON.stringify(data)) return;
            const updated_at=importing && !old?1:Math.max(Date.now(),(old?.updated_at||0)+1);
            items.set(key,{kind,id,data,updated_at,dirty:true});
        }
        const recipes=JSON.parse(get(recipesKey)||"[]");
        for (const recipe of recipes) change("recipe",recipe.id,recipe);
        for (const item of items.values()) {
            if (item.kind==="recipe" && item.data && !recipes.some(r=>r.id===item.id))
                change("recipe",item.id,null);
        }
        const plan=JSON.parse(get(planKey)||"null");
        if (plan) {
            const id=get(activeKey)||crypto.randomUUID();
            localStorage.setItem(activeKey,id);
            change("trip",id,plan);
        }
        put(stateKey,[...items.values()]);
    }
    function selectTrip(trip) {
        if (trip) {
            localStorage.setItem(activeKey,trip.id);
            put(planKey,trip.data);
        } else {
            localStorage.removeItem(activeKey);
            localStorage.removeItem(planKey);
        }
    }
    let queue=Promise.resolve();
    function sync() {
        const owner=get(ownerKey);
        if (!owner) return Promise.resolve();
        queue=queue.catch(()=>{}).then(async()=>{
            if (owner!==get(ownerKey)) return;
            const before=get(stateKey);
            const pending=readItems().filter(i=>i.dirty);
            let items;
            do {
                items=await request("/work",{owner,items:pending.splice(0,20)});
            } while (pending.length);
            if (owner!==get(ownerKey) || before!==get(stateKey)) return;
            const prior=get(planKey);
            const previous=JSON.parse(get(recipesKey)||"[]");
            const trips=items.filter(i=>i.kind==="trip" && i.data);
            const recipes=items.filter(i=>i.kind==="recipe" && i.data).map(i=>i.data);
            put(recipesKey,recipes);
            selectTrip(trips.find(i=>i.id===get(activeKey))||trips[0]);
            put(stateKey,items);
            if (byId("trips")) showTrips(trips);
            else if (prior!==get(planKey) || previous.length!==recipes.length ||
                recipes.some(r=>JSON.stringify(r)!==JSON.stringify(previous.find(p=>p.id===r.id)))) location.reload();
        });
        return queue;
    }
    function showTrips(trips) {
        const host=byId("trips");
        host.replaceChildren();
        for (const trip of trips) {
            const row=document.createElement("p");
            const open=document.createElement("button"), remove=document.createElement("button");
            open.className=remove.className="btn btn-outline";
            open.textContent=(trip.data.start||"Trip")+" · "+trip.data.days.length+" days · "+trip.id.slice(0,5);
            open.onclick=()=>{selectTrip(trip);location.assign("meal-planning.html");};
            remove.textContent="Delete trip";
            remove.onclick=run(async()=>{
                if (!confirm("Delete this trip on all devices?")) return;
                if (get(activeKey)===trip.id) selectTrip(null);
                put(stateKey,readItems().map(i=>keyOf(i)===keyOf(trip)?
                    {...i,data:null,updated_at:Math.max(Date.now(),i.updated_at+1),dirty:true}:i));
                row.remove();
                await sync();
            });
            row.append(open,remove);
            host.append(row);
        }
    }
    let timer;
    const refresh=()=>sync().catch(()=>status("Saved on this device. Open My account to retry syncing."));
    window.addEventListener("fm-save",()=>{
        capture();
        clearTimeout(timer);
        timer=setTimeout(refresh,400);
    });
    if (byId("signin") || document.querySelector('script[src="meal-planner.js"]') ||
        /\/(meal-planning|recipe-builder)(\.html)?$/.test(location.pathname)) {
        window.addEventListener("online",refresh);
        window.addEventListener("focus",refresh);
        if (!byId("signin") && get(ownerKey)) refresh();
    }
    if (!byId("signin")) return;
    const code=new URLSearchParams(location.hash.slice(1)).get("login");
    if (code) history.replaceState(null,"",location.pathname);
    function clearLocal() {
        for (const key of [ownerKey,stateKey,activeKey,planKey,recipesKey]) localStorage.removeItem(key);
    }
    function unsavedChoice() {
        const dialog=document.createElement("dialog");
        dialog.setAttribute("aria-labelledby","sync-warning");
        dialog.innerHTML=`<form method="dialog">
            <h2 id="sync-warning">Changes haven’t synced</h2>
            <p>Signing out now will discard unsynced changes on this device.</p>
            <button class="btn btn-primary" value="retry">Retry</button>
            <button class="btn btn-outline" value="discard">Sign out anyway</button>
            <button class="btn btn-outline" value="cancel" autofocus>Cancel</button>
        </form>`;
        document.body.append(dialog);
        return new Promise(resolve=>{
            dialog.onclose=()=>{
                dialog.remove();
                resolve(dialog.returnValue || "cancel");
            };
            dialog.showModal();
        });
    }
    async function start() {
        const user=await request("/me");
        byId("signin").hidden=!!user;
        if (code && !user && confirm("Sign in and save this browser’s planner and recipes to your account?")) {
            await request("/verify",{code});
            return location.reload();
        }
        if (!user) return;
        const previous=localStorage.getItem(ownerKey);
        if (previous && previous!==user.id) {
            if (!confirm("This browser holds another account’s work. Clear the local copy before continuing?")) {
                await request("/logout",{});
                return location.reload();
            }
            clearLocal();
        }
        if (!get(ownerKey) && (get(planKey)||get(recipesKey)) &&
            !confirm("Sync this device’s recipes and trips with "+user.email+"?")) {
            await request("/logout",{});
            return location.reload();
        }
        capture(true);
        localStorage.setItem(ownerKey,user.id);
        byId("member").hidden=false;
        byId("private-email").textContent=user.email+" (private)";
        byId("profile").elements.display.value=user.display;
        byId("profile").onsubmit=run(async e=>{
            await post("/profile",{display:e.target.elements.display.value});
            status("Display name saved.");
        });
        byId("logout").onclick=run(async()=>{
            byId("logout").disabled=true;
            try {
                while (true) {
                    await sync().catch(()=>{});
                    if (!readItems().some(item=>item.dirty)) break;
                    const choice=await unsavedChoice();
                    if (choice==="cancel") return;
                    if (choice==="discard") break;
                }
                await request("/logout",{});
                clearLocal();
                location.reload();
            } finally { byId("logout").disabled=false; }
        });
        byId("delete").onclick=run(async()=>{
            if (!confirm("Permanently delete your account, posts, recipes and trips?")) return;
            await post("/delete");
            clearLocal();
            location.reload();
        });
        const mine=request("/mine").catch(()=>null);
        try {
            await sync();
            status("Your account is up to date.");
        } catch (error) {
            status(error.message+" Your browser copy is unchanged.");
        }
        const meals=await mine;
        if (!meals) {
            byId("mine").textContent="Community meals are unavailable. Refresh to try again.";
            return;
        }
        for (const meal of meals) {
            const row=document.createElement("p");
            row.textContent=meal.title+" · "+meal.status+" ";
            if (meal.note && meal.status!=="review") {
                const edit=document.createElement("a");
                edit.href="community.html?edit="+encodeURIComponent(meal.id);
                edit.textContent="Review requested changes";
                row.append(edit," ");
            }
            const remove=document.createElement("button");
            remove.textContent="Unshare and delete";
            remove.onclick=run(async()=>{
                if (!confirm("Delete this community meal? Copies in trips will remain.")) return;
                await post("/mine",{id:meal.id});
                row.remove();
            });
            row.append(remove);
            byId("mine").append(row);
        }
    }
    byId("magic").onsubmit=run(async event=>{
        await post("/signin",{email:event.target.elements.email.value});
        status("Check your inbox. Open the link on any device within 15 minutes.");
    });
    byId("google").onclick=run(async()=>location.assign((await post("/signin",{google:true})).url));
    run(start)();
})();
