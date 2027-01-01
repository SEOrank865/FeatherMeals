import "./barcode.js";

const fields = "id,brand,name,type,calories,grams,water_ml,servings,protein,gtin,created_at";
const encoder = new TextEncoder();

async function digest(text) {
    const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(text));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
}

function normalize(text) {
    return text.normalize("NFKC").trim().replace(/\s+/gu," ");
}

function validText(value, max) {
    return typeof value === "string" && value.length <= max &&
        /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &'’(),+!#%®™.-]*$/u.test(value) &&
        !/(?:www\b|\.\s*[a-z]{2,}\b|\b(?:fuck\w*|shit\w*|bitch\w*|asshole|cunt|dick|piss)\b)/i.test(value);
}

function validate(data) {
    const {type, calories, grams, water_ml, servings, protein = null, gtin} = data;
    if (typeof data.brand !== "string" || typeof data.name !== "string") return;
    const brand = normalize(data.brand), name = normalize(data.name);
    const range = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
    if (!validText(brand,50) || !validText(name,95) ||
        !["Breakfast","Lunch","Dinner","Snack","Dessert","Other"].includes(type) ||
        !Number.isInteger(calories) || !range(calories,1,10000) ||
        !range(grams,1,2000) || !Number.isInteger(water_ml) || !range(water_ml,0,5000) ||
        !range(servings,0.25,20) || (protein !== null && !range(protein,0,Math.min(grams,500)))) return;
    return {brand,name,type,calories,grams,water_ml,servings,protein,gtin};
}

function identity(brand,name) {
    return (brand+"|"+name).toLowerCase().replace(/’/g,"'");
}

function findVisible(sql,gtin,alternate,key) {
    return sql(`SELECT ${fields} FROM meals WHERE hidden=0
        AND (gtin IN (?,?) OR identity_key=?) ORDER BY (gtin=?) DESC,id LIMIT 1`)
        .bind(gtin,alternate,key,gtin).first();
}

async function checkMeal(sql, params, reply) {
    const {gtin,alternate=null,error} = MealBarcode.normalize(params.get("gtin"));
    if (error) return reply({error,field:"gtin"},400);
    const brand = normalize(params.get("brand") || "");
    const name = normalize(params.get("name") || "");
    const key = validText(brand,50) && validText(name,95) ? identity(brand,name) : null;
    if (!gtin && !key) return reply({existing:null,suggestions:[]});
    const existing = await findVisible(sql,gtin,alternate,key);
    if (existing || !key) return reply({existing,suggestions:[]});

    // Only compare names within this brand. Prefer names containing the full query.
    const [prefix,term] = key.split("|");
    const words = term.match(/[\p{L}\p{N}]{3,}/gu) || [];
    const tokens = [term,...words.slice(0,4)];
    const matches = await sql(`SELECT ${fields} FROM meals WHERE hidden=0
        AND instr(identity_key,?)=1 AND (${tokens.map(()=>"instr(substr(identity_key,instr(identity_key,'|')+1),?)>0").join(" OR ")}
            OR instr(?,substr(identity_key,instr(identity_key,'|')+1))>0)
        ORDER BY instr(identity_key,?)>0 DESC,id DESC LIMIT 3`)
        .bind(prefix+"|",...tokens,term,term).all();
    return reply({existing:null,suggestions:matches.results});
}

