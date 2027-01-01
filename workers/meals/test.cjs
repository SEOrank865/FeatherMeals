const { Miniflare } = require("miniflare");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
require("./barcode.js");
const canonical = "00036000291452";
for (const code of ["036000291452","03600029145","0036000291452",canonical,"0 36000-29145 2"])
    assert.equal(MealBarcode.normalize(code).gtin,canonical);
assert.equal(MealBarcode.normalize("04252614").gtin,"00042100005264");
assert.equal(MealBarcode.normalize("96385074").gtin,"00000096385074");
for (const code of ["036000291453","0360002914","123","96385075"])
    assert.ok(MealBarcode.normalize(code).error);

const mf = new Miniflare({
    modules:true, scriptPath:__dirname+"/worker.js",
    compatibilityDate:"2025-06-01",d1Databases:["DB"],
    bindings:{IP_SECRET:"local-only",OWNER_KEY_SHA256:createHash("sha256").update("owner").digest("hex")}
});
async function test() {
    const db = await mf.getD1Database("DB");
    const ddl = readFileSync(__dirname+"/schema.sql","utf8");
    for (const stmt of ddl.split(/;\n(?=CREATE)/)) await db.prepare(stmt).run();
    const meal = {brand:"Test Brand",name:"Test Pasta",type:"Dinner",calories:800,
        grams:170,water_ml:400,servings:2,gtin:"036000291452"};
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
    for (const invalid of [{calories:-1},{name:"shit"},{brand:"example.com"},{name:"https://spam.example"},{grams:"123"}])
        assert.equal((await call("",{...meal,...invalid})).status,400);
    assert.equal((await call("",meal)).status,201);
    assert.equal((await call("",{...meal,name:" test  PASTA "})).status,409);
    for (const q of ["03600029145","0036000291452","291-452",canonical])
        assert.equal((await (await call("?q="+q)).json())[0].gtin,canonical);
    for (const gtin of [canonical,"03600029145"]) {
        const clash = await call("",{...meal,name:"Different name",gtin},5);
        assert.equal(clash.status,409);
        assert.equal((await clash.json()).existing.id,1);
    }
    assert.equal((await call("",{...meal,gtin:"123456789013"},5)).status,400);
    for (const name of ["Rice","Beans"])
        assert.equal((await call("",{...meal,name,gtin:null},5)).status,201);
    assert.equal((await call("",{...meal,name:"Rice",gtin:null},5)).status,409);
    for (const gtin of ["ABC123450000014","https://spam.example/01234567890","036000291453"]) {
        const bad = await call("",{...meal,gtin},7);
        assert.equal(bad.status,400);
        assert.equal((await bad.json()).error,MealBarcode.normalize(gtin).error);
    }
    const check = async params => (await call("/check?"+new URLSearchParams(params))).json();
    assert.equal((await check({gtin:"03600029145"})).existing.id,1);
    assert.equal((await check({brand:" test  BRAND ",name:" TEST pasta "})).existing.id,1);
    assert.equal((await check({brand:"Test Brand",name:"Pasta Deluxe"})).suggestions[0].id,1);
    assert.equal((await check({brand:"Other",name:"Pasta Deluxe"})).suggestions.length,0);
    const add = (name,gtin) => call("",{...meal,name,gtin},8);
    assert.equal((await add("A","012345678905")).status,201);
    assert.equal((await add("B","12345678905")).status,409);
    assert.equal((await check({gtin:"12345678905"})).existing.name,"A");
    assert.equal((await (await add("C","00000000017")).json()).gtin,"00000000000017");
    assert.equal((await add("D","000000000246")).status,201);
    assert.equal((await add("E","00000000024")).status,409);
    assert.equal((await (await call("?q=00000000024")).json())[0].name,"D");
    const results = async () => (await call("?q=PAsta")).json();
    assert.equal((await results())[0].servings,2);
    assert.equal((await call("/1/hide",{},1,"bad")).status,403);
    for (const ip of [1,1,2]) assert.equal((await call("/1/report",{},ip)).status,200);
    assert.equal((await results()).length,1);
    await call("/1/report",{},3);
    assert.equal((await results()).length,0);
    assert.equal((await check({gtin:canonical})).existing,null);
    assert.equal((await call("/1/delete",{},1,"owner")).status,200);
    const next = await (await call("",meal)).json(); assert.ok(next.id);
    assert.equal((await call("/"+next.id+"/hide",{},1,"owner")).status,200);
    assert.equal((await results()).length,0);
    for (let i=0;i<13;i++) assert.equal((await call("/2/report",{},9)).status,i<12?200:429);
    console.log("Meal Worker and D1 checks passed");
}
test().finally(()=>mf.dispose());
