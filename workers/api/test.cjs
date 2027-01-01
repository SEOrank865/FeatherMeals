const {Miniflare,Response}=require("miniflare");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const messages=[];
const mf=new Miniflare({
    modules:true,scriptPath:__dirname+"/worker.js",compatibilityDate:"2025-06-01",
    d1Databases:["DB"],bindings:{TURNSTILE_SECRET:"test",GOOGLE_CLIENT_ID:"test",GOOGLE_SECRET:"test"},
    outboundService:async req=>{
        if(req.url.includes("turnstile")) return Response.json({success:(await req.text()).includes("response=ok"),hostname:"feathermeals.com"});
        if(req.url.includes("oauth2")) return Response.json({access_token:"local"});
        if(req.url.includes("userinfo")) return Response.json({email_verified:true,email:"google@example.com"});
        assert.equal(req.url,"https://api.resend.com/emails");
        messages.push(await req.json());
        return Response.json({});
    }
});
async function test(){
    const db=await mf.getD1Database("DB");
    for(const stmt of fs.readFileSync(__dirname+"/schema.sql","utf8").split(";"))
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
        const browser=sent.headers.get("set-cookie").split(";")[0];
        assert.equal((await call("/verify",{code})).status,403);
        const response=await call("/verify",{code},browser);
        assert.equal(response.status,200);
        assert.equal((await call("/verify",{code},browser)).status,403);
        assert.match(response.headers.get("set-cookie"),/Secure; HttpOnly/);
        return response.headers.get("set-cookie").split(";")[0];
    }
    const cookie=await signin("one@example.com");
    const me=await (await call("/me",null,cookie)).json();
    const slot=crypto.randomUUID();
    const save=await call("/work",{owner:me.id,slot,recipes:[{name:"Rice"}],plan:{days:[]}},cookie);
    assert.equal(save.status,200,await save.text());
    assert.equal((await (await call("/work?slot="+slot,null,cookie)).json()).recipes[0].name,"Rice");
    const other=await signin("two@example.com");
    assert.equal(await (await call("/work?slot="+slot,null,other)).json(),null);
    const google=await call("/signin",{google:true,token});
    const state=google.headers.get("set-cookie").split(";")[0];
    assert.equal((await call("/google?code=test&state=bad",null,state)).status,403);
    assert.equal((await call("/google?code=test&state="+state.split("=")[1],null,state)).status,303);
    assert.equal((await call("/delete",{token},cookie)).status,200);
    assert.equal(await (await call("/me",null,cookie)).json(),null);
    assert.equal((await db.prepare("SELECT count(*) AS n FROM work").first()).n,0);
    console.log("API checks passed");
}
test().finally(()=>mf.dispose());
