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
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    L=page.locator
    def go(name):page.goto(base+name+'.html')
    go('recipe-builder')
    L('#view-raw').click()
    L('#ingredient-search').fill('onion')
    search=L('#ingredient-search')
    search.press('ArrowDown')
    assert L('.suggest-hit').first.evaluate('e=>e===document.activeElement')
    page.keyboard.press('Escape')
    assert L('#ingredient-suggest').is_hidden()
    search.press('ArrowDown')
    page.keyboard.press('Enter')
    assert L('#new-amount').evaluate('e=>e===document.activeElement')
    for width in (1280,1080,780,768,721,390):
        page.set_viewport_size(dict(width=width,height=850))
        boxes=[L(sel).bounding_box() for sel in ['#ingredient-search','#new-amount','#unit-toggle','#add-ingredient']]
        assert 0<=boxes[2]['x']-boxes[1]['x']-boxes[1]['width']<=12
        assert abs(boxes[1]['y']-boxes[2]['y'])<2
        if width>=1080:
            assert max(b['y'] for b in boxes)-min(b['y'] for b in boxes)<2
            assert boxes[0]['width']>=160 and boxes[3]['width']<180
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    L('#add-ingredient').click()
    assert L("#builder-lines select").first.evaluate("e=>parseFloat(getComputedStyle(e).paddingRight)>=36")
    for width in (360,375,390):
        page.set_viewport_size(dict(width=width,height=800))
        assert L('#builder-lines').evaluate('e=>e.scrollWidth<=e.clientWidth')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert 'kcal/oz' in L('#builder-totals').inner_text()
    page.set_viewport_size(dict(width=1280,height=850))
    L('[name=recipe-name]').fill('Soup & crème')
    L('#builder-form [type=submit]').click()
    for action in ['Share recipe','Shopping list','Download JSON']:
        button=L('#saved-recipes').get_by_text(action,exact=True)
        assert button.bounding_box()['height']>=44
    page.get_by_text('Share recipe',exact=True).click()
    assert L('#share-panel').evaluate('e=>e===document.activeElement')
    recipe=L('#share-panel textarea').input_value()
    assert L('.amount-pair #unit-toggle').count()==1
    for button in [L('#backup'),page.get_by_text('Download JSON',exact=True)]:
        with page.expect_download() as out:
            button.click()
        backup=out.value.path().read_bytes()
        assert len(json.loads(backup)['recipes'])==1
    def restore(raw):
        L('#restore').set_input_files(dict(name='saved.json',mimeType='application/json',buffer=raw))
    invalid=json.loads(backup)
    invalid['recipes'][0][3][0][1]=-2
    restore(json.dumps(invalid).encode())
    page.get_by_text('Import failed.',exact=False).wait_for()
    assert L('#saved-recipes .meal-row').count()==1
    restore(backup)
    page.get_by_text('already saved',exact=False).wait_for()
    assert L('#saved-recipes .meal-row').count()==1
    changed=json.loads(backup)
    changed['recipes'][0][1]=2
    restore(json.dumps(changed).encode())
    L('#saved-recipes .meal-row').nth(1).wait_for()
    L('#saved-recipes .meal-row').last.get_by_text('Delete').click()
    go('meal-planning')
    assert 'Elevation loads when you split' in L('#profile').inner_text()
    assert L('#day-0-elevation').input_value()==''
    assert 'Add a route for elevation' in L('#day-0-elevation-hint').inner_text()
    assert L('#add-hiker').inner_text()=='Add a second hiker'
    assert L('#profile-form fieldset').first.get_by_label('Your name (optional)').count()==1
    for width in (390,1080,1280):
        page.set_viewport_size(dict(width=width,height=850))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    L('#add-hiker').click()
    assert L('#add-hiker').inner_text()=='Add a third hiker'
    L('#add-hiker').click()
    assert L('#add-hiker').inner_text()=='Add another hiker'
    L('[name=weight]').last.fill('201')
    L('[name=nickname]').last.fill('Rae')
    L('[name=target]').last.fill('3050')
    L('#trip-date').fill('2026-07-10')
    assert L('select').evaluate_all('els=>els.every(e=>parseFloat(getComputedStyle(e).paddingRight)>=36)')
    page.set_viewport_size(dict(width=1080,height=850))
    assert abs(L('.meal-picker input').first.bounding_box()['y']-L('.meal-add>.btn').first.bounding_box()['y'])<4
    L('.meal-owner').select_option('2')
    assert L('#trip-articles a img').count()==L('#trip-articles a').count()>0
    L('.meal-picker input').first.fill('Soup')
    L('.meal-picker input').first.press('ArrowDown')
    page.keyboard.press('Escape')
    assert L('.meal-results button').count()==0
    L('.meal-picker input').first.press('ArrowDown')
    page.keyboard.press('Enter')
    L('.meal-add button').first.click()
    assert L('#trip-summary progress').count()==5
    assert L('#trip-summary').evaluate("e=>getComputedStyle(e).position")=="sticky"
    L('#share-trip').click()
    trip=L('#share-panel textarea').input_value()
    assert 'weightLb' in trip and 'weightLb' not in recipe
    guest=browser.new_page()
    guest.set_default_timeout(10000)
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
    guest.set_viewport_size({'width':360,'height':800})
    guest.locator('#plan-view').select_option('member')
    assert 'Soup & crème' not in guest.locator('#days').inner_text()
    guest.locator('#member-view').select_option('2')
    visible=guest.locator('#days').inner_text()
    assert all(x in visible for x in ['Rae','Fri, Jul 10','Soup & crème','3,050']),visible
    assert guest.evaluate('document.documentElement.scrollWidth <= innerWidth')
    for fmt in ['csv','pdf']:
        with guest.expect_download() as out:
            guest.locator('#download-plan-'+fmt).click()
        data=out.value.path().read_bytes()
        assert b'Rae' in data and b'3050' in data and (b'2026-07-10' if fmt=='csv' else b'Jul 10') in data
    guest.locator('#add-day').click()
    import csv as csv_reader,io
    with guest.expect_download() as grouped:
        guest.locator('#download-plan-csv').click()
    rows=csv_reader.DictReader(io.StringIO(grouped.value.path().read_text()))
    assert [r['day'] for r in rows if r['meal']=='Day food weight']==['1','2']*3
    from urllib.parse import unquote,quote
    legacy=json.loads(unquote(trip.split('#fm1=')[1]))
    del legacy['start']
    legacy['days'][0][4][0].pop()
    guest.goto(base+'meal-planning.html#fm1='+quote(json.dumps(legacy)))
    guest.once('dialog',lambda d:d.accept())
    guest.get_by_text('Replace my trip and add recipe copies').click()
    assert not guest.locator('#trip-date').input_value()
    assert guest.evaluate('JSON.parse(localStorage.getItem("feathermeals-plan-v1")).days[0].meals[0].member')==0
    guest.goto(base+'recipe-builder.html#fm1=bad')
    guest.get_by_text('Could not open this link').wait_for()
    guest.unroute_all(behavior="wait")
    guest.close()
    assert 'Wonderland Trail' in L('#route-status').inner_text()
    assert L('#trail-map').is_visible()
    def track(xml):
        L('#track').set_input_files(dict(name='trip.gpx',mimeType='application/gpx+xml',buffer=xml.encode()))
    track('<wrong/>')
    page.get_by_text('Route unavailable.',exact=False).wait_for()
    track('<gpx><trk><trkseg><trkpt lat="0" lon="0"><ele>0</ele></trkpt><trkpt lat="0" lon="0.01"><ele>100</ele></trkpt><trkpt lat="0" lon="0.02"><ele>30</ele></trkpt></trkseg></trk></gpx>')
    L('#apply-leg').wait_for()
    L('summary').filter(has_text='Fine-tune').click()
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
            route.fulfill(json={'route':{'main':[{'ways':[{'geometry':{'type':'LineString','coordinates':[[1000,0],[0,0]]}},{"geometry":{"type":"LineString","coordinates":[[2000,0],[1000,0]]}}]}]}})
    page.route('https://hiking.waymarkedtrails.org/**',trail_api)
    L('#trail-search input').fill('Test')
    L('#trail-search button').click()
    L('#matches button').first.click()
    page.get_by_text('Elevation missing.',exact=False).wait_for()
    assert '1.24 mi' in L('#leg').inner_text()
    requests=[]
    def heights(route):
        requests.append(route.request.url)
        from urllib.parse import parse_qs,urlsplit
        count=len(parse_qs(urlsplit(route.request.url).query)['latitude'][0].split(','))
        lng=list(map(float,parse_qs(urlsplit(route.request.url).query)['longitude'][0].split(',')))
        assert lng==sorted(lng) and 11<=count<=21
        route.fulfill(json={'elevation':[100*i/(count-1) for i in range(count)]})
    pending=[]
    page.route('https://api.open-meteo.com/**',lambda r:pending.append(r))
    L('#matches button').first.click()
    L('#route-status').filter(has_text='Loading elevation 1/1').wait_for()
    assert L('#route-tools').is_visible() and float(L('#leg-miles').input_value())==1.24
    page.wait_for_function("()=>document.querySelector('#leg-miles').value")
    assert pending
    pending[0].abort()
    L('#route-status').filter(has_text='lookup failed').wait_for()
    page.unroute('https://api.open-meteo.com/**')
    page.route('https://api.open-meteo.com/**',heights)
    L('#matches button').first.click()
    L('#profile svg').wait_for()
    L('#matches button').first.click()
    L('#profile svg').wait_for()
    assert len(requests)==1
    L('#leg-miles').fill('0.5')
    L('#apply-leg').click()
    assert float(L('#day-0-miles').input_value())==0.5
    assert 0<int(L('#day-0-elevation').input_value())<328
    L('#apply-leg').click()
    assert float(L('#day-1-miles').input_value())==0.74
    assert abs(sum(int(L(f'#day-{i}-elevation').input_value()) for i in range(2))-328)<=1
    # A long route must render before terrain, keep the chosen leg and fit one rate window.
    go('meal-planning')
    page.unroute('https://hiking.waymarkedtrails.org/**')
    page.unroute('https://api.open-meteo.com/**')
    def long_trail(route):
        if 'list/search' in route.request.url:
            route.fulfill(json={'results':[dict(name='Long trail',type='relation',id=2)]})
        else:
            segment=dict(geometry=dict(type='LineString',coordinates=[[0,0],[140000,0]]))
            route.fulfill(json=dict(route=dict(main=[segment])))
    page.route('https://hiking.waymarkedtrails.org/**',long_trail)
    pending.clear()
    page.route('https://api.open-meteo.com/**',lambda r:pending.append(r))
    L('#trail-search input').fill('Long trail')
    L('#trail-search button').click()
    L('#matches button').filter(has_text='Long trail').click()
    from urllib.parse import parse_qs,urlsplit
    total=0
    for part in range(6):
        L('#route-status').filter(has_text=f'Loading elevation {part+1}/6').wait_for()
        if not part:
            assert 'Loading elevation' in L('#profile').inner_text()
            for miles in ['30','10']:
                L('#leg-miles').fill(miles)
                L('#apply-leg').click()
            L('#day-1-elevation').fill('712')
            L('#leg-miles').fill('5')
            L('#leg-miles').press('Tab')
        else:
            assert 'Partial' in L('#profile').inner_text()
        assert pending
        req=pending.pop()
        count=len(parse_qs(urlsplit(req.request.url).query)['latitude'][0].split(','))
        assert 0<count<=100
        req.fulfill(json=dict(elevation=list(range(total,total+count))))
        total+=count
    L('#route-status').filter(has_text='terrain estimate').wait_for()
    saved=page.evaluate('JSON.parse(localStorage.getItem("feathermeals-plan-v1")).days')
    assert 610<saved[0]['elevation']<635 and saved[1]['elevation']==712,saved
    assert total==550 and float(L('#leg-miles').input_value())==5
    assert 'ft gain' in L('#leg').inner_text()
    go('gear')
    assert L('#water a[href*="amazon.com"]').count()==3 and not L('#water a[href*="article-"]').count()
    go('articles')
    assert L('a[href="article-water-treatment.html"]').count()
    articles = sorted(Path('.').glob('article-*.html'))
    assert Path('article-dehydrate-eggs.html') in articles
    for article in articles + [Path('drafts/article-template.html')]:
        go(article.with_suffix('').as_posix())
        assert L('#recipe-feedback').count() == 0, article
    go('chicken-burrito-bowl')
    feedback_on = page.evaluate("typeof SHOW_RECIPE_FEEDBACK !== 'undefined' && SHOW_RECIPE_FEEDBACK")
    if feedback_on:
        assert L('#recipe-feedback').count() == 1
        L('[aria-label="4 stars"]').click()
        L('#recipe-feedback textarea').fill('More lime')
        L('#recipe-feedback button:not([type])').click()
        page.reload()
        assert L('#recipe-feedback textarea').input_value()=='More lime'
        assert L('[aria-label="4 stars"]').get_attribute('aria-pressed')=='true'
    else:
        # Ratings and comments are hidden for launch (SHOW_RECIPE_FEEDBACK = false).
        assert L('#recipe-feedback').count() == 0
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
    page.unroute_all(behavior="wait")
    assert not errors,errors
    print('Share, maps, feedback, pantry and mobile checks passed')
