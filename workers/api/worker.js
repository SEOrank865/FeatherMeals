const site = "https://feathermeals.com";
const callback = "https://api.feathermeals.com/google";
const epoch = () => Math.floor(Date.now()/1000);
const uuid = () => crypto.randomUUID();
const cookie = (name,value,seconds) => `__Host-${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seconds}`;
const headers = {
    "Access-Control-Allow-Origin":site, "Access-Control-Allow-Credentials":"true",
    "Access-Control-Allow-Headers":"Content-Type, Authorization",
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Cache-Control":"no-store", "Referrer-Policy":"no-referrer"
};
function json(data, status=200, extra={}) {
    return Response.json(data,{status,headers:{...headers,...extra}});
}
function requireThat(condition, message="Invalid details.", status=400) {
    if (!condition) throw json({error:message},status);
}
async function hash(value) {
    const bytes = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
async function external(env,url,options) {
    const response = await fetch(url,options);
    if (!response.ok) throw json({error:"Service unavailable. Try again later."},503);
    return response.json();
}
async function mail(env,to,subject,text) {
    return external(env,"https://api.resend.com/emails",{
        method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify({from:"hello@feathermeals.com",to,subject,text})
    });
}
async function challenge(env,token) {
    requireThat(env.TURNSTILE_SECRET && typeof token==="string" && token.length<=2048,"Complete the security check.",403);
    const result = await external(env,"https://challenges.cloudflare.com/turnstile/v0/siteverify",{
        method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token})
    });
    requireThat(result.success && result.hostname==="feathermeals.com","Security check failed.",403);
}
async function limit(sql,key,max) {
    const bucket = await hash(key+":"+Math.floor(epoch()/3600));
    await sql("DELETE FROM limits WHERE expires<=?",epoch()).run();
    const hit = await sql("INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<?",bucket,epoch()+3600,max).run();
    requireThat(hit.meta.changes,"Hourly limit reached. Please try later.",429);
}
async function login(sql,email,redirect=false) {
    const id = uuid();
    await sql("INSERT OR IGNORE INTO users(id,email) VALUES(?,?)",id,email).run();
    const user = await sql("SELECT * FROM users WHERE email=?",email).first();
    const token = uuid()+uuid();
    await sql("INSERT INTO sessions VALUES(?,?,?)",await hash(token),user.id,epoch()+2592000).run();
    const session = cookie("fm",token,2592000);
    if (!redirect) return json(user,200,{"Set-Cookie":session});
    const h = new Headers({...headers,Location:site+"/account.html"});
    h.append("Set-Cookie",session);
    h.append("Set-Cookie",cookie("oauth","",0));
    return new Response(null,{status:303,headers:h});
}

function clean(value,max) {
    requireThat(typeof value==="string" && value.trim() && value.length<=max,"Please complete the fields and check lengths.");
    const text=value.normalize("NFKC").trim();
    const compact=text.toLowerCase().replace(/[\u200b-\u200f]/g,"").replace(/[0@$!]/g,c=>({"0":"o","@":"a","$":"s","!":"i"})[c]);
    requireThat(!/(?:https?\s*:|www\s*\.|[\p{L}\d-]+\.(?:com|net|org|io|co|us|uk|info|biz|xyz|app|shop|site|online|ly|me|dev|ai|edu|gov|ca|au|de|fr|eu|in|ru|cn|jp|tv|store|link|tech|pro|top|club|blog|cc|to)\b|@|[<>])/iu.test(text)
        && !/(fuck|shit|bitch|asshole|cunt|dickhead|bastard|pussy|slut|nigg[e3]r)/.test(compact.replace(/[^a-z0-9]/g,"")),
        "Please remove links or offensive language.");
    return text;
}
function recipe(body) {
    const {kcal,protein,carb,grams,ingredients,diets}=body;
    requireThat([kcal,protein,carb,grams].every(n=>Number.isFinite(n)&&n>=0&&n<=10000) && kcal>0 && grams>0);
    requireThat(Array.isArray(ingredients)&&ingredients.length>0&&ingredients.length<=100);
    requireThat(Array.isArray(diets)&&diets.length<=4&&diets.every(d=>["Vegetarian","Vegan","Gluten-free","Dairy-free"].includes(d)));
    const tags=[];
    if (protein>=20) tags.push("High protein");
    if (carb<=20) tags.push("Low carb");
    if (kcal>=600) tags.push("High calorie");
    return {title:clean(body.title,96),description:clean(body.description,300),
        steps:clean(body.steps,4000),ingredients:ingredients.map(i=>clean(i,180)),
        kcal,protein,carb,grams,tags,diets};
}
async function browse(sql,q) {
    const id=q.get("id");
    const search=(q.get("q")||"").trim().slice(0,100);
    const rows=await sql(`SELECT meals.id,content,display FROM meals JOIN users ON author=users.id
        WHERE json_extract(content,'$.kind') IS NULL AND status IN ('published','visible-fixes') AND (? IS NULL OR meals.id=?)
        AND instr(lower(json_extract(content,'$.title','$.description','$.tags','$.diets')),lower(?))>0
        AND (?='' OR EXISTS(SELECT 1 FROM json_each(content,'$.tags') WHERE value=?)
        OR EXISTS(SELECT 1 FROM json_each(content,'$.diets') WHERE value=?))
        ORDER BY created DESC LIMIT 100`,id,id,search,...Array(3).fill(q.get("tag")||"")).all();
    return json(rows.results.map(({id,display,content})=>({id,display,...JSON.parse(content)})));
}

