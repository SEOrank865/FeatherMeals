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
    L('#view-raw').click()
    L('#ingredient-search').fill('onion')
    L('#ingredient-suggest li').first.click()
    L('#add-ingredient').click()
    L('[name=recipe-name]').fill('Soup & crème')
    L('#builder-form [type=submit]').click()
    page.get_by_text('Share recipe',exact=True).click()
    recipe=L('#share-panel textarea').input_value()
    go('meal-planning')
    L('#add-hiker').click()
    L('#add-hiker').click()
    L('[name=weight]').last.fill('201')
    L('.meal-picker input').first.fill('Soup')
    L('.meal-results button').filter(has_text='Soup & crème').first.click()
    L('.meal-add button').first.click()
    L('#share-trip').click()
    trip=L('#share-panel textarea').input_value()
    assert 'weightLb' in trip and 'weightLb' not in recipe
    guest=browser.new_page()
    guest.set_default_timeout(4000)
    guest.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    guest.on('pageerror',lambda e:errors.append(str(e)))
    guest.goto(recipe)
    guest.get_by_text('Save recipe copy').wait_for()
    assert guest.locator('#saved-recipes button').count()==0
    guest.get_by_text('Save recipe copy').click()
    guest.goto(base+'meal-planning.html')
    guest.locator('#add-day').click()
    guest.locator('.meal-picker input').nth(1).wait_for()
    guest.goto(trip)
    guest.wait_for_load_state("networkidle")
    accept=guest.get_by_text('Replace my trip and add recipe copies')
    accept.wait_for()
    assert guest.locator('.meal-picker input').count()==2
    guest.once('dialog',lambda d:d.dismiss())
    accept.click()
    assert guest.locator('.meal-picker input').count()==2
    guest.once('dialog',lambda d:d.accept())
    accept.click()
    assert guest.locator('.meal-picker input').count()==1 and guest.locator('#profile-form fieldset').count()==3
    assert guest.locator('[name=weight]').evaluate_all('rows => rows.map(r => r.value)') == ['140','140','201']
    assert 'Soup & crème' in guest.locator('#days').inner_text()
    guest.goto(base+'recipe-builder.html#fm1=bad')
    guest.get_by_text('Could not open this link').wait_for()
    guest.close()
    assert 'Wonderland Trail' in L('#route-status').inner_text()
    assert L('#trail-map').is_visible()
    def track(xml):
        L('#track').set_input_files(dict(name='trip.gpx',mimeType='application/gpx+xml',buffer=xml.encode()))
    track('<wrong/>')
    page.get_by_text('Route unavailable.',exact=False).wait_for()
    track('<gpx><trk><trkseg><trkpt lat="0" lon="0"><ele>0</ele></trkpt><trkpt lat="0" lon="0.01"><ele>100</ele></trkpt><trkpt lat="0" lon="0.02"><ele>30</ele></trkpt></trkseg></trk></gpx>')
    L('#apply-leg').wait_for()
    L('#stop-number').fill('2')
    assert L('#stop-point').input_value()=='1'
    assert '328 ft gain' in L('#leg').inner_text()
    L('#apply-leg').click()
    L('#apply-leg').click()
    days=page.evaluate('JSON.parse(localStorage.getItem("feathermeals-plan-v1")).days')
    assert days[0]['miles']==0.69 and days[0]['elevation']==328 and days[1]['elevation']==0,days
    def trail_api(route):
        if 'list/search' in route.request.url:
            route.fulfill(json={'results':[{'name':'Test trail','type':'relation','id':1}]})
        else:
            route.fulfill(json={'route':{'main':[{'ways':[{'geometry':{'type':'LineString','coordinates':[[0,0],[2000,0]]}}]}]}})
    page.route('https://hiking.waymarkedtrails.org/**',trail_api)
    L('#trail-search input').fill('Test')
    L('#trail-search button').click()
    L('#matches button').first.click()
    page.get_by_text('Elevation missing.',exact=False).wait_for()
    assert '1.24 mi' in L('#leg').inner_text()
    articles = sorted(Path('.').glob('article-*.html'))
    assert Path('article-dehydrate-eggs.html') in articles
    for article in articles + [Path('drafts/article-template.html')]:
        go(article.with_suffix('').as_posix())
        assert L('#recipe-feedback').count() == 0, article
    go('chicken-burrito-bowl')
    assert L('#recipe-feedback').count() == 1
    L('[aria-label="4 stars"]').click()
    L('#recipe-feedback textarea').fill('More lime')
    L('#recipe-feedback button:not([type])').click()
    page.reload()
    assert L('#recipe-feedback textarea').input_value()=='More lime'
    assert L('[aria-label="4 stars"]').get_attribute('aria-pressed')=='true'
    go('pantry')
    page.on('dialog',lambda d:d.accept())
    for key,value in dict(food='Beans, "navy"',batch='A1',made='2024-01-01',expires='2024-01-02',grams='100',storage='Jar').items():
        L('#pantry-form [name='+key+']').fill(value)
    L('#save-batch').click()
    page.reload()
    assert 'Past entered date' in L('#stock').inner_text()
    with page.expect_download() as download:L('#export').click()
    csv=download.value.path().read_bytes()
    page.get_by_text('Remove',exact=True).click()
    def restore():
        L('#import').set_input_files(dict(name='copy.csv',mimeType='text/csv',buffer=csv))
    restore()
    L('#stock article').wait_for()
    assert 'Beans, "navy"' in L('#stock').inner_text()
    restore()
    page.get_by_text('Duplicate ingredient',exact=False).wait_for()
    L('#household button').click()
    L('#household button').click()
    assert 'before drying' in L('#estimate').inner_text() and 'NaN' not in L('#estimate').inner_text()
    page.set_viewport_size({'width':375,'height':780})
    for name in ['pantry','meal-planning','recipe-builder','chicken-burrito-bowl']:
        go(name)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),name
    assert not errors,errors
    print('Share, maps, feedback, pantry and mobile checks passed')
