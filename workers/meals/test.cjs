const { Miniflare } = require("miniflare");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const mf = new Miniflare({
    modules:true, script:readFileSync(__dirname+"/worker.js","utf8"),
    compatibilityDate:"2025-06-01",d1Databases:["DB"],
    bindings:{IP_SECRET:"local-only",OWNER_KEY_SHA256:createHash("sha256").update("owner").digest("hex")}
});
async function test() {
    const db = await mf.getD1Database("DB");
    const ddl = readFileSync(__dirname+"/schema.sql","utf8");
    for (const stmt of ddl.split(/;\n(?=CREATE)/)) await db.prepare(stmt).run();
    const meal = {brand:"Test Brand",name:"Test Pasta",type:"Dinner",calories:800,
        grams:170,water_ml:400,servings:2,source_url:"https://example.org/pasta"};
    const origin = "https://feathermeals.com";
    async function call(path="",body,ip=1,key="",site=origin) {
        return mf.dispatchFetch("http://localhost/meals"+path,{
            method:body?"POST":"GET",headers:{Origin:site,"CF-Connecting-IP":"192.0.2."+ip,
                Authorization:"Bearer "+key,"Content-Type":"application/json"},
            body:JSON.stringify(body)
        });
    }
    assert.equal((await call("",undefined,1,"","https://localhost.example.org")).status,403);
    assert.equal((await call("",undefined,1,"","http://localhost:8000")).headers.get("Access-Control-Allow-Origin"),"http://localhost:8000");
    for (const invalid of [{calories:-1},{name:"shit"},{brand:"example.com"},{source_url:"https://bit.ly/x"},{grams:"123"}])
        assert.equal((await call("",{...meal,...invalid})).status,400);
    assert.equal((await call("",meal)).status,201);
    assert.equal((await call("",{...meal,name:" test  PASTA "})).status,409);
    const results = async () => (await call("?q=PAsta")).json();
    assert.equal((await results())[0].servings,2);
    assert.equal((await call("/1/hide",{},1,"bad")).status,403);
    for (const ip of [1,1,2]) assert.equal((await call("/1/report",{},ip)).status,200);
    assert.equal((await results()).length,1);
    await call("/1/report",{},3);
    assert.equal((await results()).length,0);
    assert.equal((await call("/1/delete",{},1,"owner")).status,200);
    const next = await (await call("",meal)).json(); assert.ok(next.id);
    assert.equal((await call("/"+next.id+"/hide",{},1,"owner")).status,200);
    assert.equal((await results()).length,0);
    for (let i=0;i<13;i++) assert.equal((await call("/2/report",{},9)).status,i<12?200:429);
    console.log("Meal Worker and D1 checks passed");
}
test().finally(()=>mf.dispose());