const reasons=["Unsafe food handling","Wrong tags","Spam","Offensive","Other"];
const siteRecipes=["site:chicken-burrito-bowl", "site:thanksgiving-casserole", "site:beef-potato-hash", "site:creamy-mushroom-pasta", "site:thai-peanut-noodles", "site:egg-potato-scramble", "site:lentil-curry", "site:power-oatmeal", "site:coffee-cake", "site:backcountry-egg-salad-wrap", "site:backcountry-wraps", "site:trail-mac-cheese", "site:trail-mix-energy-bites", "site:quinoa-breakfast-bowl", "site:recipe-biscuits-gravy", "site:southwest-zucchini-rice-bowl", "site:ridgeline-smoky-bbq-trail-sauce"];
async function feedback(env,sql,user,body,q,post) {
    if (env.FEEDBACK_ENABLED!=="true") {
        requireThat(!post,"Feedback is disabled.",404);
        return json({enabled:false});
    }
    const target=post?body.target:q.get("target");
    requireThat(typeof target==="string" && target.length<150);
    if (target.startsWith("community:")) {
        requireThat(await sql(`SELECT id FROM meals WHERE id=? AND status IN ('published','visible-fixes')
            AND json_extract(content,'$.kind') IS NULL`,target.slice(10)).first(),"Meal unavailable.",404);
    } else requireThat(siteRecipes.includes(target),"Unknown recipe.",404);
    if (!post) {
        const rows=await sql(`SELECT meals.id,display,content FROM meals JOIN users ON author=users.id
            WHERE status='published' AND json_extract(content,'$.target')=? ORDER BY created DESC`,target).all();
        return json({enabled:true,entries:rows.results.map(({id,display,content})=>({id,display,...JSON.parse(content)}))});
    }
    requireThat(user,"Sign in to continue.",401);
    await challenge(env,body.token);
    await limit(sql,user.id+":feedback",20);
    const {kind,stars}=body;
    const content={kind,target,title:kind+" on "+target};
    if (kind==="rating") {
        requireThat(Number.isInteger(stars) && stars>=1 && stars<=5,"Choose 1 to 5 stars.");
        content.stars=stars;
    } else {
        requireThat(kind==="comment");
        content.text=clean(body.text,1200);
    }
    const result=await sql(`INSERT INTO meals(id,author,content,created) VALUES(?,?,?,?)
        ON CONFLICT DO UPDATE SET content=excluded.content WHERE meals.status='published'`,
        uuid(),user.id,JSON.stringify(content),epoch()).run();
    requireThat(result.meta.changes,"Rating under review.",409);
    return json({ok:true});
}

