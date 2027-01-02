"""Check feedback coverage, or pass --update to wire newly listed recipes."""
from pathlib import Path
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
directory = (root / "recipes.html").read_text()
ids = re.findall(r'href="([a-z0-9-]+)\.html"[^>]*>\s*View Recipe\s*</a>', directory)
assert ids and len(ids)==directory.count("View Recipe")
update = "--update" in sys.argv
scripts = ["account.js","moderation.js","feedback.js"]
for slug in ids:
    path = root / (slug+".html")
    html = path.read_text()
    key = f'data-feedback="site:{slug}"'
    if update and "data-feedback=" not in html:
        html = html.replace("</main>",f'<section hidden class="container fm-panel" {key}></section>\n    </main>')
        tags = "".join(f'<script src="{name}"></script>' for name in scripts if f'src="{name}"' not in html)
        path.write_text(html.replace("</body>",tags+"\n</body>"))
        html = path.read_text()
    assert html.count(key)==1 and all(f'src="{s}"' in html for s in scripts),slug
worker = root / "workers/api/worker.js"
line = "const siteRecipes="+json.dumps(["site:"+slug for slug in ids])+";"
if update:
    worker.write_text(re.sub(r"const siteRecipes=.*?;",line,worker.read_text()))
assert line in worker.read_text(), "Run python tools/feedback_pages.py --update"
