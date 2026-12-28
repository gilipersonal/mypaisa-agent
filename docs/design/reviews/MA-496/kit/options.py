"""MA-496: the round's page, options.html, from options.tpl.html and options.json (what is said of each option)."""

import json
from pathlib import Path

KIT = Path(__file__).resolve().parent
said = json.loads((KIT / "options.json").read_text())
page = (KIT / "options.tpl.html").read_text()
page = page.replace("/*OPTIONS*/[]", "/*OPTIONS*/" + json.dumps(said["options"], ensure_ascii=False).replace("</", "<\\/"))
page = page.replace('<p class="foot" id="foot"></p>', f'<p class="foot">{said["foot"]}</p>')
(KIT.parent / "options.html").write_text(page)
print(len(page))