async function flag(env,sql,user,body,req) {
    await challenge(env,body.token);
    await limit(sql,"report:"+(user?.id || req.headers.get("CF-Connecting-IP")),12);
    const {id,reason,explanation}=body;
    requireThat(reasons.includes(reason) && typeof explanation==="string" && explanation.trim() && explanation.length<=600);
    const result=await env.DB.batch([
        sql(`INSERT INTO flags SELECT id,?,?,?,? FROM meals WHERE id=? AND status IN ('published','visible-fixes')
             ON CONFLICT(target,reporter) DO UPDATE SET reason=excluded.reason,explanation=excluded.explanation`,
             user?.id||null,reason,explanation.trim(),epoch(),id),
        sql(`UPDATE meals SET status='hidden' WHERE id=? AND status IN ('published','visible-fixes')
             AND (?='Unsafe food handling' OR (SELECT count(DISTINCT reporter) FROM flags WHERE target=?)>=3)`,id,user?reason:"",id)
    ]);
    requireThat(result[0].meta.changes,"Entry unavailable.",404);
    return json({ok:true});
}
async function suggestIngredient(env,sql,user,body,req) {
    const optional=(value,max)=>value==null || value==="" ? "" : clean(value,max);
    const name=clean(body.name,100).replace(/\s+/g," ");
    const brand=optional(body.brand,100), notes=optional(body.notes,500);
    const link=body.url ?? "";
    requireThat(typeof link==="string" && link.length<=500);
    let url="";
    if (link) {
        let product;
        try { product=new URL(link); } catch {}
        requireThat(product?.protocol==="https:" && !product.username && !product.password &&
            product.hostname.includes(".") && product.href.length<=500,"Use a full HTTPS product link.");
        // Only the dedicated product field permits a URL. Never fetch it on the server.
        url=product.href;
    }
    await challenge(env,body.token);
    await limit(sql,"ingredient-ip:"+req.headers.get("CF-Connecting-IP"),10);
    if (user) await limit(sql,"ingredient-user:"+user.id,10);
    const writes=[sql(`INSERT INTO ingredient_requests(id,name,normalized,brand,notes,product_url,created)
        VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(normalized) WHERE status='pending' DO UPDATE SET
        request_count=request_count+1,
        brand=coalesce(nullif(brand,''),excluded.brand),
        notes=coalesce(nullif(notes,''),excluded.notes),
        product_url=coalesce(nullif(product_url,''),excluded.product_url)`,
        uuid(),name,name.toLowerCase(),brand,notes,url,epoch())];
    if (user) writes.push(sql(`INSERT OR IGNORE INTO ingredient_request_users(request_id,user_id)
        SELECT id,? FROM ingredient_requests WHERE normalized=? AND status='pending'`,user.id,name.toLowerCase()));
    await env.DB.batch(writes);
    return json({ok:true});
}

async function reviewIngredients(sql,body,post) {
    if (!post) {
        const rows=await sql(`SELECT id,name,brand,notes,product_url,request_count FROM ingredient_requests
            WHERE status='pending' ORDER BY request_count DESC,created,id`).all();
        return json(rows.results);
    }
    requireThat(["added","declined"].includes(body.action) && typeof body.id==="string");
    const result=await sql("UPDATE ingredient_requests SET status=? WHERE id=? AND status='pending'",body.action,body.id).run();
    requireThat(result.meta.changes,"Request already resolved.",409);
    return json({ok:true});
}

async function moderate(env,sql,req,body,post) {
    const auth=req.headers.get("Authorization")||"";
    const enc=new TextEncoder();
    requireThat(/^Bearer \S+$/.test(auth) && /^[a-f0-9]{64}$/.test(env.OWNER_KEY_SHA256||"") &&
        crypto.subtle.timingSafeEqual(enc.encode(await hash(auth.slice(7))),enc.encode(env.OWNER_KEY_SHA256)),"Owner access required.",403);
    if (new URL(req.url).searchParams.get("queue")==="ingredients") return reviewIngredients(sql,body,post);
    if (!post) {
        const rows=await sql(`SELECT m.id,m.status,m.content,u.display,f.reasons,f.note,
            (SELECT json_group_array(json_object('reason',reason,'explanation',explanation)) FROM flags WHERE target=m.id) AS reports
            FROM meals m JOIN users u ON u.id=m.author LEFT JOIN fixes f ON f.target=m.id
            ORDER BY (m.status!='published' OR EXISTS(SELECT 1 FROM flags WHERE target=m.id)) DESC,m.created DESC,m.id LIMIT 25 OFFSET ?`,25*Math.max(0,Number(new URL(req.url).searchParams.get("page"))|0)).all();
        return json(rows.results.map(row=>({...row,content:JSON.parse(row.content),reports:JSON.parse(row.reports)})));
    }
    const {action,id}=body;
    requireThat(typeof id==="string");
    const row=await sql("SELECT status,content,email FROM meals JOIN users ON author=users.id WHERE meals.id=?",id).first();
    requireThat(row,"Entry not found.",404);
    if (action==="delete") await sql("DELETE FROM meals WHERE id=?",id).run();
    else if (action==="hide") await sql("UPDATE meals SET status='hidden' WHERE id=?",id).run();
    else if (action==="publish") {
        await env.DB.batch([sql("DELETE FROM flags WHERE target=?",id),sql("DELETE FROM fixes WHERE target=?",id),
            sql("UPDATE meals SET status='published' WHERE id=?",id)]);
    } else if (action==="fix") {
        requireThat(!JSON.parse(row.content).kind);
        requireThat(Array.isArray(body.reasons)&&body.reasons.length>0&&body.reasons.length<=5&&body.reasons.every(r=>reasons.includes(r)));
        requireThat(typeof body.note==="string" && body.note.trim() && body.note.length<=1000);
        const note=body.note.trim(), why=body.reasons.join(", ");
        const keep=body.visible===true && row.status==="published" && !body.reasons.includes(reasons[0]);
        await env.DB.batch([
            sql("INSERT OR REPLACE INTO fixes VALUES(?,?,?)",id,why,note),
            sql("UPDATE meals SET status=CASE WHEN status='published' AND ? THEN 'visible-fixes' ELSE 'needs-fixes' END WHERE id=?",keep?1:0,id)
        ]);
        await mail(env,row.email,"Please update your FeatherMeals recipe",
            why+"\n"+note+"\nSign in with your creator account, then edit your recipe here:\n"+site+"/community.html?edit="+id);
    } else requireThat(false);
    return json({ok:true});
}
async function editRecipe(env,sql,user,body,q,post) {
    const id=post?body.id:q.get("id");
    const row=await sql("SELECT content,note,reasons FROM meals JOIN fixes ON target=id WHERE id=? AND author=?",id,user.id).first();
    requireThat(row,"No edit request for this account.",404);
    if (!post) return json({meal:JSON.parse(row.content),note:row.note,reasons:row.reasons});
    await challenge(env,body.token);
    await limit(sql,user.id+":edit",10);
    const content=recipe({...JSON.parse(row.content),...body});
    const saved=await sql(`UPDATE meals SET content=?,status='review' WHERE id=? AND author=?
        AND EXISTS(SELECT 1 FROM fixes WHERE target=?)`,JSON.stringify(content),id,user.id,id).run();
    requireThat(saved.meta.changes);
    return json({ok:true});
}

