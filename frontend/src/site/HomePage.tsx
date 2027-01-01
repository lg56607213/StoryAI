import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { getNotices, type SupportListItem } from '../api'
import { Link } from './router'
import { EPISODE } from './source'
import { Clip, PlayButton } from './Stage'
import { EPISODES, EPISODE_TOPIC, INTRO, TOPICS } from './topics'

/** 마을 그림 위의 표지. 자리는 마을 좌표(3600x2400, hero-adventure/world_data.js). */
const PLACES = [
  { x: 1800, y: 260, name: '저금통 은행', text: '목표를 정해 별을 모으고, 날짜를 정해 맡기면 이자를 받아요.', to: '/game/economy' },
  { x: 2520, y: 900, name: '시장', text: '농장에서 거둔 것을 팔아요. 물건 값은 날마다 조금씩 달라요.', to: '/game/economy' },
  { x: 430, y: 560, name: '소방서', text: '신고를 받고 출동해 불을 꺼요. 마을에는 이런 일터가 아홉 곳 있어요.', to: '/game/job' },
  { x: 300, y: 1000, name: '농장 가는 길', text: '밭을 갈아 여섯 가지 작물을 키우고, 닭과 소와 양을 돌봐요.', to: '/game/farm' },
  { x: 1480, y: 1290, name: '순이 할머니', text: '무거운 짐을 들고 계세요. 어떻게 할지 아이가 골라요.', to: '/game/manner' },
  { x: 290, y: 1390, name: '놀이터 가는 길', text: '그네와 시소를 타기 전에 안전 약속부터 골라요.', to: '/game/play' },
  { x: 900, y: 420, name: '우리 집', text: '단짝과 함께 사는 집이에요. 먹이고, 씻기고, 재워요.', to: '/game/pet' },
  { x: 2870, y: 960, name: '신호등', text: '멈추고, 살피고, 건너요. 길 건너는 순서를 연습해요.', to: '/game/play' },
  { x: 640, y: 2120, name: '마을 학교', text: '한글, 영어, 수학을 배우는 곳이에요. 배운 글자는 이야기에서 바로 써먹어요.', to: '/game/hangul' },
]

const QUESTIONS: [string, string][] = [
  ['어디까지 무료인가요?', '한글과 영어 기초 공부, 마을, 농장, 단짝 키우기는 무료예요. 이야기 모험, 영어 이야기, 수학, 역사, 세계 여행은 저마다 처음 두 편이 무료예요.'],
  ['그다음 이야기는 얼마인가요?', '이야기 이용권은 1개월 9,900원, 1년 59,000원이에요(부가세 포함). 자동으로 다시 결제되지 않아요. 놀면서 모은 별 200개로 한 편씩 열 수도 있어요.'],
  ['아이가 모르고 결제하지 않을까요?', '결제는 보호자 확인을 거친 뒤에만 열려요. 아이 화면에는 원으로 된 가격이 나오지 않아요.'],
  ['어떤 기기에서 하나요?', '휴대폰, 태블릿, 컴퓨터의 인터넷 창에서 바로 열려요. 설치하지 않아도 돼요. 손가락으로 글씨를 쓰는 놀이가 많아 화면이 큰 태블릿이 가장 좋아요.'],
  ['몇 살부터 할 수 있나요?', '3~4세부터 10~12세까지 나이대를 여섯 단계로 고를 수 있어요. 나이대에 맞춰 부탁과 셈의 어려움이 달라져요.'],
  ['너무 오래 하면 어떡하죠?', '보호자 화면에서 하루 놀이 시간을 정해 두면 시간이 됐을 때 쉬자고 알려 줘요. 며칠 쉬어도 밭은 시들지 않고 단짝도 떠나지 않아요.'],
]

/** 본 영상과 같은 주제가 먼저 뜬다(?c=reel5 → 경제). 아니면 단짝과 영어를 앞세운 소개부터. */
const FIRST = Math.max(0, TOPICS.findIndex((t) => t.id === EPISODE_TOPIC[EPISODE]))

export default function HomePage() {
  return (
    <>
      <Hero />
      <Village />
      <Contents />
      <Parents />
      <Closing />
    </>
  )
}

