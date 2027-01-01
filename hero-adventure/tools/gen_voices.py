#!/usr/bin/env python3
"""성우 목소리 만들기 — assets/voice/lines.json 의 대사를 일레븐랩스로 녹음해 assets/voice/*.mp3 로 저장한다.

준비: node tools/dump_lines.js           (대사 목록. 이름 자리는 '친구'로 읽는다)
      python tools/mood_lines.py         (대사마다 읽는 감정 → assets/voice/moods.json. 없으면 모두 또박또박 명랑하게)
      assets/voice/voices.json 에 캐릭터별 목소리 ID (여러 개를 적으면 앞의 것이 안 될 때 다음 것을 쓴다)
      StoryAI/.env 에 ELEVENLABS_API_KEY=...
실행: python hero-adventure/tools/gen_voices.py [--limit 5] [--speaker byeol]
      python hero-adventure/tools/gen_voices.py --redo       (옛 모델로 녹음한 것도 지금 세대(GEN)로 다시 — 기초 한글 소리(pri 0)는 그대로)
      python hero-adventure/tools/gen_voices.py --budget     (남은 글자 수를 일레븐랩스에 물어, 50자 남기고 그만큼만)
      python hero-adventure/tools/gen_voices.py --max-chars 9000
      python hero-adventure/tools/gen_voices.py --speaker study --respeak   (목소리를 바꾼 캐릭터를 새 목소리로 다시 — 기초 공부는 여자아이 목소리 'study')
녹음 차례: lines.json 의 pri (0 기초 한글 소리 → 1 처음 듣는 말·마을 핵심 → 2 이야기 모험 → 3 그 밖). 영어(lang en)는 --with-en 을 줄 때만.
말투: 일레븐랩스 v4 는 글 앞에 [sad] 같은 표시를 붙이면 그 감정으로 읽는다. moods.json 의 감정을 TAG 로 바꿔 붙인다.
      5~10세가 듣는 소리이므로 기본은 또박또박·명랑하게(plain·happy), 슬픈 대사는 슬프게(sad), 무서운 대사는 조심스럽게(scared).
녹음이 있는 대사는 게임이 그 파일을 틀고, 없는 대사는 기기 음성으로 읽는다.
어느 세대·감정으로 녹음했는지는 assets/voice/made.json 에, 쓴 글자 수는 tools/_raw/voice_usage.jsonl 에 남는다.
"""
import argparse, json, os, sys, time, threading
import concurrent.futures as cf
try:
    import requests
except ImportError:
    sys.exit('먼저 설치하세요:  pip install requests')

HERE = os.path.dirname(os.path.abspath(__file__))
VDIR = os.path.join(os.path.dirname(HERE), 'assets', 'voice')
GEN = 'v4'  # 녹음 세대. 말투·모델을 크게 바꾸면 올린다 → --redo 가 이 세대가 아닌 녹음을 다시 만들고, index.js 의 주소에 ?v4 를 붙여 옛 파일 캐시를 피한다
# 감정 → 일레븐랩스 v4 말투 표시. plain 은 표시 없이(표시도 글자 수에 들어가 차감된다) 또렷하게
TAG = {'plain': '', 'happy': '[happy]', 'excited': '[excited]', 'sad': '[sad]', 'scared': '[scared]', 'gentle': '[gently]',
       'curious': '[curious]', 'surprised': '[surprised]', 'sleepy': '[sleepy]'}


def mood_of(l, moods):
    """이 대사를 읽는 감정. 짧은 영어(낱말·글자·짧은 문장)에는 말투 표시를 붙이지 않는다 —
    [happy] 를 붙이면 cow 같은 짧은 말은 웃음소리로 읽혀 발음이 안 들린다(2027-01-01 에 101개를 다시 녹음함)."""
    if (l.get('lang') == 'en' or l['speaker'] == 'en') and len(l['text']) <= 40: return 'plain'
    return moods.get(kof(l), 'plain')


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
    root = os.path.dirname(os.path.dirname(HERE))  # 저장소 맨 위. 작업 폴더(worktree)에서 돌릴 때는 옆의 StoryAI/.env 도 본다
    for p in (os.path.join(root, '.env'), os.path.join(os.path.dirname(root), 'StoryAI', '.env')):
        if not os.path.exists(p): continue
        for line in open(p, encoding='utf-8'):
            if line.strip().startswith(name + '='):
                v = line.split('=', 1)[1].strip().strip('"\'')
                if v.isascii() and v: return v
    sys.exit(f'{name} 가 없습니다. StoryAI/.env 에 {name}=... 를 넣어 주세요.')


def load_json(p, default):
    try: return json.load(open(p, encoding='utf-8'))
    except (OSError, ValueError): return default


