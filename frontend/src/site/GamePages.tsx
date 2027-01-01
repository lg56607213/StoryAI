import type { CSSProperties } from 'react'
import { PARENT_URL } from './menu'
import { Closing } from './HomePage'
import { Link } from './router'
import { PageHead } from './Site'
import { Clip, PlayButton } from './Stage'
import { TOPICS, type Topic } from './topics'

/** 보호자가 "어디서 봐야 하나"를 차례대로. */
const HOWTO = [
  ['게임을 열고 설정 단추를 길게 눌러요', '아이가 실수로 열지 않도록 길게 눌러야 보호자 화면이 열려요.'],
  ['나이대, 교육 목표, 놀이 시간을 정해요', '고른 목표 쪽 부탁이 더 자주 나오고, 시간이 되면 끊지 않고 쉬자고 알려 줘요.'],
  ['"보호자에게 내역 보내기"를 눌러요', '지금까지의 모험, 공부, 마을, 별 기록을 글로 모아 계정에 올리고 링크를 받아요.'],
  ['이메일로 보내거나 카톡으로 공유해요', '보호자 이메일을 적고 "지금 이메일로 보내기". 카톡은 공유 창에서 카카오톡을 고르거나 링크를 붙여 넣어요.'],
  ['보호자 페이지에서 언제든 다시 봐요', `${PARENT_URL.replace('https://', '')}에서 게임 계정으로 로그인하면 모든 캐릭터의 기록과 매주 받기 설정이 있어요.`],
]

/** 주제별 자세히 화면. */
export function TopicPage({ topic: t }: { topic: Topic }) {
  const at = TOPICS.indexOf(t)
  const others = [1, 2, 3, 4].map((n) => TOPICS[(at + n) % TOPICS.length])
  return (
    <>
      <section className="gh-stage gh-topic" style={{ '--bg': t.bg, '--ink': t.ink } as CSSProperties}>
        <Clip topic={t} />
        <div className="gh-copy">
          <p className="gh-name">히어로 탐험대 {t.label}</p>
          <h1>{t.title}</h1>
          <p className="gh-lead">{t.lead}</p>
          <ul className="gh-facts">{t.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <div className="gh-go"><PlayButton big /></div>
        </div>
      </section>
      <section className="gh-detail">
        <dl>
          {t.blocks.map(([h, d]) => <div key={h}><dt>{h}</dt><dd>{d}</dd></div>)}
        </dl>
        <p className="gh-free"><b>무료 범위</b> {t.free}</p>
      </section>
      <section className="gh-others">
        <h2>이것도 함께 해요</h2>
        <div>
          {others.map((o) => (
            <Link key={o.id} to={`/game/${o.id}`}>
              <img src={`/game/play/${o.id}.webp`} alt="" width="720" height="800" loading="lazy" />
              <b>{o.label}</b>
              <span>{o.title}</span>
            </Link>
          ))}
        </div>
      </section>
      <Closing />
    </>
  )
}

/** /game : 게임에서 하는 것 모두 보기. */
export function GameIntro() {
  return (
    <>
      <section className="gh-others gh-all">
        <h1>히어로 탐험대에서 하는 것</h1>
        <p>그림은 모두 실제 게임 화면이에요.</p>
        <div>
          {TOPICS.map((o) => (
            <Link key={o.id} to={`/game/${o.id}`}>
              <img src={`/game/play/${o.id}.webp`} alt="" width="720" height="800" loading="lazy" />
              <b>{o.label}</b>
              <span>{o.title}</span>
            </Link>
          ))}
        </div>
      </section>
      <Closing />
    </>
  )
}

export function GameParents() {
  return (
    <>
      <PageHead title="보호자 안내" lead="아이가 무엇을 하고 놀았는지, 어디서 어떻게 보는지 차례대로 안내해요." />
      <section className="lp-section">
        <ol className="gp-steps">
          {HOWTO.map(([t, d], i) => (
            <li key={t}><span className="gp-step-num">{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>
          ))}
        </ol>
        <div className="gp-steps-cta">
          <a className="btn primary" href={PARENT_URL} target="_blank" rel="noopener">보호자 페이지 열기</a>
          <span className="muted small">게임에서 쓰는 계정으로 로그인해요.</span>
        </div>
      </section>
      <section className="gh-detail">
        <h2>안심하고 맡길 수 있게</h2>
        <dl>
          <div><dt>가입과 게스트</dt><dd>가입하지 않아도 한글 낱자와 영어 기초, 단짝 키우기를 게스트로 해 볼 수 있어요. 모험을 떠나고 기록을 계정에 남기려면 가입해 주세요. 아이디로 가입하거나 구글, 카카오로 가입해요.</dd></div>
          <div><dt>요금</dt><dd>모험마다 처음 두 편은 무료예요. 이어지는 편은 이야기 이용권(1개월 9,900원, 1년 59,000원, 부가세 포함)이나 별 200개로 한 편씩 열어요. 이용권은 자동으로 다시 결제되지 않아요.</dd></div>
          <div><dt>결제</dt><dd>결제 화면은 보호자 확인을 거친 뒤에만 열려요. 아이 화면에는 원으로 된 가격이 나오지 않아요.</dd></div>
          <div><dt>놀이 시간</dt><dd>하루 놀이 시간을 정해 두면 시간이 됐을 때 쉬자고 알려 줘요.</dd></div>
          <div><dt>기록</dt><dd>아이가 무엇을 했는지 보여 주는 놀이 기록이에요. 학습 능력을 판정한 점수가 아니에요.</dd></div>
          <div><dt>개인정보</dt><dd>무엇을 모으고 언제 지우는지는 <Link to="/privacy">개인정보처리방침</Link>에, 계정을 지우는 방법은 <Link to="/account-delete">계정 삭제 안내</Link>에 있어요.</dd></div>
        </dl>
      </section>
      <Closing />
    </>
  )
}
