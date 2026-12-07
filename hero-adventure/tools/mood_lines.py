#!/usr/bin/env python3
"""대사마다 읽는 감정 정하기 — assets/voice/lines.json 의 우리말 대사를 Gemini 에 보여 주고
어떤 말투로 읽을지(assets/voice/moods.json) 적어 둔다. gen_voices.py 가 이 감정을 일레븐랩스 v4 의 말투 표시([sad] 같은 것)로 바꿔 녹음한다.

실행: python hero-adventure/tools/mood_lines.py            (아직 감정이 없는 대사만)
      python hero-adventure/tools/mood_lines.py --redo     (모두 다시)
키:   StoryAI/.env 의 GEMINI_API_KEY (gen_assets.py 와 같다)
감정: plain(또박또박 설명) · happy(명랑) · excited(신나서 외침) · sad(슬픔) · scared(무섭거나 걱정) · gentle(다정하게 달램)
      · curious(궁금해서 물음) · surprised(깜짝) · sleepy(졸리고 나른)
"""
import argparse, json, os, sys, time, threading
import concurrent.futures as cf
try:
    import requests
except ImportError:
    sys.exit('먼저 설치하세요:  pip install requests')

HERE = os.path.dirname(os.path.abspath(__file__))
VDIR = os.path.join(os.path.dirname(HERE), 'assets', 'voice')
MOODS = ['plain', 'happy', 'excited', 'sad', 'scared', 'gentle', 'curious', 'surprised', 'sleepy']
URL = 'https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent'
WHO = {'narr': '해설자(어른 선생님)', 'npc': '마을 주민', 'hero': '주인공 아이', 'byeol': '단짝 별이', 'buri': '단짝 부리', 'kkamnyang': '단짝 까망이',
       'pado': '단짝 파도', 'choco': '단짝 초코', 'dog': '강아지', 'rabbit': '토끼', 'turtle': '거북 할아버지', 'squirrel': '다람쥐', 'hen': '암탉', 'tiger': '호랑이'}
PROMPT = """너는 5~10세 어린이 게임의 성우 감독이다. 아래 대사를 한 줄씩 보고, 성우가 어떤 감정으로 읽어야 하는지 하나씩 고른다.
기본은 또박또박하고 명랑하게 읽는 것이다. 감정은 다음 가운데 하나만:
- plain: 차분하고 또렷하게 설명·안내·질문하는 말 (규칙 설명, 안전 지식, 공부 안내, 차례 안내, 낱말·글자 하나)
- happy: 밝고 명랑하게 (인사, 칭찬, 고마움, 기쁜 소식, 신나는 제안)
- excited: 아주 신나서 외치듯 (대단한 성공, 축하, 와!·만세!)
- sad: 슬프고 풀 죽어서 (눈물, 잃어버림, 아픔, 외로움, 미안함, 속상함)
- scared: 겁나거나 걱정스럽게 (위험, 무서움, 다급함, 도와 달라는 말)
- gentle: 다정하고 부드럽게 달래듯 (위로, 괜찮다는 말, 잘 자라는 인사, 고마운 마음을 조용히 전할 때)
- curious: 궁금해하며 (수수께끼를 내거나 무엇일까 하고 묻는 말)
- surprised: 깜짝 놀라서 (어머!, 이게 뭐지?, 뜻밖의 일)
- sleepy: 졸리고 나른하게 (하품, 잠이 와, 밤 인사)
대사가 설명이면 plain 으로 두고, 기쁜 느낌이 분명할 때만 happy·excited 를 쓴다. 말하는 이가 단짝·동물이면 설명보다 happy 쪽으로 기운다.
한 줄에 감정이 섞이면 뒷부분(끝맺음)의 감정을 고른다.
답은 JSON 배열 하나만: [{"i": 번호, "m": "감정"}, ...] 모든 번호를 빠짐없이.

대사:
"""


