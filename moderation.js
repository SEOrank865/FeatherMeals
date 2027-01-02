(() => {
    const reasons=["Unsafe food handling","Wrong tags","Spam","Offensive","Other"];
    function node(tag,text,props={}) {
        const item=document.createElement(tag);
        item.textContent=text;
        return Object.assign(item,props);
    }
    function field(parent,text,tag,props) {
        const label=node("label",text+" ");
        const input=node(tag,"",props);
        label.append(input);
        parent.append(label);
        return input;
    }
    window.fmFlag=id=>{
        const section=node("details","",{className:"fm-panel"});
        section.append(node("summary","Report"));
        const reason=field(section,"Reason","select");
        for (const value of reasons) reason.append(new Option(value,value));
        reason.value="Other";
        const explanation=field(section,"What needs attention?","textarea",{maxLength:600,required:true});
        const status=node("p","",{role:"status"});
        const send=node("button","Send report",{className:"btn btn-outline",type:"button"});
        send.onclick=async()=>{
            if (!explanation.reportValidity()) return;
            send.disabled=true;
            try {
                await FMAccount.post("/flag",{id,reason:reason.value,explanation:explanation.value});
                section.replaceChildren(node("summary","Report received"));
            } catch(e) {status.textContent=e.message;send.disabled=false;}
        };
        section.append(send,status);
        return section;
    };
    window.fmEdit=async(area,id)=>{
        const status=node("p","",{role:"status"});
        area.append(node("h1","Update your meal"),node("a","Sign in first, then reopen your email link",{href:"account.html",target:"_blank",rel:"noopener"}),status);
        try {
            const {meal,note,reasons}=await FMAccount.request("/edit?id="+encodeURIComponent(id));
            area.append(node("p",reasons+" · "+note));
            const form=node("form","");
            for(const [key,label] of Object.entries({title:"Title",description:"Short description",ingredients:"Ingredients, one per line",steps:"Directions"}))
                field(form,label,"textarea",{name:key,value:key==="ingredients"?meal.ingredients.join("\n"):meal[key],required:true,rows:4});
            for(const key of ["grams","kcal","protein","carb"])
                field(form,key+" per serving","input",{name:key,type:"number",min:0,step:"any",required:true,value:meal[key]});
            for(const diet of ["Vegetarian","Vegan","Gluten-free","Dairy-free"])
                field(form,diet,"input",{type:"checkbox",name:"diet",value:diet,checked:meal.diets.includes(diet)});
            form.append(node("button","Submit for review",{className:"btn btn-primary"}));
            area.append(form);
            form.onsubmit=async event=>{
                event.preventDefault();
                const data=new FormData(form);
                const changes={...Object.fromEntries(data),id,diets:data.getAll("diet"),ingredients:data.get("ingredients").split("\n").filter(Boolean)};
                for(const k of ["grams","kcal","protein","carb"]) changes[k]=Number(changes[k]);
                try {
                    await FMAccount.post("/edit",changes);
                    form.remove();
                    status.textContent="Submitted for owner review.";
                } catch(e) {status.textContent=e.message;}
                status.scrollIntoView();
            };
        } catch(e) {status.textContent=e.message;}
    };
    const panel=document.getElementById("owner-review");
    if (!panel) return;
    const endpoint="https://api.feathermeals.com/moderate";
    let generation=0;
    window.fmReview=async (key,page=0)=>{
        const version=++generation;
        panel.replaceChildren();
        if (!key) return;
        async function api(data,query="") {
            const response=await fetch(endpoint+(query || (!data && page?"?page="+page:"")),{method:data?"POST":"GET",referrerPolicy:"no-referrer",
                headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
                body:data?JSON.stringify(data):undefined});
            if (response.status===403) return null;
            if (!response.ok) throw Error("Review request failed. Refresh to check status before retrying.");
            return response.json();
        }
        try {
            const rows=await api();
            if (!rows || version!==generation) return;
            panel.append(node("h2","Community review"));
            for (const [label,next] of [["Previous",page-1],["Next",page+1]]) {
                if (next<0 || (next>page && rows.length<25)) continue;
                const button=node("button",label,{type:"button"});
                button.onclick=()=>window.fmReview(key,next);
                panel.append(button);
            }
            for (const row of rows) {
                const box=node("details","");
                box.append(node("summary",row.status+" · "+row.content.title+" · "+row.reports.length+" reports"),
                    node("p","By "+row.display));
                const table=node("table","");
                for (const [key,value] of Object.entries(row.content)) {
                    const line=table.insertRow();
                    line.append(node("th",key,{scope:"row"}),node("td",Array.isArray(value)?value.join(", "):String(value),
                        {style:"white-space:pre-wrap;overflow-wrap:anywhere"}));
                }
                box.append(table);
                for (const flag of row.reports) box.append(node("p",flag.reason+" · "+flag.explanation));
                if(row.note) box.append(node("p",row.reasons+" · "+row.note));
                const status=node("p","",{role:"status"});
                function action(label,action,extra=()=>({})) {
                    const button=node("button",label,{type:"button"});
                    button.onclick=async()=>{
                        if(action==="delete" && !confirm("Permanently delete this entry?")) return;
                        try {
                            button.disabled=true;
                            const result=await api({id:row.id,action,...extra()});
                            if (result) await window.fmReview(key);
                        } catch(e) {status.textContent=e.message;}
                        finally {button.disabled=false;}
                    };
                    box.append(button);
                }
                action("Hide","hide");
                action("Unhide / publish","publish");
                action("Delete","delete");
                if (row.content.kind) {box.append(status); panel.append(box); continue;}
                const choices=reasons.map(r=>field(box,r,"input",{type:"checkbox",value:r}));
                const note=field(box,"Note for creator","textarea",{maxLength:1000});
                const visible=field(box,"Keep published if eligible","input",{type:"checkbox"});
                action("Request fixes","fix",()=>{
                    const reasons=choices.filter(c=>c.checked).map(c=>c.value);
                    if (!note.value.trim()||!reasons.length) throw Error("Choose reasons and enter a note.");
                    return {reasons,note:note.value,visible:visible.checked};
                });
                box.append(status);
                panel.append(box);
            }
            const suggestions=node("section","");
            panel.append(suggestions);
            try {
                const requests=await api(null,"?queue=ingredients");
                if (!requests || version!==generation) return;
                suggestions.append(node("h2","Pending ingredient requests"));
                if (!requests.length) suggestions.append(node("p","No pending requests."));
                for (const row of requests) {
                    const box=node("article","",{style:"overflow-wrap:anywhere"});
                    box.append(node("strong",row.name+" × "+row.request_count));
                    for (const value of [row.brand,row.notes]) if (value) box.append(node("p",value));
                    if (row.product_url?.startsWith("https://")) {
                        box.append(node("a",row.product_url,{href:row.product_url,target:"_blank",rel:"noopener noreferrer"}));
                    }
                    const status=node("p","",{role:"status"});
                    for (const label of ["Added","Declined"]) {
                        const button=node("button",label,{type:"button"});
                        button.onclick=async()=>{
                            button.disabled=true;
                            try {
                                const result=await api({id:row.id,action:label.toLowerCase()},"?queue=ingredients");
                                if (!result) throw Error("Owner access required.");
                                if (version===generation) await window.fmReview(key,page);
                            } catch(e) {status.textContent=e.message;}
                            finally {button.disabled=false;}
                        };
                        box.append(button);
                    }
                    box.append(status);
                    suggestions.append(box);
                }
            } catch {suggestions.textContent="Ingredient requests are unavailable.";}
        } catch(e) {if(version===generation) panel.textContent=e.message;}
    };
})();
