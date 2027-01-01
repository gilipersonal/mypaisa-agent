"""MA-504: builds one of Home's three ideas as live views, in the app's own page, with MA-497's made-up household.

    python3 kit/build.py h1          -> views/h1-home-desk.html, -phone, -iphone

An idea hN owns hN.css, hN.js and hN/*: hN/home.html (everything under the page's header), hN/home.css and hN/home.js (loaded last), hN/parts.json (shared parts in load
order, as paths from this folder: "../MA-497/3a/stuff.js", "../MA-503/kit/things.js", "h1/scene.js"; one that is not there yet is left out).
A view reads its hash: #dark, #calm (Reduce Motion), #flat (no 3D), #play3 (play it again). K.all is {home, assets, debts}: the three documents as the server sends them."""

import importlib.util
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
ROUND, REVIEWS = KIT.parent, KIT.parents[1]
spec = importlib.util.spec_from_file_location("kit_497", REVIEWS / "MA-497/kit/build.py")
was = importlib.util.module_from_spec(spec)
spec.loader.exec_module(was)
was.ROUND = ROUND  # its pages and its data, this round's own files

if __name__ == "__main__":
    for option in sys.argv[1:] or [f"h{n}" for n in (1, 2, 3) if (ROUND / f"h{n}/home.html").is_file()]:
        for device in ("desk", "phone", "iphone"):
            out = was.build(option, "home", device)
            out.write_text(out.read_text().replace('="../kit/', '="../../MA-497/kit/'))
            print(out.relative_to(ROUND))
