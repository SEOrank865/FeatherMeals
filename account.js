(() => {
    const api="https://api.feathermeals.com";
    const planKey="feathermeals-plan-v1", recipesKey="feathermeals-custom-recipes-v1";
    const slotKey="fm-account-slot", ownerKey="fm-account-owner";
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
        dialog.showModal();
        let widget;
        try {
            return await new Promise((resolve,reject)=>{
                const fail=()=>reject(Error("Security check incomplete."));
                dialog.onclose=fail;
                widget=turnstile.render(target,{sitekey:siteKey,size:"flexible",callback:resolve,"error-callback":fail});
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
    let queue=Promise.resolve();
    function sync() {
        const owner=localStorage.getItem(ownerKey);
        if (!owner) return Promise.resolve();
        const slot=localStorage.getItem(slotKey) || crypto.randomUUID();
        localStorage.setItem(slotKey,slot);
        const data={owner,slot,plan:JSON.parse(localStorage.getItem(planKey)||"null"),
            recipes:JSON.parse(localStorage.getItem(recipesKey)||"[]")};
        if (!data.plan && !data.recipes.length && !localStorage.getItem(planKey)) return Promise.resolve();
        queue=queue.catch(()=>{}).then(()=>request("/work",data));
        return queue;
    }
    let timer;
    window.addEventListener("fm-save",()=>{
        clearTimeout(timer);
        timer=setTimeout(()=>sync().catch(()=>status("Saved on this device. Open My account to retry syncing.")),400);
    });
    if (!byId("signin")) return;
    const code=new URLSearchParams(location.hash.slice(1)).get("login");
    if (code) history.replaceState(null,"",location.pathname);
    function clearLocal() {
        for (const key of [ownerKey,slotKey,planKey,recipesKey]) localStorage.removeItem(key);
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
        localStorage.setItem(ownerKey,user.id);
        byId("member").hidden=false;
        byId("private-email").textContent=user.email+" (private)";
        byId("profile").elements.display.value=user.display;
        byId("profile").onsubmit=run(async e=>{
            await post("/profile",{display:e.target.elements.display.value});
            status("Display name saved.");
        });
        byId("logout").onclick=run(async()=>{
            await sync();
            await request("/logout",{});
            clearLocal();
            location.reload();
        });
        byId("delete").onclick=run(async()=>{
            if (!confirm("Permanently delete your account, posts, recipes and trips?")) return;
            await post("/delete");
            clearLocal();
            location.reload();
        });
        await sync();
        for (const item of await request("/work")) {
            const open=document.createElement("button");
            open.className="btn btn-outline";
            open.textContent=(item.slot===localStorage.getItem(slotKey)?"This device · ":"Open copy · ")+new Date(item.updated*1000).toLocaleString();
            open.disabled=item.slot===localStorage.getItem(slotKey);
            open.onclick=run(async()=>{
                if (!confirm("Replace this device’s work with this copy?")) return;
                await sync();
                const copy=await request("/work?slot="+item.slot);
                localStorage.setItem(recipesKey,JSON.stringify(copy.recipes));
                localStorage.setItem(planKey,JSON.stringify(copy.plan));
                localStorage.setItem(slotKey,crypto.randomUUID());
                location.reload();
            });
            byId("copies").append(open);
        }
        status("Your account is up to date.");
    }
    byId("magic").onsubmit=run(async event=>{
        await post("/signin",{email:event.target.elements.email.value});
        status("Check your inbox. Open the link in this browser within 15 minutes.");
    });
    byId("google").onclick=run(async()=>location.assign((await post("/signin",{google:true})).url));
    run(start)();
})();
