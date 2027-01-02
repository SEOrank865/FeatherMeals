"""Exercise static pages with deterministic API fixtures and no remote requests."""
import feedback_pages  # Check every recipe and the Worker allowlist.
import json, shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0), Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
meal=dict(id="sample",display="Hiker",title="Trail Rice",description="Test",steps="Stir.",
          kcal=600,protein=21,carb=45,grams=150,ingredients=["Rice"],tags=["High protein"],diets=["Vegan"])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390,1280):
        page=browser.new_page(viewport=dict(width=width,height=900))
        page.set_default_timeout(8000)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        def route(r):
            url=r.request.url
            if url.startswith(base): return r.continue_()
            if "/feedback?" in url: return r.fulfill(json=dict(enabled=enabled,entries=entries))
            if url.startswith("https://api.feathermeals.com/community"): return r.fulfill(json=[meal])
            if url.endswith("/me"): return r.fulfill(body="null",content_type="application/json")
            return r.abort()
        page.route("**/*",route)
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,page.url)
        enabled=False
        entries=[dict(kind="rating",stars=4,id="rating",display="Hiker"),
                 dict(kind="comment",text="a"*400,id="comment",display="Hiker")]
        for path in ("power-oatmeal.html","community.html?id=sample"):
            enabled=False
            page.goto(base+path,wait_until="networkidle")
            assert not page.get_by_text("Ratings and comments").count()
            enabled=True
            page.reload()
            page.get_by_text("4.0 / 5",exact=False).first.wait_for()
            fits()
            page.evaluate("FMAccount.post=async(path,data)=>{window.sent=data}")
            page.get_by_label("Your rating").select_option("3")
            page.get_by_text("Save rating",exact=True).click()
            page.get_by_text("Saved.",exact=True).first.wait_for()
            assert page.evaluate("sent.stars")==3
            page.get_by_label("Your comment").fill("Great!")
            page.get_by_text("Post comment",exact=True).click()
            page.wait_for_function("window.sent.text==='Great!'")
            assert page.get_by_text("Report",exact=True).count()>=2
            fits()
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
print("Feedback layouts, disabled state and posting passed")
