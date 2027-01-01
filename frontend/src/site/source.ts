import { GAME_URL } from './menu'

/**
 * 들어온 경로(광고·영상) 값을 게임까지 그대로 넘긴다.
 * 게임(hero-adventure/game.js 의 srcOf)과 같은 규칙으로 다듬는다: 소문자, [a-z0-9_-], 32자, 30일 보관.
 * 이름 규칙: 인스타 편별 reelN, 유튜브 편별 ytN, 프로필 instagram · youtube. 홈페이지를 거친 링크는 뒤에 -h (링크 쪽에서 붙인다. 여기서는 붙이지 않는다).
 */
const KEY = 'th_src'
const KEEP_MS = 30 * 864e5
/** 로그인하고 돌아온 주소는 들어온 곳이 아니다. */
const LOGIN_HOSTS = ['accounts.google.com', 'accounts.kakao.com', 'kauth.kakao.com', 'nid.naver.com']
const SITES: [RegExp, string][] = [
  [/(^|\.)naver\.com$/, 'naver'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)(kakao\.com|daum\.net)$/, 'kakao'],
]
const clean = (v: string | null) => (v ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32)

function fromReferrer(): string {
  try {
    const host = new URL(document.referrer).hostname
    if (LOGIN_HOSTS.includes(host)) return ''
    return SITES.find(([re]) => re.test(host))?.[1] ?? ''
  } catch {
    return ''
  }
}

function read(): string {
  const q = new URLSearchParams(window.location.search)
  let src = clean(q.get('c')) || clean(q.get('utm_source'))
  try {
    if (!src) {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { v?: string; t?: number } | null
      if (saved?.v && Date.now() - (saved.t ?? 0) < KEEP_MS) return clean(saved.v)
      src = fromReferrer()
    }
    if (src) localStorage.setItem(KEY, JSON.stringify({ v: src, t: Date.now() }))
  } catch {
    // 저장이 막힌 브라우저에서는 이번 방문 동안만 넘긴다.
  }
  return src
}

/** 이번 방문의 경로 이름(없으면 빈 글자). */
export const SOURCE = read()
/** 게임으로 접속하기 단추가 가는 주소. */
export const PLAY_URL = SOURCE ? `${GAME_URL}/?c=${SOURCE}` : `${GAME_URL}/`

/** 본 영상의 편 번호(reel5, yt5-h → 5). 없으면 0. */
export const EPISODE = Number(/^(?:reel|yt)(\d+)(?:-h)?$/.exec(SOURCE)?.[1] ?? 0)
