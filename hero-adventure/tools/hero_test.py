#!/usr/bin/env python3
"""주인공 시안 — 아이 사진 한 장으로 게임 주인공 그림을 만들어 원본과 나란히 비교한다.

실행: python hero-adventure/tools/hero_test.py 사진.jpg
결과: hero-adventure/assets/test/ 에 hero_side.webp(옆모습, 게임용), hero_front.webp(앞모습), compare.jpg(비교)
키는 gen_assets.py 와 같다(StoryAI/.env 의 GEMINI_API_KEY).
"""
import base64
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_assets as G  # noqa: E402
import requests  # noqa: E402
from PIL import Image  # noqa: E402

STYLE = ('Cute 2D side-scrolling fantasy MMORPG game art, chibi proportions, thick clean dark outlines, soft cel shading, '
         'bright saturated pastel colors, polished hand-painted Korean mobile game style. No text, no letters, no watermark.')
PROMPTS = {
    'hero_side': 'side view facing right, walking pose',
    'hero_front': 'front view, cheerful waving pose',
}


def main():
    if len(sys.argv) < 2 or not os.path.exists(sys.argv[1]):
        sys.exit('사진 파일을 주세요:  python hero_test.py 사진.jpg   (bat 파일 위에 사진을 끌어다 놓아도 됩니다)')
    photo = Image.open(sys.argv[1]).convert('RGB')
    photo.thumbnail((1024, 1024))
    buf = io.BytesIO(); photo.save(buf, 'JPEG', quality=90)
    ref = base64.b64encode(buf.getvalue()).decode()
    key = G.api_key()
    out_dir = os.path.join(G.ASSETS, 'test'); os.makedirs(out_dir, exist_ok=True)
    results = []
    for name, pose in PROMPTS.items():
        prompt = (f'{STYLE} '
                  'Turn the child in the reference photo into the hero character of this kids adventure game. '
                  "Keep the child's face shape, eyes, hairstyle and hair color clearly recognizable, cute chibi proportions with a big head. "
                  f'Wearing a little superhero outfit with a short cape and a star badge. Full body, {pose}.'
                  ' Exactly one character, plain solid flat pure white background, no ground, no shadow, wide margin.')
        body = {'contents': [{'parts': [{'inlineData': {'mimeType': 'image/jpeg', 'data': ref}}, {'text': prompt}]}],
                'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '1:1'}}}
        print(f'  {name} 그리는 중...', flush=True)
        r = requests.post(G.URL.format(G.MODEL), headers={'x-goog-api-key': key}, json=body, timeout=180)
        r.raise_for_status()
        data = next((p.get('inlineData', {}).get('data') for c in r.json().get('candidates', []) for p in c.get('content', {}).get('parts', []) if p.get('inlineData')), None)
        if not data:
            print(f'  ✗ {name}: 그림을 받지 못했어요'); continue
        img = G.cut_white(Image.open(io.BytesIO(base64.b64decode(data))))
        img.thumbnail((512, 512))
        img.save(os.path.join(out_dir, f'{name}.webp'), 'WEBP', quality=90)
        results.append(img)
    # 원본과 나란히
    H = 512
    tiles = [photo.resize((round(photo.width * H / photo.height), H))] + [r.resize((round(r.width * H / r.height), H)) for r in results]
    W = sum(t.width for t in tiles) + 20 * (len(tiles) + 1)
    canvas = Image.new('RGB', (W, H + 40), 'white'); x = 20
    for t in tiles:
        canvas.paste(t, (x, 20), t if t.mode == 'RGBA' else None); x += t.width + 20
    path = os.path.join(out_dir, 'compare.jpg'); canvas.save(path, quality=90)
    print('완료:', path)


if __name__ == '__main__':
    main()
