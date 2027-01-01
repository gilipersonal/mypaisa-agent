"""MA-503: the picked Assets and Debts pages with the new pictures in place of the old things, and the gallery of every picture.

    python3 kit/build.py            -> views/p-assets-desk.html, -phone, -iphone, and the same for debts and gallery
    python3 kit/build.py assets     -> that page alone

Nothing of MA-497's 3a or MA-496's 1d is edited. parts.json lists what is loaded: "before" stands before the page's own script (so that the world finds the new
makers), "after" right after 3a.js, on Assets alone (the picker, the row marks: it reads window.U, which Debts has not), "css" last. A part that is not there yet is left out.
The gallery is gallery.html|css|js, a page of its own in the same shell. A view reads its hash: #dark, #calm, #flat (no 3D), #b-<type> (the second picture of a type)."""

import importlib.util
import json
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, REVIEWS = KIT.parent, KIT.parents[1]
PICKED = {"assets": ("MA-497", "3a"), "debts": ("MA-496", "1d")}


def kit_of(story):
    spec = importlib.util.spec_from_file_location(f"kit_{story[3:]}", REVIEWS / story / "kit/build.py")
    made = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(made)
    return made


def parts(name):
    return [x for x in json.loads((ROUND / "parts.json").read_text())[name] if (ROUND / x).is_file()]


def tags(files):
    return "".join(f'<link rel="stylesheet" href="../{x}">' if x.endswith(".css") else f'<script src="../{x}"></script>' for x in files)


def once(text, old, new):
    assert text.count(old) == 1, (old, text.count(old))
    return text.replace(old, new)


def write(name, text):
    out = ROUND / "views" / name
    out.parent.mkdir(exist_ok=True)
    out.write_text(text)
    print(out.relative_to(ROUND))


def page(name, device):
    story, picked = PICKED[name]
    text = kit_of(story).build(picked, name, device).read_text().replace('="../', f'="../../{story}/').replace(f'data-option="{picked}"', 'data-option="p"')
    shared = f'<script src="../../{story}/{picked}.js"></script>'
    text = once(text, shared, tags(parts("before")) + shared + (tags(parts("after")) if name == "assets" else ""))
    made = '<script src="../../MA-496/1d.js"></script>'  # what makes the links; the round's own pages open, not the last round's
    text = text.replace(made, made + tags(["kit/links.js"]))
    write(f"p-{name}-{device}.html", once(text, "\n<body>", tags(parts("css")) + "\n<body>"))


def gallery(device):
    was = kit_of("MA-497").build("3a", "assets", device).read_text().replace('="../', '="../../MA-497/')
    a = was.index('<div class="rec-page" id="rec"')
    deep, z = 0, a
    import re
    for m in re.finditer(r"<(/?)div\b", was[a:]):
        deep += -1 if m.group(1) else 1
        if deep == 0:
            z = a + m.start()
            break
    z = was.index(">", z) + 1
    text = was[:a] + f'<div class="rec-page" id="rec" data-record="gallery">{(ROUND / "gallery.html").read_text()}</div>' + was[z:]
    for own in ("3a/world.js", "3a/stub.js", "3a/assets.js"):
        text = text.replace(f'<script src="../../MA-497/{own}"></script>', "")
    things = '<script src="../../MA-496/1d/things.js"></script>'
    text = once(text, '<script src="../../MA-497/3a.js"></script>', things + tags(parts("before")) + '<script src="../../MA-497/3a.js"></script>' + tags(parts("after")) + tags(["gallery.js"]))
    write(f"p-gallery-{device}.html", once(text, "\n<body>", tags(["gallery.css"]) + "\n<body>"))


if __name__ == "__main__":
    for name in sys.argv[1:] or ("assets", "debts", "gallery"):
        if name != "gallery" or (ROUND / "gallery.html").is_file():
            for device in ("desk", "phone", "iphone"):
                gallery(device) if name == "gallery" else page(name, device)
