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
    const digest = await hash(read("fm")||"");
    const user = await sql("SELECT users.* FROM users JOIN sessions ON sessions.user=users.id WHERE digest=? AND expires>?",digest,epoch()).first();
    if (!post && path==="/me") return json(user);
    requireThat(user,"Sign in to continue.",401);
    if (post && path==="/profile") {
        await challenge(env,body.token);
        requireThat(typeof body.display==="string" && /^[\p{L}\p{N} _'-]{1,40}$/u.test(body.display.trim()),"Use a short name without links.");
        await sql("UPDATE users SET display=? WHERE id=?",body.display.trim(),user.id).run();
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
