#!/usr/bin/env python3
"""성우 목소리 만들기 — assets/voice/lines.json 의 대사를 일레븐랩스로 녹음해 assets/voice/*.mp3 로 저장한다.

준비: node tools/dump_lines.js           (대사 목록. 이름 자리는 '친구'로 읽는다)
      assets/voice/voices.json 에 캐릭터별 목소리 ID (여러 개를 적으면 앞의 것이 안 될 때 다음 것을 쓴다)
      StoryAI/.env 에 ELEVENLABS_API_KEY=...
실행: python hero-adventure/tools/gen_voices.py [--limit 5] [--speaker byeol]
      python hero-adventure/tools/gen_voices.py --budget      (남은 글자 수를 일레븐랩스에 물어, 50자 남기고 그만큼만)
      python hero-adventure/tools/gen_voices.py --max-chars 9000
녹음 차례: lines.json 의 pri (0 기초 한글 소리 → 1 처음 듣는 말·마을 핵심 → 2 이야기 모험 → 3 그 밖). 영어(lang en)는 --with-en 을 줄 때만.
녹음이 있는 대사는 게임이 그 파일을 틀고, 없는 대사는 기기 음성으로 읽는다.
쓴 글자 수는 tools/_raw/voice_usage.jsonl 에 남는다.
"""
import argparse, json, os, sys, time
import concurrent.futures as cf
try:
    import requests
except ImportError:
    sys.exit('먼저 설치하세요:  pip install requests')

HERE = os.path.dirname(os.path.abspath(__file__))
VDIR = os.path.join(os.path.dirname(HERE), 'assets', 'voice')


def key_of(t):
    """game.js 의 vkey 와 똑같은 해시 (UTF-16 단위 djb2-xor, 36진수)."""
    b = t.encode('utf-16-le')
    h = 5381
    for i in range(0, len(b), 2):
        h = (((h * 33) & 0xffffffff) ^ (b[i] | (b[i + 1] << 8))) & 0xffffffff
    s, digits = '', '0123456789abcdefghijklmnopqrstuvwxyz'
    while True:
        h, r = divmod(h, 36); s = digits[r] + s
        if not h: return s


def kof(l):
    """녹음 파일 이름. 단짝의 말은 lines.json 에 key 가 따로 적혀 있다 (단짝마다 목소리가 달라서)."""
    return l.get('key') or key_of(l['text'])


