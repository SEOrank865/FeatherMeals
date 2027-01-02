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
    names={r['id']:r['name'] for r in json.loads(Path('data/site-recipes.json').read_text())['recipes']}
    names['dry-test']='Dry test'
    def choose(slug):
        L('.meal-picker input').first.fill(names[slug])
        L('.meal-results button').first.click()
    go('meal-planning')
    for slug,n in [('chicken-burrito-bowl',1),('thanksgiving-casserole',2),('backcountry-wraps',2)]:
        choose(slug)
        L('.meal-add input[type=number]').first.fill(str(n))
        L('.meal-add button').first.click()
    L('#fm-shop').click()
    text=L('#fm-result').inner_text()
    assert 'Chicken breast · 420 g' in text and '°F' not in text,text
    L('#fm-label').click()
    assert '90–120 ml' in L('#fm-result').inner_text()
    for i in range(3):L('.fm-label input').nth(i).fill('2026-12-2'+str(i))
    page.reload()
    L('.meal-row').first.wait_for()
    L('#fm-label').click()
    assert L('.fm-label input').last.input_value()=='2026-12-22'
    def hold(route):
        response=route.fetch()
        catalog=response.json()
        catalog['recipes'][0]['status']='draft'
        route.fulfill(response=response,json=catalog)
    page.route('**/data/site-recipes.json',hold)
    page.reload()
    L('.meal-row').first.wait_for()
    L('#fm-label').click()
    assert L('.fm-label').count()==2 and 'Excluded' in L('#fm-result').inner_text()
    go('chicken-burrito-bowl')
    page.wait_for_load_state('networkidle')
    assert not L('.fm-box details').count()
    page.unroute('**/data/site-recipes.json',hold)
    go('recipe-builder')
    L('#view-raw').click()
    for width in (390, 1280):
        page.set_viewport_size(dict(width=width, height=800))
        for query, expected in [('dried onion','fdc_170002'), ('onion flakes','fdc_170002'), ('tvp','fdc_2671857')]:
            L('#ingredient-search').fill(query)
            assert L('#ingredient-suggest button').first.get_attribute('data-id') == expected
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        for query, top in [
            ('rice', ['White rice', 'Brown rice', 'Instant white rice']),
            ('milk', ['Milk powder', 'Buttermilk powder', 'Low-moisture whole milk mozzarella', 'Coconut milk (canned)']),
            ('oats', ['Oats']),
            ('eggs', ['Egg', 'Powdered egg']),
        ]:
            L('#ingredient-search').fill(query)
            hits = L('#ingredient-suggest strong').all_text_contents()
            assert hits[:len(top)] == top and 'Cheddar' not in hits, hits
            if query == 'milk':
                assert 'Instant mashed potatoes' not in hits, hits
            if query == 'oats':
                assert 'Gatorade orange drink powder' not in hits, hits
        L('#ingredient-search').fill('beans cooked')
        assert 'Cooked great northern beans' in L('#ingredient-suggest strong').all_text_contents()
    L('#ingredient-search').fill('onion')
    L('#ingredient-suggest li').first.click()
    L('#new-amount').fill('100')
    L('#add-ingredient').click()
    L('#fm-shop').click()
    assert '100 g' in L('#fm-result').inner_text(),L('#fm-result').inner_text()
    L('[name=recipe-name]').fill('Onion test')
    L('#builder-form [type=submit]').click()
    L('#saved-recipes').get_by_text('Shopping list').click()
    assert '100 g' in L('#fm-result').inner_text()
    saved = [
        dict(id='dry-test', name='Dry test', servings=1, view='dehydrated',
             lines=[dict(ingredientId=k, grams=10, mode='dry')
                    for k in ['onion','pinto','kidney','chickpeas','refried','white_beans']]),
        dict(id='legacy', name='Legacy', servings=1,
             lines=[dict(ingredientId='onion', grams=100, mode='dry')])
    ]
    page.evaluate('rows => localStorage.setItem("feathermeals-custom-recipes-v1", JSON.stringify(rows))',saved)
    page.reload()
    shop=L('#saved-recipes').get_by_text('Shopping list')
    shop.first.click()
    text=L('#fm-result').inner_text()
    assert 'Onion · 87.24 g' in text and '°F' not in text,text
    for bean in ['Pinto beans','Kidney beans','Chickpeas','White beans (navy)']:
        assert bean+' (cooked, drained weight)' in text,text
    assert 'Refried beans (cooked weight)' in text
    shop.last.click()
    assert 'Onion · 100 g' in L('#fm-result').inner_text()
    go('meal-planning')
    for ref in ['site:trail-mac-cheese','site:quinoa-breakfast-bowl','custom:dry-test']:
        choose(ref.split(':')[1])
        L('.meal-add input[type=number]').first.fill('1')
        L('.meal-add button').first.click()
    L('#fm-shop').click()
    text=L('#fm-result').inner_text()
    for item in ['Macaroni · 240 ml','Quinoa, dry grain (½ cup) · 120 ml','Cheddar','Onion']:
        assert item in text,text
    assert text.count('Onion ·') == 1 and '°F' not in text
    egg=Path('ingredient-egg.html').read_text()
    assert 'Missouri' not in egg and '160°F' in egg and 'I do not recommend dehydrating raw eggs' in egg
    chicken=Path('ingredient-chicken-breast.html').read_text()
    assert '165°F' in chicken and 'freeze-dried' in chicken
    cheese=Path('ingredient-cheddar.html').read_text()
    assert 'Skip home drying' in cheese and 'freeze-dried' in cheese
    for guide in Path('.').glob('how-to-dehydrate-*.html'):
        assert 'For a kitchen test' in guide.read_text()
    go('drying-guide')
    cards=L('section[data-search]')
    guided = {line.split('|')[0] for line in Path('tools/ingredient-notes.txt').read_text().splitlines()}
    guided.update(json.loads(Path('tools/vegetables.json').read_text()))
    assert guided <= {f['id'] for f in json.loads(Path('data/ingredients.json').read_text())['ingredients']}
    assert cards.count() == len(guided)
    assert all(x.inner_text().strip()==x.locator('a').inner_text() for x in cards.all())
    urls=[x.text.split('/')[-1] for x in ElementTree.parse('sitemap.xml').iterfind('.//{*}loc')]
    for link in cards.locator('a').all():
        f=link.get_attribute('href')
        assert Path(f).exists() and urls.count(f)==1,f
    L('#veg').fill('carrot')
    assert L('section[data-search]:visible').count()==1
    for name in ['beef-potato-hash','lentil-curry','chicken-burrito-bowl','backcountry-egg-salad-wrap']:
        go(name)
        L('.fm-box summary').first.click()
        assert L('.fm-box details strong').inner_text().startswith('1 serving ·')
        page.get_by_text('2×',exact=True).click()
        if name=='chicken-burrito-bowl':
            assert '280 g' in L('.fm-box details ul').inner_text()
        assert L('.fm-box details strong').inner_text().startswith('2 servings ·')
    go('recipes')
    L('.recipe-filters input[type=search]').fill('burrito')
    assert L('.recipe-card:visible').count()==1
    assert not errors,errors
    print('Packing, dates, shopping, guide, scaling and filters passed')
