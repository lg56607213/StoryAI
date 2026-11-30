#!/usr/bin/env python3
"""성우 목소리 만들기 — assets/voice/lines.json 의 대사를 일레븐랩스로 녹음해 assets/voice/*.mp3 로 저장한다.

준비: node tools/dump_lines.js           (대사 목록. 이름 자리는 '히어로'로 읽는다)
      assets/voice/voices.json 에 캐릭터별 목소리 ID (여러 개를 적으면 앞의 것이 안 될 때 다음 것을 쓴다)
      StoryAI/.env 에 ELEVENLABS_API_KEY=...
실행: python hero-adventure/tools/gen_voices.py [--limit 5] [--speaker byeol]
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
    a = ap.parse_args()
    lines = json.load(open(os.path.join(VDIR, 'lines.json'), encoding='utf-8'))
    voices = json.load(open(os.path.join(VDIR, 'voices.json'), encoding='utf-8'))
    if a.speaker: lines = [l for l in lines if l['speaker'] == a.speaker]
    todo = [l for l in lines if not os.path.exists(os.path.join(VDIR, kof(l) + '.mp3'))]
    if a.limit: todo = todo[:a.limit]
    print(f'녹음할 대사 {len(todo)}줄 ({sum(len(l["text"]) for l in todo)}자)')
    api = env('ELEVENLABS_API_KEY')

    os.makedirs(os.path.join(HERE, '_raw'), exist_ok=True)
    usage = open(os.path.join(HERE, '_raw', 'voice_usage.jsonl'), 'a', encoding='utf-8')

    def rec(l):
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
    open(os.path.join(VDIR, 'index.js'), 'w', encoding='utf-8').write(
        '/* gen_voices.py 가 만든 성우 녹음 목록. 손대지 마세요. */\nwindow.VOICES = ' + json.dumps(have) + ';\n')
    print(f'index.js 에 {len(have)}줄 등록')


if __name__ == '__main__':
    main()