def env(name):
    if os.environ.get(name): return os.environ[name]
    p = os.path.join(os.path.dirname(os.path.dirname(HERE)), '.env')
    if os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            if line.strip().startswith(name + '='):
                v = line.split('=', 1)[1].strip().strip('"\'')
                if v.isascii() and v: return v
    sys.exit(f'{name} 가 없습니다. StoryAI/.env 에 {name}=... 를 넣어 주세요.')


def key_of(t):
    b = t.encode('utf-16-le'); h = 5381
    for i in range(0, len(b), 2): h = (((h * 33) & 0xffffffff) ^ (b[i] | (b[i + 1] << 8))) & 0xffffffff
    s, digits = '', '0123456789abcdefghijklmnopqrstuvwxyz'
    while True:
        h, r = divmod(h, 36); s = digits[r] + s
        if not h: return s


def kof(l): return l.get('key') or key_of(l['text'])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--redo', action='store_true'); ap.add_argument('--model', default='gemini-3.5-flash')
    ap.add_argument('--batch', type=int, default=80); ap.add_argument('--workers', type=int, default=4); ap.add_argument('--limit', type=int)
    a = ap.parse_args()
    lines = json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
    lines = [l for l in lines if l.get('lang') != 'en' and l['speaker'] != 'en']
    mp = os.path.join(VDIR, 'moods.json')
    moods = json.load(open(mp, encoding='utf-8')) if os.path.exists(mp) and not a.redo else {}
    todo = [l for l in lines if kof(l) not in moods]
    if a.limit: todo = todo[:a.limit]
    print(f'우리말 대사 {len(lines)}줄 가운데 감정을 정할 것 {len(todo)}줄')
    if not todo: return
    api = env('GEMINI_API_KEY')
    batches = [todo[i:i + a.batch] for i in range(0, len(todo), a.batch)]
    lock = threading.Lock(); used = {'in': 0, 'out': 0}

    def ask(batch):
        text = PROMPT + '\n'.join(f'{i + 1}. [{WHO.get(l["speaker"], l["speaker"])}] {l["text"]}' for i, l in enumerate(batch))
        body = {'contents': [{'parts': [{'text': text}]}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0.2}}
        for t in range(5):
            try:
                r = requests.post(URL.format(a.model), headers={'x-goog-api-key': api}, json=body, timeout=180)
                if r.status_code in (429, 500, 502, 503, 504): time.sleep(8 * (t + 1)); continue
                r.raise_for_status()
                j = r.json(); u = j.get('usageMetadata', {})
                out = j['candidates'][0]['content']['parts'][0]['text']
                arr = json.loads(out[out.index('['):out.rindex(']') + 1])
                got = {}
                for it in arr:
                    i, m = int(it.get('i', 0)) - 1, str(it.get('m', '')).strip().lower()
                    if 0 <= i < len(batch) and m in MOODS: got[kof(batch[i])] = m
                if len(got) < len(batch) * 0.9: raise ValueError(f'답이 모자람 {len(got)}/{len(batch)}')
                with lock:
                    moods.update(got); used['in'] += u.get('promptTokenCount', 0); used['out'] += u.get('candidatesTokenCount', 0)
                return len(got)
            except (requests.RequestException, ValueError, KeyError, IndexError) as e:
                err = e; time.sleep(4 * (t + 1))
        return f'✗ {err}'

    done = 0
    with cf.ThreadPoolExecutor(a.workers) as ex:
        for n, res in enumerate(ex.map(ask, batches)):
            done += 1
            print(f'  {done}/{len(batches)} {res}', flush=True)
            if done % 10 == 0:
                with lock: json.dump(moods, open(mp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(moods, open(mp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    cnt = {}
    for l in lines: m = moods.get(kof(l), '?'); cnt[m] = cnt.get(m, 0) + 1
    print('감정별 줄 수', dict(sorted(cnt.items(), key=lambda x: -x[1])))
    print(f'Gemini 토큰: 입력 {used["in"]:,} 출력 {used["out"]:,} ({a.model})')
    miss = [l for l in lines if kof(l) not in moods]
    if miss: print(f'감정을 못 정한 대사 {len(miss)}줄 — 다시 실행하면 그것만 다시 묻는다')


if __name__ == '__main__':
    main()
