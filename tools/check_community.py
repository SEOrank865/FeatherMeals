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
            if url.startswith("https://api.feathermeals.com/community"): return r.fulfill(json=[meal])
            if url.endswith("/me"): return r.fulfill(body="null",content_type="application/json")
            return r.abort()
        page.route("**/*",route)
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,page.url)
        page.goto(base+"account.html")
        page.locator("#magic").wait_for()
        fits()
        page.goto(base+"recipe-builder.html")
        page.check("#share-community")
        page.locator("#share-fields").wait_for()
        fits()
        page.get_by_text("Browse community meals").click()
        page.locator(".fm-community").first.wait_for()
        assert page.locator("#our-meals").is_hidden()
        fits()
        page.get_by_text("Trail Rice",exact=True).first.click()
        page.get_by_text("Stir.",exact=True).wait_for()
        fits()
        page.get_by_text("Use in Trip Planner").click()
        page.locator(".fm-community button").first.click()
        page.get_by_text("Community · Trail Rice",exact=False).first.wait_for()
        fits()
        for selector in ("#fm-shop","#fm-label"):
            page.locator(selector).click()
            result=page.locator("#fm-result").inner_text()
            assert "not tested or reviewed" in result and "community.html?id=sample" in result,(selector,result)
            fits()
        with page.expect_download() as download:
            page.click("#download-plan-csv")
        csv=download.value.path().read_text()
        assert all(t in csv for t in ["Rice","Stir.","Vegan","community.html?id=sample","not tested or reviewed"])
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
print("Community layouts and trip copy passed")
