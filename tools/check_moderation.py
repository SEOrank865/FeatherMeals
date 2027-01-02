from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=ThreadingHTTPServer(('127.0.0.1',0), Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
meal=dict(id="test",display="Hiker",title="Trail Rice",description="Test",steps="Stir.",
          kcal=600,protein=21,carb=45,grams=150,ingredients=["Rice"],tags=["High protein"],diets=["Vegan"])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
    page=browser.new_page()
    page.set_default_timeout(8000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        url=r.request.url
        if url.startswith(base): return r.continue_()
        if '/stats?' in url: return r.fulfill(json=dict(rows=[]))
        if url.endswith('/moderate?queue=ingredients'):
            assert r.request.headers['authorization']=='Bearer test'
            return r.fulfill(json=[dict(id='request',name='Bean flakes',request_count=3)])
        if url.endswith('/moderate'):
            assert r.request.headers['authorization']=='Bearer test'
            return r.fulfill(json=[dict(id='test',status='hidden',content=meal,display='Hiker',
                   reports=[dict(reason='Spam',explanation='Test report')])])
        if '/edit?' in url: return r.fulfill(json=dict(meal=meal,note="Fix tags",reasons="Wrong tags"))
        return r.abort()
    page.route("**/*",route)
    page.goto(base+"community.html?edit=test")
    page.get_by_text('Submit for review').wait_for()
    assert page.locator('[name=title]').input_value()=='Trail Rice'
    page.goto(base+str(next(Path('.').glob('fm-dash-*/index.html'))))
    page.fill('#key-input','test')
    page.press('#key-input','Enter')
    page.locator('#owner-review summary').click()
    page.get_by_text('Request fixes').wait_for()
    assert 'Test report' in page.locator('#owner-review').inner_text()
    page.get_by_text("Bean flakes × 3").wait_for()
    for width in (390,1280):
        page.set_viewport_size(dict(width=width,height=800))
        page.goto(base+"recipe-builder.html")
        page.evaluate("() => { FMAccount.post=async (path,data)=>{window.sent=[path,data.name]} }")
        page.locator("#ingredient-search").fill("Bean flakes")
        page.get_by_text("Can't find it? Suggest an ingredient").click()
        form=page.locator("#ingredient-request")
        assert form.locator("[name=name]").input_value()=="Bean flakes"
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        form.get_by_text("Send suggestion").click()
        form.get_by_text("Thanks, we'll look into adding it.").wait_for()
        assert page.evaluate("window.sent")==["/ingredient-requests","Bean flakes"]
        form.get_by_text("Close").click()
        page.locator("#suggest-ingredient").click()
        assert form.is_visible()
        bounds=form.bounding_box()
        assert abs(bounds["x"]*2+bounds["width"]-width)<=2, bounds
        assert abs(bounds["y"]*2+bounds["height"]-800)<=2, bounds
        assert form.evaluate("el=>parseFloat(getComputedStyle(el).paddingLeft)>=16")
        page.evaluate("() => { FMAccount.post=()=>new Promise(resolve=>window.finish=resolve) }")
        form.get_by_text("Send suggestion").click()
        form.get_by_text("Close").click()
        page.locator("#suggest-ingredient").click()
        form.locator("[name=name]").fill("Vinegar powder")
        page.evaluate("window.finish()")
        assert form.locator("[name=name]").input_value()=="Vinegar powder"
        assert form.locator("[role=status]").inner_text()==""
        assert form.get_by_text("Send suggestion").is_enabled()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Owner review and creator edit passed')