async function route(req,env) {
    const {pathname:path,searchParams:q} = new URL(req.url);
    const sql = (query,...params) => env.DB.prepare(query).bind(...params);
    const cookies = (req.headers.get("Cookie")||"").split(/; */);
    const read = key => cookies.find(c=>c.startsWith("__Host-"+key+"="))?.split("=")[1];
    const post = req.method==="POST";
    if (req.method==="GET" && path==="/google") {
        requireThat(q.get("code") && read("oauth") && read("oauth")===q.get("state"),"Sign-in expired.",403);
        const token = await external(env,"https://oauth2.googleapis.com/token",{
            method:"POST",body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_SECRET,
                redirect_uri:callback,code:q.get("code"),grant_type:"authorization_code"})
        });
        const profile = await external(env,"https://openidconnect.googleapis.com/v1/userinfo",{
            headers:{Authorization:"Bearer "+token.access_token}
        });
        requireThat(profile.email_verified===true && profile.email,"Verify your Google email.",403);
        return login(sql,profile.email.toLowerCase(),true);
    }
    requireThat(req.headers.get("Origin")===site,"Forbidden",403);
    if (req.method==="OPTIONS") return json({});
    requireThat(post || req.method==="GET");
    let body = {};
    if (post) {
        requireThat(req.headers.get("Content-Type")?.split(";")[0]==="application/json");
        requireThat(Number(req.headers.get("Content-Length"))<=1000000,"Request too large.",413);
        const reader=req.body?.getReader();
        requireThat(reader);
        const decoder=new TextDecoder();
        let size=0, text="";
        while (true) {
            const {done,value}=await reader.read();
            if (done) break;
            size+=value.byteLength;
            requireThat(size<=1000000,"Request too large.",413);
            text+=decoder.decode(value,{stream:true});
        }
        try { body = JSON.parse(text+decoder.decode()); } catch { throw json({error:"Invalid JSON"},400); }
        requireThat(body && typeof body==="object");
    }
    if (path==="/config") return json({siteKey:env.TURNSTILE_SITE_KEY});
    if (post && path==="/signin") {
        await challenge(env,body.token);
        await limit(sql,"login:"+req.headers.get("CF-Connecting-IP"),15);
        await sql("DELETE FROM sessions WHERE expires<=?",epoch()).run();
        await sql("DELETE FROM links WHERE expires<=?",epoch()).run();
        if (body.google) {
            const state = uuid();
            const query = new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,state,
                scope:"openid email",response_type:"code",redirect_uri:callback});
            return json({url:"https://accounts.google.com/o/oauth2/v2/auth?"+query},200,{"Set-Cookie":cookie("oauth",state,600)});
        }
        const email = String(body.email||"").trim().toLowerCase();
        requireThat(email.length<=254 && /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(email),"Check your email.");
        await limit(sql,"mail:"+email,4);
        const token = uuid()+uuid();
        await sql("INSERT INTO links VALUES(?,?,?)",await hash(token),email,epoch()+900).run();
        await mail(env,email,"Sign in to FeatherMeals","Open this link on any device within 15 minutes. It works once. Ignore it if you did not request it.\n"+site+"/account.html#login="+token);
        return json({ok:true});
    }
    if (post && path==="/verify") {
        const link = await sql("DELETE FROM links WHERE digest=? AND expires>? RETURNING email",await hash(body.code),epoch()).first();
        requireThat(link,"Expired or used link. Request another.",403);
        return login(sql,link.email);
    }
    if (!post && path==="/community") return browse(sql,q);
    const digest = await hash(read("fm")||"");
    const user = await sql("SELECT users.* FROM users JOIN sessions ON sessions.user=users.id WHERE digest=? AND expires>?",digest,epoch()).first();
    if (!post && path==="/me") return json(user);
    if (post && path==="/ingredient-requests") return suggestIngredient(env,sql,user,body,req);
    if (path==="/moderate") return moderate(env,sql,req,body,post);
    if (path==="/feedback") return feedback(env,sql,user,body,q,post);
    if (post && path==="/flag") return flag(env,sql,user,body,req);
    requireThat(user,"Sign in to continue.",401);
    if (path==="/mine") {
        if (!post) return json((await sql(`SELECT id,status,json_extract(content,'$.title') AS title,note
            FROM meals LEFT JOIN fixes ON target=id WHERE author=? AND json_extract(content,'$.kind') IS NULL
            ORDER BY created DESC`,user.id).all()).results);
        await challenge(env,body.token);
        const removed=await sql("DELETE FROM meals WHERE author=? AND id=?",user.id,body.id).run();
        requireThat(removed.meta.changes,"Meal unavailable.",404);
        return json({ok:true});
    }
    if (path==="/edit") return editRecipe(env,sql,user,body,q,post);
    if (post && path==="/community") {
        await challenge(env,body.token);
        await limit(sql,user.id+":publish",10);
        const content=recipe(body), id=uuid();
        await sql("INSERT INTO meals(id,author,content,created) VALUES(?,?,?,?)",id,user.id,JSON.stringify(content),epoch()).run();
        return json({id},201);
    }
    if (post && path==="/profile") {
        await challenge(env,body.token);
        requireThat(typeof body.display==="string" && /^[\p{L}\p{N} _'-]{1,40}$/u.test(body.display.trim()),"Use a short name without links.");
        await sql("UPDATE users SET display=? WHERE id=?",clean(body.display,40),user.id).run();
        return json({ok:true});
    }
    if (post && ["/logout","/delete"].includes(path)) {
        if (path==="/delete") {
            await challenge(env,body.token);
            await env.DB.batch([sql("DELETE FROM links WHERE email=?",user.email),sql("DELETE FROM users WHERE id=?",user.id)]);
        } else await sql("DELETE FROM sessions WHERE digest=?",digest).run();
        return json({ok:true},200,{"Set-Cookie":cookie("fm","",0)});
    }
    if (path==="/work") {
        if (post) {
            requireThat(body.owner===user.id,"Please reopen your account.",403);
            requireThat(Array.isArray(body.items) && body.items.length<=40);
            await limit(sql,user.id+":sync",600);
            const writes=body.items.map(({kind,id,updated_at,data})=>{
                requireThat(typeof id==="string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id));
                requireThat(Number.isSafeInteger(updated_at) && updated_at>0 && updated_at<=Date.now()+300000);
                requireThat(kind==="trip" || kind==="recipe");
                requireThat(data===null || (kind==="trip" ? Array.isArray(data?.days) :
                    data?.id===id && Array.isArray(data.lines) && typeof data.name==="string"));
                return sql(`INSERT INTO work(user,kind,id,updated_at,data) VALUES(?,?,?,?,?)
                    ON CONFLICT(user,kind,id) DO UPDATE SET updated_at=excluded.updated_at,data=excluded.data
                    WHERE excluded.updated_at>work.updated_at OR
                    (excluded.updated_at=work.updated_at AND excluded.data IS NULL)`,
                    user.id,kind,id,updated_at,data===null?null:JSON.stringify(data));
            });
            if (writes.length) await env.DB.batch(writes);
        }
        const rows=await sql("SELECT kind,id,updated_at,data FROM work WHERE user=? ORDER BY updated_at DESC",user.id).all();
        return json(rows.results.map(row=>({...row,data:JSON.parse(row.data)})));
    }
    throw json({error:"Not found"},404);
}
export default {async fetch(req,env) {
    try { return await route(req,env); }
    catch (err) { return err instanceof Response ? err : json({error:"Temporarily unavailable."},503); }
}};
