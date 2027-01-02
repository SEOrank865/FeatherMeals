"""Exercise static pages with deterministic API fixtures and no remote requests."""
import json, shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0), Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
    store={}
    failing=False
    logouts=[]
    def route(r):
        if r.request.url.startswith(base): return r.continue_()
        if r.request.url.endswith("/mine"):
            return r.fulfill(json=[dict(id="test",title="Trail Rice",status="published")])
        if r.request.url.endswith("/me"):
            if logouts: return r.fulfill(content_type="application/json",body="null")
            return r.fulfill(json=dict(id="member",display="Hiker",email="test@example.org"))
        if r.request.url.endswith("/logout"):
            logouts.append(True)
            return r.fulfill(json={"ok":True})
        if r.request.url.endswith("/work"):
            if failing: return r.fulfill(status=503,json={"error":"Offline"})
            for item in r.request.post_data_json["items"]:
                key=item['kind'],item['id']
                if item["updated_at"]>store.get(key,{}).get("updated_at",0):
                    store[key]={k:v for k,v in item.items() if k!="dirty"}
            return r.fulfill(json=list(store.values()))
        r.abort()
    def device(width):
        page=browser.new_page(viewport=dict(width=width,height=900))
        page.set_default_timeout(6000)
        page.route("**/*",route)
        page.on("dialog",lambda d:d.accept())
        page.goto(base+"privacy.html")
        return page
    a,b=device(390),device(1280)
    def sync(page):
        page.goto(base+"account.html")
        page.get_by_text("Your account is up to date.").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        return page.evaluate("JSON.parse(localStorage['feathermeals-custom-recipes-v1'])")
    a.evaluate("""()=>{
        localStorage['feathermeals-plan-v1']=JSON.stringify({days:[{}]});
        localStorage['feathermeals-custom-recipes-v1']=JSON.stringify([{name:"Rice",id:"rice",lines:[]}])
    }""")
    assert sync(a)==sync(b) and len(store)==2
    b.get_by_text("Delete trip").click()
    b.wait_for_function("!localStorage['feathermeals-plan-v1']")
    b.evaluate("""()=>{
        localStorage['feathermeals-custom-recipes-v1']='[]';
        window.dispatchEvent(new Event('fm-save'))
    }""")
    b.wait_for_function("JSON.parse(localStorage['fm-sync-items']).every(i=>!i.dirty && !i.data)")
    assert sync(a)==[]
    assert not a.evaluate("localStorage.getItem('feathermeals-plan-v1')")
    for choice in ("Retry","Sign out anyway"):
        failing=True
        page=device(390)
        page.evaluate("""localStorage['feathermeals-plan-v1']=JSON.stringify({days:[{}]})""")
        page.goto(base+"account.html")
        page.get_by_text("Offline",exact=False).first.wait_for()
        page.locator("#mine").get_by_text("Trail Rice",exact=False).first.wait_for()
        page.locator("#logout").click()
        page.get_by_role("button",name="Cancel").click()
        assert page.evaluate("!!localStorage['feathermeals-plan-v1']") and not logouts
        page.locator("#logout").click()
        page.locator("dialog[open]").wait_for()
        old=len(store)
        failing=choice!="Retry"
        with page.expect_navigation():
            page.get_by_role("button",name=choice,exact=True).click()
        assert logouts.pop() and len(store)==old+(choice=="Retry")
        assert not page.evaluate("localStorage.getItem('feathermeals-plan-v1')")
        page.close()
    browser.close()
server.shutdown()
print("Two-device import, automatic retrieval and deletions passed")
