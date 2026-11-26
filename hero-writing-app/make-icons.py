"""앱 아이콘과 시작 화면을 별이(유니콘) 그림으로 만든다.  사용: python make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

here = Path(__file__).parent
res = here / "android/app/src/main/res"
art = Image.open(here.parent / "hero-writing/mascots/byeol.jpg").convert("RGB")
paper = art.getpixel((6, 6))  # 그림 가장자리의 크림색

def canvas(w, h, scale):
    """크림색 바탕 가운데에 그림을 놓는다. scale = 짧은 변 대비 그림 크기."""
    side = round(min(w, h) * scale)
    img = Image.new("RGB", (w, h), paper)
    img.paste(art.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2))
    return img

for dpi, legacy, fg in [("mdpi", 48, 108), ("hdpi", 72, 162), ("xhdpi", 96, 216), ("xxhdpi", 144, 324), ("xxxhdpi", 192, 432)]:
    d = res / f"mipmap-{dpi}"
    square = canvas(legacy * 4, legacy * 4, 1.12).resize((legacy, legacy), Image.LANCZOS)
    square.save(d / "ic_launcher.png")
    mask = Image.new("L", (legacy * 4, legacy * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, legacy * 4, legacy * 4), fill=255)
    rnd = square.convert("RGBA")
    rnd.putalpha(mask.resize((legacy, legacy), Image.LANCZOS))
    rnd.save(d / "ic_launcher_round.png")
    canvas(fg, fg, 0.78).save(d / "ic_launcher_foreground.png")  # 가운데 66%가 안전 영역

for splash in res.glob("drawable*/splash.png"):
    w, h = Image.open(splash).size
    canvas(w, h, 0.5).save(splash)

hexc = "#%02X%02X%02X" % paper
(res / "values/ic_launcher_background.xml").write_text(
    f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{hexc}</color>\n</resources>\n', encoding="utf-8")
print("아이콘 완료, 바탕색", hexc)
