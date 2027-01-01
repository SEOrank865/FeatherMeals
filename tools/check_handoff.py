from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,shutil
from xml.etree import ElementTree
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page()
    base=f'http://127.0.0.1:{server.server_port}/'
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    L=page.locator
    def go(name):page.goto(base+name+'.html')
    kit='https://app.kit.com/forms/10414362/subscriptions'
    cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'accept','Access-Control-Allow-Methods':'POST'}
    page.route(kit,lambda r:r.fulfill(status=500,headers=cors,body=''))
    go('index')
    L('.hero a').click()
    assert L('#meal-plan:modal').is_visible()
    L('#meal-plan-email').fill('test@example.invalid')
    L('#meal-plan-signup button').click()
    L('#meal-plan-status').filter(has_text='Signup failed').wait_for()
    assert L('#meal-plan-signup').is_visible()
    page.unroute(kit)
    page.route(kit,lambda r:r.fulfill(status=200,json={'status':'success'},headers=cors))
    L('#meal-plan-signup button').click()
    L('#meal-plan-status').filter(has_text="Your meal plan is on its way to your inbox.").wait_for()
    assert L('#offer-title').inner_text() == "You're in!"
    assert not L('#meal-plan-intro').is_visible() and not L('#meal-plan-signup').is_visible()
    assert L('#meal-plan [download], #meal-plan a[href$=".pdf"]').count()==0
    assert not Path('downloads/feathermeals-pantry-meal-plan.pdf').exists()
    page.keyboard.press('Escape')
    page.unroute(kit)
    go('meal-planning')
    L('footer a[href="#meal-plan"]').click()
    assert L('#meal-plan:modal').is_visible() and L('#meal-plan-signup').is_visible()
    L('#meal-plan button').first.click()
    L('#add-hiker').click()
    L('[name=weight]').last.fill('210')
    page.reload()
    L('#profile-form fieldset').nth(1).wait_for()
    assert L('[name=weight]').last.input_value()=='210'
    expected=page.evaluate("""() => {
        const p=JSON.parse(localStorage.getItem('feathermeals-plan-v1'));
        return p.profile.hikers.reduce((sum,h)=>sum+featherDayNeed(h,p.days[0]).group,0).toLocaleString()
    }""")
    assert expected in L('#days').inner_text()
    L('#profile-form fieldset button').first.click()
    assert L('[name=weight]').input_value()=='210'
    L('.meal-picker input').first.click()
    assert L('.meal-results img').count()>=10
    assert 'NaN' not in L('.meal-results').first.inner_text()
    L('.meal-picker input').first.fill('burrito')
    L('.meal-results button').first.click()
    L('.meal-add button').first.click()
    assert '699' in L('.meal-stats').first.inner_text()
    for slug in ['water-treatment','first-night-dinner','trail-meal-portions','rice-or-instant']:
        page.set_viewport_size(dict(width=375,height=800))
        go('article-'+slug)
        assert L('h1').count()==1 and page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not errors,errors
    print('Passed signup, group math, profile persistence, picker and mobile articles')
    browser.close()
server.shutdown()