function Hero() {
  const [i, setI] = useState(FIRST)
  const [intro, setIntro] = useState(!EPISODE_TOPIC[EPISODE])
  const strip = useRef<HTMLDivElement>(null)
  const t = TOPICS[i]
  const say = intro ? INTRO : t

  // 고른 장면이 줄 안에서 보이게 옆으로만 민다.
  useEffect(() => {
    const box = strip.current
    const el = box?.children[i] as HTMLElement | undefined
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
  }, [i])

  return (
    <section className="gh-stage" style={{ '--bg': t.bg, '--ink': t.ink } as CSSProperties}>
      <Clip topic={t} />
      <div className="gh-strip" ref={strip} role="group" aria-label="게임에서 하는 것 고르기">
        {TOPICS.map((x, n) => (
          <button key={x.id} aria-pressed={n === i} onClick={() => { setI(n); setIntro(false) }}>
            <img src={`/game/play/t-${x.id}.webp`} alt="" width="180" height="200" />
            <span>{x.label}</span>
          </button>
        ))}
      </div>
      <div className="gh-copy" key={say.title}>
        <p className="gh-name">놀면서 배우는 학습 게임, 히어로 탐험대</p>
        <h1>{say.title}</h1>
        <p className="gh-lead">{say.lead}</p>
        <ul className="gh-facts">{say.facts.map((f) => <li key={f}>{f}</li>)}</ul>
        <div className="gh-go">
          <PlayButton big />
          <Link className="gh-more" to={`/game/${t.id}`}>{t.label} 자세히 보기</Link>
        </div>
        <p className="gh-note">설치 없이 바로 열려요. 가입하기 전에 게스트로 먼저 해 볼 수 있어요.</p>
      </div>
    </section>
  )
}

function Village() {
  const [i, setI] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const p = PLACES[i]
  const go = (n: number) => {
    setI(n)
    const el = box.current
    if (el) el.scrollTo({ left: (PLACES[n].x / 3600) * el.scrollWidth - el.clientWidth / 2, behavior: 'smooth' })
  }
  // 처음에는 마을 한가운데가 보이게.
  useEffect(() => {
    const el = box.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [])

  return (
    <section className="gh-village" aria-labelledby="gh-village-h">
      <div className="gh-village-head">
        <h2 id="gh-village-h">배운 것을 써먹는 마을이 있어요</h2>
        <p>아이가 걸어 다니며 놀게 될 실제 마을이에요. 표지를 눌러 보세요.</p>
      </div>
      <div className="gh-map" ref={box} tabIndex={0} role="group" aria-label="마을 지도. 옆으로 밀어 볼 수 있어요">
        <div className="gh-map-in">
          <img src="/game/map-village.webp" alt="은행, 시장, 소방서, 책방, 도서관, 학교, 병원과 벚나무가 있는 게임 속 마을 전경" width="2600" height="1733" loading="lazy" />
          {PLACES.map((x, n) => (
            <button key={x.name} className="gh-pin" style={{ left: `${(x.x / 3600) * 100}%`, top: `${(x.y / 2400) * 100}%` }}
              aria-pressed={n === i} aria-label={x.name} onClick={() => go(n)}><span /></button>
          ))}
        </div>
      </div>
      <div className="gh-place" aria-live="polite">
        <div key={p.name}>
          <b>{p.name}</b>
          <p>{p.text}</p>
          <Link className="gh-more" to={p.to}>자세히 보기</Link>
        </div>
        <button className="gh-next" onClick={() => go((i + 1) % PLACES.length)}>다음 장소</button>
      </div>
    </section>
  )
}

/** 모험 차림표: 무엇이 들어 있고 어디까지 무료인지 한 번에. */
function Contents() {
  return (
    <section className="gh-contents">
      <div className="gh-contents-head">
        <h2>떠날 수 있는 모험 {EPISODES.reduce((n, [, l]) => n + l.length, 0)}편</h2>
        <p><mark>노란색</mark>으로 칠한 편은 무료예요. 모험마다 처음 두 편씩, 모두 {EPISODES.length * 2}편을 먼저 해 볼 수 있어요.</p>
      </div>
      <dl>
        {EPISODES.map(([name, list]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{list.map((e, n) => (n < 2 ? <mark key={e}>{e}</mark> : <span key={e}>{e}</span>))}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Parents() {
  return (
    <section className="gh-parents">
      <div className="gh-parents-side">
        <h2>부모님이 먼저 물어보시는 것</h2>
        <p>아이가 무엇을 하고 놀았는지는 보호자 화면과 이메일로 볼 수 있어요.</p>
        <Link className="gh-more" to="/game/parents">보호자 안내 보기</Link>
      </div>
      <div className="gh-qa">
        {QUESTIONS.map(([q, a], n) => (
          <details key={q} open={n === 0}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function Closing() {
  const [notice, setNotice] = useState<SupportListItem | null>(null)
  useEffect(() => {
    getNotices(0).then((d) => setNotice(d.items[0] ?? null)).catch(() => {})
  }, [])
  return (
    <section className="gh-closing">
      <div className="gh-closing-card">
        <h2>오늘은 무엇부터 해 볼까요</h2>
        <p>게스트로 단짝을 만나고, 영어와 한글을 써 보세요. 마음에 들면 그때 가입해도 늦지 않아요.</p>
        <PlayButton big />
        <p className="gh-note">일부 상품은 유료예요.</p>
      </div>
      {notice && <p className="gh-notice"><b>공지</b> <Link to={`/support/notice/${notice.id}`}>{notice.title}</Link></p>}
    </section>
  )
}