async function handle(req, env, reply) {
    const {pathname,searchParams} = new URL(req.url);
    const sql = query => env.DB.prepare(query);
    if (req.method === "OPTIONS") return reply({});
    if (req.method === "GET" && pathname === "/meals/check") return checkMeal(sql,searchParams,reply);
    if (req.method === "GET" && pathname === "/meals") {
        const query = normalize(searchParams.get("q") || "").toLowerCase();
        if (query.length > 150) return reply({error:"Search is too long."},400);
        const digits = query.replace(/[ -]/g,"");
        if (/^\d{5,14}$/.test(digits)) {
            const {gtin=null,alternate=null} = MealBarcode.normalize(digits);
            const matches = await sql(`SELECT ${fields} FROM meals WHERE hidden=0
                AND (gtin IN (?,?) OR substr(gtin,-length(?))=?)
                ORDER BY (gtin=?) DESC,id DESC LIMIT 25`).bind(gtin,alternate,digits,digits,gtin).all();
            return reply(matches.results);
        }
        const rows = await sql(`SELECT ${fields} FROM meals WHERE hidden=0
            AND instr(replace(identity_key,'|',' '),?)>0 ORDER BY id DESC LIMIT 25`).bind(query.replace(/’/g,"'")).all();
        return reply(rows.results);
    }
    const match = /^\/meals\/([1-9]\d{0,14})\/(report|hide|delete)$/.exec(pathname);
    if (req.method !== "POST" || (!match && pathname !== "/meals")) return reply({},404);
    const id = match && Number(match[1]);
    if (match && match[2] !== "report") {
        const auth = req.headers.get("Authorization") || "";
        if (!/^Bearer \S+$/.test(auth) || !/^[a-f0-9]{64}$/.test(env.OWNER_KEY_SHA256 || "") ||
            !crypto.subtle.timingSafeEqual(encoder.encode(await digest(auth.slice(7))),encoder.encode(env.OWNER_KEY_SHA256)))
            return reply({},403);
        await sql(match[2] === "delete" ? "DELETE FROM meals WHERE id=?" :
            "UPDATE meals SET hidden=1 WHERE id=?").bind(id).run();
        return reply({ok:true});
    }
    const ip = req.headers.get("CF-Connecting-IP");
    if (!ip || !env.IP_SECRET) return reply({error:"Contributions offline."},503);
    const actor = await digest(env.IP_SECRET + ":" + ip);
    const hour = Math.floor(Date.now()/3600000);
    const [,limit] = await env.DB.batch([
        sql("DELETE FROM limits_by_hour WHERE hour < ?").bind(hour),
        sql(`INSERT INTO limits_by_hour VALUES(?,?,1) ON CONFLICT(hour,actor)
            DO UPDATE SET hits=hits+1 WHERE hits<12`).bind(actor,hour)
    ]);
    if (!limit.meta.changes) return reply({error:"Hourly limit reached. Try again later."},429);
    if (match) {
        await sql(`INSERT OR IGNORE INTO reports SELECT id,? FROM meals WHERE id=? AND hidden=0`)
            .bind(await digest(actor + ":" + id),id).run();
        return reply({ok:true});
    }
    if (req.headers.get("Content-Type")?.split(";")[0] !== "application/json" ||
        Number(req.headers.get("Content-Length")) > 4096 || !req.body) return reply({},400);
    const reader = req.body.getReader();
    const bytes = new Uint8Array(4096);
    let size = 0;
    while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        if (size + value.length > bytes.length) return reply({},413);
        bytes.set(value,size);
        size += value.length;
    }
    let meal;
    try { meal = validate(JSON.parse(new TextDecoder().decode(bytes.subarray(0,size)))); } catch {}
    if (!meal) return reply({error:"Check the package totals and names."},400);
    const {gtin,alternate=null,error} = MealBarcode.normalize(meal.gtin);
    if (error) return reply({error,field:"gtin"},400);
    meal.gtin = gtin;
    const key = identity(meal.brand,meal.name);
    // Check the alternative and insert atomically, including hidden entries.
    const row = await sql(`INSERT INTO meals(brand,name,type,calories,grams,water_ml,servings,protein,gtin,identity_key)
        SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM meals WHERE gtin=?)
        ON CONFLICT DO NOTHING RETURNING ${fields}`)
        .bind(...Object.values(meal),key,alternate).first();
    if (row) return reply(row,201);
    const existing = await findVisible(sql,gtin,alternate,key);
    if (existing) return reply({error:"That product is already listed",existing},409);
    return reply({error:"That brand and meal are already listed or under review."},409);
}

export default {
    async fetch(req,env) {
        const origin = req.headers.get("Origin");
        const headers = {"Cache-Control":"no-store", Vary:"Origin"};
        if (origin !== null) {
            if (origin !== "https://feathermeals.com" && !/^http(s)?:\/\/localhost(:\d+)?$/.test(origin))
                return new Response(null,{status:403});
            headers["Access-Control-Allow-Origin"] = origin;
            headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
            headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
        }
        const reply = (data,status=200) => Response.json(data,{headers,status});
        try { return await handle(req,env,reply); }
        catch { return reply({error:"Meal directory temporarily unavailable."},503); }
    }
};
