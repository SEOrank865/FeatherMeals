const {Miniflare,Response}=require("miniflare");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const messages=[];
const mf=new Miniflare({
    modules:true,scriptPath:__dirname+"/worker.js",compatibilityDate:"2025-06-01",
    d1Databases:["DB"],bindings:{FEEDBACK_ENABLED:process.env.TEST_ENABLED?"true":"false",RESEND_API_KEY:"mock",OWNER_KEY_SHA256:require("node:crypto").createHash("sha256").update("local-owner").digest("hex"),TURNSTILE_SECRET:"test",GOOGLE_CLIENT_ID:"test",GOOGLE_SECRET:"test"},
    outboundService:async req=>{
        if(req.url.includes("turnstile")) return Response.json({success:(await req.text()).includes("response=ok"),hostname:"feathermeals.com"});
        if(req.url.includes("oauth2")) return Response.json({access_token:"local"});
        if(req.url.includes("userinfo")) return Response.json({email_verified:true,email:"google@example.com"});
        assert.equal(req.url,"https://api.resend.com/emails");
        assert.equal(req.headers.get("Authorization"),"Bearer mock");
        messages.push(await req.json());
        assert.equal(messages.at(-1).from,"hello@feathermeals.com");
        return Response.json({});
    }
});
async function test(){
    const db=await mf.getD1Database("DB");
    for(const stmt of fs.readFileSync(__dirname+"/schema.sql","utf8").split(/;\n(?=CREATE)/))
        if(stmt.trim()) await db.prepare(stmt).run();
    const call=(path,data,cookie="",extra={})=>mf.dispatchFetch("https://api.feathermeals.com"+path,{
        redirect:"manual",method:data?"POST":"GET",headers:{Origin:"https://feathermeals.com","Content-Type":"application/json",Cookie:cookie,...extra},
        body:data?JSON.stringify(data):undefined
    });
    const token="ok";
    assert.equal((await call("/signin",{token:"bad"})).status,403);
    assert.equal((await call("/me",null,"",{Origin:"https://example.org"})).status,403);
    async function signin(email){
        const sent=await call("/signin",{email,token});
        assert.equal(sent.status,200,await sent.text());
        const code=messages.at(-1).text.split("#login=")[1];
        assert.equal(sent.headers.get("set-cookie"),null);
        assert.equal((await db.prepare("SELECT digest FROM links WHERE email=?").bind(email).first()).digest.length,64);
        const response=await call("/verify",{code});
        assert.equal(response.status,200);
        assert.equal((await call("/verify",{code})).status,403);
        assert.match(response.headers.get("set-cookie"),/Secure; HttpOnly/);
        return response.headers.get("set-cookie").split(";")[0];
    }
    const cookie=await signin("one@example.com");
    const me=await (await call("/me",null,cookie)).json();
    const device=await signin("one@example.com");
    const item={kind:"recipe",id:"rice",updated_at:10,data:{id:"rice",name:"Rice",lines:[]}};
    const write=(who,...items)=>call("/work",{owner:me.id,items},who);
    const list=async who=>(await call("/work",null,who)).json();
    await write(cookie,item,{kind:"trip",id:"lake",updated_at:5,data:{days:[]}});
    await write(device,{...item,updated_at:9,data:{...item.data,name:"Old"}},{kind:"trip",id:"hill",updated_at:6,data:{days:[]}});
    assert.equal((await list(cookie)).length,3);
    assert.equal((await list(device))[0].data.name,"Rice");
    await write(device,{...item,updated_at:11,data:null});
    await write(cookie,item);
    assert.equal((await list(cookie))[0].data,null);
    const other=await signin("two@example.com");
    assert.deepEqual(await list(other),[]);
    assert.equal((await write(other,item)).status,403);
    await call("/signin",{email:"expire@example.com",token});
    const expired=messages.at(-1).text.split("#login=")[1];
    await db.prepare("UPDATE links SET expires=0").run();
    assert.equal((await call("/verify",{code:expired})).status,403);
    const google=await call("/signin",{google:true,token});
    const state=google.headers.get("set-cookie").split(";")[0];
    assert.equal((await call("/google?code=test&state=bad",null,state)).status,403);
    assert.equal((await call("/google?code=test&state="+state.split("=")[1],null,state)).status,303);
    const meal={token,title:"Rice",description:"One pot.",steps:"Mix. Stir.",ingredients:["Rice 50 g"],kcal:600,protein:20,carb:20,grams:140,diets:["Vegan"]};
    const publish=(data,who=cookie)=>call("/community",{...meal,...data},who);
    for(const bad of ["","https://spam.example","sh!t","Visit spam.com","spam.co.uk","SPAM.XYZ!","www.spam.example","mail@example.test","spam.shop/path","spam.ly"]) assert.equal((await publish({steps:bad},other)).status,400);
    const created=await publish({steps:"Stir well.Serve with 1.5 cups of rice."});
    assert.equal(created.status,201);
    const {id}=await created.json();
    const read=async()=> (await call("/community?id="+id)).json();
    const first=(await read())[0];
    assert.equal(first.tags.length,3);
    assert.equal(first.email,undefined);
    assert.equal((await (await call("/community?q=pot&tag=Vegan")).json()).length,1);
    assert.equal((await (await call("/community?tag=Vegetarian")).json()).length,0);
    const owner={Authorization:"Bearer local-owner"};
    const queuePath="/moderate?queue=ingredients";
    const suggest=(data={},session="",ip="192.0.2.1")=>call("/ingredient-requests",
        {name:"Bean flakes",token,...data},session,{"CF-Connecting-IP":ip});
    const pending=async()=> (await call(queuePath,null,"",owner)).json();
    assert.equal((await suggest({token:"bad"})).status,403);
    for (const invalid of [{name:" "},{notes:"example.com"},{brand:"x".repeat(101)},{url:"javascript:alert(1)"}])
        assert.equal((await suggest(invalid)).status,400);
    assert.equal((await suggest({name:"Vinegar powder"})).status,200);
    assert.equal((await suggest({url:"https://example.org/beans"})).status,200);
    assert.equal((await suggest({name:" BEAN  flakes "},cookie)).status,200);
    assert.equal((await db.prepare("SELECT user_id AS requester FROM ingredient_request_users").first()).requester,me.id);
    assert.equal((await call(queuePath)).status,403);
    const requests=await pending();
    assert.equal(requests.length,2);
    assert.equal(requests[0].request_count,2);
    assert.equal(requests[0].name,"Bean flakes");
    for (const [i,action] of ["added","declined"].entries()) {
        const data={action,id:requests[i].id};
        assert.equal((await call(queuePath,data)).status,403);
        assert.equal((await call(queuePath,data,"",owner)).status,200);
        assert.equal((await call(queuePath,data,"",owner)).status,409);
    }
    assert.deepEqual(await pending(),[]);
    for (let i=0;i<7;i++) assert.equal((await suggest()).status,200);
    assert.equal((await suggest()).status,429);
    for (let i=0;i<9;i++) assert.equal((await suggest({},cookie,"192.0.2.2")).status,200);
    assert.equal((await suggest({},cookie,"192.0.2.3")).status,429);
    const act=(action,extra={})=>call("/moderate",{id,action,...extra},"",owner);
    const report=(who,reason="Spam")=>call("/flag",{id,reason,explanation:"Check this entry",token},who);
    assert.equal((await call("/moderate")).status,403);
    assert.equal((await report("","Unsafe food handling")).status,200);
    assert.equal((await read()).length,1);
    assert.equal((await report(other,"Unsafe food handling")).status,200);
    assert.equal((await read()).length,0);
    const queue=await (await call("/moderate",null,"",owner)).json();
    assert.equal(queue[0].reports.length,2);
    assert.ok(!JSON.stringify(queue).includes("@example.com"));
    await act("publish");
    await report(other);
    await report(other);
    await report(cookie);
    assert.equal((await read()).length,1);
    const third=await signin("three@example.com");
    await report(third);
    assert.equal((await read()).length,0);
    await act("publish");
    const count=messages.length;
    assert.equal((await act("fix",{reasons:["Wrong tags"],note:"Check https://www.fsis.usda.gov/",visible:true})).status,200);
    assert.equal(messages.length,count+1);
    assert.equal(messages.at(-1).to,"one@example.com");
    assert.ok((await (await call("/mine",null,cookie)).json())[0].note);
    assert.equal((await call("/mine",{id,token},other)).status,404);
    assert.ok(messages.at(-1).text.includes("?edit="+id));
    assert.equal((await read()).length,1);
    assert.equal((await call("/edit?id="+id,null,other)).status,404);
    assert.equal((await call("/edit",{id,token,title:"Rice revised"},cookie)).status,200);
    assert.equal((await read()).length,0);
    await act("publish");
    assert.equal((await read())[0].title,"Rice revised");
    const rating={target:"site:power-oatmeal",kind:"rating",stars:5,token};
    const send=(data={},who=cookie)=>call("/feedback",{...rating,...data},who);
    const entries=async(target=rating.target)=>(await (await call("/feedback?target="+target)).json()).entries;
    if (!process.env.TEST_ENABLED) {
        assert.equal(await entries(),undefined);
        assert.equal((await send()).status,404);
    } else {
        assert.equal((await send({},"")).status,401);
        for(const data of [{stars:6},{stars:0},{stars:2.5},{target:"site:fake"},{kind:"comment",text:"www.example.com"}])
            assert.ok((await send(data)).status>=400);
        assert.equal((await send()).status,200);
        assert.equal((await send({stars:3})).status,200);
        assert.deepEqual((await entries()).map(e=>e.stars),[3]);
        const entry=(await entries())[0];
        for (const who of [cookie,other,third]) {
            assert.equal((await call("/flag",{id:entry.id,reason:"Spam",explanation:"Check",token},who)).status,200);
        }
        assert.equal((await entries()).length,0);
        assert.equal((await send()).status,409);
        await act("publish",{id:entry.id});
        assert.equal((await entries()).length,1);
        const target="community:"+id;
        assert.equal((await send({target,kind:"comment",text:"Enjoyed it."},other)).status,200);
        assert.equal((await entries(target))[0].text,"Enjoyed it.");
        assert.equal((await (await call("/community")).json()).length,1);
        await act("hide");
        assert.equal((await call("/feedback?target="+target)).status,404);
    }
    assert.equal((await call("/delete",{token},cookie)).status,200);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM ingredient_request_users").first()).n,0);
    assert.equal(await (await call("/me",null,cookie)).json(),null);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM work").first()).n,0);
    assert.equal((await read()).length,0);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM meals").first()).n,0);
    console.log("API checks passed");
}
test().finally(()=>mf.dispose());
