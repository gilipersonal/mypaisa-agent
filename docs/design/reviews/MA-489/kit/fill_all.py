"""Puts the round's options (../MA-492/kit/options.json), the details pages (kit/all.json) and the tags (kit/list.json) into all.html, between its
two marks. Run from the round's folder."""
import json, pathlib, re

page = pathlib.Path("all.html")
opts = [o for f in ("../MA-492/kit/options.json", "kit/all.json", "kit/list.json") for o in json.loads(pathlib.Path(f).read_text())]
text = json.dumps(opts, ensure_ascii=False).replace("<", "\\u003c")
page.write_text(re.sub(r"/\*OPTIONS\*/.*?/\*END\*/", lambda _: "/*OPTIONS*/" + text + "/*END*/", page.read_text(), flags=re.S))
