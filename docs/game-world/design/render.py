import sys, glob, os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.abspath(__file__)))
files = sys.argv[1:] or sorted(glob.glob("s*.html"))
os.makedirs("png", exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
    for f in files:
        pg.goto("file://" + os.path.abspath(f.split("#")[0]))
        pg.wait_for_timeout(400)
        pg.evaluate("document.fonts.ready")
        if "#clean" in f:
            pg.add_style_tag(content=".note{display:none!important}")
            pg.screenshot(path="png/bg_" + f.split("#")[0].replace(".html", ".png"))
        else:
            pg.screenshot(path="png/" + f.replace(".html", ".png"))
        print("ok", f)
    b.close()
