from urllib.parse import parse_qs, urlsplit
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import json,shutil
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    base = f'http://127.0.0.1:{server.server_port}/'
    for width in [1280,390]:
        page = browser.new_page(viewport=dict(width=width,height=850))
        page.set_default_timeout(6000)
        errors, calls, meals = [], [], []
        def handle(route):
            request = route.request
            if request.url.startswith(base):
                return route.continue_()
            if not request.url.startswith('https://meals.feathermeals.com/meals'):
                return route.abort()
            calls.append(request.url)
            if '/check?' in request.url:
                q=parse_qs(urlsplit(request.url).query)
                sample=dict(brand='Test',name='Rice',type='Dinner',id=5,calories=600,grams=120,servings=1)
                brand=q.get('brand')==['Test']
                exact=q.get('gtin')==['12345678905'] or (brand and q.get('name')==['Rice'])
                near=brand and q.get('name')==['Rice stew']
                return route.fulfill(json=dict(existing=sample if exact else None,suggestions=[sample] if near else []))
            if 'offline' in request.url:
                return route.fulfill(status=503,json={})
            if request.method == 'POST':
                if request.url.endswith('/report'):
                    return route.fulfill(json={'ok':True})
                if meals:
                    return route.fulfill(status=409,json=dict(error="That product is already listed",existing=meals[0]))
                meals.append(dict(request.post_data_json,id=1))
                return route.fulfill(status=201,json=meals[0])
            return route.fulfill(json=meals)
        page.route('**/*',handle)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        page.goto(base+'meal-planning.html')
        panel = page.locator('.package-directory').first
        def fits():
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
            assert panel.evaluate('p=>p.scrollWidth <= p.clientWidth+1'), width
        assert not calls
        panel.locator('summary').first.click()
        panel.get_by_text('No meals yet.',exact=False).wait_for()
        panel.get_by_text("Can't find it? Add a meal").click()
        panel.get_by_text('Publish meal').click()
        panel.get_by_text('Enter the brand.').wait_for()
        panel.get_by_text('Close',exact=True).wait_for()
        assert panel.locator('[aria-invalid=true]').count() >= 6
        fits()
        barcode = panel.locator('[name=gtin]')
        barcode.fill('ABC123450000014')
        panel.get_by_text('Use only the numbers under the barcode.').wait_for()
        barcode.fill('036000291453')
        panel.get_by_text("That barcode number",exact=False).wait_for()
        barcode.fill('1234567890')
        panel.get_by_text("That barcode number",exact=False).wait_for()
        for key,value in dict(brand='Sample', name='Pasta', calories=800, grams=160,
                              servings=2,water_ml=350,gtin='0 36000-29145 2').items():
            panel.locator('[name='+key+']').fill(str(value))
        panel.get_by_text('Publish meal').click()
        panel.get_by_text('Published! Your meal is now in the list.',exact=False).wait_for()
        assert meals[0]['protein'] is None
        assert meals[0]['gtin']=='0 36000-29145 2'
        assert panel.locator('.package-row a').count()==0
        search=panel.locator('input[type=search]')
        brand=panel.locator('[name=brand]')
        name=panel.locator('[name=name]')
        publish=panel.get_by_text('Publish meal')
        duplicate=panel.get_by_text('This product is already listed')
        search.fill('12345-678905')
        panel.get_by_text("Can't find it? Add a meal").click()
        duplicate.wait_for()
        assert barcode.input_value()=='12345-678905' and brand.evaluate('e=>e===document.activeElement')
        assert publish.is_disabled()
        fits()
        barcode.fill('')
        barcode.fill('12345678905')
        duplicate.wait_for()
        assert barcode.evaluate('e=>e===document.activeElement')
        barcode.fill('')
        panel.get_by_text('Close',exact=True).click()
        search.fill('Rice')
        panel.get_by_text("Can't find it? Add a meal").click()
        assert name.input_value()=='Rice'
        brand.fill('Test')
        brand.press('Tab')
        duplicate.wait_for()
        assert publish.is_disabled()
        name.fill('Rice stew')
        name.press('Tab')
        panel.get_by_text('Is it one of these?').wait_for()
        assert publish.is_enabled()
        fits()
        for key,value in dict(brand='Another',name='Dinner',calories=800,grams=160,
                              servings=2,water_ml=350,gtin='00036000291452').items():
            panel.locator('[name='+key+']').fill(str(value))
        panel.get_by_text('Publish meal').click()
        panel.get_by_text('That product is already listed').wait_for()
        assert panel.locator('.package-row').count()==1
        panel.get_by_text('Close',exact=True).click()
        search = panel.locator('input[type=search]')
        search.fill('sample')
        panel.get_by_text('1 meal',exact=False).wait_for()
        assert calls[-1].endswith('?q=sample')
        fits()
        page.once('dialog',lambda dialog:dialog.dismiss())
        panel.get_by_text('Report',exact=True).click()
        assert not calls[-1].endswith('/report')
        page.once('dialog',lambda dialog:dialog.accept())
        panel.get_by_text('Report',exact=True).click()
        panel.get_by_text('Reported',exact=True).wait_for()
        assert calls[-1].endswith('/1/report')
        meals.extend(dict(meals[0],id=i,name=f'Test {i}',water_ml=0,protein=0) for i in range(2,9))
        search.fill('test')
        panel.get_by_text('Show more').click()
        assert panel.locator('.package-row').count()==8
        assert '0 ml water' not in panel.locator('.package-row').last.inner_text()
        fits()
        meals.clear()
        search.fill('missing')
        panel.get_by_text('No matches for ‘missing’.',exact=False).wait_for()
        meals.append(dict(brand='Sample',name='Pasta',id=1,calories=800,grams=160,servings=2))
        search.fill('offline')
        panel.get_by_text('directory is unavailable',exact=False).wait_for()
        fits()
        search.fill('Pasta')
        panel.get_by_text('Add to day',exact=True).click()
        assert 'Sample' in page.locator('#days').inner_text()
        assert '800' in page.locator('.meal-stats').first.inner_text()
        fits()
        assert not errors, errors
        page.close()
    browser.close()
server.shutdown()
print('Meal directory passed at 1280 and 390')
