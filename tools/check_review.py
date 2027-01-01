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
    go('recipe-builder')
    for food in ['Tomato','Spinach']:
        L('#ingredient-search').fill(food)
        L('#ingredient-suggest li').first.click()
        L('#add-ingredient').click()
    L('.recipe-table select').first.select_option('raw')
    L('#view-cooked').click()
    assert L('.recipe-table select').first.input_value()=='raw'
    assert L('.recipe-table select').last.input_value()=='dehydrated'
    L('[name=recipe-name]').fill('Mixed forms')
    L('#builder-form [type=submit]').click()
    page.get_by_text('Share recipe',exact=True).click()
    from urllib.parse import unquote
    link=unquote(L('#share-panel textarea').input_value())
    assert 'raw' in link and 'dehydrated' in link
    go('meal-planning')
    L('.meal-picker input').first.fill('tomato')
    L('.meal-results button').filter(has_text='Mixed forms').first.click()
    L('.meal-add button').first.click()
    page.get_by_text('Enter a custom meal').first.click()
    L('.manual-meal input').nth(0).fill('Trail special')
    L('.manual-meal input').nth(1).fill('530')
    L('.manual-meal button').first.click()
    assert 'Weight not entered' in L('.meal-stats').last.inner_text()
    for selector in ['#day-0-balance', '#trip-weight']:
        assert 'excludes meals without a weight' in L(selector).inner_text()
    for fmt in ['csv', 'pdf']:
        with page.expect_download() as export:
            L('#download-plan-'+fmt).click()
        data=export.value.path().read_bytes()
        assert b'Weight not entered' in data and b'excludes meals without a weight' in data
        if fmt=='csv':
            import csv
            rows=list(csv.DictReader(data.decode().splitlines()))
            assert next(row for row in rows if row['meal']=='Trail special')['meal_grams']==''
    L('#share-trip').click()
    link=unquote(L('#share-panel textarea').input_value())
    assert 'Trail special' in link and '530' in link
    page.set_viewport_size({'width':375,'height':800})
    for name in ['index','articles','article-dehydrate-eggs','gear','recipes','drying-guide','ingredient-tomato','meal-planning','recipe-builder','thanksgiving-casserole']:
        go(name)
        if name in ['articles','drying-guide']:
            hero=L('.articles-header,.guide-heading')
            assert 'Playfair Display' in hero.locator('h1').evaluate('(h)=>getComputedStyle(h).fontFamily')
            assert hero.locator('h1').bounding_box()['x']==hero.locator('p').last.bounding_box()['x']
        if name in ['articles','gear']:
            assert L('img[src*="images/pexels-"]').count()>=8
        assert not L('a[href="pantry.html"],a[href="about.html"]').count()
        assert L('.nav-logo img').count()==1
        if name=='recipes':assert not L('#unit-toggle').count()
        if name=='thanksgiving-casserole':
            L('.related-grid img').first.wait_for()
            assert L('.related-grid img').count()==3 and L('#unit-toggle').count()==1
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),name
    go('index')
    assert not L('#emailPopup').is_visible()
    assert L('footer a[href="https://ko-fi.com/feathermeals"]').inner_text()=='Support FeatherMeals on Ko-fi'
    assert L('footer .footer-support p').inner_text()=='FeatherMeals is free to use. If our recipes or planning tools helped your trip, a donation helps support our work and keep the site going.'
    assert L('footer .footer-support a').get_attribute('target')=='_blank'
    assert L('footer .footer-support a').get_attribute('rel')=='noopener'
    for success in (False,True):
        page.route('https://app.kit.com/**',lambda r:r.fulfill(status=200,json={'status':'success'},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'accept','Access-Control-Allow-Methods':'POST'}) if success else r.abort())
        L('#updates-email').fill('test@example.invalid')
        L('#updates button').click()
        L('#updates [role=status]').filter(has_text="You're subscribed! Check your inbox for your free meal plan." if success else 'Signup failed').wait_for()
        assert 'confirm' not in L('#updates [role=status]').inner_text().lower()
        if not success: assert 'subscribed' not in L('#updates').inner_text()
        page.unroute('https://app.kit.com/**')
    assert not errors,errors
    print('Mixed forms, meal search, manual meals, share payloads, navigation and mobile layout passed')
    browser.close()
server.shutdown()
