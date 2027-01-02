(() => {
    const node=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text},props);
    window.fmFeedback=async (parent,target)=>{
        const load=()=>FMAccount.request("/feedback?target="+encodeURIComponent(target));
        const initial=await load().catch(()=>null);
        if (!initial?.enabled) return;
        const section=node("div","");
        const summary=node("p","");
        const list=node("div","");
        function render(entries) {
            const ratings=entries.filter(e=>e.kind==="rating");
            const total=ratings.reduce((sum,e)=>sum+e.stars,0);
            summary.textContent=ratings.length?(total/ratings.length).toFixed(1)+" / 5 from "+ratings.length+" rating(s)":"No ratings yet.";
            list.replaceChildren();
            for (const e of entries) {
                const item=node("div","",{className:"fm-panel"});
                item.style.overflowWrap="anywhere";
                item.append(node("strong",e.display),node("p",e.kind==="rating"?e.stars+" / 5":e.text),fmFlag(e.id));
                list.append(item);
            }
        }
        section.append(node("h2","Ratings and comments"),summary,node("a","Sign in to rate or comment",{href:"account.html"}));
        for (const kind of ["rating","comment"]) {
            const rating=kind==="rating";
            const form=node("form","",{className:"fm-panel"});
            const label=node("label",rating?"Your rating":"Your comment");
            const field=node(rating?"select":"textarea","",{required:true});
            if (rating) {
                field.append(new Option("Choose stars",""));
                for (let i=1;i<=5;i++) field.append(new Option(i+" / 5",i));
            } else field.maxLength=1200;
            label.append(field);
            const button=node("button",rating?"Save rating":"Post comment");
            const status=node("p","",{role:"status"});
            form.append(label,button,status);
            form.onsubmit=async event=>{
                event.preventDefault();
                button.disabled=true;
                try {
                    await FMAccount.post("/feedback",{target,kind,...(rating?{stars:Number(field.value)}:{text:field.value})});
                    form.reset();
                    status.textContent="Saved.";
                    const result=await load().catch(()=>null);
                    if (result?.entries) render(result.entries);
                } catch(e) {status.textContent=e.message;}
                finally {button.disabled=false;}
            };
            section.append(form);
        }
        render(initial.entries);
        section.append(list);
        parent.append(section);
        parent.hidden=false;
    };
    const root=document.querySelector("[data-feedback]");
    if (root) window.fmFeedback(root,root.dataset.feedback);
})();