def settings_for(model):
    """v3·v4 는 stability·similarity 만 본다(style·speed 없음). 0.5 = 자연스럽게, 말투 표시를 잘 따른다."""
    if model.startswith(('eleven_v3', 'eleven_v4')): return {'stability': 0.5, 'similarity_boost': 0.8, 'use_speaker_boost': True}
    return {'stability': 0.45, 'similarity_boost': 0.8, 'style': 0.35, 'use_speaker_boost': True, 'speed': 0.92}


def odd_length(nchars, nbytes):
    """mp3_44100_64 는 64kbps 고정이라 길이 ≈ 바이트×8/64000. 글자 수에 견줘 너무 길거나(헛소리·긴 침묵) 짧으면 다시 받는다."""
    sec = nbytes * 8 / 64000
    return sec > 2.5 + 0.5 * nchars or sec < 0.05 * nchars


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int); ap.add_argument('--speaker'); ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--model', default='eleven_v4')
    ap.add_argument('--max-chars', type=int, help='이번에 쓸 글자 수 상한')
    ap.add_argument('--budget', action='store_true', help='남은 글자 수를 물어 50자를 남기고 그만큼만 녹음')
    ap.add_argument('--redo', action='store_true', help=f'지금 세대({GEN})가 아닌 녹음도 다시 만든다 (pri 0 은 빼고)')
    ap.add_argument('--with-en', action='store_true', help='영어 대사도 녹음(기본은 우리말만)')
    ap.add_argument('--respeak', action='store_true', help='voices.json 에서 목소리를 바꾼 캐릭터의 녹음을 새 목소리로 다시 (예: --speaker study --respeak)')
    ap.add_argument('--dry', action='store_true', help='무엇을 녹음할지 보여 주기만')
    a = ap.parse_args()
    lines = json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
    voices = json.load(open(os.path.join(VDIR, 'voices.json'), encoding='utf-8'))
    moods = load_json(os.path.join(VDIR, 'moods.json'), {})
    made_p = os.path.join(VDIR, 'made.json'); made = load_json(made_p, {})  # key → {g: 세대, m: 감정, v: 목소리}
    if a.speaker: lines = [l for l in lines if l['speaker'] == a.speaker]
    if not a.with_en: lines = [l for l in lines if l.get('lang') != 'en' and l['speaker'] != 'en']
    have = lambda l: os.path.exists(os.path.join(VDIR, kof(l) + '.mp3'))
    stale = lambda l: a.redo and l.get('pri', 3) > 0 and (made.get(kof(l)) or {}).get('g') != GEN
    first = lambda sp: (lambda v: v[0] if isinstance(v, list) and v else v)(voices.get(sp) or voices.get('default'))
    revoice = lambda l: a.respeak and (made.get(kof(l)) or {}).get('v') != first(l['speaker'])  # 지금 정한 목소리로 녹음한 것이 아니면
    todo = [l for l in lines if not have(l) or stale(l) or revoice(l)]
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
    # 일레븐랩스가 실제로 깎는 글자 수(응답의 character-cost)는 우리말에서 글자 수와 다르다(v2 약 0.22배, v4 약 0.45배) — 같은 모델의 지난 기록(+여유 20%)으로 어림한다
    ratio = 0.5 if a.model.startswith(('eleven_v3', 'eleven_v4')) else 0.3
    if a.model.endswith('turbo'): ratio = 0.25
    up = os.path.join(HERE, '_raw', 'voice_usage.jsonl')
    if os.path.exists(up):
        rows = [json.loads(x) for x in open(up, encoding='utf-8') if x.strip()]
        rows = [r for r in rows if r.get('cost') not in (None, '') and r.get('model', 'eleven_multilingual_v2') == a.model][-400:]
        if len(rows) >= 50: ratio = min(1.0, 1.2 * sum(int(r['cost']) for r in rows) / max(1, sum(r.get('sent', r['chars']) for r in rows)))
    sent_len = lambda l: len(l['text']) + len(TAG.get(mood_of(l, moods), '')) + 1
    spent = {'c': 0}
    if cap is not None:
        print(f'글자 수 대비 실제 차감 어림 {ratio:.2f}')
        pick, used = [], 0
        for l in todo:  # 차례대로 채우되, 넘치는 줄은 건너뛰고 더 짧은 다음 줄로
            n = sent_len(l) * ratio
            if used + n <= cap: pick.append(l); used += n
        todo = pick
    print(f'녹음할 대사 {left_n}줄 ({left_c}자) 가운데 이번에 {len(todo)}줄 ({sum(len(l["text"]) for l in todo)}자, 어림 차감 {int(sum(sent_len(l) for l in todo) * ratio):,})')
    if a.dry:
        for l in todo[:40]: print(f'  [{l.get("pri", 3)}] {mood_of(l, moods):9} {l["text"][:40]}')
        return
    if not todo: return

    os.makedirs(os.path.join(HERE, '_raw'), exist_ok=True)
    usage = open(up, 'a', encoding='utf-8')
    lock = threading.Lock()
    v4 = a.model.startswith(('eleven_v3', 'eleven_v4'))

    def save_made():
        with lock: json.dump(made, open(made_p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

    def rec(l):
        if cap is not None and spent['c'] + sent_len(l) * ratio > cap: return '- 남은 글자가 모자라 다음에'
        vids = voices.get(l['speaker']) or voices.get('default')
        if isinstance(vids, str): vids = [vids]
        if not vids: return f'✗ 목소리 ID 없음({l["speaker"]})'
        mood = mood_of(l, moods) if v4 else 'plain'
        tag = TAG.get(mood, '')
        text = f'{tag} {l["text"]}' if tag else l['text']
        body = {'text': text, 'model_id': a.model, 'voice_settings': settings_for(a.model)}
        if v4 and l.get('lang') != 'en' and l['speaker'] != 'en': body['language_code'] = 'ko'  # 영어 성우의 말은 영어로
        err = ''
        for vid in vids:
            for t in range(5):
                r = requests.post(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_64',
                                  headers={'xi-api-key': api}, json=body, timeout=120)
                if r.status_code == 429: time.sleep(5 * (t + 1)); continue
                if r.ok:
                    cost = int(r.headers.get('character-cost') or len(text))
                    with lock: spent['c'] += cost
                    note = ''
                    if odd_length(len(l['text']), len(r.content)) and t < 2: note = '(길이가 이상해 다시)'; continue  # 두 번까지 다시
                    tmp = os.path.join(VDIR, kof(l) + '.tmp')
                    open(tmp, 'wb').write(r.content); os.replace(tmp, os.path.join(VDIR, kof(l) + '.mp3'))  # 다 받은 뒤 바꿔서 옛 파일이 반쯤 깨지지 않게
                    with lock:
                        made[kof(l)] = {'g': GEN if v4 else 'v2', 'm': mood, 'v': vid, **({'r': made[kof(l)].get('r', 0) + 1} if made.get(kof(l), {}).get('g') == GEN else {})}
                        usage.write(json.dumps({'key': kof(l), 'speaker': l['speaker'], 'voice': vid, 'model': a.model, 'mood': mood, 'chars': len(l['text']),
                                                'sent': len(text), 'cost': r.headers.get('character-cost')}, ensure_ascii=False) + '\n'); usage.flush()
                    return ('ok' if vid == vids[0] else f'ok(대신 {vid[:6]})') + note
                if r.status_code in (500, 502, 503, 504): time.sleep(3 * (t + 1)); continue
                err = f'✗ {r.status_code} {r.text[:120]}'; break
            else: err = err or '✗ 너무 많은 요청'
        return err

    n = 0
    try:
        with cf.ThreadPoolExecutor(a.workers) as ex:
            for l, res in zip(todo, ex.map(rec, todo)):
                n += 1
                print(f'  {res}  [{l["speaker"]}/{mood_of(l, moods)}] {l["text"][:30]}', flush=True)
                if n % 100 == 0: save_made(); print(f'  … {n}/{len(todo)} 차감 {spent["c"]:,}', flush=True)
    finally:
        save_made()
    all_lines = json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
    ver = lambda k: ('?' + made[k]['g'] + (f"r{made[k]['r']}" if made[k].get('r') else '')) if made.get(k, {}).get('g') == GEN else ''  # 새 세대 녹음은 주소를 바꿔 옛 캐시를 피한다. 같은 세대에서 다시 녹음한 것은 r(몇 번째)을 더 붙인다
    have = {kof(l): f'assets/voice/{kof(l)}.mp3{ver(kof(l))}' for l in all_lines if os.path.exists(os.path.join(VDIR, kof(l) + '.mp3'))}
    ip = os.path.join(VDIR, 'index.js')  # 예전 목록에 있던 녹음(지금 목록에서 빠진 대사)도 파일이 있으면 그대로 둔다
    if os.path.exists(ip):
        old = open(ip, encoding='utf-8').read()
        try: prev = json.loads(old[old.index('{'):old.rindex('}') + 1])
        except ValueError: prev = {}
        for k, v in prev.items():
            if k not in have and os.path.exists(os.path.join(os.path.dirname(VDIR), '..', v.split('?')[0])): have[k] = v
    open(ip, 'w', encoding='utf-8').write('/* gen_voices.py 가 만든 성우 녹음 목록. 손대지 마세요. */\nwindow.VOICES = ' + json.dumps(have) + ';\n')
    print(f'index.js 에 {len(have)}줄 등록 · 이번 차감 {spent["c"]:,} 크레딧')


if __name__ == '__main__':
    main()
