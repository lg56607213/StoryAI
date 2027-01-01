// 게임에 어디서 들어왔는지(링크 이름)를 사람이 읽는 이름과 채널로 바꾼다.
// 이름 규칙: 인스타 릴스 reel1, 유튜브 쇼츠 yt1, 프로필 링크 instagram · youtube. 홈페이지를 거친 링크는 뒤에 -h (reel1-h).

export const NO_SOURCE = 'before'
/** [채널, 링크 이름 규칙]. 위에서부터 처음 맞는 것으로 정한다. */
const CHANNELS: [string, RegExp][] = [
  ['인스타그램', /^(instagram|insta|ig|reels?)[\d_-]*$/],
  ['유튜브', /^(youtube|yt|shorts?)[\d_-]*$/],
  ['네이버', /^(naver|blog|cafe)[\d_-]*$/],
  ['구글 검색', /^google$/],
  ['카카오톡', /^kakao[\d_-]*$/],
  ['페이스북', /^facebook[\d_-]*$/],
  ['홈페이지', /^home$/],
  ['휴대폰 앱', /^app$/],
  ['주소를 직접 입력 · 알 수 없음', /^direct$/],
  ['기록 없음', /^before$/],
  ['시험 회원(대표 · 지인)', /^test$/],
]
const NAMES: [RegExp, (n: string) => string][] = [
  [/^reels?[_-]?(\d+)$/, (n) => `릴스 ${n}편`],
  [/^(?:yt|shorts?)[_-]?(\d+)$/, (n) => `쇼츠 ${n}편`],
  [/^(?:instagram|insta|youtube|yt)$/, () => '프로필 링크 · 그 밖'],
  [/^blog$/, () => '블로그'], [/^cafe$/, () => '카페'], [/^naver$/, () => '검색 · 그 밖'],
]
const split = (src: string) => (src.endsWith('-h') ? { base: src.slice(0, -2), via: true } : { base: src, via: false })

export function channelOf(src: string | null | undefined): string {
  const { base } = split(src || NO_SOURCE)
  return CHANNELS.find(([, re]) => re.test(base))?.[0] ?? '그 밖의 링크'
}
/** 채널 안에서 어느 링크인지 */
export function linkOf(src: string): string {
  const { base, via } = split(src)
  const hit = NAMES.find(([re]) => re.test(base))
  return (hit ? hit[1](hit[0].exec(base)![1]) : base) + (via ? ' (홈페이지 거침)' : '')
}
/** 한 줄로: '인스타그램 · 릴스 5편' */
export function sourceLabel(src: string | null | undefined): string {
  const channel = channelOf(src)
  return src && (channel === '그 밖의 링크' || NAMES.some(([re]) => re.test(split(src).base)) || src.endsWith('-h')) ? `${channel} · ${linkOf(src)}` : channel
}

export interface SourceSum { visit: number; signups: number; payers: number; won: number }
export interface ChannelSum extends SourceSum { channel: string; links: (SourceSum & { src: string })[] }
/** 링크별 숫자를 채널로 묶는다. 가입이 많은 채널부터. */
export function byChannel(rows: (SourceSum & { src: string })[]): ChannelSum[] {
  const all = new Map<string, ChannelSum>()
  const add = (to: SourceSum, r: SourceSum) => { to.visit += r.visit; to.signups += r.signups; to.payers += r.payers; to.won += r.won }
  for (const r of rows) {
    const channel = channelOf(r.src)
    let c = all.get(channel)
    if (!c) all.set(channel, (c = { channel, visit: 0, signups: 0, payers: 0, won: 0, links: [] }))
    add(c, r)
    let l = c.links.find((x) => x.src === r.src)
    if (!l) c.links.push((l = { src: r.src, visit: 0, signups: 0, payers: 0, won: 0 }))
    add(l, r)
  }
  const order = (a: SourceSum, b: SourceSum) => b.signups - a.signups || b.won - a.won || b.visit - a.visit
  const last = (c: ChannelSum) => ['기록 없음', '시험 회원(대표 · 지인)'].indexOf(c.channel)
  const list = [...all.values()].sort((a, b) => last(a) - last(b) || order(a, b))
  list.forEach((c) => c.links.sort(order))
  return list
}
