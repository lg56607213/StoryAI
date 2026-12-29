"""앱 아이콘과 시작 화면을 게임 아이콘(별이 유니콘) 그림으로 만든다.  사용: python make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

here = Path(__file__).parent
res = here / "android/app/src/main/res"
art = Image.open(here.parent / "hero-adventure/assets/icon-512.png").convert("RGB")
paper = art.getpixel((6, 6))  # 그림 가장자리의 크림색


def canvas(w, h, scale):
    """크림색 바탕 가운데에 그림을 놓는다. scale = 짧은 변 대비 그림 크기. 그림 가장자리는 바탕으로 부드럽게 잇는다."""
    side = round(min(w, h) * scale)
    pic = art.resize((side, side), Image.LANCZOS)
    edge = max(2, side // 12)
    fade = Image.new("L", (side, side), 255)
    d = ImageDraw.Draw(fade)
    for i in range(edge):
        d.rectangle((i, i, side - 1 - i, side - 1 - i), outline=round(255 * i / edge))
    img = Image.new("RGB", (w, h), paper)
    img.paste(pic, ((w - side) // 2, (h - side) // 2), fade)
    return img


for dpi, legacy, fg in [("mdpi", 48, 108), ("hdpi", 72, 162), ("xhdpi", 96, 216), ("xxhdpi", 144, 324), ("xxxhdpi", 192, 432)]:
    d = res / f"mipmap-{dpi}"
    big = legacy * 4
    square = canvas(big, big, 1.1).resize((legacy, legacy), Image.LANCZOS)
    square.save(d / "ic_launcher.png")
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big, big), fill=255)
    rnd = square.convert("RGBA")
    rnd.putalpha(mask.resize((legacy, legacy), Image.LANCZOS))
    rnd.save(d / "ic_launcher_round.png")
    canvas(fg, fg, 0.76).save(d / "ic_launcher_foreground.png")  # 가운데 66%가 안전 영역

for splash in res.glob("drawable*/splash.png"):
    w, h = Image.open(splash).size
    canvas(w, h, 0.6).save(splash)

hexc = "#%02X%02X%02X" % paper
(res / "values/ic_launcher_background.xml").write_text(
    f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{hexc}</color>\n</resources>\n', encoding="utf-8")
print("아이콘 완료, 바탕색", hexc)
