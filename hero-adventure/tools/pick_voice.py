#!/usr/bin/env python3
"""목소리 고르기 — 일레븐랩스 목소리 모음(Voice Library)에서 한국어 어린 여자 목소리를 찾아 voices.json 에 적는다.

실행: python hero-adventure/tools/pick_voice.py                 # 후보 목록 + 미리 듣기 파일(tools/_raw/voice_pick/*.mp3)
      python hero-adventure/tools/pick_voice.py --use 3         # 3번 후보를 내 목소리에 넣고 voices.json 의 study 로
      python hero-adventure/tools/pick_voice.py --use 1 --speaker study
그다음: python hero-adventure/tools/gen_voices.py --speaker study --respeak
키: gen_voices.py 와 같다(StoryAI/.env 의 ELEVENLABS_API_KEY).
"""
import argparse, json, os, sys
try:
    import requests
except ImportError:
    sys.exit('먼저 설치하세요:  pip install requests')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_voices import env, VDIR, HERE  # noqa: E402

API = 'https://api.elevenlabs.io'
KID = ('child', 'kid', 'girl', 'little', 'toddler', 'cute', '아이', '어린이', '소녀', '여자아이', '유아', '귀여운')


def search(key):
    """한국어 · 여자 · 젊은 목소리. 아이 같은 말(child, girl, 아이 …)이 들어간 것을 앞에 둔다."""
    seen, out = set(), []
    for q in ({'search': 'child'}, {'search': 'girl'}, {}):
        r = requests.get(f'{API}/v1/shared-voices', headers={'xi-api-key': key}, timeout=30,
                         params=dict({'language': 'ko', 'gender': 'female', 'age': 'young', 'page_size': 40}, **q))
        if not r.ok: sys.exit(f'목소리 모음을 못 읽었어요: {r.status_code} {r.text[:200]}')
        for v in r.json().get('voices', []):
            if v['voice_id'] in seen: continue
            seen.add(v['voice_id']); out.append(v)
    kid = lambda v: any(w in f"{v.get('name', '')} {v.get('description', '')} {v.get('descriptive', '')} {v.get('use_case', '')}".lower() for w in KID)
    out.sort(key=lambda v: (not kid(v), -(v.get('cloned_by_count') or 0)))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--use', type=int, help='이 번호의 후보를 쓴다')
    ap.add_argument('--speaker', default='study')
    a = ap.parse_args()
    key = env('ELEVENLABS_API_KEY')
    vs = search(key)
    if not vs: sys.exit('후보가 없어요.')
    pick_dir = os.path.join(HERE, '_raw', 'voice_pick'); os.makedirs(pick_dir, exist_ok=True)
    for i, v in enumerate(vs[:20], 1):
        print(f"{i:2}. {v.get('name', '')[:28]:28} 복제 {v.get('cloned_by_count') or 0:>6}  {(v.get('description') or '')[:60]}")
        if not a.use and v.get('preview_url'):
            p = os.path.join(pick_dir, f'{i:02}_{v["voice_id"]}.mp3')
            if not os.path.exists(p):
                r = requests.get(v['preview_url'], timeout=30)
                if r.ok: open(p, 'wb').write(r.content)
    if not a.use:
        print(f'\n미리 듣기: {pick_dir}\n고르면: python hero-adventure/tools/pick_voice.py --use 번호')
        return
    v = vs[a.use - 1]
    r = requests.post(f"{API}/v1/voices/add/{v['public_owner_id']}/{v['voice_id']}", headers={'xi-api-key': key}, timeout=30,
                      json={'new_name': f"hero-{a.speaker}-{v.get('name', '')[:20]}"})
    if not r.ok and 'already' not in r.text: sys.exit(f'내 목소리에 넣지 못했어요: {r.status_code} {r.text[:200]}')
    vid = (r.json().get('voice_id') if r.ok else None) or v['voice_id']
    p = os.path.join(VDIR, 'voices.json')
    cfg = json.load(open(p, encoding='utf-8'))
    cfg[a.speaker] = [vid]
    json.dump(cfg, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f"{a.speaker} = {v.get('name')} ({vid}) — 이제 python hero-adventure/tools/gen_voices.py --speaker {a.speaker} --respeak")


if __name__ == '__main__':
    main()