def env(name):
    if os.environ.get(name): return os.environ[name]
    p = os.path.join(os.path.dirname(os.path.dirname(HERE)), '.env')
    if os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            if line.strip().startswith(name + '='):
                v = line.split('=', 1)[1].strip().strip('"\'')
                if v.isascii() and v: return v
    sys.exit(f'{name} 가 없습니다. StoryAI/.env 에 {name}=... 를 넣어 주세요.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int); ap.add_argument('--speaker'); ap.add_argument('--workers', type=int, default=3)
    ap.add_argument('--model', default='eleven_multilingual_v2')
    ap.add_argument('--max-chars', type=int, help='이번에 쓸 글자 수 상한')
    ap.add_argument('--budget', action='store_true', help='남은 글자 수를 물어 50자를 남기고 그만큼만 녹음')
    ap.add_argument('--with-en', action='store_true', help='영어 대사도 녹음(기본은 우리말만)')
    ap.add_argument('--dry', action='store_true', help='무엇을 녹음할지 보여 주기만')
    a = ap.parse_args()
    lines = json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
    voices = json.load(open(os.path.join(VDIR, 'voices.json'), encoding='utf-8'))
    if a.speaker: lines = [l for l in lines if l['speaker'] == a.speaker]
    if not a.with_en: lines = [l for l in lines if l.get('lang') != 'en' and l['speaker'] != 'en']
    todo = [l for l in lines if not os.path.exists(os.path.join(VDIR, kof(l) + '.mp3'))]
    todo.sort(key=lambda l: l.get('pri', 3))  # 안정 정렬: 같은 차례 안에서는 목록 순서 그대로
    left_n, left_c = len(todo), sum(len(l['text']) for l in todo)
    if a.limit: todo = todo[:a.limit]
    api = env('ELEVENLABS_API_KEY')
    cap = a.max_chars
    if a.budget:
        sub = requests.get('https://api.elevenlabs.io/v1/user/subscription', headers={'xi-api-key': api}, timeout=30).json()
        room = int(sub.get('character_limit', 0)) - int(sub.get('character_count', 0)) - 50
        print(f'일레븐랩스 남은 글자 {room + 50}자 (50자 남기고 {max(room, 0)}자까지)')
        cap = room if cap is None else min(cap, room)
    # 일레븐랩스가 실제로 깎는 글자 수(응답의 character-cost)는 우리말에서 글자 수보다 적다 — 지난 기록의 비율(+여유 30%)로 어림한다
    ratio = 1.0
    up = os.path.join(HERE, '_raw', 'voice_usage.jsonl')
    if os.path.exists(up):
        rows = [json.loads(x) for x in open(up, encoding='utf-8') if x.strip()][-400:]
        rows = [r for r in rows if r.get('cost') not in (None, '')]
        if len(rows) >= 50: ratio = min(1.0, 1.3 * sum(int(r['cost']) for r in rows) / max(1, sum(r['chars'] for r in rows)))
    spent = {'c': 0}
    if cap is not None:
        print(f'글자 수 대비 실제 차감 어림 {ratio:.2f}')
        pick, used = [], 0
        for l in todo:  # 차례대로 채우되, 넘치는 줄은 건너뛰고 더 짧은 다음 줄로
            n = len(l['text']) * ratio
            if used + n <= cap: pick.append(l); used += n
        todo = pick
    print(f'남은 대사 {left_n}줄 ({left_c}자) 가운데 이번에 {len(todo)}줄 ({sum(len(l["text"]) for l in todo)}자)')
    if a.dry:
        for l in todo[:40]: print(f'  [{l.get("pri", 3)}] {l["text"][:40]}')
        return
    if not todo: return

    os.makedirs(os.path.join(HERE, '_raw'), exist_ok=True)
    usage = open(os.path.join(HERE, '_raw', 'voice_usage.jsonl'), 'a', encoding='utf-8')

    def rec(l):
        if cap is not None and spent['c'] + len(l['text']) * ratio > cap: return '- 남은 글자가 모자라 다음에'
        vids = voices.get(l['speaker']) or voices.get('default')
        if isinstance(vids, str): vids = [vids]
        if not vids: return f'✗ 목소리 ID 없음({l["speaker"]})'
        body = {'text': l['text'], 'model_id': a.model,
                'voice_settings': {'stability': 0.45, 'similarity_boost': 0.8, 'style': 0.35, 'use_speaker_boost': True, 'speed': 0.92}}
        err = ''
        for vid in vids:
            for t in range(4):
                r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_64',
                                  headers={'xi-api-key': api}, json=body, timeout=90)
                if r.status_code == 429: time.sleep(5 * (t + 1)); continue
                if r.ok:
                    open(os.path.join(VDIR, kof(l) + '.mp3'), 'wb').write(r.content)
                    spent['c'] += int(r.headers.get('character-cost') or len(l['text']))
                    usage.write(json.dumps({'key': kof(l), 'speaker': l['speaker'], 'voice': vid, 'chars': len(l['text']),
                                            'cost': r.headers.get('character-cost')}, ensure_ascii=False) + '\n'); usage.flush()
                    return 'ok' if vid == vids[0] else f'ok(대신 {vid[:6]})'
                err = f'✗ {r.status_code} {r.text[:120]}'; break
            else: err = '✗ 너무 많은 요청'
        return err

    with cf.ThreadPoolExecutor(a.workers) as ex:
        for l, res in zip(todo, ex.map(rec, todo)):
            print(f'  {res}  [{l["speaker"]}] {l["text"][:30]}', flush=True)
    have = {kof(l): f'assets/voice/{kof(l)}.mp3' for l in json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
            if os.path.exists(os.path.join(VDIR, kof(l) + '.mp3'))}
    ip = os.path.join(VDIR, 'index.js')  # 예전 목록에 있던 녹음(지금 목록에서 빠진 대사)도 파일이 있으면 그대로 둔다
    if os.path.exists(ip):
        old = open(ip, encoding='utf-8').read()
        try: prev = json.loads(old[old.index('{'):old.rindex('}') + 1])
        except ValueError: prev = {}
        for k, v in prev.items():
            if k not in have and os.path.exists(os.path.join(os.path.dirname(VDIR), '..', v)): have[k] = v
    open(os.path.join(VDIR, 'index.js'), 'w', encoding='utf-8').write(
        '/* gen_voices.py 가 만든 성우 녹음 목록. 손대지 마세요. */\nwindow.VOICES = ' + json.dumps(have) + ';\n')
    print(f'index.js 에 {len(have)}줄 등록')


if __name__ == '__main__':
    main()
