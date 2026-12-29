"""MA-501: the round's page, options.html, from options.tpl.html, options.json (the order, the two picks, the foot) and each option's own show.json."""

import json
from pathlib import Path

KIT = Path(__file__).resolve().parent
said = json.loads((KIT / "options.json").read_text())
options = []
for o in said["options"]:
    show = json.loads((KIT.parent / o["k"] / "show.json").read_text())
    options.append(o | {"name": show["name"], "lead": show["line"], "best": show["best"], "cost": show["gives"], "press": {p: v["try"] for p, v in show["pages"].items()}})
page = (KIT / "options.tpl.html").read_text()
page = page.replace("/*OPTIONS*/[]", "/*OPTIONS*/" + json.dumps(options, ensure_ascii=False).replace("</", "<\\/"))
page = page.replace('<p class="foot" id="foot"></p>', f'<p class="foot">{said["foot"]}</p>')
(KIT.parent / "options.html").write_text(page)
print(len(page))
