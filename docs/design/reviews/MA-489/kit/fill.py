"""Puts kit/options.json into options.html, between its two marks. Run from the round's folder."""
import json, re, pathlib
page, opts = pathlib.Path("options.html"), json.loads(pathlib.Path("kit/options.json").read_text())
text = json.dumps(opts, ensure_ascii=False).replace("<", "\\u003c")
page.write_text(re.sub(r"/\*OPTIONS\*/.*?/\*END\*/", lambda _: "/*OPTIONS*/" + text + "/*END*/", page.read_text(), flags=re.S))
